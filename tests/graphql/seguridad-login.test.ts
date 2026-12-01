
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as usuarios from '../../src/services/usuarios.service';
import { sesiones } from '../../src/middleware/sesion';

describe('Seguridad - Fuerza bruta en Mutation.login', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    sesiones.clear();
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
});
