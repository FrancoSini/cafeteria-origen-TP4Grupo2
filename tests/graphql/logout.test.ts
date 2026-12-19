
import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import { sesiones } from '../../src/middleware/sesion';

describe('Mutation.logout - Cierre de sesión GraphQL', () => {
  afterEach(() => {
    sesiones.clear();
  });

  it('debe invalidar la sesión y eliminar las cookies', async () => {
    const sid = 'sesion-prueba-graphql';
    const csrfToken = 'token-prueba';

    sesiones.set(sid, {
      usuario: {
        id: 1,
        username: 'mateo',
        nombre: 'Mateo',
        rol: 'admin',
      },
      creadaEn: Date.now(),
      expiraEn: Date.now() + 60_000,
      csrfToken,
    });

    const respuesta = await request(app)
      .post('/graphql')
      .set('Cookie', [
        `sid=${sid}`,
        `csrf=${csrfToken}`,
      ])
      .set('x-csrf-token', csrfToken)
      .send({
        query: `
          mutation {
            logout
          }
        `,
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.errors).toBeUndefined();
    expect(respuesta.body.data.logout).toBe(true);

    // La sesión debe eliminarse del servidor.
    expect(sesiones.has(sid)).toBe(false);

    // También deben eliminarse las cookies del navegador.
    const cookies = respuesta.headers['set-cookie'];

    expect(cookies).toBeDefined();

    const cookiesRespuesta = Array.isArray(cookies)
      ? cookies
      : [cookies];

    expect(
      cookiesRespuesta.some((cookie: string) =>
        /^sid=;/.test(cookie) &&
        /Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(cookie)
      )
    ).toBe(true);

    expect(
      cookiesRespuesta.some((cookie: string) =>
        /^csrf=;/.test(cookie) &&
        /Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(cookie)
      )
    ).toBe(true);
  });

  it('debe devolver null en Query.yo despues del logout', async () => {
    const sid = 'sesion-logout-yo';
    const csrfToken = 'token-prueba';

    sesiones.set(sid, {
      usuario: {
        id: 1,
        username: 'mateo',
        nombre: 'Mateo',
        rol: 'admin',
      },
      creadaEn: Date.now(),
      expiraEn: Date.now() + 60_000,
      csrfToken,
    });

    // 1. Verificamos que la sesión esté activa.
    const antes = await request(app)
      .post('/graphql')
      .set('Cookie', [
        `sid=${sid}`,
        `csrf=${csrfToken}`,
      ])
      .set('x-csrf-token', csrfToken)
      .send({
        query: '{ yo { id usuario rol } }',
      });

    expect(antes.status).toBe(200);
    expect(antes.body.errors).toBeUndefined();
    expect(antes.body.data.yo.usuario).toBe('mateo');

    // 2. Cerramos la sesión mediante GraphQL.
    const logout = await request(app)
      .post('/graphql')
      .set('Cookie', [
        `sid=${sid}`,
        `csrf=${csrfToken}`,
      ])
      .set('x-csrf-token', csrfToken)
      .send({
        query: 'mutation { logout }',
      });

    expect(logout.status).toBe(200);
    expect(logout.body.errors).toBeUndefined();
    expect(logout.body.data.logout).toBe(true);

    // 3. Intentamos utilizar la cookie anterior.
    const despues = await request(app)
      .post('/graphql')
      .set('Cookie', `sid=${sid}`)
      .send({
        query: '{ yo { id usuario rol } }',
      });

    expect(despues.status).toBe(200);
    expect(despues.body.errors).toBeUndefined();
    expect(despues.body.data.yo).toBeNull();

    // Confirmamos que la sesión fue eliminada.
    expect(sesiones.has(sid)).toBe(false);
  });
});
