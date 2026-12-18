/**
 * Pedido e ItemPedido: crear pedidos, la cola de la barra y los cambios de estado.
 *
 * Las relaciones (items, mesa, producto) se resuelven con DataLoader para no
 * caer en N+1 (funcionalidad 10).
 */
import * as pedidosService from '../../services/pedidos.service';
import { ErrorPedido } from '../../services/pedidos.service';
import { convertirProductoGraphql } from '../adaptadores';
import { CAMBIAN_ESTADO, PERSONAL, exigirRol } from '../autorizacion';
import type { ContextoGraphql } from '../contexto';
import { errorEntrada, errorNoEncontrado } from '../errores';
import type { Resolvers } from '../generated/graphql';
import { idPedidoSchema, limitePedidosSchema, nuevoPedidoSchema, validar } from '../validaciones';
import { normalizarEstado } from './mesa';

export const pedidoResolvers = {
  Query: {
    // Pública: el cliente consulta su pedido por id (sin datos de otros: falla 30 en Mesa.pedidos).
    pedido: (_p, args) => pedidosService.obtener(validar(idPedidoSchema, args.id)),

    pedidos: (_p, args, contexto) => {
      exigirRol(contexto, PERSONAL);
      const limit = validar(limitePedidosSchema, args.limit ?? 50);
      return pedidosService.listar({ mesaId: args.mesaId, estado: args.estado, limit });
    },
  },

  Mutation: {
    crearPedido: async (_p, { input }) => {
      const datos = validar(nuevoPedidoSchema, input);
      try {
        return await pedidosService.crear({
          mesaId: datos.mesaId ?? null,
          cliente: datos.cliente ? datos.cliente : null,
          items: datos.items,
        });
      } catch (err) {
        if (err instanceof ErrorPedido) throw errorEntrada(err.message);
        throw err;
      }
    },

    cambiarEstadoPedido: async (_p, args, contexto) => {
      exigirRol(contexto, CAMBIAN_ESTADO);
      const id = validar(idPedidoSchema, args.id);

      const actual = await pedidosService.obtener(id);
      if (!actual) throw errorNoEncontrado('Pedido no encontrado.');

      const estadoActual = normalizarEstado(actual.estado);
      if (!pedidosService.esTransicionValida(estadoActual, args.estado)) {
        throw errorEntrada(`No se puede pasar un pedido de ${estadoActual} a ${args.estado}.`);
      }

      const actualizado = await pedidosService.cambiarEstado(id, args.estado);
      if (!actualizado) throw errorNoEncontrado('Pedido no encontrado.');
      return actualizado;
    },
  },

  Pedido: {
    id: (p) => String(p.id),
    estado: (p) => normalizarEstado(p.estado),
    total: (p) => Math.round(Number(p.total)),
    creadoEn: (p) => new Date(p.creado_en).toISOString(),
    items: (p, _args, contexto) => contexto.loaders.itemsPorPedido.load(p.id),
    mesa: (p, _args, contexto) => (p.mesa_id === null ? null : contexto.loaders.mesaPorId.load(p.mesa_id)),
  },

  ItemPedido: {
    subtotal: (i) => Math.round(Number(i.precio_unitario) * i.cantidad),
    producto: async (i, _args, contexto) => {
      const producto = await contexto.loaders.productoPorId.load(i.producto_id);
      if (!producto) throw errorNoEncontrado('Producto no encontrado.');
      return convertirProductoGraphql(producto);
    },
  },
} satisfies Resolvers<ContextoGraphql>;
