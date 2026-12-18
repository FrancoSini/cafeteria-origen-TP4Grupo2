
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const consultaIntrospeccion = `
  query ConsultarEsquema {
    __schema {
      queryType {
        name
      }
      types {
        name
      }
    }
  }
`;

describe('Vulnerabilidad 25 - Introspección GraphQL', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('CA-100.1: permite introspección en desarrollo', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.resetModules();

    const { default: app } = await import('../../src/app');

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({
        query: consultaIntrospeccion,
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.errors).toBeUndefined();
    expect(respuesta.body.data.__schema.queryType.name)
      .toBe('Query');

    expect(
      respuesta.body.data.__schema.types.length
    ).toBeGreaterThan(0);
  });

  it('CA-100.2: bloquea introspección en producción', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.resetModules();

    const { default: app } = await import('../../src/app');

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({
        query: consultaIntrospeccion,
      });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.data).toBeUndefined();

    expect(respuesta.body.errors).toBeDefined();
    expect(respuesta.body.errors.length).toBeGreaterThan(0);

    expect(respuesta.body.errors[0].extensions.code)
      .toBe('GRAPHQL_VALIDATION_FAILED');

    expect(respuesta.body.errors[0].message)
      .not.toContain('Did you mean');
  });

  it('CA-100.3: GET /graphql responde 405 sin Sandbox ni Playground', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.resetModules();

    const { default: app } = await import('../../src/app');

    const respuesta = await request(app)
      .get('/graphql')
      .set('Accept', 'text/html');

    expect(respuesta.status).toBe(405);
    expect(respuesta.headers.allow).toBe('POST');
    expect(respuesta.text).not.toMatch(/<html|sandbox|playground/i);
  });
});
