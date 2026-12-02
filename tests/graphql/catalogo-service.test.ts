import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/db', () => ({
  query: vi.fn(),
}));

vi.mock('../../src/catalogo', () => ({
  calcularPrecio: vi.fn((producto) =>
    Number(producto.precio_base) +
    Number(producto.gramos || 0) *
    Number(producto.precio_por_gramo)
  ),
}));

import * as db from '../../src/db';
import { listar } from '../../src/services/catalogo.service';

describe('Servicio de catálogo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filtra productos por precio máximo usando el precio final', async () => {
    vi.mocked(db.query).mockResolvedValueOnce({
      command: 'SELECT',
      rowCount: 2,
      oid: 0,
      fields: [],
      rows: [
        {
          id: 1,
          nombre: 'Espresso Pocillo Brasil',
          tipo: 'espresso',
          variedad: 'Brasil',
          tamano: 'Pocillo',
          gramos: 18,
          precio_base: 2500,
          precio_por_gramo: 140,
          descripcion: '',
          activo: true,
        },
        {
          id: 2,
          nombre: 'Muffin de chocolate',
          tipo: 'pasteleria',
          variedad: null,
          tamano: null,
          gramos: null,
          precio_base: 2500,
          precio_por_gramo: 0,
          descripcion: '',
          activo: true,
        },
      ],
    });

    const productos = await listar({ precioMaximo: 3000 });

    expect(productos).toHaveLength(1);
    expect(productos[0].nombre).toBe('Muffin de chocolate');
    expect(productos[0].precio).toBe(2500);
  });
});