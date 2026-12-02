
import type { ContextoGraphql } from './contexto';
import type { Resolvers } from './generated/graphql';

import {
  convertirUsuarioGraphql,
  convertirProductoGraphql,
} from './adaptadores';
import { iniciarSesionGraphql } from './autenticacion';
import { cerrarSesionGraphql } from './cierre-sesion';
import * as catalogo from '../services/catalogo.service';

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
        variedad: filtro?.origen,
        q: filtro?.texto,
        precioMaximo: filtro?.precioMaximo,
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
  },

  Mutation: {
    login: (_parent, args, contexto) =>
      iniciarSesionGraphql(args, contexto),

    logout: (_parent, _args, contexto) =>
      cerrarSesionGraphql(contexto),
  },
} satisfies Resolvers<ContextoGraphql>;
