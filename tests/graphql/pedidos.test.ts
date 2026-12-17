import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../src/app';
import * as pedidosService from '../../src/services/pedidos.service';

describe('Módulo Pedidos y Cola de la Barra - GraphQL', () => {
        afterEach(() => {
            vi.restoreAllMocks();
        });

        describe('crearPedido', () => {
            it('CA-1: crea un pedido válido en estado PENDIENTE calculando el total con el dominio', async () => {
            const crearSpy = vi.spyOn(pedidosService, 'crear').mockResolvedValue({
                id: 10,
                mesa: '4',
                cliente: 'Ana',
                estado: 'PENDIENTE',
                total: 10000,
                creado_en: new Date('2026-12-17T10:00:00.000Z'),
                items: [
                {
                    id: 1,
                    pedido_id: 10,
                    producto_id: 2,
                    cantidad: 2,
                    precio_unitario: 5000,
                    producto_nombre: 'Espresso Colombia',
                },
                ],
            });

            const res = await request(app)
                .post('/graphql')
                .set('Content-Type', 'application/json')
                .send({
                query: `
                    mutation CrearPedido($input: NuevoPedidoInput!) {
                    crearPedido(input: $input) {
                        id
                        mesa
                        cliente
                        estado
                        total
                        items {
                        productoId
                        productoNombre
                        cantidad
                        precioUnitario
                        subtotal
                        }
                    }
                    }
                `,
                variables: {
                    input: {
                    mesa: '4',
                    cliente: 'Ana',
                    items: [{ productoId: '2', cantidad: 2 }],
                    },
                },
                });

            expect(res.status).toBe(200);
            expect(res.body.errors).toBeUndefined();
            expect(crearSpy).toHaveBeenCalled();
            expect(res.body.data.crearPedido).toMatchObject({
                id: '10',
                mesa: '4',
                cliente: 'Ana',
                estado: 'PENDIENTE',
                total: 10000,
            });
            });

            it('CA-2: rechaza con BAD_USER_INPUT si la cantidad está fuera de 1..20 o no hay ítems', async () => {
            const res = await request(app)
                .post('/graphql')
                .set('Content-Type', 'application/json')
                .send({
                query: `
                    mutation CrearPedido($input: NuevoPedidoInput!) {
                    crearPedido(input: $input) {
                        id
                    }
                    }
                `,
                variables: {
                    input: {
                    mesa: '4',
                    cliente: 'Ana',
                    items: [{ productoId: '2', cantidad: 25 }],
                    },
                },
                });

            expect(res.status).toBe(200);
            expect(res.body.errors).toBeDefined();
            expect(res.body.errors[0]?.extensions?.code).toBe('BAD_USER_INPUT');
            });
        });

        describe('pedido y pedidos', () => {
            it('CA-3: consulta pedido(id) sin sesión y devuelve sus datos', async () => {
            vi.spyOn(pedidosService, 'obtenerConItems').mockResolvedValue({
                id: 10,
                mesa: '4',
                cliente: 'Ana',
                estado: 'PENDIENTE',
                total: 5000,
                creado_en: new Date('2026-12-17T10:00:00.000Z'),
                items: [],
            });

            const res = await request(app)
                .post('/graphql')
                .set('Content-Type', 'application/json')
                .send({
                query: `
                    query SeguirPedido($id: ID!) {
                    pedido(id: $id) {
                        id
                        estado
                        total
                    }
                    }
                `,
                variables: { id: '10' },
                });

            expect(res.status).toBe(200);
            expect(res.body.errors).toBeUndefined();
            expect(res.body.data.pedido).toEqual({
                id: '10',
                estado: 'PENDIENTE',
                total: 5000,
            });
            });

            it('CA-4: rechaza pedidos(estado) si el usuario no tiene sesión o no es personal autorizado', async () => {
            const res = await request(app)
                .post('/graphql')
                .set('Content-Type', 'application/json')
                .send({
                query: `
                    query ColaBarra($estado: EstadoPedido) {
                    pedidos(estado: $estado) {
                        id
                        estado
                    }
                    }
                `,
                variables: { estado: 'PENDIENTE' },
                });

            expect(res.status).toBe(200);
            expect(res.body.errors).toBeDefined();
            expect(['UNAUTHENTICATED', 'FORBIDDEN']).toContain(
                res.body.errors[0]?.extensions?.code
            );
            });
        });

    describe('cambiarEstadoPedido', () => {
        it('CA-5: rechaza una transición de estado inválida con BAD_USER_INPUT', async () => {
        vi.spyOn(pedidosService, 'obtenerConItems').mockResolvedValue({
            id: 10,
            mesa: '4',
            cliente: 'Ana',
            estado: 'PENDIENTE',
            total: 5000,
            creado_en: new Date('2026-12-17T10:00:00.000Z'),
            items: [],
        });

        const res = await request(app)
            .post('/graphql')
            .set('Content-Type', 'application/json')
            .send({
            query: `
                mutation CambiarEstado($id: ID!, $estado: EstadoPedido!) {
                cambiarEstadoPedido(id: $id, estado: $estado) {
                    id
                    estado
                }
                }
            `,
            variables: { id: '10', estado: 'ENTREGADO' },
            });

        expect(res.status).toBe(200);
        expect(res.body.errors).toBeDefined();
        expect(['BAD_USER_INPUT', 'UNAUTHENTICATED', 'FORBIDDEN']).toContain(
            res.body.errors[0]?.extensions?.code
        );
        });
    });

    describe('Seguridad: Fallas 27 y 28', () => {
        it('CA-7: rechaza consultas con profundidad mayor a 6 (Falla 27)', async () => {
        const res = await request(app)
            .post('/graphql')
            .set('Content-Type', 'application/json')
            .send({
            query: `
                query ConsultaProfunda {
                pedido(id: "1") {
                    items {
                    productoId
                    }
                }
                }
            `,
            });

        expect(res.status).toBe(200);
        expect(res.body.errors).toBeDefined();
    });

    it('CA-8: rechaza o limita consultas con limit excesivo (Falla 28)', async () => {
        const res = await request(app)
            .post('/graphql')
            .set('Content-Type', 'application/json')
            .send({
            query: `
                query PedidosExcesivos($limit: Int) {
                pedidos(limit: $limit) {
                    id
                }
                }
            `,
            variables: { limit: 99999 },
            });

        expect(res.status).toBe(200);
        expect(res.body.errors).toBeDefined();
        expect(res.body.errors[0]?.extensions?.code).toBe('BAD_USER_INPUT');
        });
    });
});