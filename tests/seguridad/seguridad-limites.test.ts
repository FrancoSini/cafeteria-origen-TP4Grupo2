import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as db from '../../src/db';
import { sesiones } from '../../src/middleware/sesion';
import * as catalogo from '../../src/services/catalogo.service';
import { sesionDe } from '../graphql/helpers/base-memoria';

afterEach(() => {
  vi.restoreAllMocks();
  sesiones.clear();
});

function enviar(query: string, headers: Record<string, string> = {}) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').set(headers).send({ query });
}

/** Ninguna consulta debe llegar a la base cuando el límite la rechaza. */
function espiarBase() {
  return vi.spyOn(db, 'query').mockResolvedValue({ rows: [], rowCount: 0, command: '', oid: 0, fields: [] });
}

describe('Falla 26 - Abuso de alias', () => {
  it('CA-50.1: 11 alias en una operación → BAD_USER_INPUT sin ejecutar resolvers', async () => {
    const listar = vi.spyOn(catalogo, 'listar').mockResolvedValue([]);
    const alias = Array.from({ length: 11 }, (_, i) => `a${i}: productos { id }`).join(' ');

    const r = await enviar(`query Muchos { ${alias} }`);

    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(r.body.errors[0].message).toMatch(/alias/i);
    expect(listar).not.toHaveBeenCalled();
  });

  it('CA-50.2: la cola de la barra (2 alias) se ejecuta', async () => {
    espiarBase();
    const r = await enviar(
      `query ColaBarra {
        pendientes: pedidos(estado: PENDIENTE, limit: 100) { id mesa { numero } cliente estado total creadoEn items { cantidad producto { nombre } } }
        enPreparacion: pedidos(estado: EN_PREPARACION, limit: 100) { id mesa { numero } cliente estado total creadoEn items { cantidad producto { nombre } } }
      }`,
      sesionDe(2, 'barista', 'barista')
    );
    expect(r.body.errors).toBeUndefined();
  });
});

describe('Falla 27 - Consultas profundas', () => {
  it('CA-51.1: rechaza el ciclo pedido → mesa → pedidos con profundidad 8', async () => {
    const base = espiarBase();
    const r = await enviar(
      'query Profunda { pedido(id: "1") { mesa { pedidos { mesa { pedidos { mesa { pedidos { id } } } } } } } }'
    );

    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(r.body.errors[0].message).toMatch(/profundidad/i);
    expect(base).not.toHaveBeenCalled();
  });

  it('CA-51.2: también la rechaza si se esconde en fragmentos con nombre', async () => {
    const base = espiarBase();
    const r = await enviar(`
      query ConFragmentos { pedido(id: "1") { ...A } }
      fragment A on Pedido { mesa { ...B } }
      fragment B on Mesa { pedidos { mesa { pedidos { mesa { pedidos { id } } } } } }
    `);

    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(base).not.toHaveBeenCalled();
  });

  it('CA-51.3: acepta profundidad 6', async () => {
    espiarBase();
    const r = await enviar(
      'query Seis { pedido(id: "1") { mesa { pedidos { items { producto { nombre } } } } } }',
      sesionDe(2, 'barista', 'barista')
    );
    expect(r.body.errors).toBeUndefined();
  });
});

describe('Falla 28 - Consultas costosas', () => {
  it('CA-52.1: rechaza una consulta costosa con TOO_MANY_REQUESTS sin ejecutarla', async () => {
    const base = espiarBase();
    const r = await enviar(
      'query Cara { pedidos(limit: 100) { mesa { pedidos { items { producto { nombre } } } } } }',
      sesionDe(2, 'barista', 'barista')
    );

    expect(r.body.errors[0].extensions.code).toBe('TOO_MANY_REQUESTS');
    expect(base).not.toHaveBeenCalled();
  });

  it('CA-52.2: la lista del panel de pedidos queda por debajo del máximo', async () => {
    espiarBase();
    const r = await enviar(
      'query PedidosPanel { pedidos(limit: 100) { id cliente estado total creadoEn mesa { numero } } }',
      sesionDe(1, 'valentina', 'admin')
    );
    expect(r.body.errors).toBeUndefined();
  });
});

describe('Falla 29 - Batching', () => {
  it('CA-53.1: un arreglo de operaciones responde 400 y no ejecuta ninguna', async () => {
    const listar = vi.spyOn(catalogo, 'listar').mockResolvedValue([]);
    const r = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send([{ query: 'query A { productos { id } }' }, { query: 'query B { productos { id } }' }]);

    expect(r.status).toBe(400);
    expect(listar).not.toHaveBeenCalled();
  });
});
