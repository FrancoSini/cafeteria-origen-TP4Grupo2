import { GraphQLError } from 'graphql';
import * as db from '../db';
import type { ContextoGraphql } from '../graphql/contexto';

const MAX_COMENTARIO_CARACTERES = 500;
const ROLES_VALIDOS = ['ADMIN', 'BARISTA', 'MOZO', 'CLIENTE'] as const;

export type RolGraphql = (typeof ROLES_VALIDOS)[number];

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

export interface ListarUsuariosArgs {
  rol?: RolGraphql | null;
}

export interface CambiarRolInput {
  usuarioId: string;
  nuevoRol: RolGraphql;
}

export interface ReportePorOrigenArgs {
  origen?: string | null;
}

function aRolDb(rolGraphql: RolGraphql): string {
  return rolGraphql.toLowerCase();
}

function aRolGraphql(rolDb: unknown): RolGraphql {
  const normalizado = String(rolDb ?? '').toUpperCase() as RolGraphql;
  if (!ROLES_VALIDOS.includes(normalizado)) {
    throw new GraphQLError('Rol de usuario inválido', {
      extensions: { code: 'INTERNAL_SERVER_ERROR' },
    });
  }
  return normalizado;
}

export function exigirAdmin(contexto: ContextoGraphql): {
  id: string;
  rol: 'admin';
} {
  const ctx = contexto as unknown as {
    usuario?: {
      id?: string | number;
      rol?: string;
    } | null;
  };

  if (!ctx?.usuario?.id) {
    throw new GraphQLError('Debés iniciar sesión para realizar esta acción', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }

  const rolActual = String(ctx.usuario.rol ?? '').toLowerCase();
  if (rolActual !== 'admin') {
    throw new GraphQLError('No tenés permisos de administrador', {
      extensions: { code: 'FORBIDDEN' },
    });
  }

  return {
    id: String(ctx.usuario.id),
    rol: 'admin',
  };
}
export async function listarResenas(args: ListarResenasArgs = {}) {
  const limit = Math.min(Math.max(Number(args.limit ?? 20), 1), 100);
  const offset = Math.max(Number(args.offset ?? 0), 0);

  const filtros: string[] = [];
  const params: unknown[] = [];

  if (args.origen && args.origen.trim() !== '') {
    params.push(`%${args.origen.trim()}%`);
    filtros.push(`COALESCE(texto, '') ILIKE $${params.length}`);
  }

  params.push(limit, offset);
  const whereSql = filtros.length > 0 ? `WHERE ${filtros.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT
       id,
       autor,
       texto,
       calificacion,
       creado_en
     FROM comentarios
     ${whereSql}
     ORDER BY id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return rows.map((row) => ({
    id: String(row.id),
    productoId: args.productoId ? String(args.productoId) : '',
    autorId: null,
    autorUsuario: row.autor != null ? String(row.autor) : null,
    calificacion: Number(row.calificacion),
    comentario: row.texto != null ? String(row.texto) : null,
    creadaEn: row.creado_en
      ? new Date(String(row.creado_en)).toISOString()
      : new Date().toISOString(),
  }));
}
