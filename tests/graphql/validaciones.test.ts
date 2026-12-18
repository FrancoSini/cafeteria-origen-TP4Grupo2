import { GraphQLError } from 'graphql';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import {
  cambiarRolSchema,
  contrasenaSchema,
  hostSchema,
  idPedidoSchema,
  limitePedidosSchema,
  limiteResenasSchema,
  nuevaResenaSchema,
  nuevoPedidoSchema,
  productoSchema,
  reporteSchema,
  validar,
} from '../../src/graphql/validaciones';

function errorDe(esquema: z.ZodType, datos: unknown): { code: unknown; message: string } {
  try {
    validar(esquema, datos);
  } catch (error) {
    expect(error).toBeInstanceOf(GraphQLError);
    return { code: (error as GraphQLError).extensions.code, message: (error as GraphQLError).message };
  }
  throw new Error('validar() no lanzó ningún error');
}

const item = (cantidad: number) => ({ productoId: '1', cantidad });
const expreso = {
  nombre: 'Expreso',
  tipo: 'ESPRESSO',
  variedad: 'Brasil',
  tamano: 'Pocillo',
  gramos: 18,
  precioBase: 2500,
  precioPorGramo: 140,
  descripcion: 'Corto',
};

describe('validar() con Zod (CA-92)', () => {
  it('CA-92.1: un error de Zod se convierte en BAD_USER_INPUT con el mensaje en castellano', () => {
    expect(errorDe(nuevaResenaSchema, { texto: 'Rico', puntaje: 6 })).toEqual({
      code: 'BAD_USER_INPUT',
      message: 'El puntaje debe estar entre 1 y 5.',
    });
  });

  it.each([
    ['cantidad 0', nuevoPedidoSchema, { items: [item(0)] }, 'La cantidad debe estar entre 1 y 20.'],
    ['cantidad 21', nuevoPedidoSchema, { items: [item(21)] }, 'La cantidad debe estar entre 1 y 20.'],
    ['pedido sin ítems', nuevoPedidoSchema, { items: [] }, 'El pedido debe tener entre 1 y 20 ítems.'],
    ['pedido con 21 ítems', nuevoPedidoSchema, { items: Array.from({ length: 21 }, () => item(1)) }, 'El pedido debe tener entre 1 y 20 ítems.'],
    ['puntaje 0', nuevaResenaSchema, { texto: 'Rico', puntaje: 0 }, 'El puntaje debe estar entre 1 y 5.'],
    ['reseña vacía', nuevaResenaSchema, { texto: '   ', puntaje: 4 }, 'El texto de la reseña no puede estar vacío.'],
    ['reseña de 501', nuevaResenaSchema, { texto: 'a'.repeat(501), puntaje: 4 }, 'El texto de la reseña no puede superar los 500 caracteres.'],
    ['rol inexistente', cambiarRolSchema, { usuarioId: '2', rol: 'DUENIO' }, 'El rol indicado no es válido.'],
    ['fecha inválida', reporteSchema, { desde: 'ayer' }, 'La fecha debe tener formato ISO 8601 (AAAA-MM-DD).'],
    ['host vacío', hostSchema, '  ', 'Indicá un host.'],
    ['precio negativo', productoSchema, { ...expreso, precioBase: -1 }, 'Los precios no pueden ser negativos.'],
    ['contraseña corta', contrasenaSchema, { actual: 'origen2024', nueva: 'corta' }, 'La contraseña nueva debe tener al menos 8 caracteres.'],
    ['limit de pedidos 101', limitePedidosSchema, 101, 'El límite de pedidos debe ser un entero entre 1 y 100.'],
    ['limit de reseñas 101', limiteResenasSchema, 101, 'El límite no puede superar 100.'],
    ['id de pedido con texto', idPedidoSchema, '1 OR 1=1', 'El id del pedido no es válido.'],
  ] as const)('CA-92.2: rechaza %s', (_caso, esquema, datos, mensaje) => {
    expect(errorDe(esquema, datos)).toEqual({ code: 'BAD_USER_INPUT', message: mensaje });
  });

  it('CA-92.3: con datos válidos devuelve los datos transformados', () => {
    expect(validar(nuevoPedidoSchema, { mesaId: 4, cliente: ' Ana ', items: [item(2)] })).toEqual({
      mesaId: 4,
      cliente: 'Ana',
      items: [{ productoId: 1, cantidad: 2 }],
    });
    expect(validar(cambiarRolSchema, { usuarioId: '3', rol: 'BARISTA' })).toEqual({ usuarioId: 3, rol: 'BARISTA' });
    expect(validar(productoSchema, expreso)).toMatchObject({ tipo: 'espresso', variedad: 'Brasil' });
  });
});
