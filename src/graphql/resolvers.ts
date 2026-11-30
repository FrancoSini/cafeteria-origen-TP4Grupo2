
import { GraphQLError } from 'graphql';

import * as usuarios from '../services/usuarios.service';
import { crearSesion } from '../middleware/sesion';

import type { ContextoGraphql } from './contexto';
import { convertirUsuarioGraphql } from './adaptadores';

interface ArgumentosLogin {
  usuario: string;
  contrasena: string;
}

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
    login: async (
      _parent: unknown,
      args: ArgumentosLogin,
      contexto: ContextoGraphql
    ) => {
      const username = args.usuario.trim();
      const password = args.contrasena;

      if (!username || !password) {
        throw new GraphQLError('Falta usuario o contraseña.', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const usuario = await usuarios.autenticar(username, password);

      if (!usuario) {
        throw new GraphQLError('Credenciales inválidas.', {
          extensions: { code: 'UNAUTHENTICATED' },
        });
      }

      crearSesion(contexto.req, contexto.res, {
        id: usuario.id,
        username: usuario.username,
        rol: usuario.rol,
        nombre: usuario.nombre,
      });

      return convertirUsuarioGraphql({
        id: usuario.id,
        username: usuario.username,
        rol: usuario.rol,
        nombre: usuario.nombre,
      });
    },
  },
};
