import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';

import { sesiones } from '../../../src/middleware/sesion';
import { codigo, contextoDe, ejecutar } from '../helpers/operacion';
import { usarBase } from './comun';

const { base } = usarBase();

const YO = 'query Yo { yo { id usuario rol } }';
const USUARIOS = 'query Usuarios { usuarios { id usuario rol } }';
const LOGIN = 'mutation Login($u: String!, $c: String!) { login(usuario: $u, contrasena: $c) { id usuario rol } }';
const LOGOUT = 'mutation Logout { logout }';
const CAMBIAR_ROL = 'mutation CambiarRol($id: ID!, $rol: Rol!) { cambiarRol(usuarioId: $id, rol: $rol) { id rol } }';
const CONTRASENA = 'mutation Contrasena($a: String!, $n: String!) { cambiarContrasena(actual: $a, nueva: $n) }';

describe('Query.yo', () => {
  it('anónimo → null', async () => {
    expect((await ejecutar(YO)).data?.yo).toBeNull();
  });

  it('con sesión → el usuario del contexto, con el rol en mayúsculas', async () => {
    const r = await ejecutar(YO, {}, contextoDe('barista'));
    expect(r.data?.yo).toEqual({ id: '2', usuario: 'barista', rol: 'BARISTA' });
  });
});

describe('Query.usuarios', () => {
  it('admin → lista los 4 usuarios', async () => {
    const r = await ejecutar(USUARIOS, {}, contextoDe('admin'));
    expect(r.errors).toBeUndefined();
    expect(r.data?.usuarios).toHaveLength(4);
  });

  it.each([
    ['anonimo', 'UNAUTHENTICATED'],
    ['cliente', 'FORBIDDEN'],
    ['barista', 'FORBIDDEN'],
  ] as const)('%s → %s', async (quien, esperado) => {
    expect(codigo(await ejecutar(USUARIOS, {}, contextoDe(quien)))).toBe(esperado);
  });
});

describe('Mutation.login', () => {
  it('credenciales correctas → devuelve el usuario y crea la cookie de sesión', async () => {
    await base().pg.query('UPDATE usuarios SET password = $1 WHERE id = 4', [await bcrypt.hash('cafe-2026', 4)]);
    const contexto = contextoDe('anonimo');

    const r = await ejecutar(LOGIN, { u: 'cliente', c: 'cafe-2026' }, contexto);

    expect(r.data?.login).toEqual({ id: '4', usuario: 'cliente', rol: 'CLIENTE' });
    expect(contexto.res.cookie).toHaveBeenCalledWith('sid', expect.any(String), expect.objectContaining({ httpOnly: true }));
  });

  it('contraseña incorrecta → UNAUTHENTICATED con mensaje genérico', async () => {
    const r = await ejecutar(LOGIN, { u: 'cliente', c: 'otra' });
    expect(codigo(r)).toBe('UNAUTHENTICATED');
    expect(r.errors?.[0].message).toBe('Credenciales inválidas.');
  });

  it('usuario vacío → BAD_USER_INPUT', async () => {
    expect(codigo(await ejecutar(LOGIN, { u: '  ', c: 'x' }))).toBe('BAD_USER_INPUT');
  });
});

describe('Mutation.logout', () => {
  it('borra la sesión del servidor y las dos cookies', async () => {
    sesiones.set('sid-1', {
      usuario: { id: 4, username: 'cliente', nombre: 'Cliente', rol: 'cliente' },
      creadaEn: Date.now(),
      expiraEn: Date.now() + 60_000,
      csrfToken: 'c',
    });
    const contexto = contextoDe('cliente', 'sid=sid-1');

    const r = await ejecutar(LOGOUT, {}, contexto);

    expect(r.data?.logout).toBe(true);
    expect(sesiones.has('sid-1')).toBe(false);
    expect(contexto.res.clearCookie).toHaveBeenCalledWith('sid', { path: '/' });
    expect(contexto.res.clearCookie).toHaveBeenCalledWith('csrf', { path: '/' });
  });
});

describe('Mutation.cambiarRol', () => {
  it('admin cambia el rol de otro usuario', async () => {
    const r = await ejecutar(CAMBIAR_ROL, { id: '3', rol: 'BARISTA' }, contextoDe('admin'));
    expect(r.data?.cambiarRol).toEqual({ id: '3', rol: 'BARISTA' });
  });

  it('nadie se cambia su propio rol (falla 19) → FORBIDDEN', async () => {
    expect(codigo(await ejecutar(CAMBIAR_ROL, { id: '1', rol: 'CLIENTE' }, contextoDe('admin')))).toBe('FORBIDDEN');
  });

  it('usuario inexistente → NOT_FOUND', async () => {
    expect(codigo(await ejecutar(CAMBIAR_ROL, { id: '99', rol: 'MOZO' }, contextoDe('admin')))).toBe('NOT_FOUND');
  });

  it('un cliente no puede darse el rol de admin → FORBIDDEN', async () => {
    expect(codigo(await ejecutar(CAMBIAR_ROL, { id: '4', rol: 'ADMIN' }, contextoDe('cliente')))).toBe('FORBIDDEN');
  });
});

describe('Mutation.cambiarContrasena', () => {
  it('con la actual correcta → true', async () => {
    await base().pg.query('UPDATE usuarios SET password = $1 WHERE id = 4', [await bcrypt.hash('cafe-2026', 4)]);
    const r = await ejecutar(CONTRASENA, { a: 'cafe-2026', n: 'tostado-medio' }, contextoDe('cliente'));
    expect(r.data?.cambiarContrasena).toBe(true);
  });

  it('nueva de menos de 8 caracteres → BAD_USER_INPUT', async () => {
    expect(codigo(await ejecutar(CONTRASENA, { a: 'x', n: 'corta' }, contextoDe('cliente')))).toBe('BAD_USER_INPUT');
  });

  it('anónimo → UNAUTHENTICATED', async () => {
    expect(codigo(await ejecutar(CONTRASENA, { a: 'x', n: 'larga-larga' }))).toBe('UNAUTHENTICATED');
  });
});
