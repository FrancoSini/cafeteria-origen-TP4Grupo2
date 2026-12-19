import { buildSchema } from 'graphql';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import app from '../../src/app';
import { construirTypeDefs, resolversDeTest } from '../../src/graphql/entorno-test';
import { sesiones } from '../../src/middleware/sesion';
import { crearBaseEnMemoria, sembrarCatalogo, sembrarUsuarios, type BaseEnMemoria } from './helpers/base-memoria';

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
});
afterEach(() => sesiones.clear());

function enviar(query: string) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').send({ query });
}

async function contar(tabla: string): Promise<number> {
  const { rows } = await base.pg.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM ${tabla}`);
  return rows[0].n;
}

const TABLAS = ['usuarios', 'productos', 'mesas', 'pedidos', 'pedido_items', 'comentarios'];

describe('resetear y sembrar (CA-80)', () => {
  it.each(['production', 'development'])('CA-80.1: no existen en el esquema de %s', (entorno) => {
    const mutaciones = Object.keys(buildSchema(construirTypeDefs(entorno)).getMutationType()?.getFields() ?? {});
    expect(mutaciones).not.toContain('resetear');
    expect(mutaciones).not.toContain('sembrar');
    expect(Object.keys(buildSchema(construirTypeDefs('test')).getMutationType()?.getFields() ?? {})).toEqual(
      expect.arrayContaining(['resetear', 'sembrar'])
    );
  });

  it('CA-80.2: fuera de test el resolver lanza FORBIDDEN y no borra nada', async () => {
    await sembrarUsuarios(base);
    const resetear = resolversDeTest('production').Mutation.resetear;

    await expect(resetear()).rejects.toMatchObject({ extensions: { code: 'FORBIDDEN' } });
    expect(await contar('usuarios')).toBe(4);
  });

  it('CA-80.3: resetear deja todas las tablas vacías', async () => {
    await sembrarUsuarios(base);
    await sembrarCatalogo(base);
    await base.pg.query('INSERT INTO mesas (numero) VALUES (4)');
    await base.pg.query("INSERT INTO comentarios (autor, texto, calificacion) VALUES ('x', 'y', 5)");

    const r = await enviar('mutation Resetear { resetear }');

    expect(r.body).toEqual({ data: { resetear: true } });
    for (const tabla of TABLAS) expect(await contar(tabla)).toBe(0);
  });

  it('CA-80.4: sembrar carga usuarios hasheados, 12 mesas y el catálogo', async () => {
    const r = await enviar('mutation Sembrar { sembrar }');

    expect(r.body).toEqual({ data: { sembrar: true } });
    expect(await contar('usuarios')).toBe(5);
    expect(await contar('mesas')).toBe(12);
    expect(await contar('productos')).toBeGreaterThan(10);
    const { rows } = await base.pg.query<{ password: string }>('SELECT password FROM usuarios');
    expect(rows.every((u) => u.password.startsWith('$2'))).toBe(true);
  });

  it('CA-82.1: después de resetear y sembrar dos veces, la mesa 4 tiene id 4', async () => {
    for (let i = 0; i < 2; i++) {
      await enviar('mutation Resetear { resetear }');
      await enviar('mutation Sembrar { sembrar }');
    }
    const { rows } = await base.pg.query<{ id: number }>('SELECT id FROM mesas WHERE numero = 4');
    expect(rows[0].id).toBe(4);
  });
});
