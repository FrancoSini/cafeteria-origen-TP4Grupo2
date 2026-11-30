
import type { ContextoGraphql } from './contexto';
import { convertirUsuarioGraphql } from './adaptadores';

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
};
