import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { inicializarBase } from '../../src/inicializar';
import { crearBaseEnMemoria, type BaseEnMemoria } from '../graphql/helpers/base-memoria';

let base: BaseEnMemoria;

beforeAll(async () => {
  base = await crearBaseEnMemoria();
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  base.conectar();
  await base.vaciar();
});

const hashDe = async (username: string) =>
  (await base.pg.query<{ password: string }>('SELECT password FROM usuarios WHERE username = $1', [username])).rows[0].password;

describe('inicializarBase() y las contraseñas (CA-72)', () => {
  it('CA-72.1: un reinicio no pisa una contraseña cambiada', async () => {
    await inicializarBase();
    const nueva = await bcrypt.hash('tostado-medio-2026', 4);
    await base.pg.query("UPDATE usuarios SET password = $1 WHERE username = 'valentina'", [nueva]);

    await inicializarBase();

    expect(await hashDe('valentina')).toBe(nueva);
  });

  it('CA-72.2: una contraseña en texto plano se reemplaza por un hash', async () => {
    await base.pg.query("INSERT INTO usuarios (username, password, rol, nombre) VALUES ('mozo', 'mozo123', 'mozo', 'Mozo')");

    await inicializarBase();

    const hash = await hashDe('mozo');
    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(await bcrypt.compare('mozo123', hash)).toBe(true);
  });
});
