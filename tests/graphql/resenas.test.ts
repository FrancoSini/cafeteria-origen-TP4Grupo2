import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import { sesiones } from '../../src/middleware/sesion';
import { crearBaseEnMemoria, sesionDe, sembrarUsuarios, type BaseEnMemoria } from './helpers/base-memoria';

let base: BaseEnMemoria;

beforeAll(async () => {
  base = await crearBaseEnMemoria();
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  base.conectar();
  await base.vaciar();
  await sembrarUsuarios(base);
});
afterEach(() => {
  vi.restoreAllMocks();
  sesiones.clear();
});

const CREAR = `
  mutation CrearResena($texto: String!, $puntaje: Int!) {
    crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje creadaEn }
  }
`;

function enviar(query: string, variables: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').set(headers).send({ query, variables });
}

describe('Reseñas contra la base en memoria', () => {
  it('CA-30.1: lista las reseñas públicas, la más nueva primero', async () => {
    await base.pg.exec(`
      INSERT INTO comentarios (autor, texto, calificacion, creado_en) VALUES
        ('ana', 'Muy bueno', 5, '2026-12-01T10:00:00Z'),
        ('beto', 'Normal', 3, '2026-12-02T10:00:00Z');
    `);

    const r = await enviar('query Resenas { resenas { autor texto puntaje creadaEn } }');

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.resenas).toEqual([
      { autor: 'beto', texto: 'Normal', puntaje: 3, creadaEn: '2026-12-02T10:00:00.000Z' },
      { autor: 'ana', texto: 'Muy bueno', puntaje: 5, creadaEn: '2026-12-01T10:00:00.000Z' },
    ]);
  });

  it('CA-30.2: rechaza un limit mayor al máximo con BAD_USER_INPUT', async () => {
    const r = await enviar('query Resenas { resenas(limit: 1000) { id } }');
    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
  });

  it('CA-31.1: un usuario logueado crea una reseña y el texto se guarda tal cual', async () => {
    const r = await enviar(CREAR, { texto: '<b>Rico</b>', puntaje: 5 }, sesionDe(4, 'cliente', 'cliente'));

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.crearResena).toMatchObject({ autor: 'cliente', texto: '<b>Rico</b>', puntaje: 5 });

    const { rows } = await base.pg.query('SELECT autor, texto, calificacion FROM comentarios');
    expect(rows).toEqual([{ autor: 'cliente', texto: '<b>Rico</b>', calificacion: 5 }]);
  });

  it('CA-31.2: sin sesión responde UNAUTHENTICATED y no guarda nada', async () => {
    const r = await enviar(CREAR, { texto: 'Hola', puntaje: 4 });

    expect(r.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    const { rows } = await base.pg.query('SELECT id FROM comentarios');
    expect(rows).toHaveLength(0);
  });

  it.each([
    ['puntaje 0', { texto: 'Hola', puntaje: 0 }],
    ['puntaje 6', { texto: 'Hola', puntaje: 6 }],
    ['texto vacío', { texto: '   ', puntaje: 4 }],
    ['texto de 501 caracteres', { texto: 'a'.repeat(501), puntaje: 4 }],
  ])('CA-31.3: rechaza %s con BAD_USER_INPUT en castellano', async (_caso, variables) => {
    const r = await enviar(CREAR, variables, sesionDe(4, 'cliente', 'cliente'));

    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(r.body.errors[0].message).toMatch(/puntaje|texto/i);
    const { rows } = await base.pg.query('SELECT id FROM comentarios');
    expect(rows).toHaveLength(0);
  });
});

describe('Seguridad (#32): tamaño de petición', () => {
  it('rechaza un body de más de 64 KB con 413', async () => {
    const r = await enviar(CREAR, { texto: 'a'.repeat(120_000), puntaje: 5 }, sesionDe(4, 'cliente', 'cliente'));
    expect(r.status).toBe(413);
  });
});
