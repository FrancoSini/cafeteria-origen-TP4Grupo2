/**
 * Servicio de pedidos: reglas de negocio y acceso a la base.
 *
 * Los resolvers de GraphQL validan la entrada (Zod) y controlan el rol;
 * este servicio calcula los precios con el dominio (calcularPrecio) y
 * ejecuta SIEMPRE consultas parametrizadas.
 */
import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import type { Mesa, Pedido, PedidoItem, Producto } from '../tipos';

export type EstadoPedido = 'PENDIENTE' | 'EN_PREPARACION' | 'LISTO' | 'ENTREGADO' | 'CANCELADO';

/** Error de regla de negocio: el resolver lo convierte en BAD_USER_INPUT. */
export class ErrorPedido extends Error {}

export interface NuevoPedido {
  mesaId: number | null;
  cliente: string | null;
  items: { productoId: number; cantidad: number }[];
}

export interface FiltroPedidos {
  mesaId?: number | null;
  estado?: EstadoPedido | null;
  limit: number;
}

const TRANSICIONES: Record<EstadoPedido, readonly EstadoPedido[]> = {
  PENDIENTE: ['EN_PREPARACION', 'CANCELADO'],
  EN_PREPARACION: ['LISTO'],
  LISTO: ['ENTREGADO'],
  ENTREGADO: [],
  CANCELADO: [],
};

export function esTransicionValida(actual: EstadoPedido, nuevo: EstadoPedido): boolean {
  return TRANSICIONES[actual].includes(nuevo);
}

/** Crea el pedido en estado PENDIENTE. Total = Σ calcularPrecio(producto) × cantidad. */
export async function crear({ mesaId, cliente, items }: NuevoPedido): Promise<Pedido> {
  if (mesaId !== null) {
    const { rows } = await db.query<Mesa>('SELECT id FROM mesas WHERE id = $1', [mesaId]);
    if (rows.length === 0) {
      throw new ErrorPedido('La mesa indicada no existe.');
    }
  }

  const ids = [...new Set(items.map((i) => i.productoId))];
  const { rows: productos } = await db.query<Producto>(
    'SELECT * FROM productos WHERE id = ANY($1::int[]) AND activo',
    [ids]
  );
  const porId = new Map(productos.map((p) => [p.id, p]));

  const filas = items.map((item) => {
    const producto = porId.get(item.productoId);
    if (!producto) {
      throw new ErrorPedido('Uno de los productos del pedido no existe.');
    }
    return { ...item, precioUnitario: calcularPrecio(producto) };
  });

  const total = filas.reduce((acc, f) => acc + f.precioUnitario * f.cantidad, 0);

  const { rows } = await db.query<Pedido>(
    `INSERT INTO pedidos (mesa_id, cliente, estado, total)
     VALUES ($1, $2, 'PENDIENTE', $3)
     RETURNING *`,
    [mesaId, cliente, total]
  );
  const pedido = rows[0];

  for (const f of filas) {
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [pedido.id, f.productoId, f.cantidad, f.precioUnitario]
    );
  }

  return pedido;
}

export async function obtener(id: number): Promise<Pedido | null> {
  const { rows } = await db.query<Pedido>('SELECT * FROM pedidos WHERE id = $1', [id]);
  return rows[0] ?? null;
}

/** Lista pedidos filtrando en SQL (no en memoria). */
export async function listar({ mesaId, estado, limit }: FiltroPedidos): Promise<Pedido[]> {
  const { rows } = await db.query<Pedido>(
    `SELECT *
       FROM pedidos
      WHERE ($1::int IS NULL OR mesa_id = $1)
        AND ($2::text IS NULL OR estado = $2)
      ORDER BY id DESC
      LIMIT $3`,
    [mesaId ?? null, estado ?? null, limit]
  );
  return rows;
}

export async function cambiarEstado(id: number, estado: EstadoPedido): Promise<Pedido | null> {
  const { rows } = await db.query<Pedido>(
    'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *',
    [estado, id]
  );
  return rows[0] ?? null;
}

/* ---------- Consultas agrupadas para DataLoader (una consulta por lote) --- */

export async function itemsDePedidos(pedidoIds: readonly number[]): Promise<PedidoItem[]> {
  const { rows } = await db.query<PedidoItem>(
    'SELECT * FROM pedido_items WHERE pedido_id = ANY($1::int[]) ORDER BY id',
    [[...pedidoIds]]
  );
  return rows;
}

export async function mesasPorIds(ids: readonly number[]): Promise<Mesa[]> {
  const { rows } = await db.query<Mesa>('SELECT * FROM mesas WHERE id = ANY($1::int[])', [[...ids]]);
  return rows;
}

export async function pedidosDeMesas(mesaIds: readonly number[]): Promise<Pedido[]> {
  const { rows } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE mesa_id = ANY($1::int[]) ORDER BY id DESC',
    [[...mesaIds]]
  );
  return rows;
}
