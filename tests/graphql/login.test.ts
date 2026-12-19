
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as usuarios from '../../src/services/usuarios.service';
import { sesiones } from '../../src/middleware/sesion';

describe('Mutation.login - Autenticación GraphQL', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    sesiones.clear();
  });

  it('autentica usando el servicio del TP4 y crea una sesión sid', async () => {
    const autenticar = vi.spyOn(usuarios, 'autenticar').mockResolvedValue({
        id: 1,
        username: 'mateo',
        nombre: 'Mateo',
        rol: 'admin',
        password: 'hash-de-prueba',
        creado_en: new Date(),
        });

    const respuesta = await request(app)
      .post('/graphql')
      .send({
        query: `
          mutation {
            login(usuario: "mateo", contrasena: "clave-prueba") {
              id
              usuario
              rol
            }
          }
        `,
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.errors).toBeUndefined();
    expect(autenticar).toHaveBeenCalledWith('mateo', 'clave-prueba');

    expect(respuesta.body.data.login).toEqual({
      id: '1',
      usuario: 'mateo',
      rol: 'ADMIN',
    });

    const cookies = respuesta.headers['set-cookie'];

        expect(Array.isArray(cookies)).toBe(true);

        if (!Array.isArray(cookies)) {
        throw new Error('Se esperaba un arreglo de cookies Set-Cookie');
        }

        const sidCookie = cookies.find((cookie: string) =>
        cookie.startsWith('sid=')
        );

        expect(sidCookie).toBeDefined();

        if (!sidCookie) {
        throw new Error('No se generó la cookie sid');
}

    expect(sidCookie).toBeDefined();

    const sid = sidCookie.split(';')[0].split('=')[1];

    expect(sesiones.has(sid)).toBe(true);
  });
});
