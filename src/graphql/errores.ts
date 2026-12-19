import { GraphQLError } from 'graphql';
import type { ZodError } from 'zod';
import { ErrorDominio } from '../services/errores';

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

/** Traduce un ErrorDominio de los servicios a su extensions.code; el resto sigue igual. */
export function traducirErrorDominio(error: unknown): unknown {
  if (!(error instanceof ErrorDominio)) return error;
  switch (error.codigo) {
    case 'NO_ENCONTRADO':
      return errorNoEncontrado(error.message);
    case 'PROHIBIDO':
      return errorSinPermiso(error.message);
    case 'ENTRADA_INVALIDA':
      return errorEntrada(error.message);
  }
}

/** Ejecuta una llamada a un servicio y traduce sus errores de dominio. */
export async function conErroresDeDominio<T>(llamada: () => Promise<T>): Promise<T> {
  try {
    return await llamada();
  } catch (error) {
    throw traducirErrorDominio(error);
  }
}
