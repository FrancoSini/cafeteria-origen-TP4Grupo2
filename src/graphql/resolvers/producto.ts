/**
 * Producto: catálogo público y su administración.
 *
 * GraphQL es otra puerta al mismo dominio: el precio lo sigue calculando
 * calcularPrecio() del TP3, nunca el cliente.
 */
import { calcularPrecio } from '../../catalogo';
import * as catalogo from '../../services/catalogo.service';
import type { Producto as ProductoFila } from '../../tipos';
import { convertirProductoGraphql } from '../adaptadores';
import { SOLO_ADMIN, exigirRol } from '../autorizacion';
import type { ContextoGraphql } from '../contexto';
import { errorEntrada, errorNoEncontrado } from '../errores';
import type { Producto, Resolvers } from '../generated/graphql';
import { idProductoSchema, productoSchema, validar } from '../validaciones';

/** El nombre es UNIQUE en la base: el error 23505 se traduce a un mensaje útil. */
function esNombreRepetido(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === '23505';
}

function aGraphql(fila: ProductoFila): Producto {
  return convertirProductoGraphql({ ...fila, precio: calcularPrecio(fila) });
}

async function guardar(accion: () => Promise<ProductoFila | null>): Promise<Producto> {
  try {
    const fila = await accion();
    if (!fila) throw errorNoEncontrado('El producto no existe.');
    return aGraphql(fila);
  } catch (error) {
    if (esNombreRepetido(error)) throw errorEntrada('Ya existe un producto con ese nombre.');
    throw error;
  }
}

export const productoResolvers = {
  Query: {
    productos: async (_p, { filtro }) => {
      const productos = await catalogo.listar({
        tipo: filtro?.tipo?.toLowerCase(),
        variedad: filtro?.origen ?? undefined,
        q: filtro?.texto ?? undefined,
        precioMaximo: filtro?.precioMaximo ?? undefined,
      });
      return productos.map(convertirProductoGraphql);
    },

    producto: async (_p, { id }, contexto) => {
      const producto = await contexto.loaders.productoPorId.load(Number(id));
      return producto ? convertirProductoGraphql(producto) : null;
    },
  },

  Mutation: {
    crearProducto: (_p, { input }, contexto) => {
      exigirRol(contexto, SOLO_ADMIN);
      const datos = validar(productoSchema, input);
      return guardar(() => catalogo.crear(datos));
    },

    editarProducto: (_p, { id, input }, contexto) => {
      exigirRol(contexto, SOLO_ADMIN);
      const numero = validar(idProductoSchema, id);
      const datos = validar(productoSchema, input);
      return guardar(() => catalogo.actualizar(numero, datos));
    },

    eliminarProducto: async (_p, { id }, contexto) => {
      exigirRol(contexto, SOLO_ADMIN);
      const fila = await catalogo.eliminar(validar(idProductoSchema, id));
      if (!fila) throw errorNoEncontrado('El producto no existe.');
      return true;
    },
  },
} satisfies Resolvers<ContextoGraphql>;
