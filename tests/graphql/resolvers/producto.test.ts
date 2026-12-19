import { describe, expect, it } from 'vitest';

import { codigo, contextoDe, ejecutar } from '../helpers/operacion';
import { usarBase } from './comun';

usarBase();

const CAMPOS = 'id nombre tipo precio';
const PRODUCTOS = `query Productos($f: FiltroProductoInput) { productos(filtro: $f) { ${CAMPOS} variedad } }`;
const PRODUCTO = `query Producto($id: ID!) { producto(id: $id) { ${CAMPOS} } }`;
const CREAR = `mutation Crear($input: ProductoInput!) { crearProducto(input: $input) { ${CAMPOS} } }`;
const EDITAR = `mutation Editar($id: ID!, $input: ProductoInput!) { editarProducto(id: $id, input: $input) { ${CAMPOS} } }`;
const ELIMINAR = 'mutation Eliminar($id: ID!) { eliminarProducto(id: $id) }';

const expreso = {
  nombre: 'Expreso doble de prueba',
  tipo: 'ESPRESSO',
  variedad: 'Brasil',
  tamano: 'Pocillo',
  gramos: 14,
  precioBase: 2500,
  precioPorGramo: 140,
  descripcion: 'Doble carga.',
};

describe('Query.productos y Query.producto (públicas)', () => {
  it('anónimo lista el catálogo', async () => {
    const r = await ejecutar(PRODUCTOS);
    expect(r.errors).toBeUndefined();
    expect((r.data?.productos as unknown[]).length).toBeGreaterThan(0);
  });

  it('el filtro por origen devuelve solo ese origen', async () => {
    const r = await ejecutar(PRODUCTOS, { f: { origen: 'Colombia' } });
    const lista = r.data?.productos as { variedad: string }[];
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((p) => p.variedad === 'Colombia')).toBe(true);
  });

  it('producto por id existente y no existente (null)', async () => {
    expect((await ejecutar(PRODUCTO, { id: '1' })).data?.producto).toMatchObject({ id: '1' });
    expect((await ejecutar(PRODUCTO, { id: '9999' })).data?.producto).toBeNull();
  });
});

describe('Mutation.crearProducto', () => {
  it('admin crea y el precio lo calcula el dominio (2500 + 14 × 140)', async () => {
    const r = await ejecutar(CREAR, { input: expreso }, contextoDe('admin'));
    expect(r.errors).toBeUndefined();
    expect(r.data?.crearProducto).toMatchObject({ nombre: expreso.nombre, precio: 2500 + 14 * 140 });
  });

  it.each([
    ['anonimo', 'UNAUTHENTICATED'],
    ['cliente', 'FORBIDDEN'],
    ['barista', 'FORBIDDEN'],
  ] as const)('%s → %s', async (quien, esperado) => {
    expect(codigo(await ejecutar(CREAR, { input: expreso }, contextoDe(quien)))).toBe(esperado);
  });

  it('precio negativo → BAD_USER_INPUT', async () => {
    const r = await ejecutar(CREAR, { input: { ...expreso, precioBase: -1 } }, contextoDe('admin'));
    expect(codigo(r)).toBe('BAD_USER_INPUT');
  });
});

describe('Mutation.editarProducto y eliminarProducto', () => {
  it('admin edita un producto existente', async () => {
    const r = await ejecutar(EDITAR, { id: '1', input: expreso }, contextoDe('admin'));
    expect(r.data?.editarProducto).toMatchObject({ id: '1', nombre: expreso.nombre });
  });

  it('editar uno que no existe → NOT_FOUND', async () => {
    expect(codigo(await ejecutar(EDITAR, { id: '9999', input: expreso }, contextoDe('admin')))).toBe('NOT_FOUND');
  });

  it('admin elimina y el producto deja de aparecer', async () => {
    expect((await ejecutar(ELIMINAR, { id: '1' }, contextoDe('admin'))).data?.eliminarProducto).toBe(true);
    const ids = ((await ejecutar(PRODUCTOS)).data?.productos as { id: string }[]).map((p) => p.id);
    expect(ids).not.toContain('1');
  });

  it('eliminar uno que no existe → NOT_FOUND; un mozo → FORBIDDEN', async () => {
    expect(codigo(await ejecutar(ELIMINAR, { id: '9999' }, contextoDe('admin')))).toBe('NOT_FOUND');
    expect(codigo(await ejecutar(ELIMINAR, { id: '1' }, contextoDe('mozo')))).toBe('FORBIDDEN');
  });
});
