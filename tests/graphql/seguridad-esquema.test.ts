
import { afterEach, describe, expect, it, vi } from 'vitest';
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

    // Enviamos una consulta con un campo inexistente.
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

    // La consulta inválida debe ser rechazada.
    expect(respuesta.status).toBe(400);
    expect(respuesta.body.data).toBeUndefined();
    expect(respuesta.body.errors).toBeDefined();

    // En producción se devuelve un mensaje genérico.
    const mensaje = respuesta.body.errors[0].message;

    expect(mensaje).toBe('Consulta GraphQL no válida.');

    // No debe revelar sugerencias ni nombres de campos válidos.
    expect(mensaje).not.toMatch(/Did you mean/i);
    expect(mensaje).not.toContain('yo');

    // Se conserva el código de error de validación.
    expect(respuesta.body.errors[0].extensions?.code).toBe(
      'GRAPHQL_VALIDATION_FAILED'
    );
  });
});
