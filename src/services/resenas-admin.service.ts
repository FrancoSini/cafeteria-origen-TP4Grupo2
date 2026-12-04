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

