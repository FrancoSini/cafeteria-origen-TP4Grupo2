import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as resenasService from '../../src/services/resenas.service';

describe('Reseñas: resenas y crearResena', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('devuelve reseñas filtradas por productoId y origen', async () => {
    const listarSpy = vi
      .spyOn(resenasService, 'listarResenas')
      .mockResolvedValue([
        {
          id: '10',
          productoId: '1',
          autorId: null,
          autorUsuario: 'franco',
          calificacion: 5,
          comentario: 'Excelente filtrado de Colombia',
          creadaEn: '2026-12-04T10:00:00.000Z',
        },
      ]);

    const respuesta = await request(app)
      .post('/graphql')
      .send({
        query: `
          query {
            resenas(productoId: "1", origen: "Colombia") {
              id
              productoId
              autorUsuario
              calificacion
              comentario
            }
          }
        `,
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.errors).toBeUndefined();
    expect(listarSpy).toHaveBeenCalledWith(
      expect.objectContaining({ productoId: '1', origen: 'Colombia' })
    );
    expect(respuesta.body.data.resenas).toEqual([
      {
        id: '10',
        productoId: '1',
        autorUsuario: 'franco',
        calificacion: 5,
        comentario: 'Excelente filtrado de Colombia',
      },
    ]);
  });

  it('crea una reseña válida con crearResena', async () => {
    const crearSpy = vi
      .spyOn(resenasService, 'crearResenaService')
      .mockResolvedValue({
        id: '11',
        productoId: '1',
        autorId: null,
        autorUsuario: 'franco',
        calificacion: 4,
        comentario: 'Buen cuerpo y aroma',
        creadaEn: '2026-12-04T10:05:00.000Z',
      });

    const respuesta = await request(app)
      .post('/graphql')
      .send({
        query: `
          mutation {
            crearResena(input: {
              productoId: "1",
              calificacion: 4,
              comentario: "Buen cuerpo y aroma"
            }) {
              id
              productoId
              calificacion
              comentario
            }
          }
        `,
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.errors).toBeUndefined();
    expect(crearSpy).toHaveBeenCalledTimes(1);
    expect(respuesta.body.data.crearResena).toEqual({
      id: '11',
      productoId: '1',
      calificacion: 4,
      comentario: 'Buen cuerpo y aroma',
    });
  });

  it('devuelve error de GraphQL cuando la calificación está fuera de rango (1 a 5)', async () => {
    vi.spyOn(resenasService, 'crearResenaService').mockRejectedValue(
      new Error('La calificación debe ser un número entero entre 1 y 5')
    );

    const respuesta = await request(app)
      .post('/graphql')
      .send({
        query: `
          mutation {
            crearResena(input: {
              productoId: "1",
              calificacion: 6,
              comentario: "Fuera de rango"
            }) {
              id
            }
          }
        `,
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.errors).toBeDefined();
    expect(respuesta.body.errors.length).toBeGreaterThan(0);
  });
});

describe('Seguridad (#32): tamaño de petición sin límite', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rechaza peticiones o comentarios excesivamente grandes', async () => {
    const textoExcesivo = 'a'.repeat(120_000);
    const respuesta = await request(app)
      .post('/graphql')
      .send({
        query: `
          mutation {
            crearResena(input: {
              productoId: "1",
              calificacion: 5,
              comentario: "${textoExcesivo}"
            }) {
              id
            }
          }
        `,
      });

    expect(respuesta.status).toBe(413);
  });
});