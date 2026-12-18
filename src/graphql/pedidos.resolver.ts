/**
 * Resolvers de pedidos y de la cola de la barra.
 *
 * Resolvers delgados: validan con Zod, controlan el rol y llaman al
 * servicio. Las relaciones (items, mesa, producto, pedidos de una mesa)
 * se resuelven con DataLoader para no caer en N+1 (funcionalidad 10).
 */
import { z } from 'zod';

import * as pedidosService from '../services/pedidos.service';
import { ErrorPedido, type EstadoPedido } from '../services/pedidos.service';
import type { ContextoGraphql } from './contexto';
import { convertirProductoGraphql } from './adaptadores';
import {
  errorDeZod,
  errorEntrada,
  errorNoEncontrado,
  errorSinPermiso,
  errorSinSesion,
} from './errores';
import type { Resolvers } from './generated/graphql';

const PERSONAL = new Set(['BARISTA', 'MOZO', 'ADMIN']);
const CAMBIAN_ESTADO = new Set(['BARISTA', 'ADMIN']);
const MAX_LIMIT_PEDIDOS = 100;
const ESTADOS = ['PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO', 'CANCELADO'] as const;

export function exigirRol(contexto: ContextoGraphql, roles: ReadonlySet<string>): void {
  if (!contexto.usuario) throw errorSinSesion();
  if (!roles.has(contexto.usuario.rol.toUpperCase())) throw errorSinPermiso();
}

const idSchema = z.string().regex(/^\d+$/, 'El id del pedido no es válido.').transform(Number);

const nuevoPedidoSchema = z.object({
  mesaId: z.number().int().positive('La mesa indicada no existe.').nullish(),
  cliente: z
    .string()
    .trim()
    .max(100, 'El nombre del cliente no puede superar los 100 caracteres.')
    .nullish(),
  items: z
    .array(
      z.object({
        productoId: z.string().regex(/^\d+$/, 'El producto indicado no es válido.').transform(Number),
        cantidad: z
          .number()
          .int('La cantidad debe ser un número entero.')
          .min(1, 'La cantidad debe estar entre 1 y 20.')
          .max(20, 'La cantidad debe estar entre 1 y 20.'),
      })
    )
    .min(1, 'El pedido debe tener entre 1 y 20 ítems.')
    .max(20, 'El pedido debe tener entre 1 y 20 ítems.'),
});

/** Filas antiguas pueden tener estados del TP4 en minúscula. */
function normalizarEstado(estado: string): EstadoPedido {
  const upper = estado.toUpperCase();
  if (upper === 'ABIERTO') return 'PENDIENTE';
  if (upper === 'PREPARANDO') return 'EN_PREPARACION';
  return (ESTADOS as readonly string[]).includes(upper) ? (upper as EstadoPedido) : 'PENDIENTE';
}

export const pedidosResolvers = {
  Query: {
    pedido: async (_parent, args) => {
      const id = idSchema.safeParse(args.id);
      if (!id.success) throw errorDeZod(id.error);
      return pedidosService.obtener(id.data);
    },

    pedidos: async (_parent, args, contexto) => {
      exigirRol(contexto, PERSONAL);

      const limit = args.limit ?? 50;
      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT_PEDIDOS) {
        throw errorEntrada(`El límite de pedidos debe ser un entero entre 1 y ${MAX_LIMIT_PEDIDOS}.`);
      }
      return pedidosService.listar({ mesaId: args.mesaId, estado: args.estado, limit });
    },
  },

  Mutation: {
    crearPedido: async (_parent, { input }) => {
      const parsed = nuevoPedidoSchema.safeParse(input);
      if (!parsed.success) throw errorDeZod(parsed.error);

      const cliente = parsed.data.cliente ? parsed.data.cliente : null;
      try {
        return await pedidosService.crear({
          mesaId: parsed.data.mesaId ?? null,
          cliente,
          items: parsed.data.items,
        });
      } catch (err) {
        if (err instanceof ErrorPedido) throw errorEntrada(err.message);
        throw err;
      }
    },

    cambiarEstadoPedido: async (_parent, args, contexto) => {
      exigirRol(contexto, CAMBIAN_ESTADO);

      const id = idSchema.safeParse(args.id);
      if (!id.success) throw errorDeZod(id.error);

      const actual = await pedidosService.obtener(id.data);
      if (!actual) throw errorNoEncontrado('Pedido no encontrado.');

      const estadoActual = normalizarEstado(actual.estado);
      if (!pedidosService.esTransicionValida(estadoActual, args.estado)) {
        throw errorEntrada(`No se puede pasar un pedido de ${estadoActual} a ${args.estado}.`);
      }

      const actualizado = await pedidosService.cambiarEstado(id.data, args.estado);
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

  Mesa: {
    id: (m) => String(m.id),
    // Falla 30: aunque se llegue desde la query pública pedido(id), ver los
    // pedidos de una mesa (los de otros clientes) exige rol de personal.
    pedidos: async (m, args, contexto) => {
      exigirRol(contexto, PERSONAL);
      const pedidos = await contexto.loaders.pedidosPorMesa.load(m.id);
      return args.estado ? pedidos.filter((p) => normalizarEstado(p.estado) === args.estado) : pedidos;
    },
  },
} satisfies Resolvers<ContextoGraphql>;
