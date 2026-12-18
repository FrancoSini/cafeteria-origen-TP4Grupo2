/** Mesa: sus pedidos solo los ve el personal (falla 30). */
import type { EstadoPedido } from '../../services/pedidos.service';
import { PERSONAL, exigirRol } from '../autorizacion';
import type { ContextoGraphql } from '../contexto';
import type { Resolvers } from '../generated/graphql';

const ESTADOS = ['PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO', 'CANCELADO'] as const;

/** Filas antiguas pueden tener estados del TP4 en minúscula. */
export function normalizarEstado(estado: string): EstadoPedido {
  const upper = estado.toUpperCase();
  if (upper === 'ABIERTO') return 'PENDIENTE';
  if (upper === 'PREPARANDO') return 'EN_PREPARACION';
  return (ESTADOS as readonly string[]).includes(upper) ? (upper as EstadoPedido) : 'PENDIENTE';
}

export const mesaResolvers = {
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
