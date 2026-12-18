import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

async function cargarApp(entorno: 'development' | 'production') {
  vi.stubEnv('NODE_ENV', entorno);
  vi.resetModules();
  const { default: app } = await import('../../src/app');
  return app;
}

describe('Vulnerabilidad 31 - Sugerencias en errores de variables', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it('CA-20.1: en producción no sugiere valores de un enum', async () => {
    const app = await cargarApp('production');

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({
        query: 'query ColaPorEstado($e: EstadoPedido) { pedidos(estado: $e) { id } }',
        variables: { e: 'PENDIENT' },
      });

    const error = respuesta.body.errors[0];
    expect(error.extensions?.code).toBe('BAD_USER_INPUT');
    expect(error.message).not.toMatch(/Did you mean/i);
    expect(error.message).not.toContain('PENDIENTE');
  });

  it('CA-20.2: en producción no sugiere campos de un input ni refleja la entrada', async () => {
    const app = await cargarApp('production');

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({
        query:
          'mutation CrearPedido($i: NuevoPedidoInput!) { crearPedido(input: $i) { id } }',
        variables: { i: { mesaa: '<b>4</b>', items: [] } },
      });

    const error = respuesta.body.errors[0];
    expect(error.extensions?.code).toBe('BAD_USER_INPUT');
    expect(error.message).not.toMatch(/Did you mean/i);
    expect(error.message).not.toContain('<b>4</b>');
  });

  it('CA-20.3: en desarrollo conserva la sugerencia del enum', async () => {
    const app = await cargarApp('development');

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({
        query: 'query ColaPorEstado($e: EstadoPedido) { pedidos(estado: $e) { id } }',
        variables: { e: 'PENDIENT' },
      });

    expect(respuesta.body.errors[0].message).toMatch(/Did you mean/i);
  });

  it('CA-21.1: un error de base de datos no filtra SQL ni stacktrace', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('NODE_ENV', 'development');
    vi.resetModules();

    const catalogo = await import('../../src/services/catalogo.service');
    vi.spyOn(catalogo, 'listar').mockRejectedValue(
      new Error('relation "productos" does not exist: SELECT * FROM productos')
    );
    const { default: app } = await import('../../src/app');

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({ query: 'query Menu { productos { id } }' });

    const error = respuesta.body.errors[0];
    expect(error.extensions?.code).toBe('INTERNAL_SERVER_ERROR');
    expect(error.message).toBe('Error interno del servidor.');
    expect(error.extensions?.stacktrace).toBeUndefined();
    expect(JSON.stringify(respuesta.body)).not.toMatch(/SELECT|relation/);
  });
});
