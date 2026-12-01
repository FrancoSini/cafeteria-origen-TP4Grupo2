
import { destruirSesion } from '../middleware/sesion';

import type { ContextoGraphql } from './contexto';
import { convertirUsuarioGraphql } from './adaptadores';

import {
  iniciarSesionGraphql,
  type ArgumentosLogin,
} from './autenticacion';

export const resolvers = {
  Query: {
    yo: (
      _parent: unknown,
      _args: Record<string, never>,
      contexto: ContextoGraphql
    ) => {
      if (!contexto.usuario) {
        return null;
      }

      return convertirUsuarioGraphql(contexto.usuario);
    },
  },

  Mutation: {
    login: (
      _parent: unknown,
      args: ArgumentosLogin,
      contexto: ContextoGraphql
    ) => iniciarSesionGraphql(args, contexto),

    logout: (
      _parent: unknown,
      _args: Record<string, never>,
      contexto: ContextoGraphql
    ) => {
      // Reutilizamos el cierre de sesión del TP4.
      destruirSesion(contexto.req);

      return true;
    },
  },
};
