
import DataLoader from 'dataloader';

import * as db from '../db';
import { calcularPrecio } from '../catalogo';

import type {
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

  return {
    productoPorId,
  };
}
