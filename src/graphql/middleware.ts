
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import type { RequestHandler } from 'express';

const typeDefs = `#graphql
  enum Rol {
    ADMIN
    BARISTA
    MOZO
    CLIENTE
  }

  type Usuario {
    id: ID!
    usuario: String!
    rol: Rol!
  }

  type Query {
    yo: Usuario
  }
`;

const apollo = new ApolloServer({
  typeDefs,
  introspection: process.env.NODE_ENV !== 'production',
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
