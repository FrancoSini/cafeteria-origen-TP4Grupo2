import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import config from '../../src/config';
import { sesiones } from '../../src/middleware/sesion';
import { sesionDe } from './helpers/base-memoria';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]).toString('base64');
const original = config.uploadsDir;
let carpeta: string;

beforeEach(() => {
  carpeta = mkdtempSync(join(tmpdir(), 'origen-uploads-'));
  config.uploadsDir = carpeta;
});
afterEach(() => {
  sesiones.clear();
  rmSync(carpeta, { recursive: true, force: true });
});
afterAll(() => {
  config.uploadsDir = original;
});

function subir(cuerpo: Record<string, unknown>, headers: Record<string, string> = {}) {
  return request(app).post('/api/admin/imagenes').set('Content-Type', 'application/json').set(headers).send(cuerpo);
}

describe('POST /api/admin/imagenes (CA-64)', () => {
  it('CA-64.1: un admin sube un PNG real y recibe una URL con nombre aleatorio', async () => {
    const r = await subir({ nombre: '../../logo.png', contenidoBase64: PNG }, sesionDe(1, 'valentina', 'admin'));

    expect(r.status).toBe(201);
    expect(r.body.url).toMatch(/^\/uploads\/[0-9a-f]{32}\.png$/);
    expect(readdirSync(carpeta)).toHaveLength(1);
  });

  it('CA-64.2: sin sesión → 401 y con rol cliente → 403', async () => {
    expect((await subir({ nombre: 'logo.png', contenidoBase64: PNG })).status).toBe(401);
    expect((await subir({ nombre: 'logo.png', contenidoBase64: PNG }, sesionDe(4, 'cliente', 'cliente'))).status).toBe(403);
    expect(readdirSync(carpeta)).toHaveLength(0);
  });

  it('CA-64.3: un archivo que dice ser PNG pero no lo es → 400 y no se guarda', async () => {
    const falso = Buffer.from('<script>alert(1)</script>').toString('base64');
    const r = await subir({ nombre: 'logo.png', contenidoBase64: falso }, sesionDe(1, 'valentina', 'admin'));

    expect(r.status).toBe(400);
    expect(readdirSync(carpeta)).toHaveLength(0);
  });
});
