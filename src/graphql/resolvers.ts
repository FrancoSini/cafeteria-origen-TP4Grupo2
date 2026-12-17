import type { ContextoGraphql } from './contexto';
import type { Resolvers } from './generated/graphql';
import { pedidosResolvers } from './pedidos.resolver';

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

    resenas: async (_parent, args) =>
      resenasService.listarResenas(args),

    usuarios: async (_parent, args, contexto) =>
      adminService.listarUsuariosService(args, contexto),

    reportePorOrigen: async (_parent, args, contexto) =>
      adminService.obtenerReportePorOrigen(args, contexto),

    probarConexion: async (_parent, _args, contexto) =>
      adminService.verificarConexion(contexto),

    ...pedidosResolvers.Query,
  },

  Mutation: {
    login: (_parent, args, contexto) =>
      iniciarSesionGraphql(args, contexto),

    logout: (_parent, _args, contexto) =>
      cerrarSesionGraphql(contexto),

    crearResena: async (_parent, { input }, contexto) =>
      resenasService.crearResenaService(input, contexto),

    cambiarRol: async (_parent, { input }, contexto) =>
      adminService.cambiarRolService(input, contexto),

    ...pedidosResolvers.Mutation,
  },
} satisfies Resolvers<ContextoGraphql>;