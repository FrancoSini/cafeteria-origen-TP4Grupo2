
import type { ContextoGraphql } from './contexto';

export const resolvers = {
  Query: {
    yo: (
      _parent: unknown,
      _args: Record<string, never>,
      contexto: ContextoGraphql
    ) => {
      const usuario = contexto.usuario;

      if (!usuario) {
        return null;
      }

      return {
        id: String(usuario.id),
        usuario: usuario.username,
        rol: usuario.rol.toUpperCase(),
};
    },
  },
};
