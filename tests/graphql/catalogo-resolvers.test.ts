
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as catalogo from '../../src/services/catalogo.service';

describe('Query.productos - Catálogo GraphQL', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('devuelve los productos del catálogo con su precio calculado', async () => {
    const listar = vi.spyOn(catalogo, 'listar').mockResolvedValue([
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
            productos {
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

    expect(listar).toHaveBeenCalled();

    expect(respuesta.body.data.productos).toEqual([
      {
        id: '1',
        nombre: 'Espresso Brasil',
        tipo: 'ESPRESSO',
        variedad: 'Brasil',
        precio: 5020,
      },
    ]);
  });
});
