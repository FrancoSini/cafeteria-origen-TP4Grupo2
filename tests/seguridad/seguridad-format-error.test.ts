import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GraphQLFormattedError } from 'graphql';

import { formatearErrorGraphql } from '../../src/graphql/seguridad';

function errorConCodigo(
  message: string,
  code: string,
  extra: Record<string, unknown> = {}
): GraphQLFormattedError {
  return { message, extensions: { code, ...extra } };
}

describe('formatearErrorGraphql - unitario', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('CA-21.1: oculta el mensaje y el stack de un INTERNAL_SERVER_ERROR', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const resultado = formatearErrorGraphql(
      errorConCodigo(
        'relation "usuarios" does not exist: SELECT * FROM usuarios',
        'INTERNAL_SERVER_ERROR',
        { stacktrace: ['Error: relation ...', '    at db.ts:30'] }
      ),
      new Error('relation "usuarios" does not exist')
    );

    expect(resultado.message).toBe('Error interno del servidor.');
    expect(resultado.extensions?.code).toBe('INTERNAL_SERVER_ERROR');
    expect(resultado.extensions?.stacktrace).toBeUndefined();
    expect(JSON.stringify(resultado)).not.toMatch(/SELECT|usuarios/);
  });

  it('CA-21.2: conserva mensaje y código de los errores esperados', () => {
    vi.stubEnv('NODE_ENV', 'production');

    for (const code of [
      'BAD_USER_INPUT',
      'NOT_FOUND',
      'UNAUTHENTICATED',
      'FORBIDDEN',
      'TOO_MANY_REQUESTS',
    ]) {
      const resultado = formatearErrorGraphql(
        errorConCodigo('La cantidad debe estar entre 1 y 20', code),
        undefined
      );

      expect(resultado.message).toBe('La cantidad debe estar entre 1 y 20');
      expect(resultado.extensions?.code).toBe(code);
    }
  });

  it('nunca devuelve stacktrace, aunque el error sea esperado', () => {
    vi.stubEnv('NODE_ENV', 'development');

    const resultado = formatearErrorGraphql(
      errorConCodigo('No encontrado', 'NOT_FOUND', {
        stacktrace: ['GraphQLError: No encontrado'],
      }),
      undefined
    );

    expect(resultado.extensions?.stacktrace).toBeUndefined();
    expect(resultado.extensions?.code).toBe('NOT_FOUND');
  });

  it('CA-20.1: en producción oculta las sugerencias de un error de variable', () => {
    vi.stubEnv('NODE_ENV', 'production');

    const resultado = formatearErrorGraphql(
      errorConCodigo(
        'Variable "$e" got invalid value "PENDIENT"; Value "PENDIENT" does not exist in "EstadoPedido" enum. Did you mean the enum value "PENDIENTE"?',
        'BAD_USER_INPUT'
      ),
      undefined
    );

    expect(resultado.extensions?.code).toBe('BAD_USER_INPUT');
    expect(resultado.message).toBe('Las variables de la consulta no son válidas.');
  });

  it('CA-20: en producción quita "Did you mean" de cualquier otro mensaje', () => {
    vi.stubEnv('NODE_ENV', 'production');

    const resultado = formatearErrorGraphql(
      errorConCodigo(
        'Valor no reconocido. Did you mean "cambiarRol"?',
        'BAD_USER_INPUT'
      ),
      undefined
    );

    expect(resultado.message).toBe('Valor no reconocido.');
  });

  it('CA-20.3: en desarrollo conserva la sugerencia de un error de variable', () => {
    vi.stubEnv('NODE_ENV', 'development');

    const mensaje =
      'Variable "$e" got invalid value "PENDIENT"; Did you mean the enum value "PENDIENTE"?';

    const resultado = formatearErrorGraphql(
      errorConCodigo(mensaje, 'BAD_USER_INPUT'),
      undefined
    );

    expect(resultado.message).toBe(mensaje);
  });
});
