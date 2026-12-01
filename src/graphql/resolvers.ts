
import type { ContextoGraphql } from './contexto';
import type { Resolvers } from './generated/graphql';

import { convertirUsuarioGraphql } from './adaptadores';
import { iniciarSesionGraphql } from './autenticacion';
import { cerrarSesionGraphql } from './cierre-sesion';

export const resolvers = {
  Query: {
    yo: (_parent, _args, contexto) => {
      if (!contexto.usuario) {
        return null;
      }

      return convertirUsuarioGraphql(contexto.usuario);
    },
  },

  Mutation: {
    login: (_parent, args, contexto) =>
      iniciarSesionGraphql(args, contexto),

    logout: (_parent, _args, contexto) =>
      cerrarSesionGraphql(contexto),
  },
} satisfies Resolvers<ContextoGraphql>;
