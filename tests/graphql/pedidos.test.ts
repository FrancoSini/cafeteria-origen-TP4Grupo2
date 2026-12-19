import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import { sesiones } from '../../src/middleware/sesion';
import {
  crearBaseEnMemoria,
  sembrarCatalogo,
  sembrarUsuarios,
  sesionDe,
  type BaseEnMemoria,
} from './helpers/base-memoria';

let base: BaseEnMemoria;
let idExpresoMedianoColombia: string;
let idMuffin: string;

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
  await base.pg.exec('INSERT INTO mesas (numero) SELECT generate_series(1, 12)');
  const { rows } = await base.pg.query<{ id: number; nombre: string }>(
    "SELECT id, nombre FROM productos WHERE nombre IN ('Espresso Mediano Colombia') OR tipo = 'pasteleria' ORDER BY tipo, id"
  );
  idExpresoMedianoColombia = String(rows.find((r) => r.nombre === 'Espresso Mediano Colombia')?.id);
  idMuffin = String(rows.find((r) => r.nombre !== 'Espresso Mediano Colombia')?.id);
});
afterEach(() => {
  vi.restoreAllMocks();
  sesiones.clear();
});

const barista = () => sesionDe(2, 'barista', 'barista');

function enviar(query: string, variables: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').set(headers).send({ query, variables });
}

const CREAR = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) { id estado total mesa { numero } items { cantidad subtotal producto { nombre precio } } }
  }
