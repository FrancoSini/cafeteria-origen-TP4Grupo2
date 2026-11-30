
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import type { RequestHandler } from 'express';

import { typeDefs } from './schema';
import { resolvers } from './resolvers';
import { crearContexto, type ContextoGraphql } from './contexto';
import {
  introspeccionHabilitada,
  formatearErrorGraphql,
} from './seguridad';

const apollo = new ApolloServer<ContextoGraphql>({
  typeDefs,
  resolvers,
  introspection: introspeccionHabilitada(),
  formatError: formatearErrorGraphql,
});

let middlewarePromise: Promise<RequestHandler> | undefined;

export const middlewareGraphql: RequestHandler = (req, res, next) => {
  middlewarePromise ??= apollo
    .start()
    .then(() =>
      expressMiddleware(apollo, {
        context: async ({ req, res }) => crearContexto(req, res),
      })
    );

  void middlewarePromise
    .then((middleware) => middleware(req, res, next))
    .catch(next);
};
