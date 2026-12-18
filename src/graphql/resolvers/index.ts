/**
 * Une los resolvers de cada tipo (un archivo por tipo, como pide la consigna).
 *
 * `satisfies Resolvers` usa los tipos que genera Codegen desde schema.graphql:
 * si una operación del esquema no tuviera resolver con la firma correcta, no
 * compilaría. El test CA-90.2 comprueba que no falte ninguna.
 */
import type { ContextoGraphql } from '../contexto';
import type { Resolvers } from '../generated/graphql';
import { mesaResolvers } from './mesa';
import { pedidoResolvers } from './pedido';
import { productoResolvers } from './producto';
import { reporteResolvers } from './reporte';
import { resenaResolvers } from './resena';
import { usuarioResolvers } from './usuario';

export const resolvers = {
  Query: {
    ...usuarioResolvers.Query,
    ...productoResolvers.Query,
    ...pedidoResolvers.Query,
    ...resenaResolvers.Query,
    ...reporteResolvers.Query,
  },
  Mutation: {
    ...usuarioResolvers.Mutation,
    ...productoResolvers.Mutation,
    ...pedidoResolvers.Mutation,
    ...resenaResolvers.Mutation,
    ...reporteResolvers.Mutation,
  },
  Pedido: pedidoResolvers.Pedido,
  ItemPedido: pedidoResolvers.ItemPedido,
  Mesa: mesaResolvers.Mesa,
} satisfies Resolvers<ContextoGraphql>;