`;

async function crear(input: Record<string, unknown>) {
  return enviar(CREAR, { input });
}

describe('crearPedido', () => {
  it('CA-40.1: crea el pedido del TP3 con el total del dominio', async () => {
    const r = await crear({
      mesaId: 4,
      items: [
        { productoId: idExpresoMedianoColombia, cantidad: 2 },
        { productoId: idMuffin, cantidad: 1 },
      ],
    });

    expect(r.body.errors).toBeUndefined();
    const pedido = r.body.data.crearPedido;
    expect(pedido.estado).toBe('PENDIENTE');
    expect(pedido.mesa).toEqual({ numero: 4 });
    expect(pedido.items[0]).toEqual({
      cantidad: 2,
      subtotal: 14720,
      producto: { nombre: 'Espresso Mediano Colombia', precio: 7360 },
    });
    expect(pedido.total).toBe(14720 + pedido.items[1].subtotal);
  });

  it('CA-40.2: sin mesaId es para retirar en la barra (mesa null)', async () => {
    const r = await crear({ items: [{ productoId: idMuffin, cantidad: 1 }] });
    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.crearPedido.mesa).toBeNull();
  });

  it.each([
    ['mesa inexistente', { mesaId: 999, items: [{ productoId: '1', cantidad: 1 }] }, /mesa/i],
    ['producto inexistente', { mesaId: 4, items: [{ productoId: '9999', cantidad: 1 }] }, /producto/i],
  ])('CA-40.3: %s → BAD_USER_INPUT y no crea nada', async (_caso, input, mensaje) => {
    const r = await crear(input);

    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(r.body.errors[0].message).toMatch(mensaje);
    const { rows } = await base.pg.query('SELECT id FROM pedidos');
    expect(rows).toHaveLength(0);
  });

  it.each([
    ['cantidad 0', [{ productoId: '1', cantidad: 0 }]],
    ['cantidad 21', [{ productoId: '1', cantidad: 21 }]],
    ['sin ítems', []],
    ['21 ítems', Array.from({ length: 21 }, () => ({ productoId: '1', cantidad: 1 }))],
  ])('CA-40.4: %s → BAD_USER_INPUT', async (_caso, items) => {
    const r = await crear({ mesaId: 4, items });
    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
  });

  it('CA-40.5: un cliente vacío no impide crear el pedido', async () => {
    const r = await crear({ mesaId: 4, cliente: '', items: [{ productoId: idMuffin, cantidad: 1 }] });
    expect(r.body.errors).toBeUndefined();
  });
});

describe('pedido y pedidos', () => {
  it('CA-41.1: pedido(id) es público y trae ítems con producto', async () => {
    const creado = await crear({ mesaId: 4, items: [{ productoId: idExpresoMedianoColombia, cantidad: 1 }] });
    const id = creado.body.data.crearPedido.id;

    const r = await enviar(
      'query Seguir($id: ID!) { pedido(id: $id) { estado total items { cantidad producto { nombre } } } }',
      { id }
    );

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.pedido).toEqual({
      estado: 'PENDIENTE',
      total: 7360,
      items: [{ cantidad: 1, producto: { nombre: 'Espresso Mediano Colombia' } }],
    });
  });

  it('CA-41.2: la cola trae solo los pendientes, con ítems y mesa', async () => {
    await crear({ mesaId: 4, items: [{ productoId: idMuffin, cantidad: 2 }] });
    const otro = await crear({ mesaId: 5, items: [{ productoId: idMuffin, cantidad: 1 }] });
    await enviar(
      'mutation E($id: ID!) { cambiarEstadoPedido(id: $id, estado: EN_PREPARACION) { id } }',
      { id: otro.body.data.crearPedido.id },
      barista()
    );

    const r = await enviar(
      'query Cola { pedidos(estado: PENDIENTE) { estado mesa { numero } items { cantidad producto { nombre } } } }',
      {},
      barista()
    );

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.pedidos).toHaveLength(1);
    expect(r.body.data.pedidos[0].mesa).toEqual({ numero: 4 });
    expect(r.body.data.pedidos[0].items).toHaveLength(1);
    expect(r.body.data.pedidos[0].items[0].cantidad).toBe(2);
  });

  it('CA-41.3: anónimo → UNAUTHENTICATED, cliente → FORBIDDEN', async () => {
    const q = 'query Cola { pedidos { id } }';
    expect((await enviar(q)).body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    expect((await enviar(q, {}, sesionDe(4, 'cliente', 'cliente'))).body.errors[0].extensions.code).toBe('FORBIDDEN');
  });

  it('CA-41.4: limit mayor a 100 → BAD_USER_INPUT', async () => {
    const r = await enviar('query Cola { pedidos(limit: 99999) { id } }', {}, barista());
    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
  });
});

describe('cambiarEstadoPedido (CA-42)', () => {
  const CAMBIAR = 'mutation E($id: ID!, $e: EstadoPedido!) { cambiarEstadoPedido(id: $id, estado: $e) { estado } }';

  it('recorre PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO', async () => {
    const id = (await crear({ items: [{ productoId: idMuffin, cantidad: 1 }] })).body.data.crearPedido.id;
    for (const e of ['EN_PREPARACION', 'LISTO', 'ENTREGADO']) {
      const r = await enviar(CAMBIAR, { id, e }, barista());
      expect(r.body.data.cambiarEstadoPedido.estado).toBe(e);
    }
  });

  it('rechaza PENDIENTE → ENTREGADO y LISTO → CANCELADO', async () => {
    const id = (await crear({ items: [{ productoId: idMuffin, cantidad: 1 }] })).body.data.crearPedido.id;
    expect((await enviar(CAMBIAR, { id, e: 'ENTREGADO' }, barista())).body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    await enviar(CAMBIAR, { id, e: 'EN_PREPARACION' }, barista());
    await enviar(CAMBIAR, { id, e: 'LISTO' }, barista());
    expect((await enviar(CAMBIAR, { id, e: 'CANCELADO' }, barista())).body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
  });

  it('un mozo no puede cambiar estados', async () => {
    const id = (await crear({ items: [{ productoId: idMuffin, cantidad: 1 }] })).body.data.crearPedido.id;
    const r = await enviar(CAMBIAR, { id, e: 'EN_PREPARACION' }, sesionDe(3, 'mozo', 'mozo'));
    expect(r.body.errors[0].extensions.code).toBe('FORBIDDEN');
  });
});

describe('Sin N+1 (CA-43, funcionalidad 10)', () => {
  it('20 pedidos con ítems, productos y mesas se resuelven con 4 consultas SQL', async () => {
    const { rows: productos } = await base.pg.query<{ id: number }>('SELECT id FROM productos ORDER BY id LIMIT 6');
    for (let i = 0; i < 20; i++) {
      const { rows } = await base.pg.query<{ id: number }>(
        "INSERT INTO pedidos (mesa_id, cliente, estado, total) VALUES ($1, 'x', 'PENDIENTE', 0) RETURNING id",
        [(i % 12) + 1]
      );
      for (const j of [0, 1]) {
        await base.pg.query(
          'INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario) VALUES ($1, $2, 1, 1000)',
          [rows[0].id, productos[(i + j) % productos.length].id]
        );
      }
    }
    base.consultas.length = 0;

    const r = await enviar(
      'query Cola { pedidos(limit: 20) { id mesa { numero } items { cantidad producto { nombre precio } } } }',
      {},
      barista()
    );

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.pedidos).toHaveLength(20);
    expect(r.body.data.pedidos.every((p: { items: unknown[] }) => p.items.length === 2)).toBe(true);
    // pedidos + ítems + productos + mesas
    expect(base.consultas.length).toBeLessThanOrEqual(4);
  });
});

describe('Autorización por campo (CA-44, falla 30)', () => {
  const RELACION = 'query P($id: ID!) { pedido(id: $id) { id mesa { numero pedidos { id cliente } } } }';

  it('un anónimo no llega a los pedidos de otros a través de la mesa', async () => {
    await crear({ mesaId: 4, cliente: 'Otra persona', items: [{ productoId: idMuffin, cantidad: 1 }] });
    const mio = await crear({ mesaId: 4, cliente: 'Yo', items: [{ productoId: idMuffin, cantidad: 1 }] });

    const r = await enviar(RELACION, { id: mio.body.data.crearPedido.id });

    expect(r.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    expect(JSON.stringify(r.body)).not.toContain('Otra persona');
  });

  it('el personal sí ve los pedidos de la mesa', async () => {
    await crear({ mesaId: 4, cliente: 'Otra persona', items: [{ productoId: idMuffin, cantidad: 1 }] });
    const mio = await crear({ mesaId: 4, cliente: 'Yo', items: [{ productoId: idMuffin, cantidad: 1 }] });

    const r = await enviar(RELACION, { id: mio.body.data.crearPedido.id }, barista());

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.pedido.mesa.pedidos).toHaveLength(2);
  });
});

describe('REST eliminado', () => {
  it('ya no existe /api/pedidos (un anónimo no puede listar ni cambiar estados)', async () => {
    expect((await request(app).get('/api/pedidos')).status).toBe(404);
    expect((await request(app).patch('/api/pedidos/1/estado').send({ estado: 'cancelado' })).status).toBe(404);
  });
});
