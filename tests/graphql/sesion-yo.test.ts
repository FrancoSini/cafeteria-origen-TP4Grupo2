
import { describe, it, expect } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import { sesiones } from '../../src/middleware/sesion';

describe('CA - Query.yo con sesión existente', () => {
  it('devuelve el usuario autenticado usando la cookie sid del TP4', async () => {
    const sid = 'sesion-prueba-graphql';

    sesiones.set(sid, {
      usuario: {
        id: 1,
        username: 'mateo',
        nombre: 'Mateo',
        rol: 'ADMIN',
      },
      creadaEn: Date.now(),
      expiraEn: Date.now() + 60_000,
      csrfToken: 'csrf-prueba',
    });

    try {
      const respuesta = await request(app)
        .post('/graphql')
        .set('Cookie', [`sid=${sid}`, 'csrf=csrf-prueba'])
        .set('x-csrf-token', 'csrf-prueba')
        .send({
          query: `
            query {
              yo {
                id
                usuario
                rol
              }
            }
          `,
        });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.errors).toBeUndefined();

      expect(respuesta.body.data.yo).toEqual({
        id: '1',
        usuario: 'mateo',
        rol: 'ADMIN',
      });
    } finally {
      sesiones.delete(sid);
    }
  });
});
