
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import type { RequestHandler } from 'express';

import { typeDefs } from './schema';
import { resolvers } from './resolvers';
import { esEntornoTest, resolversDeTest } from './entorno-test';
import { crearContexto, type ContextoGraphql } from './contexto';

import {
  introspeccionHabilitada,
  formatearErrorGraphql,
  pluginLimitesConsulta,
} from './seguridad';

const apollo = new ApolloServer<ContextoGraphql>({
  typeDefs,
  // resetear y sembrar solo se suman con NODE_ENV=test (CA-80).
  resolvers: esEntornoTest(process.env.NODE_ENV)
    ? [resolvers, resolversDeTest(process.env.NODE_ENV)]
    : resolvers,
  // Vulnerabilidad 25: sin introspección en producción.
  introspection: introspeccionHabilitada(),
  // Vulnerabilidad 31 y fallas 21–22: errores sin sugerencias ni detalle.
  formatError: formatearErrorGraphql,
  includeStacktraceInErrorResponses: false,
  // Falla 8 (CSRF): Apollo rechaza peticiones "simples" (form, text/plain).
  // Es el valor por defecto de Apollo 4, pero lo dejamos explícito.
  csrfPrevention: true,
  // Vulnerabilidad 29: una sola operación por POST.
  allowBatchedHttpRequests: false,
  // Fallas 26, 27 y 28: alias, profundidad y costo por operación.
  plugins: [pluginLimitesConsulta],
});

let middlewarePromise: Promise<RequestHandler> | undefined;

export const middlewareGraphql: RequestHandler = (req, res, next) => {
  // El TP Final utiliza únicamente POST /graphql.
  // Rechazamos explícitamente cualquier otro método HTTP.
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');

    res.status(405).json({
      errors: [
        {
          message: 'Método no permitido. Utilizá POST /graphql.',
          extensions: {
            code: 'METHOD_NOT_ALLOWED',
          },
        },
      ],
    });

    return;
  }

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
