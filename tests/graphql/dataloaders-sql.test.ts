
import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('../../src/db', () => ({
  query: vi.fn(),
}));

vi.mock('../../src/catalogo', () => ({
  calcularPrecio: vi.fn(() => 1500),
}));

import * as db from '../../src/db';
import { calcularPrecio } from '../../src/catalogo';
import { buscarProductosPorIds } from '../../src/graphql/dataloaders';

describe('DataLoader GraphQL - consulta SQL agrupada', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('consulta varios productos con SQL parametrizado', async () => {
    const consulta = vi.mocked(db.query);

    consulta.mockResolvedValueOnce({
      command: 'SELECT',
      rowCount: 2,
      oid: 0,
      fields: [],
      rows: [
        { id: 2, nombre: 'Café filtrado' },
        { id: 1, nombre: 'Café expreso' },
      ],
    });

    const productos = await buscarProductosPorIds([1, 2]);

    expect(consulta).toHaveBeenCalledTimes(1);

    expect(consulta).toHaveBeenCalledWith(
      'SELECT * FROM productos WHERE id = ANY($1::int[])',
      [[1, 2]]
    );

    expect(productos).toHaveLength(2);
    expect(productos[0].precio).toBe(1500);
    expect(productos[1].precio).toBe(1500);
    expect(calcularPrecio).toHaveBeenCalledTimes(2);
  });

  it('no ejecuta consultas si no hay identificadores', async () => {
    const consulta = vi.mocked(db.query);

    const productos = await buscarProductosPorIds([]);

    expect(productos).toEqual([]);
    expect(consulta).not.toHaveBeenCalled();
  });
});
