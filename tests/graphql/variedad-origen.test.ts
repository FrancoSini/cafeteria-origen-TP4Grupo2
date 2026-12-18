/** Producto.origen: nombre y descripción del origen (CA-110). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { NOTAS_ORIGEN } from '../../src/catalogo';
import { ejecutar } from './helpers/operacion';
import { usarBase } from './resolvers/comun';

usarBase();

const MENU = 'query Menu($f: FiltroProductoInput) { productos(filtro: $f) { id nombre origen { nombre descripcion } } }';

interface Fila { id: string; nombre: string; origen: { nombre: string; descripcion: string } | null }

async function menu(f: Record<string, unknown>): Promise<Fila[]> {
  const r = await ejecutar(MENU, { f });
  expect(r.errors, JSON.stringify(r.errors)).toBeUndefined();
  return r.data?.productos as Fila[];
}

describe('CA-110 · Producto.origen', () => {
  it('CA-110.1: el Espresso Mediano Colombia trae nombre y descripción del origen', async () => {
    const [expreso] = await menu({ texto: 'Espresso Mediano Colombia' });
    expect(expreso.origen).toEqual({ nombre: 'Colombia', descripcion: NOTAS_ORIGEN.Colombia });
  });

  it('CA-110.2: la pastelería no tiene origen (null)', async () => {
    const pasteleria = await menu({ tipo: 'PASTELERIA' });
    expect(pasteleria.length).toBeGreaterThan(0);
    expect(pasteleria.every((p) => p.origen === null)).toBe(true);
  });

  it('CA-110.3: en la lista filtrada por origen, todos tienen ese origen', async () => {
    const lista = await menu({ origen: 'Etiopía' });
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((p) => p.origen?.nombre === 'Etiopía')).toBe(true);
  });

  it('CA-110.4: el menú pide origen { descripcion } y no usa innerHTML', () => {
    const app = readFileSync(join(__dirname, '../../src/public/js/app.js'), 'utf8');
    expect(app).toMatch(/query Productos[^`]*origen\s*\{\s*descripcion\s*\}/);
    expect(app).not.toMatch(/innerHTML/);
  });
});
