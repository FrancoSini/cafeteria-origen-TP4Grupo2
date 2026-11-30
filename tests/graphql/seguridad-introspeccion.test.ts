
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

describe('Vulnerabilidad 25 - Introspección GraphQL', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('debe bloquear la introspección en producción', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.resetModules();

    const { default: app } = await import('../../src/app');

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({
        query: `
          query {
            __schema {
              types {
                name
              }
            }
          }
        `,
      });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.data).toBeUndefined();
    expect(respuesta.body.errors).toBeDefined();
    expect(respuesta.body.errors[0].message).not.toContain('Did you mean');
  });
});
