import { GraphQLError } from 'graphql';
import * as db from '../db';
import type { ContextoGraphql } from '../graphql/contexto';

const MAX_COMENTARIO_CARACTERES = 500;

export interface ResenaDto {
  id: string;
  productoId: string;
  autorId: string | null;
  autorUsuario: string | null;
  calificacion: number;
  comentario: string | null;
  creadaEn: string;
}

export interface ListarResenasArgs {
  productoId?: string | null;
  origen?: string | null;
  limit?: number | null;
  offset?: number | null;
}

export interface CrearResenaInput {
  productoId: string;
  calificacion: number;
  comentario?: string | null;
}

export async function listarResenas(
  args: ListarResenasArgs = {}
): Promise<ResenaDto[]> {
  const condiciones: string[] = [];
  const valores: unknown[] = [];

  if (args.productoId) {
    valores.push(Number(args.productoId));
    condiciones.push(`c.producto_id = $${valores.length}`);
  }

  if (args.origen) {
    valores.push(args.origen.trim());
    condiciones.push(`LOWER(p.origen) = LOWER($${valores.length})`);
  }

  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const limit = Math.min(Math.max(Number(args.limit ?? 50), 1), 100);
  const offset = Math.max(Number(args.offset ?? 0), 0);

  valores.push(limit, offset);

  const sql = `
    SELECT
      c.id,
      c.producto_id,
      c.usuario_id,
      COALESCE(u.usuario, c.autor) AS autor_usuario,
      c.calificacion,
      c.texto AS comentario,
      c.creado_en
    FROM comentarios c
    LEFT JOIN productos p ON p.id = c.producto_id
    LEFT JOIN usuarios u ON u.id = c.usuario_id
    ${where}
    ORDER BY c.creado_en DESC
    LIMIT $${valores.length - 1} OFFSET $${valores.length}
  `;

  const resultado = await db.query(sql, valores);

  return resultado.rows.map((fila: Record<string, unknown>) => ({
    id: String(fila.id),
    productoId: String(fila.producto_id),
    autorId: fila.usuario_id != null ? String(fila.usuario_id) : null,
    autorUsuario: fila.autor_usuario != null ? String(fila.autor_usuario) : null,
    calificacion: Number(fila.calificacion),
    comentario: fila.comentario != null ? String(fila.comentario) : null,
    creadaEn:
      fila.creado_en instanceof Date
        ? fila.creado_en.toISOString()
        : String(fila.creado_en),
  }));
}

export async function crearResenaService(
  input: CrearResenaInput,
  contexto: ContextoGraphql
): Promise<ResenaDto> {
  const productoIdNum = Number(input.productoId);
  if (!Number.isInteger(productoIdNum) || productoIdNum <= 0) {
    throw new GraphQLError('El productoId indicado no es válido', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  const calificacion = Number(input.calificacion);
  if (
    !Number.isInteger(calificacion) ||
    calificacion < 1 ||
    calificacion > 5
  ) {
    throw new GraphQLError(
      'La calificación debe ser un número entero entre 1 y 5',
      {
        extensions: { code: 'BAD_USER_INPUT' },
      }
    );
  }

  const comentarioLimpio = input.comentario?.trim() ?? null;
  if (
    comentarioLimpio &&
    comentarioLimpio.length > MAX_COMENTARIO_CARACTERES
  ) {
    throw new GraphQLError(
      `El comentario no puede superar los ${MAX_COMENTARIO_CARACTERES} caracteres`,
      {
        extensions: { code: 'BAD_USER_INPUT' },
      }
    );
  }

  const usuarioActual = contexto.usuario as
    | { id?: string | number; usuario?: string }
    | null
    | undefined;

  const autorId = usuarioActual?.id != null ? Number(usuarioActual.id) : null;
  const autorNombre = usuarioActual?.usuario ?? 'Anónimo';

  const sql = `
    INSERT INTO comentarios (producto_id, usuario_id, autor, calificacion, texto)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id, producto_id, usuario_id, autor, calificacion, texto AS comentario, creado_en
  `;

  const resultado = await db.query(sql, [
    productoIdNum,
    autorId,
    autorNombre,
    calificacion,
    comentarioLimpio,
  ]);

  const fila = resultado.rows[0] as Record<string, unknown>;

  return {
    id: String(fila.id),
    productoId: String(fila.producto_id),
    autorId: fila.usuario_id != null ? String(fila.usuario_id) : null,
    autorUsuario: fila.autor != null ? String(fila.autor) : null,
    calificacion: Number(fila.calificacion),
    comentario: fila.comentario != null ? String(fila.comentario) : null,
    creadaEn:
      fila.creado_en instanceof Date
        ? fila.creado_en.toISOString()
        : String(fila.creado_en),
  };
}