
import { describe, expect, it, vi } from 'vitest';

import { crearDataLoaders } from '../../src/graphql/dataloaders';

type ProductoPrueba = {
  id: number;
  nombre: string;
};

describe('DataLoader GraphQL - CA-12, CA-13 y CA-14', () => {
  const productos: ProductoPrueba[] = [
    { id: 1, nombre: 'Café expreso' },
    { id: 2, nombre: 'Café filtrado' },
  ];

  it('agrupa búsquedas y evita consultar dos veces el mismo ID', async () => {
    const buscarProductos = vi.fn(async (ids: readonly number[]) =>
      productos.filter((producto) => ids.includes(producto.id))
    );

    const loaders = crearDataLoaders(buscarProductos);

    const resultados = await Promise.all([
      loaders.productoPorId.load(1),
      loaders.productoPorId.load(2),
      loaders.productoPorId.load(1),
    ]);

    expect(resultados.map((producto) => producto?.id)).toEqual([1, 2, 1]);

    expect(buscarProductos).toHaveBeenCalledTimes(1);
    expect(buscarProductos).toHaveBeenCalledWith([1, 2]);
  });

  it('respeta el orden de los IDs y devuelve null para los inexistentes', async () => {
    const buscarProductos = vi.fn(async (_ids: readonly number[]) => [
      productos[1],
      productos[0],
    ]);

    const loaders = crearDataLoaders(buscarProductos);

    const resultados = await loaders.productoPorId.loadMany([1, 99, 2]);

    expect(
      resultados.map((producto) =>
        producto instanceof Error ? 'ERROR' : (producto?.id ?? null)
      )
    ).toEqual([1, null, 2]);
  });

  it('no comparte caché entre instancias de DataLoader', async () => {
    const buscarProductos = vi.fn(async (ids: readonly number[]) =>
      productos.filter((producto) => ids.includes(producto.id))
    );

    const solicitudA = crearDataLoaders(buscarProductos);
    const solicitudB = crearDataLoaders(buscarProductos);

    await solicitudA.productoPorId.load(1);
    await solicitudA.productoPorId.load(1);
    await solicitudB.productoPorId.load(1);

    expect(buscarProductos).toHaveBeenCalledTimes(2);
  });
});
