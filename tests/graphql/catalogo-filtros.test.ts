/** Catálogo con filtros y precio del dominio (CA-102 y CA-103), con executeOperation. */
import { describe, expect, it } from 'vitest';

import { contextoDe, ejecutar } from './helpers/operacion';
import { usarBase } from './resolvers/comun';

usarBase();

const MENU = `query Menu($f: FiltroProductoInput) { productos(filtro: $f) { id nombre tipo variedad precio } }`;
const PRODUCTO = 'query Producto($id: ID!) { producto(id: $id) { nombre precio } }';
const ELIMINAR = 'mutation Eliminar($id: ID!) { eliminarProducto(id: $id) }';

interface Fila { id: string; nombre: string; tipo: string; variedad: string | null; precio: number }

async function menu(f: Record<string, unknown> = {}): Promise<Fila[]> {
  const r = await ejecutar(MENU, { f });
  expect(r.errors).toBeUndefined();
  return r.data?.productos as Fila[];
}

describe('CA-102 · Filtros del menú', () => {
  it('CA-102.1: por tipo devuelve solo ese tipo', async () => {
    const lista = await menu({ tipo: 'PASTELERIA' });
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((p) => p.tipo === 'PASTELERIA')).toBe(true);
  });

  it('CA-102.2: por origen devuelve solo ese origen', async () => {
    const lista = await menu({ origen: 'Etiopía' });
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((p) => p.variedad === 'Etiopía')).toBe(true);
  });

  it('CA-102.3: por texto, sin distinguir mayúsculas', async () => {
    const nombres = (await menu({ texto: 'mediano colombia' })).map((p) => p.nombre);
    expect(nombres).toContain('Espresso Mediano Colombia');
  });

  it('CA-102.4: los filtros se combinan', async () => {
    const lista = await menu({ tipo: 'ESPRESSO', origen: 'Brasil', precioMaximo: 6000 });
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((p) => p.tipo === 'ESPRESSO' && p.variedad === 'Brasil' && p.precio <= 6000)).toBe(true);
    expect(lista.length).toBeLessThan((await menu({ tipo: 'ESPRESSO' })).length);
  });

  it("CA-102.5: un texto sin coincidencias (' OR 1=1 --) devuelve una lista vacía", async () => {
    expect(await menu({ texto: "' OR 1=1 --" })).toEqual([]);
  });

  it('CA-102.6: un producto dado de baja no aparece', async () => {
    await ejecutar(ELIMINAR, { id: '1' }, contextoDe('admin'));
    expect((await menu()).map((p) => p.id)).not.toContain('1');
  });
});

describe('CA-103 · Precio del dominio y producto por id', () => {
  it('CA-103.1: el Espresso Mediano Colombia vale 7360', async () => {
    const [expreso] = await menu({ texto: 'Espresso Mediano Colombia' });
    expect(expreso.precio).toBe(7360);
    const r = await ejecutar(PRODUCTO, { id: expreso.id });
    expect(r.data?.producto).toEqual({ nombre: 'Espresso Mediano Colombia', precio: 7360 });
  });

  it('CA-103.2: un id inexistente devuelve null sin error', async () => {
    const r = await ejecutar(PRODUCTO, { id: '9999' });
    expect(r.errors).toBeUndefined();
    expect(r.data?.producto).toBeNull();
  });
});
