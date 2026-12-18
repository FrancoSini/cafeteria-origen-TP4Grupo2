
import DataLoader from 'dataloader';

import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import * as pedidosService from '../services/pedidos.service';

import type {
  Mesa,
  Pedido,
  PedidoItem,
  Producto,
  ProductoConPrecio,
} from '../tipos';

type EntidadConId = {
  id: number;
};

type BuscarPorIds<T extends EntidadConId> = (
  ids: readonly number[]
) => Promise<readonly T[]>;

/**
 * Recupera varios productos mediante una única
 * consulta parametrizada a PostgreSQL.
 */
export async function buscarProductosPorIds(
  ids: readonly number[]
): Promise<ProductoConPrecio[]> {
  if (ids.length === 0) {
    return [];
  }

  const { rows } = await db.query<Producto>(
    'SELECT * FROM productos WHERE id = ANY($1::int[])',
    [[...ids]]
  );

  return rows.map((producto) => ({
    ...producto,
    precio: calcularPrecio(producto),
  }));
}

/**
 * Crea loaders independientes.
 *
 * Se debe llamar una vez por solicitud GraphQL
 * para no compartir la caché entre usuarios.
 */
/** Agrupa filas por una clave, respetando el orden de las claves pedidas. */
function agruparPor<T>(
  claves: readonly number[],
  filas: readonly T[],
  clave: (fila: T) => number | null
): T[][] {
  const grupos = new Map<number, T[]>();
  for (const fila of filas) {
    const k = clave(fila);
    if (k === null) continue;
    const grupo = grupos.get(k) ?? [];
    grupo.push(fila);
    grupos.set(k, grupo);
  }
  return claves.map((k) => grupos.get(k) ?? []);
}

export function crearDataLoaders<T extends EntidadConId>(
  buscarProductos: BuscarPorIds<T>
) {
  const productoPorId = new DataLoader<number, T | null>(
    async (ids) => {
      const productos = await buscarProductos(ids);

      // PostgreSQL no garantiza el orden de las filas.
      const productosPorId = new Map(
        productos.map((producto) => [
          producto.id,
          producto,
        ])
      );

      // DataLoader necesita un resultado por cada ID,
      // respetando exactamente el orden solicitado.
      return ids.map(
        (id) => productosPorId.get(id) ?? null
      );
    }
  );

  // Ítems de muchos pedidos en UNA consulta (Pedido.items).
  const itemsPorPedido = new DataLoader<number, PedidoItem[]>(async (ids) =>
    agruparPor(ids, await pedidosService.itemsDePedidos(ids), (i) => i.pedido_id)
  );

  // Mesas de muchos pedidos en UNA consulta (Pedido.mesa).
  const mesaPorId = new DataLoader<number, Mesa | null>(async (ids) => {
    const mesas = new Map((await pedidosService.mesasPorIds(ids)).map((m) => [m.id, m]));
    return ids.map((id) => mesas.get(id) ?? null);
  });

  // Pedidos de muchas mesas en UNA consulta (Mesa.pedidos).
  const pedidosPorMesa = new DataLoader<number, Pedido[]>(async (ids) =>
    agruparPor(ids, await pedidosService.pedidosDeMesas(ids), (p) => p.mesa_id)
  );

  return {
    productoPorId,
    itemsPorPedido,
    mesaPorId,
    pedidosPorMesa,
  };
}
