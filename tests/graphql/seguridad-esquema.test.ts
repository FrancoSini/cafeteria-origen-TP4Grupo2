
import {
  describe,
  it,
  expect,
  vi,
  afterEach,
} from 'vitest';

import request from 'supertest';

describe('Vulnerabilidad 31 - Sugerencias del esquema GraphQL', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('no debe revelar nombres de campos en producción', async () => {
    // Simulamos el entorno de producción.
    vi.stubEnv('NODE_ENV', 'production');
    vi.resetModules();

    // Importamos la aplicación después de establecer NODE_ENV.
    const { default: app } = await import('../../src/app');

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({
        query: `
          query {
            yoo
          }
        `,
      });

    // La consulta tiene un campo inexistente.
    expect(respuesta.status).toBe(400);

    expect(respuesta.body.errors).toBeDefined();

    // En producción no se deben revelar sugerencias.
    const mensaje = respuesta.body.errors[0].message;

    expect(mensaje).not.toMatch(/Did you mean/i);
  });
});
