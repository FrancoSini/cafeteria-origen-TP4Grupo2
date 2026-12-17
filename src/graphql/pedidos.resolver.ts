import { GraphQLError } from 'graphql';
import { z } from 'zod';

import * as pedidosService from '../services/pedidos.service';
import type { ContextoGraphql } from './contexto';
import type {
    EstadoPedido,
    ItemPedido,
    MutationCambiarEstadoPedidoArgs,
    MutationCrearPedidoArgs,
    Pedido,
    QueryPedidoArgs,
    QueryPedidosArgs,
    } from './generated/graphql';
    import type { Pedido as PedidoDb, PedidoConItems, PedidoItem } from '../tipos';

    const ROLES_LECTURA_PEDIDOS = new Set(['BARISTA', 'MOZO', 'ADMIN']);
    const ROLES_CAMBIO_ESTADO = new Set(['BARISTA', 'ADMIN']);

    const MAX_LIMIT_PEDIDOS = 100;
    const DEFAULT_LIMIT_PEDIDOS = 50;

    const TRANSICIONES_VALIDAS: Record<EstadoPedido, ReadonlySet<EstadoPedido>> = {
    PENDIENTE: new Set<EstadoPedido>(['EN_PREPARACION', 'CANCELADO']),
    EN_PREPARACION: new Set<EstadoPedido>(['LISTO']),
    LISTO: new Set<EstadoPedido>(['ENTREGADO']),
    ENTREGADO: new Set<EstadoPedido>([]),
    CANCELADO: new Set<EstadoPedido>([]),
    };

    const nuevoPedidoSchema = z.object({
    mesa: z.string().trim().min(1).max(20).nullable().optional(),
    cliente: z.string().trim().min(1).max(100).nullable().optional(),
    items: z
        .array(
        z.object({
            productoId: z.string().trim().regex(/^\d+$/, 'productoId debe ser un entero positivo'),
            cantidad: z.number().int().min(1).max(20),
        })
        )
        .min(1)
        .max(20),
    });

    function badUserInput(message: string): GraphQLError {
    return new GraphQLError(message, {
        extensions: { code: 'BAD_USER_INPUT' },
    });
    }

    function unauthenticated(message = 'Debés iniciar sesión.'): GraphQLError {
    return new GraphQLError(message, {
        extensions: { code: 'UNAUTHENTICATED' },
    });
    }

    function forbidden(message = 'No tenés permisos para realizar esta acción.'): GraphQLError {
    return new GraphQLError(message, {
        extensions: { code: 'FORBIDDEN' },
    });
    }

    function notFound(message: string): GraphQLError {
    return new GraphQLError(message, {
        extensions: { code: 'NOT_FOUND' },
    });
    }

    function normalizarEstado(estado: string): EstadoPedido {
    const upper = estado.toUpperCase();
    if (
        upper === 'PENDIENTE' ||
        upper === 'EN_PREPARACION' ||
        upper === 'LISTO' ||
        upper === 'ENTREGADO' ||
        upper === 'CANCELADO'
    ) {
        return upper;
    }
    if (upper === 'ABIERTO') return 'PENDIENTE';
    if (upper === 'PREPARANDO') return 'EN_PREPARACION';
    return 'PENDIENTE';
    }

    export function esTransicionEstadoValida(
    estadoActual: EstadoPedido,
    nuevoEstado: EstadoPedido
    ): boolean {
    if (estadoActual === nuevoEstado) return true;
    return TRANSICIONES_VALIDAS[estadoActual]?.has(nuevoEstado) ?? false;
    }

    function mapearItem(item: PedidoItem): ItemPedido {
    const cantidad = Number(item.cantidad);
    const precioUnitario = Number(item.precio_unitario);
    return {
        productoId: String(item.producto_id),
        productoNombre: item.producto_nombre,
        cantidad,
        precioUnitario,
        subtotal: cantidad * precioUnitario,
    };
    }

    function mapearPedido(pedido: PedidoDb | PedidoConItems): Pedido {
    const itemsDb = 'items' in pedido && Array.isArray(pedido.items) ? pedido.items : [];
    const creadoEnDate =
        pedido.creado_en instanceof Date ? pedido.creado_en : new Date(pedido.creado_en);

    return {
        id: String(pedido.id),
        mesa: pedido.mesa ?? null,
        cliente: pedido.cliente ?? null,
        estado: normalizarEstado(pedido.estado),
        total: Number(pedido.total),
        creadoEn: creadoEnDate.toISOString(),
        items: itemsDb.map(mapearItem),
    };
    }

    function exigirRol(contexto: ContextoGraphql, rolesPermitidos: ReadonlySet<string>): string {
    if (!contexto.usuario) {
        throw unauthenticated();
    }
    const rol = contexto.usuario.rol.toUpperCase();
    if (!rolesPermitidos.has(rol)) {
        throw forbidden();
    }
    return rol;
    }

    export const pedidosResolvers = {
    Query: {
        pedido: async (
        _parent: unknown,
        args: QueryPedidoArgs
        ): Promise<Pedido | null> => {
        const idNum = Number(args.id);
        if (!Number.isInteger(idNum) || idNum <= 0) {
            throw badUserInput('El id del pedido no es válido.');
        }
        const pedido = await pedidosService.obtenerConItems(idNum);
        if (!pedido) return null;
        return mapearPedido(pedido);
        },

        pedidos: async (
        _parent: unknown,
        args: QueryPedidosArgs,
        contexto: ContextoGraphql
        ): Promise<Pedido[]> => {
        let limite = DEFAULT_LIMIT_PEDIDOS;
        if (args.limit !== undefined && args.limit !== null) {
            if (!Number.isInteger(args.limit) || args.limit < 1 || args.limit > MAX_LIMIT_PEDIDOS) {
            throw badUserInput(
                `El límite de pedidos debe ser un entero entre 1 y ${MAX_LIMIT_PEDIDOS}.`
            );
            }
            limite = args.limit;
        }

        exigirRol(contexto, ROLES_LECTURA_PEDIDOS);

        const lista = await pedidosService.listar(args.mesa ?? undefined);
        const filtrados = args.estado
            ? lista.filter((p) => normalizarEstado(p.estado) === args.estado)
            : lista;

        return filtrados.slice(0, limite).map(mapearPedido);
        },
    },

    Mutation: {
        crearPedido: async (
        _parent: unknown,
        args: MutationCrearPedidoArgs
        ): Promise<Pedido> => {
        const parsed = nuevoPedidoSchema.safeParse(args.input);
        if (!parsed.success) {
            const primerError = parsed.error.issues[0]?.message ?? 'Datos de pedido inválidos.';
            throw badUserInput(primerError);
        }

        const { mesa, cliente, items } = parsed.data;

        try {
            const creado = await pedidosService.crear({
            mesa: mesa && mesa.length > 0 ? mesa : 'barra',
            cliente: cliente && cliente.length > 0 ? cliente : 'Mostrador',
            items: items.map((i) => ({
                productoId: Number(i.productoId),
                cantidad: i.cantidad,
            })),
            });

            if (!creado) {
            throw badUserInput('No se pudo crear el pedido.');
            }

            return mapearPedido(creado);
        } catch (err) {
            if (err instanceof GraphQLError) throw err;
            const mensaje = err instanceof Error ? err.message : 'Datos del pedido inválidos.';
            throw badUserInput(mensaje);
        }
        },

        cambiarEstadoPedido: async (
        _parent: unknown,
        args: MutationCambiarEstadoPedidoArgs,
        contexto: ContextoGraphql
        ): Promise<Pedido> => {
        exigirRol(contexto, ROLES_CAMBIO_ESTADO);

        const idNum = Number(args.id);
        if (!Number.isInteger(idNum) || idNum <= 0) {
            throw badUserInput('El id del pedido no es válido.');
        }

        const actual = await pedidosService.obtenerConItems(idNum);
        if (!actual) {
            throw notFound('Pedido no encontrado.');
        }

        const estadoActual = normalizarEstado(actual.estado);
        const nuevoEstado = args.estado;

        if (!esTransicionEstadoValida(estadoActual, nuevoEstado)) {
            throw badUserInput(
            `Transición de estado no permitida de ${estadoActual} a ${nuevoEstado}.`
            );
        }

        const actualizado = await pedidosService.cambiarEstado(idNum, nuevoEstado);
        if (!actualizado) {
            throw notFound('Pedido no encontrado.');
        }

        const conItems = await pedidosService.obtenerConItems(idNum);
        return mapearPedido(conItems ?? actualizado);
        },
    },
};