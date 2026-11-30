
import type { GraphQLFormattedError } from 'graphql';

export function introspeccionHabilitada(): boolean {
  return process.env.NODE_ENV !== 'production';
}

export function formatearErrorGraphql(
  error: GraphQLFormattedError
): GraphQLFormattedError {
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
}
