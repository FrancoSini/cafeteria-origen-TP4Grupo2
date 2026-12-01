
import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import { sesiones } from '../../src/middleware/sesion';

describe('Mutation.logout - Cierre de sesión GraphQL', () => {
  afterEach(() => {
    sesiones.clear();
  });

  it('debe invalidar una sesión existente mediante logout', async () => {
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

    // El cierre de sesión debe invalidarla en el servidor.
    expect(sesiones.has(sid)).toBe(false);
  });
});
