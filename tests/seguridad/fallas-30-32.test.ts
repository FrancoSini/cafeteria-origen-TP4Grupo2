/**
 * Fallas 30 y 32 en la batería de seguridad. Las pruebas funcionales
 * equivalentes están en tests/graphql (pedidos.test.ts y resenas.test.ts);
 * acá se repite el ataque para que `npm run test:seguridad` cubra las ocho
 * fallas nuevas (CA-71.2).
 */
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import app from '../../src/app';
import { sesiones } from '../../src/middleware/sesion';
import {
  crearBaseEnMemoria,
  sembrarCatalogo,
  sembrarUsuarios,
  sesionDe,
  type BaseEnMemoria,
} from '../graphql/helpers/base-memoria';

let base: BaseEnMemoria;

beforeAll(async () => {
  base = await crearBaseEnMemoria();
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  base.conectar();
  await base.vaciar();
  await sembrarUsuarios(base);
  await sembrarCatalogo(base);
  await base.pg.query('INSERT INTO mesas (numero) SELECT generate_series(1, 12)');
});
afterEach(() => sesiones.clear());

function enviar(query: string, variables: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').set(headers).send({ query, variables });
}

const CREAR = 'mutation CrearPedido($input: NuevoPedidoInput!) { crearPedido(input: $input) { id } }';

describe('Falla 30 · Autorización por campo', () => {
  it('un anónimo no llega a los pedidos de otros por pedido → mesa → pedidos', async () => {
    await enviar(CREAR, { input: { mesaId: 4, cliente: 'Otra persona', items: [{ productoId: '1', cantidad: 1 }] } });
    const mio = (await enviar(CREAR, { input: { mesaId: 4, cliente: 'Yo', items: [{ productoId: '1', cantidad: 1 }] } })).body
      .data.crearPedido.id;

    const r = await enviar('query P($id: ID!) { pedido(id: $id) { mesa { pedidos { cliente } } } }', { id: mio });

    expect(r.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    expect(JSON.stringify(r.body)).not.toContain('Otra persona');
  });
});

describe('Falla 32 · Tamaño de la petición', () => {
  it('CA-101.1: un documento de más de 64 KB se rechaza con 413 antes del parser', async () => {
    const relleno = 'a'.repeat(120_000);
    const r = await enviar('query Menu { productos { id } }', { relleno }, sesionDe(4, 'cliente', 'cliente'));
    expect(r.status).toBe(413);
  });
});
