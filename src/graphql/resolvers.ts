import type { ContextoGraphql } from './contexto';
import type { Resolvers } from './generated/graphql';
import { pedidosResolvers } from './pedidos.resolver';
import { productosResolvers } from './productos.resolver';

import {
  convertirUsuarioGraphql,
  convertirProductoGraphql,
} from './adaptadores';
import { iniciarSesionGraphql } from './autenticacion';
import { cerrarSesionGraphql } from './cierre-sesion';
import * as catalogo from '../services/catalogo.service';
import * as resenasService from '../services/resenas.service';
import * as adminService from '../services/admin.service';

export const resolvers = {
  Query: {
    yo: (_parent, _args, contexto) => {
      if (!contexto.usuario) {
        return null;
      }

      return convertirUsuarioGraphql(contexto.usuario);
    },

    productos: async (_parent, { filtro }) => {
      const productos = await catalogo.listar({
        tipo: filtro?.tipo?.toLowerCase(),
        variedad: filtro?.origen ?? undefined,
        q: filtro?.texto ?? undefined,
        precioMaximo: filtro?.precioMaximo ?? undefined,
      });

      return productos.map(convertirProductoGraphql);
    },

    producto: async (_parent, { id }, contexto) => {
      const producto = await contexto.loaders.productoPorId.load(
        Number(id)
      );

      if (!producto) {
        return null;
      }

      return convertirProductoGraphql(producto);
    },

    resenas: (_parent, args) => resenasService.listarResenas(args),

    usuarios: (_parent, _args, contexto) => adminService.listarUsuariosService(contexto),

    reportePorOrigen: (_parent, args, contexto) =>
      adminService.obtenerReportePorOrigen(args, contexto),

    ...pedidosResolvers.Query,
  },

  Mutation: {
    login: (_parent, args, contexto) =>
      iniciarSesionGraphql(args, contexto),

    logout: (_parent, _args, contexto) =>
      cerrarSesionGraphql(contexto),

    crearResena: (_parent, args, contexto) =>
      resenasService.crearResenaService(args, contexto),

    cambiarRol: (_parent, args, contexto) => adminService.cambiarRolService(args, contexto),

    probarConexion: (_parent, { host }, contexto) =>
      adminService.probarConexionService(host, contexto),

    ...pedidosResolvers.Mutation,
    ...productosResolvers.Mutation,
  },

  Pedido: pedidosResolvers.Pedido,
  ItemPedido: pedidosResolvers.ItemPedido,
  Mesa: pedidosResolvers.Mesa,
} satisfies Resolvers<ContextoGraphql>;