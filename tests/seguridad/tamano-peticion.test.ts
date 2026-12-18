/** Falla 32: el límite de 64 KB no rompe las pantallas reales ni la subida de imágenes (CA-101). */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import app from '../../src/app';
import config from '../../src/config';
import { sesiones } from '../../src/middleware/sesion';
import {
  crearBaseEnMemoria,
  sembrarCatalogo,
  sembrarUsuarios,
  sesionDe,
  type BaseEnMemoria,
} from '../graphql/helpers/base-memoria';

let base: BaseEnMemoria;
const uploadsOriginal = config.uploadsDir;
let carpeta: string;

beforeAll(async () => {
  base = await crearBaseEnMemoria();
});
afterAll(async () => {
  config.uploadsDir = uploadsOriginal;
  await base.cerrar();
});
beforeEach(async () => {
  base.conectar();
  await base.vaciar();
  await sembrarUsuarios(base);
  await sembrarCatalogo(base);
  carpeta = mkdtempSync(join(tmpdir(), 'origen-uploads-'));
  config.uploadsDir = carpeta;
});
afterEach(() => {
  sesiones.clear();
  rmSync(carpeta, { recursive: true, force: true });
});

// La misma operación que usa barra.html (dos alias, ítems y mesa).
const COLA_BARRA = `query ColaBarra {
  pendientes: pedidos(estado: PENDIENTE, limit: 100) { id cliente creadoEn mesa { numero } items { cantidad producto { nombre } } }
  enPreparacion: pedidos(estado: EN_PREPARACION, limit: 100) { id cliente creadoEn mesa { numero } items { cantidad producto { nombre } } }
}`;

describe('Falla 32 · Las operaciones reales entran en el límite (CA-101)', () => {
  it('CA-101.2: la cola de la barra (menos de 2 KB) responde 200', async () => {
    expect(Buffer.byteLength(COLA_BARRA)).toBeLessThan(2048);
    const r = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .set(sesionDe(2, 'barista', 'barista'))
      .send({ query: COLA_BARRA });

    expect(r.status).toBe(200);
    expect(r.body.errors).toBeUndefined();
  });

  it('CA-101.3: una imagen de 1 MB se sube por /api/admin/imagenes (el límite de /graphql no aplica)', async () => {
    const firma = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const png = Buffer.concat([firma, Buffer.alloc(1024 * 1024)]).toString('base64');

    const r = await request(app)
      .post('/api/admin/imagenes')
      .set('Content-Type', 'application/json')
      .set(sesionDe(1, 'valentina', 'admin'))
      .send({ nombre: 'grande.png', contenidoBase64: png });

    expect(r.status).toBe(201);
  });
});
