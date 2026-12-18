import { GraphQLError } from 'graphql';
import { describe, expect, it } from 'vitest';

import { CAMBIAN_ESTADO, PERSONAL, SOLO_ADMIN, exigirRol } from '../../src/graphql/autorizacion';
import type { Rol } from '../../src/tipos';

/** exigirRol solo mira contexto.usuario: el resto del contexto no hace falta. */
const contextoDe = (rol: Rol | null) => ({
  usuario: rol ? { id: 1, username: rol, nombre: rol, rol } : null,
});

function codigoDe(fn: () => void): string | undefined {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(GraphQLError);
    return String((error as GraphQLError).extensions.code);
  }
  return undefined;
}

describe('exigirRol (CA-91)', () => {
  it('CA-91.1: sin sesión lanza UNAUTHENTICATED', () => {
    expect(codigoDe(() => exigirRol(contextoDe(null), PERSONAL))).toBe('UNAUTHENTICATED');
  });

  it('CA-91.2: un cliente no es personal → FORBIDDEN', () => {
    expect(codigoDe(() => exigirRol(contextoDe('cliente'), PERSONAL))).toBe('FORBIDDEN');
  });

  it('CA-91.2: un mozo no puede cambiar estados y un barista no es admin → FORBIDDEN', () => {
    expect(codigoDe(() => exigirRol(contextoDe('mozo'), CAMBIAN_ESTADO))).toBe('FORBIDDEN');
    expect(codigoDe(() => exigirRol(contextoDe('barista'), SOLO_ADMIN))).toBe('FORBIDDEN');
  });

  it('CA-91.3: el rol en minúscula de la base se acepta (barista cambia estados, admin es personal)', () => {
    expect(codigoDe(() => exigirRol(contextoDe('barista'), CAMBIAN_ESTADO))).toBeUndefined();
    expect(codigoDe(() => exigirRol(contextoDe('admin'), PERSONAL))).toBeUndefined();
    expect(codigoDe(() => exigirRol(contextoDe('admin'), SOLO_ADMIN))).toBeUndefined();
  });
});
