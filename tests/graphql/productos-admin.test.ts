import bcrypt from 'bcryptjs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import { sesiones } from '../../src/middleware/sesion';
import { crearBaseEnMemoria, sesionDe, sembrarUsuarios, type BaseEnMemoria } from './helpers/base-memoria';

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
  await sembrarUsuarios(base);
});
afterEach(() => {
  vi.restoreAllMocks();
  sesiones.clear();
});

const admin = () => sesionDe(1, 'valentina', 'admin');
const cliente = () => sesionDe(4, 'cliente', 'cliente');

function enviar(query: string, variables: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').set(headers).send({ query, variables });
}

const CAMPOS = 'id nombre tipo variedad tamano gramos precioBase precioPorGramo precio descripcion';
const CREAR = `mutation CrearProducto($input: ProductoInput!) { crearProducto(input: $input) { ${CAMPOS} } }`;
const EDITAR = `mutation EditarProducto($id: ID!, $input: ProductoInput!) { editarProducto(id: $id, input: $input) { ${CAMPOS} } }`;
const ELIMINAR = 'mutation EliminarProducto($id: ID!) { eliminarProducto(id: $id) }';
const MENU = 'query Menu { productos { id nombre } }';

const expreso = {
  nombre: 'Expreso doble de Brasil',
  tipo: 'ESPRESSO',
  variedad: 'Brasil',
  tamano: 'Pocillo',
  gramos: 14,
  precioBase: 2500,
  precioPorGramo: 140,
  descripcion: 'Doble carga.',
};

async function cantidadProductos(): Promise<number> {
  const { rows } = await base.pg.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM productos');
  return rows[0].n;
}

describe('crearProducto (CA-60)', () => {
  it('CA-60.1: un admin crea un producto con el precio de calcularPrecio()', async () => {
    const r = await enviar(CREAR, { input: expreso }, admin());

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.crearProducto).toMatchObject({ ...expreso, precio: 14 * 140 + 2500 });

    const menu = await enviar(MENU);
    expect(menu.body.data.productos.map((p: { nombre: string }) => p.nombre)).toContain(expreso.nombre);
  });

  it('CA-60.2: anónimo → UNAUTHENTICATED y cliente → FORBIDDEN, sin crear nada', async () => {
    expect((await enviar(CREAR, { input: expreso })).body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    expect((await enviar(CREAR, { input: expreso }, cliente())).body.errors[0].extensions.code).toBe('FORBIDDEN');
    expect(await cantidadProductos()).toBe(0);
  });

  it.each([
    ['nombre vacío', { ...expreso, nombre: '  ' }, 'El nombre es obligatorio.'],
    ['precio negativo', { ...expreso, precioBase: -1 }, 'Los precios no pueden ser negativos.'],
    ['origen desconocido', { ...expreso, variedad: 'Marte' }, 'El origen debe ser Brasil, Colombia o Etiopía.'],
  ])('CA-60.3: %s → BAD_USER_INPUT', async (_caso, input, mensaje) => {
    const r = await enviar(CREAR, { input }, admin());

    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(r.body.errors[0].message).toBe(mensaje);
    expect(await cantidadProductos()).toBe(0);
  });

  it('CA-60.3: nombre repetido → BAD_USER_INPUT', async () => {
    await enviar(CREAR, { input: expreso }, admin());
    const r = await enviar(CREAR, { input: expreso }, admin());

    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(r.body.errors[0].message).toBe('Ya existe un producto con ese nombre.');
    expect(await cantidadProductos()).toBe(1);
  });
});

describe('editarProducto (CA-61) y eliminarProducto (CA-62)', () => {
  async function crearExpreso(): Promise<string> {
    return (await enviar(CREAR, { input: expreso }, admin())).body.data.crearProducto.id;
  }

  it('CA-61.1: edita los datos y recalcula el precio', async () => {
    const id = await crearExpreso();
    const r = await enviar(EDITAR, { id, input: { ...expreso, gramos: 18 } }, admin());

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.editarProducto).toMatchObject({ id, gramos: 18, precio: 18 * 140 + 2500 });
  });

  it('CA-61.2: un producto inexistente → NOT_FOUND', async () => {
    const r = await enviar(EDITAR, { id: '999', input: expreso }, admin());
    expect(r.body.errors[0].extensions.code).toBe('NOT_FOUND');
  });

  it('CA-61: un cliente no puede editar', async () => {
    const id = await crearExpreso();
    const r = await enviar(EDITAR, { id, input: { ...expreso, precioBase: 1 } }, cliente());
    expect(r.body.errors[0].extensions.code).toBe('FORBIDDEN');
  });

  it('CA-62.1: la baja lo saca del menú', async () => {
    const id = await crearExpreso();
    const r = await enviar(ELIMINAR, { id }, admin());

    expect(r.body.data.eliminarProducto).toBe(true);
    expect((await enviar(MENU)).body.data.productos).toEqual([]);
  });

  it('CA-62.2: un producto inexistente → NOT_FOUND', async () => {
    const r = await enviar(ELIMINAR, { id: '999' }, admin());
    expect(r.body.errors[0].extensions.code).toBe('NOT_FOUND');
  });
});

describe('cambiarContrasena (CA-63)', () => {
  const CAMBIAR = 'mutation CambiarContrasena($actual: String!, $nueva: String!) { cambiarContrasena(actual: $actual, nueva: $nueva) }';

  beforeEach(async () => {
    await base.pg.query('UPDATE usuarios SET password = $1 WHERE id = 1', [await bcrypt.hash('origen2024', 4)]);
  });

  async function hashActual(): Promise<string> {
    const { rows } = await base.pg.query<{ password: string }>('SELECT password FROM usuarios WHERE id = 1');
    return rows[0].password;
  }

  it('CA-63.1: con la contraseña actual correcta la cambia (y la guarda hasheada)', async () => {
    const r = await enviar(CAMBIAR, { actual: 'origen2024', nueva: 'tostado-medio-2026' }, admin());

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.cambiarContrasena).toBe(true);
    const hash = await hashActual();
    expect(hash).not.toContain('tostado');
    expect(await bcrypt.compare('tostado-medio-2026', hash)).toBe(true);
  });

  it.each([
    ['contraseña actual incorrecta', 'otra-cosa', 'tostado-medio-2026', 'La contraseña actual no es correcta.'],
    ['nueva demasiado corta', 'origen2024', 'corta', 'La contraseña nueva debe tener al menos 8 caracteres.'],
  ])('CA-63.2: %s → BAD_USER_INPUT y no cambia', async (_caso, actual, nueva, mensaje) => {
    const antes = await hashActual();
    const r = await enviar(CAMBIAR, { actual, nueva }, admin());

    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(r.body.errors[0].message).toBe(mensaje);
    expect(await hashActual()).toBe(antes);
  });

  it('CA-63.3: sin sesión → UNAUTHENTICATED', async () => {
    const r = await enviar(CAMBIAR, { actual: 'origen2024', nueva: 'tostado-medio-2026' });
    expect(r.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
  });
});
