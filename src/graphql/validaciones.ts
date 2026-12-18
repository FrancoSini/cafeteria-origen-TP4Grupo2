/**
 * Validaciones de entrada con Zod (requisito técnico de la consigna).
 *
 * Todos los esquemas están acá para que los resolvers queden delgados y para
 * poder probarlos con tests unitarios (tests/graphql/validaciones.test.ts).
 * Los mensajes son los que ve el usuario: en castellano y sin repetir la
 * entrada recibida (no reflejan HTML ni valores, fallas 5 a 7).
 */
import { z } from 'zod';

import type { Producto as ProductoFila } from '../tipos';
import { errorDeZod } from './errores';

/** Devuelve los datos transformados o lanza BAD_USER_INPUT con el primer mensaje. */
export function validar<T extends z.ZodType>(esquema: T, datos: unknown): z.output<T> {
  const resultado = esquema.safeParse(datos);
  if (!resultado.success) throw errorDeZod(resultado.error);
  return resultado.data;
}

const MAX_LIMIT = 100;

/** Un ID de GraphQL llega como texto: solo se aceptan dígitos. */
const idNumerico = (mensaje: string) => z.string().regex(/^\d+$/, mensaje).transform(Number);

export const idPedidoSchema = idNumerico('El id del pedido no es válido.');
export const idProductoSchema = idNumerico('El id del producto no es válido.');

// ----------------------------------------------------------------- pedidos

export const limitePedidosSchema = z
  .number()
  .int(`El límite de pedidos debe ser un entero entre 1 y ${MAX_LIMIT}.`)
  .min(1, `El límite de pedidos debe ser un entero entre 1 y ${MAX_LIMIT}.`)
  .max(MAX_LIMIT, `El límite de pedidos debe ser un entero entre 1 y ${MAX_LIMIT}.`);

export const nuevoPedidoSchema = z.object({
  mesaId: z.number().int().positive('La mesa indicada no existe.').nullish(),
  cliente: z
    .string()
    .trim()
    .max(100, 'El nombre del cliente no puede superar los 100 caracteres.')
    .nullish(),
  items: z
    .array(
      z.object({
        productoId: idNumerico('El producto indicado no es válido.'),
        cantidad: z
          .number()
          .int('La cantidad debe ser un número entero.')
          .min(1, 'La cantidad debe estar entre 1 y 20.')
          .max(20, 'La cantidad debe estar entre 1 y 20.'),
      })
    )
    .min(1, 'El pedido debe tener entre 1 y 20 ítems.')
    .max(20, 'El pedido debe tener entre 1 y 20 ítems.'),
});

// ----------------------------------------------------------------- reseñas

export const limiteResenasSchema = z
  .number()
  .int()
  .min(1, 'El límite debe ser al menos 1.')
  .max(MAX_LIMIT, `El límite no puede superar ${MAX_LIMIT}.`);

export const nuevaResenaSchema = z.object({
  // El texto se guarda tal cual: se escapa al mostrarlo (falla 6 del TP4).
  texto: z
    .string()
    .trim()
    .min(1, 'El texto de la reseña no puede estar vacío.')
    .max(500, 'El texto de la reseña no puede superar los 500 caracteres.'),
  puntaje: z
    .number()
    .int('El puntaje debe ser un número entero.')
    .min(1, 'El puntaje debe estar entre 1 y 5.')
    .max(5, 'El puntaje debe estar entre 1 y 5.'),
});

// ------------------------------------------------------------ administración

export const ROLES = ['ADMIN', 'BARISTA', 'MOZO', 'CLIENTE'] as const;

export const cambiarRolSchema = z.object({
  usuarioId: idNumerico('El id de usuario no es válido.'),
  rol: z.enum(ROLES, { message: 'El rol indicado no es válido.' }),
});

const fechaOpcional = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'La fecha debe tener formato ISO 8601 (AAAA-MM-DD).')
  .nullish();

export const reporteSchema = z.object({ desde: fechaOpcional, hasta: fechaOpcional });

export const hostSchema = z.string().trim().min(1, 'Indicá un host.').max(255, 'El host es demasiado largo.');

// ----------------------------------------------------------------- catálogo

const precio = z.number().int('Los precios deben ser números enteros.').min(0, 'Los precios no pueden ser negativos.');

export const productoSchema = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(1, 'El nombre es obligatorio.')
      .max(80, 'El nombre no puede superar los 80 caracteres.'),
    tipo: z.enum(['ESPRESSO', 'FILTRADO', 'PASTELERIA']).transform((t) => t.toLowerCase() as ProductoFila['tipo']),
    variedad: z
      .enum(['Brasil', 'Colombia', 'Etiopía'], { error: 'El origen debe ser Brasil, Colombia o Etiopía.' })
      .nullish()
      .transform((v) => v ?? null),
    tamano: z.string().trim().max(30, 'El tamaño no puede superar los 30 caracteres.').nullish(),
    gramos: z
      .number()
      .int()
      .min(0, 'Los gramos no pueden ser negativos.')
      .max(100, 'Los gramos no pueden superar 100.')
      .nullish(),
    precioBase: precio,
    precioPorGramo: precio,
    descripcion: z.string().trim().max(300, 'La descripción no puede superar los 300 caracteres.').nullish(),
  })
  // Se devuelve con los nombres de columna que espera catalogo.service.
  .transform((d) => ({
    nombre: d.nombre,
    tipo: d.tipo,
    variedad: d.variedad,
    tamano: d.tamano || null,
    gramos: d.gramos ?? null,
    precio_base: d.precioBase,
    precio_por_gramo: d.precioPorGramo,
    descripcion: d.descripcion ?? '',
  }));

// ----------------------------------------------------------------- usuarios

export const contrasenaSchema = z.object({
  actual: z.string().min(1, 'Ingresá tu contraseña actual.'),
  nueva: z
    .string()
    .min(8, 'La contraseña nueva debe tener al menos 8 caracteres.')
    .max(72, 'La contraseña nueva no puede superar los 72 caracteres.'),
});
