import { GraphQLError } from 'graphql';
import type { ZodError } from 'zod';

/** Errores esperados de la API, con su extensions.code de la consigna. */
export const errorEntrada = (mensaje: string) =>
  new GraphQLError(mensaje, { extensions: { code: 'BAD_USER_INPUT' } });

export const errorNoEncontrado = (mensaje: string) =>
  new GraphQLError(mensaje, { extensions: { code: 'NOT_FOUND' } });

export const errorSinSesion = (mensaje = 'Debés iniciar sesión para realizar esta acción.') =>
  new GraphQLError(mensaje, { extensions: { code: 'UNAUTHENTICATED' } });

export const errorSinPermiso = (mensaje = 'No tenés permisos para realizar esta acción.') =>
  new GraphQLError(mensaje, { extensions: { code: 'FORBIDDEN' } });

/** Convierte un error de Zod en BAD_USER_INPUT con el primer mensaje. */
export function errorDeZod(error: ZodError): GraphQLError {
  return errorEntrada(error.issues[0]?.message ?? 'Datos inválidos.');
}
