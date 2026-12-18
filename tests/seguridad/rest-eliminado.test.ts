import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';

import app from '../../src/app';
import { sesiones } from '../../src/middleware/sesion';
import { sesionDe } from '../graphql/helpers/base-memoria';

afterEach(() => sesiones.clear());

describe('Solo quedan dos rutas REST (CA-70)', () => {
  it('CA-70.1: GET /api/salud responde y POST /api/admin/imagenes existe', async () => {
    expect((await request(app).get('/api/salud')).status).toBe(200);
    expect((await request(app).post('/api/admin/imagenes').send({})).status).toBe(401);
  });

  it.each([
    ['post', '/api/auth/login'],
    ['get', '/api/auth/yo'],
    ['get', '/api/productos'],
    ['get', '/api/pedidos'],
    ['patch', '/api/pedidos/1/estado'],
    ['get', '/api/reportes/facturacion'],
    ['get', '/api/comentarios'],
    ['get', '/api/admin/usuarios'],
    ['post', '/api/admin/productos'],
    ['post', '/api/admin/probar-conexion'],
    ['post', '/api/admin/subir-archivo'],
    ['get', '/api/_diagnostico'],
  ] as const)('CA-70.2: %s %s ya no existe (404)', async (metodo, ruta) => {
    const r = await request(app)[metodo](ruta).set(sesionDe(1, 'valentina', 'admin')).send({});
    expect(r.status).toBe(404);
  });
});
