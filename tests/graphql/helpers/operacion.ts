/**
 * Tests de resolvers con executeOperation (CA-95).
 *
 * Se ejecuta la operación contra un ApolloServer en memoria, sin HTTP: así el
 * test prueba el resolver con un contexto armado a mano (anónimo, cliente,
 * mozo, barista o admin), sin cookies ni CSRF de por medio.
 */
import { ApolloServer } from '@apollo/server';
import type { Request, Response } from 'express';
import type { GraphQLFormattedError } from 'graphql';
import { vi } from 'vitest';

import type { ContextoGraphql } from '../../../src/graphql/contexto';
import { buscarProductosPorIds, crearDataLoaders } from '../../../src/graphql/loaders';
import { resolvers } from '../../../src/graphql/resolvers';
import { typeDefsBase } from '../../../src/graphql/schema';
import { formatearErrorGraphql } from '../../../src/graphql/seguridad';
import type { UsuarioSesion } from '../../../src/tipos';

export type Quien = 'anonimo' | 'cliente' | 'mozo' | 'barista' | 'admin';

/** Mismos ids que sembrarUsuarios(). */
const USUARIOS: Record<Exclude<Quien, 'anonimo'>, UsuarioSesion> = {
  admin: { id: 1, username: 'valentina', nombre: 'Valentina', rol: 'admin' },
  barista: { id: 2, username: 'barista', nombre: 'Barista', rol: 'barista' },
  mozo: { id: 3, username: 'mozo', nombre: 'Mozo', rol: 'mozo' },
  cliente: { id: 4, username: 'cliente', nombre: 'Cliente', rol: 'cliente' },
};

export const servidor = new ApolloServer<ContextoGraphql>({
  typeDefs: typeDefsBase,
  resolvers,
  formatError: formatearErrorGraphql,
});

export interface ContextoDePrueba extends ContextoGraphql {
  res: Response & { cookie: ReturnType<typeof vi.fn>; clearCookie: ReturnType<typeof vi.fn> };
}

/** Contexto con req/res mínimos y loaders propios, como crearContexto(). */
export function contextoDe(quien: Quien, cookie?: string): ContextoDePrueba {
  const req = {
    headers: cookie ? { cookie } : {},
    ip: '10.0.0.1',
    socket: {},
    secure: false,
  } as unknown as Request;
  const res = { cookie: vi.fn(), clearCookie: vi.fn() } as unknown as ContextoDePrueba['res'];

  return {
    req,
    res,
    usuario: quien === 'anonimo' ? null : USUARIOS[quien],
    loaders: crearDataLoaders(buscarProductosPorIds),
  };
}

export interface Resultado {
  data?: Record<string, unknown> | null;
  errors?: readonly GraphQLFormattedError[];
}

export async function ejecutar(
  query: string,
  variables: Record<string, unknown> = {},
  contexto: ContextoGraphql = contextoDe('anonimo')
): Promise<Resultado> {
  const respuesta = await servidor.executeOperation({ query, variables }, { contextValue: contexto });
  if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una respuesta única.');
  const { data, errors } = respuesta.body.singleResult;
  return { data, errors };
}

/** Código del primer error (UNAUTHENTICATED, FORBIDDEN, BAD_USER_INPUT, NOT_FOUND...). */
export function codigo(resultado: Resultado): unknown {
  return resultado.errors?.[0]?.extensions?.code;
}
