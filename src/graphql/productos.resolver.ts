/**
 * Mutaciones del catálogo (panel de administración) y cambio de contraseña.
 *
 * Igual que en pedidos: el resolver valida con Zod, controla el rol y llama
 * al servicio que ya existía en el TP4 (catalogo.service). GraphQL es otra
 * puerta al mismo dominio: el precio lo sigue calculando calcularPrecio().
 */
import { z } from 'zod';

import { calcularPrecio } from '../catalogo';
import * as catalogo from '../services/catalogo.service';
import * as usuarios from '../services/usuarios.service';
import type { Producto as ProductoFila } from '../tipos';
import { convertirProductoGraphql } from './adaptadores';
import type { ContextoGraphql } from './contexto';
import { errorDeZod, errorEntrada, errorNoEncontrado, errorSinSesion } from './errores';
import type { Producto, ProductoInput, Resolvers } from './generated/graphql';
import { exigirRol } from './pedidos.resolver';

const SOLO_ADMIN = new Set(['ADMIN']);

const idSchema = z.string().regex(/^\d+$/, 'El id del producto no es válido.').transform(Number);

const precio = z.number().int('Los precios deben ser números enteros.').min(0, 'Los precios no pueden ser negativos.');

const productoSchema = z.object({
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
  gramos: z.number().int().min(0, 'Los gramos no pueden ser negativos.').max(100, 'Los gramos no pueden superar 100.').nullish(),
  precioBase: precio,
  precioPorGramo: precio,
  descripcion: z.string().trim().max(300, 'La descripción no puede superar los 300 caracteres.').nullish(),
});

function validarProducto(input: ProductoInput) {
  const r = productoSchema.safeParse(input);
  if (!r.success) throw errorDeZod(r.error);
  const d = r.data;
  return {
    nombre: d.nombre,
    tipo: d.tipo,
    variedad: d.variedad,
    tamano: d.tamano || null,
    gramos: d.gramos ?? null,
    precio_base: d.precioBase,
    precio_por_gramo: d.precioPorGramo,
    descripcion: d.descripcion ?? '',
  };
}

function validarId(id: string): number {
  const r = idSchema.safeParse(id);
  if (!r.success) throw errorDeZod(r.error);
  return r.data;
}

/** El nombre es UNIQUE en la base: el error 23505 se traduce a un mensaje útil. */
function esNombreRepetido(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === '23505';
}

function aGraphql(fila: ProductoFila): Producto {
  return convertirProductoGraphql({ ...fila, precio: calcularPrecio(fila) });
}

async function guardar(accion: () => Promise<ProductoFila | null>): Promise<Producto> {
  try {
    const fila = await accion();
    if (!fila) throw errorNoEncontrado('El producto no existe.');
    return aGraphql(fila);
  } catch (error) {
    if (esNombreRepetido(error)) throw errorEntrada('Ya existe un producto con ese nombre.');
    throw error;
  }
}

const contrasenaSchema = z.object({
  actual: z.string().min(1, 'Ingresá tu contraseña actual.'),
  nueva: z
    .string()
    .min(8, 'La contraseña nueva debe tener al menos 8 caracteres.')
    .max(72, 'La contraseña nueva no puede superar los 72 caracteres.'),
});

export const productosResolvers = {
  Mutation: {
    crearProducto: (_p, { input }, contexto) => {
      exigirRol(contexto, SOLO_ADMIN);
      const datos = validarProducto(input);
      return guardar(() => catalogo.crear(datos));
    },

    editarProducto: (_p, { id, input }, contexto) => {
      exigirRol(contexto, SOLO_ADMIN);
      const numero = validarId(id);
      const datos = validarProducto(input);
      return guardar(() => catalogo.actualizar(numero, datos));
    },

    eliminarProducto: async (_p, { id }, contexto) => {
      exigirRol(contexto, SOLO_ADMIN);
      const fila = await catalogo.eliminar(validarId(id));
      if (!fila) throw errorNoEncontrado('El producto no existe.');
      return true;
    },

    cambiarContrasena: async (_p, args, contexto) => {
      if (!contexto.usuario) throw errorSinSesion();
      const r = contrasenaSchema.safeParse(args);
      if (!r.success) throw errorDeZod(r.error);

      const ok = await usuarios.cambiarPasswordPropia(contexto.usuario.username, r.data.actual, r.data.nueva);
      if (!ok) throw errorEntrada('La contraseña actual no es correcta.');
      return true;
    },
  },
} satisfies Resolvers<ContextoGraphql>;
