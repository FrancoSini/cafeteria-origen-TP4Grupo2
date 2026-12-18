import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as usuarios from '../../src/services/usuarios.service';
import { sesiones } from '../../src/middleware/sesion';

const SID = 'sesion-csrf-graphql';
const TOKEN = 'token-csrf-graphql';

describe('Falla 8 - CSRF en POST /graphql', () => {
  beforeEach(() => {
    sesiones.set(SID, {
      usuario: { id: 7, username: 'barista', nombre: 'Barista', rol: 'barista' },
      creadaEn: Date.now(),
      expiraEn: Date.now() + 60_000,
      csrfToken: TOKEN,
    });
  });

  afterEach(() => {
    sesiones.clear();
    vi.restoreAllMocks();
  });

  it('CA-22.1: csrfPrevention bloquea un POST text/plain sin ejecutar resolvers', async () => {
    const autenticar = vi.spyOn(usuarios, 'autenticar');

    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'text/plain')
      .send(
        JSON.stringify({
          query:
            'mutation Login { login(usuario: "admin", contrasena: "x") { id } }',
        })
      );

    expect(respuesta.status).toBe(400);
    expect(autenticar).not.toHaveBeenCalled();
  });

  it('CA-22.2: con sesión y sin x-csrf-token responde 403 con formato GraphQL', async () => {
    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .set('Cookie', [`sid=${SID}`, `csrf=${TOKEN}`])
      .send({ query: 'mutation Logout { logout }' });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error).toBeUndefined();
    expect(respuesta.body.errors[0].extensions.code).toBe('FORBIDDEN');
    expect(typeof respuesta.body.errors[0].message).toBe('string');
    // El logout no se ejecutó: la sesión sigue viva.
    expect(sesiones.has(SID)).toBe(true);
  });

  it('CA-22.3: con sesión y token CSRF válido la operación se ejecuta', async () => {
    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .set('Cookie', [`sid=${SID}`, `csrf=${TOKEN}`])
      .set('x-csrf-token', TOKEN)
      .send({ query: 'query Yo { yo { usuario rol } }' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data.yo).toEqual({ usuario: 'barista', rol: 'BARISTA' });
  });
});
