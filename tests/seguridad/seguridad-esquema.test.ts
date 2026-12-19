
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const consultaInvalida = `
  query ConsultarCampoInexistente {
    yoo
  }
`;

describe('Vulnerabilidad 31 - Sugerencias del esquema GraphQL', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('muestra sugerencias del esquema en desarrollo', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.resetModules();

    const { default: app } = await import('../../src/app');

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({
        query: consultaInvalida,
      });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.data).toBeUndefined();

    const error = respuesta.body.errors[0];

    expect(error.extensions?.code).toBe(
      'GRAPHQL_VALIDATION_FAILED'
    );

    expect(error.message).toMatch(/Did you mean/i);
    expect(error.message).toContain('yo');
  });

  it('oculta sugerencias del esquema en producción', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.resetModules();

    const { default: app } = await import('../../src/app');

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({
        query: consultaInvalida,
      });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.data).toBeUndefined();

    const error = respuesta.body.errors[0];

    expect(error.extensions?.code).toBe(
      'GRAPHQL_VALIDATION_FAILED'
    );

    expect(error.message).toBe(
      'Consulta GraphQL no válida.'
    );

    expect(error.message).not.toMatch(/Did you mean/i);
    expect(error.message).not.toContain('yo');
  });
});
