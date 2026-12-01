
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as usuarios from '../../src/services/usuarios.service';
import { sesiones } from '../../src/middleware/sesion';
import { reiniciarLimiteLoginParaTests } from '../../src/graphql/limite-login';

describe('Seguridad - Fuerza bruta en Mutation.login', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    sesiones.clear();
    reiniciarLimiteLoginParaTests();
  });

  it('debe limitar intentos fallidos repetidos de login GraphQL', async () => {
    const autenticar = vi
      .spyOn(usuarios, 'autenticar')
      .mockResolvedValue(null);

    const query = `
      mutation {
        login(usuario: "usuario_inexistente", contrasena: "incorrecta") {
          id
        }
      }
    `;

    const respuestas = [];

    for (let intento = 0; intento < 7; intento++) {
      const respuesta = await request(app)
        .post('/graphql')
        .send({ query });

      respuestas.push(respuesta);
    }

    expect(autenticar).toHaveBeenCalledTimes(5);

    const ultimaRespuesta = respuestas[6];

    const bloqueadoPorHttp = ultimaRespuesta.status === 429;

    const bloqueadoPorGraphql =
      ultimaRespuesta.body.errors?.some(
        (error: { extensions?: { code?: string } }) =>
          error.extensions?.code === 'TOO_MANY_REQUESTS'
      ) ?? false;

    expect(bloqueadoPorHttp || bloqueadoPorGraphql).toBe(true);
  });

  it('no debe ejecutar los alias restantes tras un login fallido', async () => {
    const autenticar = vi
      .spyOn(usuarios, 'autenticar')
      .mockResolvedValue(null);

    const alias = Array.from(
      { length: 7 },
      (_, indice) => `
        intento${indice + 1}: login(
          usuario: "alias_${indice + 1}",
          contrasena: "incorrecta"
        ) {
          id
        }
      `
    ).join('\n');

    const respuesta = await request(app)
      .post('/graphql')
      .send({
        query: `mutation { ${alias} }`,
      });

    expect(respuesta.status).toBe(200);

    // login devuelve Usuario!.
    // El primer error detiene la ejecucion de los demas alias.
    expect(autenticar).toHaveBeenCalledTimes(1);

    expect(respuesta.body.data).toBeNull();

    expect(
      respuesta.body.errors?.some(
        (error: { extensions?: { code?: string } }) =>
          error.extensions?.code === 'UNAUTHENTICATED'
      )
    ).toBe(true);
  });

  it('debe limitar los alias con credenciales validas', async () => {
    const autenticar = vi
      .spyOn(usuarios, 'autenticar')
      .mockResolvedValue({
        id: 1,
        username: 'mateo',
        nombre: 'Mateo',
        rol: 'admin',
        password: 'hash-de-prueba',
        creado_en: new Date(),
      });

    const alias = Array.from(
      { length: 7 },
      (_, indice) => `
        intento${indice + 1}: login(
          usuario: "mateo",
          contrasena: "correcta"
        ) {
          id
        }
      `
    ).join('\n');

    const respuesta = await request(app)
      .post('/graphql')
      .send({
        query: `mutation { ${alias} }`,
      });

    expect(autenticar).toHaveBeenCalledTimes(5);

    const bloqueos = respuesta.body.errors?.filter(
      (error: { extensions?: { code?: string } }) =>
        error.extensions?.code === 'TOO_MANY_REQUESTS'
    ) ?? [];

    expect(bloqueos.length).toBeGreaterThanOrEqual(1);
  });

  it('no debe bloquear logins exitosos en solicitudes independientes', async () => {
    const autenticar = vi
      .spyOn(usuarios, 'autenticar')
      .mockResolvedValue({
        id: 1,
        username: 'mateo',
        nombre: 'Mateo',
        rol: 'admin',
        password: 'hash-de-prueba',
        creado_en: new Date(),
      });

    const query = `
      mutation {
        login(usuario: "mateo", contrasena: "correcta") {
          id
          usuario
          rol
        }
      }
    `;

    for (let intento = 0; intento < 7; intento++) {
      const respuesta = await request(app)
        .post('/graphql')
        .send({ query });

      expect(respuesta.body.errors).toBeUndefined();
      expect(respuesta.body.data.login.usuario).toBe('mateo');
    }

    expect(autenticar).toHaveBeenCalledTimes(7);
  });

  it('debe permitir nuevos intentos cuando vencen los 15 minutos', async () => {
    const autenticar = vi
      .spyOn(usuarios, 'autenticar')
      .mockResolvedValue(null);

    const query = `
      mutation {
        login(usuario: "usuario_inexistente", contrasena: "incorrecta") {
          id
        }
      }
    `;

    const inicio = Date.now();

    vi.setSystemTime(inicio);

    // Cinco intentos fallidos.
    for (let intento = 0; intento < 5; intento++) {
      await request(app)
        .post('/graphql')
        .send({ query });
    }

    expect(autenticar).toHaveBeenCalledTimes(5);

    // El sexto intento debe ser bloqueado.
    const bloqueado = await request(app)
      .post('/graphql')
      .send({ query });

    expect(bloqueado.body.errors?.[0]?.extensions?.code)
      .toBe('TOO_MANY_REQUESTS');

    expect(autenticar).toHaveBeenCalledTimes(5);

    // Avanzamos 15 minutos y un segundo.
    vi.setSystemTime(inicio + 15 * 60 * 1000 + 1000);

    const nuevoIntento = await request(app)
      .post('/graphql')
      .send({ query });

    expect(nuevoIntento.body.errors?.[0]?.extensions?.code)
      .toBe('UNAUTHENTICATED');

    expect(autenticar).toHaveBeenCalledTimes(6);
  });

  it('debe limitar las autenticaciones fallidas simultaneas', async () => {
    let liberarAutenticacion!: () => void;

    const espera = new Promise<void>((resolve) => {
      liberarAutenticacion = resolve;
    });

    let llamadasIniciadas = 0;

    const autenticar = vi
      .spyOn(usuarios, 'autenticar')
      .mockImplementation(async () => {
        llamadasIniciadas++;

        // La autenticacion queda pendiente hasta que
        // el test libere todas las operaciones.
        await espera;

        return null;
      });

    const query = `
      mutation {
        login(usuario: "usuario_inexistente", contrasena: "incorrecta") {
          id
        }
      }
    `;

    // Creamos siete solicitudes independientes.
    const solicitudes = Array.from(
      { length: 7 },
      () => request(app).post('/graphql').send({ query })
    );

    // Promise.all inicia las siete peticiones.
    const respuestasPendientes = Promise.all(solicitudes);

    try {
      // Damos oportunidad a las peticiones de llegar
      // al servicio antes de liberar la autenticacion.
      // Si el limitador ya bloquea en la entrada, es
      // correcto que no lleguen las siete llamadas.
      await vi.waitFor(
        () => {
          expect(llamadasIniciadas).toBe(7);
        },
        {
          timeout: 1000,
          interval: 10,
        }
      ).catch(() => {
        // Puede haber menos llamadas si el limite
        // se aplica antes de autenticar.
      });
    } finally {
      // Liberamos siempre las autenticaciones pendientes.
      liberarAutenticacion();
    }

    const respuestas = await respuestasPendientes;

    // No deben verificarse mas de cinco credenciales.
    expect(autenticar).toHaveBeenCalledTimes(5);

    const bloqueos = respuestas.filter((respuesta) =>
      respuesta.body.errors?.some(
        (error: { extensions?: { code?: string } }) =>
          error.extensions?.code === 'TOO_MANY_REQUESTS'
      )
    );

    expect(bloqueos.length).toBeGreaterThanOrEqual(2);
  });
});
