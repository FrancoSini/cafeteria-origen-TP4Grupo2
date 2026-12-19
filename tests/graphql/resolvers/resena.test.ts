import { describe, expect, it } from 'vitest';

import { codigo, contextoDe, ejecutar } from '../helpers/operacion';
import { usarBase } from './comun';

usarBase();

const RESENAS = 'query Resenas($limit: Int) { resenas(limit: $limit) { id autor texto puntaje } }';
const CREAR = 'mutation Crear($t: String!, $p: Int!) { crearResena(texto: $t, puntaje: $p) { autor texto puntaje } }';

describe('Mutation.crearResena', () => {
  it('con sesión: el autor sale de la sesión, no de los argumentos', async () => {
    const r = await ejecutar(CREAR, { t: 'Muy buen filtrado.', p: 5 }, contextoDe('cliente'));
    expect(r.data?.crearResena).toEqual({ autor: 'cliente', texto: 'Muy buen filtrado.', puntaje: 5 });
  });

  it('anónimo → UNAUTHENTICATED', async () => {
    expect(codigo(await ejecutar(CREAR, { t: 'Hola', p: 4 }))).toBe('UNAUTHENTICATED');
  });

  it.each([
    ['puntaje fuera de rango', { t: 'Hola', p: 9 }],
    ['texto vacío', { t: '   ', p: 3 }],
    ['texto de más de 500 caracteres', { t: 'a'.repeat(501), p: 3 }],
  ])('%s → BAD_USER_INPUT', async (_caso, variables) => {
    expect(codigo(await ejecutar(CREAR, variables, contextoDe('cliente')))).toBe('BAD_USER_INPUT');
  });
});

describe('Query.resenas (pública)', () => {
  it('lista las reseñas publicadas', async () => {
    await ejecutar(CREAR, { t: 'Rico.', p: 4 }, contextoDe('cliente'));
    const r = await ejecutar(RESENAS);
    expect(r.data?.resenas).toHaveLength(1);
  });

  it('limit mayor a 100 → BAD_USER_INPUT (falla 28)', async () => {
    expect(codigo(await ejecutar(RESENAS, { limit: 101 }))).toBe('BAD_USER_INPUT');
  });
});
