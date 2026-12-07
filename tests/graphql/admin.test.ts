import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as adminService from '../../src/services/admin.service';

describe('Administración - GraphQL', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('usuarios, cambiarRol, reportePorOrigen y probarConexion', () => {
    it('permite consultar usuarios y cambiarRol para un usuario ADMIN', async () => {
      vi.spyOn(adminService, 'listarUsuariosService').mockResolvedValue([
        { id: '2', usuario: 'barista1', rol: 'BARISTA' },
      ]);
      vi.spyOn(adminService, 'cambiarRolService').mockResolvedValue({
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
      vi.spyOn(adminService, 'listarUsuariosService').mockRejectedValue(
        new Error('No tenés permisos de administrador')
      );
      vi.spyOn(adminService, 'cambiarRolService').mockRejectedValue(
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
      vi.spyOn(adminService, 'cambiarRolService').mockRejectedValue(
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
      vi.spyOn(adminService, 'obtenerReportePorOrigen').mockResolvedValue([
        {
          origen: 'Colombia',
          totalResenas: 5,
          promedioCalificacion: 4.8,
          totalProductos: 3,
        },
      ]);
      vi.spyOn(adminService, 'verificarConexion').mockResolvedValue({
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
});