import { describe, expect, it } from 'vitest';

import { codigo, contextoDe, ejecutar } from '../helpers/operacion';
import { usarBase } from './comun';

usarBase();

const CREAR = `mutation Crear($input: NuevoPedidoInput!) {
  crearPedido(input: $input) { id estado total mesa { numero } items { cantidad subtotal producto { id } } }
}`;
const PEDIDO = 'query Pedido($id: ID!) { pedido(id: $id) { id estado } }';
const PEDIDOS = 'query Pedidos($estado: EstadoPedido, $limit: Int) { pedidos(estado: $estado, limit: $limit) { id estado } }';
const CAMBIAR = 'mutation Cambiar($id: ID!, $e: EstadoPedido!) { cambiarEstadoPedido(id: $id, estado: $e) { id estado } }';
const MESA = 'query Mesa($id: ID!) { pedido(id: $id) { mesa { numero pedidos { id } } } }';

async function crearPedido(mesaId: number | null = 4): Promise<string> {
  const r = await ejecutar(CREAR, { input: { mesaId, items: [{ productoId: '1', cantidad: 2 }] } });
  expect(r.errors).toBeUndefined();
  return (r.data?.crearPedido as { id: string }).id;
}

describe('Mutation.crearPedido (pública)', () => {
  it('crea el pedido PENDIENTE en la mesa 4, con ítems y total', async () => {
    const r = await ejecutar(CREAR, { input: { mesaId: 4, items: [{ productoId: '1', cantidad: 2 }] } });
    const pedido = r.data?.crearPedido as { estado: string; total: number; mesa: { numero: number }; items: { cantidad: number; subtotal: number }[] };
    expect(pedido.estado).toBe('PENDIENTE');
    expect(pedido.mesa.numero).toBe(4);
    expect(pedido.items).toHaveLength(1);
    expect(pedido.total).toBe(pedido.items[0].subtotal);
  });

  it('sin mesa → para retirar en la barra (mesa null)', async () => {
    const r = await ejecutar(CREAR, { input: { items: [{ productoId: '1', cantidad: 1 }] } });
    expect((r.data?.crearPedido as { mesa: unknown }).mesa).toBeNull();
  });

  it.each([
    ['cantidad negativa', { mesaId: 4, items: [{ productoId: '1', cantidad: -1 }] }],
    ['sin ítems', { mesaId: 4, items: [] }],
    ['mesa inexistente', { mesaId: 99, items: [{ productoId: '1', cantidad: 1 }] }],
    ['producto inexistente', { mesaId: 4, items: [{ productoId: '9999', cantidad: 1 }] }],
  ])('%s → BAD_USER_INPUT', async (_caso, input) => {
    expect(codigo(await ejecutar(CREAR, { input }))).toBe('BAD_USER_INPUT');
  });
});

describe('Query.pedido (pública) y Query.pedidos (personal)', () => {
  it('pedido por id; inexistente → null', async () => {
    const id = await crearPedido();
    expect((await ejecutar(PEDIDO, { id })).data?.pedido).toEqual({ id, estado: 'PENDIENTE' });
    expect((await ejecutar(PEDIDO, { id: '9999' })).data?.pedido).toBeNull();
  });

  it.each(['barista', 'mozo', 'admin'] as const)('%s ve la cola', async (quien) => {
    await crearPedido();
    const r = await ejecutar(PEDIDOS, { estado: 'PENDIENTE' }, contextoDe(quien));
    expect(r.data?.pedidos).toHaveLength(1);
  });

  it.each([
    ['anonimo', 'UNAUTHENTICATED'],
    ['cliente', 'FORBIDDEN'],
  ] as const)('%s → %s', async (quien, esperado) => {
    expect(codigo(await ejecutar(PEDIDOS, {}, contextoDe(quien)))).toBe(esperado);
  });

  it('limit mayor a 100 → BAD_USER_INPUT (falla 28)', async () => {
    expect(codigo(await ejecutar(PEDIDOS, { limit: 500 }, contextoDe('barista')))).toBe('BAD_USER_INPUT');
  });

  it('Mesa.pedidos: un anónimo no ve los pedidos de la mesa (falla 30)', async () => {
    const id = await crearPedido();
    expect(codigo(await ejecutar(MESA, { id }))).toBe('UNAUTHENTICATED');
    const r = await ejecutar(MESA, { id }, contextoDe('mozo'));
    expect((r.data?.pedido as { mesa: { pedidos: unknown[] } }).mesa.pedidos).toHaveLength(1);
  });
});

describe('Mutation.cambiarEstadoPedido', () => {
  it('la barista lo pasa de PENDIENTE a EN_PREPARACION', async () => {
    const id = await crearPedido();
    const r = await ejecutar(CAMBIAR, { id, e: 'EN_PREPARACION' }, contextoDe('barista'));
    expect(r.data?.cambiarEstadoPedido).toEqual({ id, estado: 'EN_PREPARACION' });
  });

  it('transición inválida (PENDIENTE → ENTREGADO) → BAD_USER_INPUT', async () => {
    const id = await crearPedido();
    expect(codigo(await ejecutar(CAMBIAR, { id, e: 'ENTREGADO' }, contextoDe('barista')))).toBe('BAD_USER_INPUT');
  });

  it('pedido inexistente → NOT_FOUND', async () => {
    expect(codigo(await ejecutar(CAMBIAR, { id: '9999', e: 'LISTO' }, contextoDe('barista')))).toBe('NOT_FOUND');
  });

  it.each([
    ['anonimo', 'UNAUTHENTICATED'],
    ['cliente', 'FORBIDDEN'],
    ['mozo', 'FORBIDDEN'],
  ] as const)('%s → %s', async (quien, esperado) => {
    const id = await crearPedido();
    expect(codigo(await ejecutar(CAMBIAR, { id, e: 'CANCELADO' }, contextoDe(quien)))).toBe(esperado);
  });
});
