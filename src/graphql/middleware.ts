
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import type { RequestHandler } from 'express';

import { typeDefs } from './schema';

const apollo = new ApolloServer({
  typeDefs,

  // Vulnerabilidad 25: bloquear introspección en producción.
  introspection: process.env.NODE_ENV !== 'production',

  // Vulnerabilidad 31: no revelar detalles del esquema
  // cuando una consulta es inválida en producción.
  formatError: (error) => {
    if (
      process.env.NODE_ENV === 'production' &&
      error.extensions?.code === 'GRAPHQL_VALIDATION_FAILED'
    ) {
      return {
        message: 'Consulta GraphQL no válida.',
        extensions: {
          code: 'GRAPHQL_VALIDATION_FAILED',
        },
      };
    }

    return error;
  },
});

let middlewarePromise: Promise<RequestHandler> | undefined;

export const middlewareGraphql: RequestHandler = (req, res, next) => {
  middlewarePromise ??= apollo
    .start()
    .then(() => expressMiddleware(apollo));

  void middlewarePromise
    .then((middleware) => middleware(req, res, next))
    .catch(next);
};
