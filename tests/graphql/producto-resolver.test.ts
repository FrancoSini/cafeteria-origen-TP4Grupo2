
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as dataloaders from '../../src/graphql/dataloaders';

describe('Query.producto - Catálogo GraphQL', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('devuelve un producto por su ID con el precio calculado', async () => {
    const buscarProductos = vi
      .spyOn(dataloaders, 'buscarProductosPorIds')
      .mockResolvedValue([
        {
          id: 1,
          nombre: 'Espresso Brasil',
          tipo: 'espresso',
          variedad: 'Brasil',
          tamano: 'Pocillo',
          gramos: 18,
          precio_base: 2500,
          precio_por_gramo: 140,
          descripcion: 'Café de Brasil',
          activo: true,
          precio: 5020,
        },
      ]);

    const respuesta = await request(app)
      .post('/graphql')
      .send({
        query: `
          query {
            producto(id: "1") {
              id
              nombre
              tipo
              variedad
              precio
            }
          }
        `,
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.errors).toBeUndefined();

    expect(buscarProductos).toHaveBeenCalledWith([1]);

    expect(respuesta.body.data.producto).toEqual({
      id: '1',
      nombre: 'Espresso Brasil',
      tipo: 'ESPRESSO',
      variedad: 'Brasil',
      precio: 5020,
    });
  });

  it('devuelve null cuando el ID no existe', async () => {
    vi.spyOn(dataloaders, 'buscarProductosPorIds')
      .mockResolvedValue([]);

    const respuesta = await request(app)
      .post('/graphql')
      .send({
        query: `
          query {
            producto(id: "999") {
              id
              nombre
            }
          }
        `,
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.errors).toBeUndefined();
    expect(respuesta.body.data.producto).toBeNull();
  });
});
