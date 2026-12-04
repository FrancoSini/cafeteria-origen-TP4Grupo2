import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as resenasAdminService from '../../src/services/resenas-admin.service';

describe('Reseñas y Administración - GraphQL', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Reseñas: resenas y crearResena', () => {
    it('devuelve reseñas filtradas por productoId y origen', async () => {
      const listarSpy = vi
        .spyOn(resenasAdminService, 'listarResenas')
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
        .spyOn(resenasAdminService, 'crearResenaService')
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
      vi.spyOn(resenasAdminService, 'crearResenaService').mockRejectedValue(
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



  describe('Administración: usuarios, cambiarRol, reportePorOrigen y probarConexion', () => {
    it('permite consultar usuarios y cambiarRol para un usuario ADMIN', async () => {
      vi.spyOn(resenasAdminService, 'listarUsuariosService').mockResolvedValue([
        { id: '2', usuario: 'barista1', rol: 'BARISTA' },
      ]);
      vi.spyOn(resenasAdminService, 'cambiarRolService').mockResolvedValue({
        id: '2',
        usuario: 'barista1',
        rol: 'MOZO',
      });

      const listRes = await request(app)
        .post('/graphql')
        .send({
          query: `
            query {
              usuarios {
                id
                usuario
                rol
              }
            }
          `,
        });

      expect(listRes.status).toBe(200);
      expect(listRes.body.errors).toBeUndefined();
      expect(listRes.body.data.usuarios).toEqual([
        { id: '2', usuario: 'barista1', rol: 'BARISTA' },
      ]);

      const rolRes = await request(app)
        .post('/graphql')
        .send({
          query: `
            mutation {
              cambiarRol(input: { usuarioId: "2", nuevoRol: MOZO }) {
                id
                usuario
                rol
              }
            }
          `,
        });

      expect(rolRes.status).toBe(200);
      expect(rolRes.body.errors).toBeUndefined();
      expect(rolRes.body.data.cambiarRol).toEqual({
        id: '2',
        usuario: 'barista1',
        rol: 'MOZO',
      });
    });

    it('rechaza usuarios y cambiarRol sin rol ADMIN (#30)', async () => {
      vi.spyOn(resenasAdminService, 'listarUsuariosService').mockRejectedValue(
        new Error('No tenés permisos de administrador')
      );
      vi.spyOn(resenasAdminService, 'cambiarRolService').mockRejectedValue(
        new Error('No tenés permisos de administrador')
      );

      const queryRes = await request(app)
        .post('/graphql')
        .send({
          query: `
            query {
              usuarios {
                id
                usuario
                rol
              }
            }
          `,
        });

      expect(queryRes.body.errors).toBeDefined();
      expect(queryRes.body.errors.length).toBeGreaterThan(0);

      const mutRes = await request(app)
        .post('/graphql')
        .send({
          query: `
            mutation {
              cambiarRol(input: { usuarioId: "2", nuevoRol: ADMIN }) {
                id
              }
            }
          `,
        });

      expect(mutRes.body.errors).toBeDefined();
      expect(mutRes.body.errors.length).toBeGreaterThan(0);
    });

    it('impide quitar el rol al último administrador del sistema', async () => {
      vi.spyOn(resenasAdminService, 'cambiarRolService').mockRejectedValue(
        new Error(
          'No se puede quitar el rol de administrador si es el único administrador del sistema'
        )
      );

      const respuesta = await request(app)
        .post('/graphql')
        .send({
          query: `
            mutation {
              cambiarRol(input: { usuarioId: "1", nuevoRol: CLIENTE }) {
                id
              }
            }
          `,
        });

      expect(respuesta.body.errors).toBeDefined();
      expect(respuesta.body.errors.length).toBeGreaterThan(0);
    });

    
    it('devuelve reportePorOrigen y probarConexion', async () => {
      vi.spyOn(resenasAdminService, 'obtenerReportePorOrigen').mockResolvedValue([
        {
          origen: 'Colombia',
          totalResenas: 5,
          promedioCalificacion: 4.8,
          totalProductos: 3,
        },
      ]);
      vi.spyOn(resenasAdminService, 'verificarConexion').mockResolvedValue({
        ok: true,
        servicio: 'postgresql',
        mensaje: 'Conexión a la base de datos operativa',
        latenciaMs: 9,
        verificadoEn: '2026-12-04T10:15:00.000Z',
      });

      const repRes = await request(app)
        .post('/graphql')
        .send({
          query: `
            query {
              reportePorOrigen(origen: "Colombia") {
                origen
                totalResenas
                promedioCalificacion
                totalProductos
              }
            }
          `,
        });

      expect(repRes.status).toBe(200);
      expect(repRes.body.errors).toBeUndefined();
      expect(repRes.body.data.reportePorOrigen).toEqual([
        {
          origen: 'Colombia',
          totalResenas: 5,
          promedioCalificacion: 4.8,
          totalProductos: 3,
        },
      ]);

      const connRes = await request(app)
        .post('/graphql')
        .send({
          query: `
            query {
              probarConexion {
                ok
                servicio
                mensaje
              }
            }
          `,
        });

      expect(connRes.status).toBe(200);
      expect(connRes.body.errors).toBeUndefined();
      expect(connRes.body.data.probarConexion).toMatchObject({
        ok: true,
        servicio: 'postgresql',
      });
    });
  });

  describe('Seguridad (#32): tamaño de petición sin límite', () => {
    it('rechaza peticiones o comentarios excesivamente grandes', async () => {
      vi.spyOn(resenasAdminService, 'crearResenaService').mockRejectedValue(
        new Error('El comentario no puede superar los 500 caracteres')
      );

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

      const fueRechazada =
        respuesta.status >= 400 || Boolean(respuesta.body?.errors?.length);
      expect(fueRechazada).toBe(true);
    });
  });
 });