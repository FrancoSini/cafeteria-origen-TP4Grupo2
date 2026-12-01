
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as usuarios from '../../src/services/usuarios.service';
import { reiniciarLimiteLoginParaTests } from '../../src/graphql/limite-login';

describe('CA-16.4 - Límite compartido entre REST y GraphQL', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    reiniciarLimiteLoginParaTests();
  });

  it('debe bloquear GraphQL al alcanzar cinco fallos combinados con REST', async () => {
    const autenticar = vi
      .spyOn(usuarios, 'autenticar')
      .mockResolvedValue(null);

    // Tres intentos fallidos por REST.
    for (let intento = 0; intento < 3; intento++) {
      const respuesta = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'usuario_inexistente',
          password: 'incorrecta',
        });

      expect(respuesta.status).toBe(401);
    }

    const query = `
      mutation {
        login(
          usuario: "usuario_inexistente",
          contrasena: "incorrecta"
        ) {
          id
        }
      }
    `;

    // Otros dos intentos fallidos por GraphQL.
    for (let intento = 0; intento < 2; intento++) {
      const respuesta = await request(app)
        .post('/graphql')
        .send({ query });

      expect(respuesta.body.errors?.[0]?.extensions?.code)
        .toBe('UNAUTHENTICATED');
    }

    // El sexto intento combinado debe ser rechazado.
    const bloqueado = await request(app)
      .post('/graphql')
      .send({ query });

    expect(bloqueado.body.errors?.[0]?.extensions?.code)
      .toBe('TOO_MANY_REQUESTS');

    // La autenticación solo debería ejecutarse cinco veces.
    expect(autenticar).toHaveBeenCalledTimes(5);
  });
});
