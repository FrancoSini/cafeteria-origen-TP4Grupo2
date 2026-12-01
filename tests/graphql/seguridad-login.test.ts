
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { reiniciarLimiteLoginParaTests } from '../../src/graphql/limite-login';
import app from '../../src/app';
import * as usuarios from '../../src/services/usuarios.service';
import { sesiones } from '../../src/middleware/sesion';

describe('Seguridad - Fuerza bruta en Mutation.login', () => {
  afterEach(() => {
    vi.restoreAllMocks();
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

    // Solo se deben verificar credenciales hasta alcanzar el límite.
    expect(autenticar.mock.calls.length).toBeLessThan(7);

    // Al superar el límite, debe rechazarse el intento.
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

    // login devuelve Usuario!, por lo que el primer error
    // propaga null a la raíz y detiene los alias restantes.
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

    // Cada alias consume un intento en la política actual.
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

    // Los siete logins correctos deben llegar al servicio.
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

    try {
      // Cinco intentos fallidos consumen el límite.
      for (let intento = 0; intento < 5; intento++) {
        await request(app)
          .post('/graphql')
          .send({ query });
      }

      expect(autenticar).toHaveBeenCalledTimes(5);

      // El sexto intento debe quedar bloqueado.
      const bloqueado = await request(app)
        .post('/graphql')
        .send({ query });

      expect(bloqueado.body.errors?.[0]?.extensions?.code)
        .toBe('TOO_MANY_REQUESTS');

      expect(autenticar).toHaveBeenCalledTimes(5);

      // Simulamos el paso de 15 minutos y un segundo.
      vi.setSystemTime(inicio + 15 * 60 * 1000 + 1000);

      const nuevoIntento = await request(app)
        .post('/graphql')
        .send({ query });

      expect(nuevoIntento.body.errors?.[0]?.extensions?.code)
        .toBe('UNAUTHENTICATED');

      // El servicio vuelve a verificar las credenciales.
      expect(autenticar).toHaveBeenCalledTimes(6);
    } finally {
      vi.useRealTimers();
    }
  });


});
