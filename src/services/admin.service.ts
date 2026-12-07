import { GraphQLError } from 'graphql';
import * as db from '../db';
import type { ContextoGraphql } from '../graphql/contexto';

const ROLES_VALIDOS = ['ADMIN', 'BARISTA', 'MOZO', 'CLIENTE'] as const;

export type RolGraphql = (typeof ROLES_VALIDOS)[number];

export interface UsuarioAdminDto {
  id: string;
  usuario: string;
  rol: RolGraphql;
}

export interface ReporteOrigenDto {
  origen: string;
  totalResenas: number;
  promedioCalificacion: number;
  totalProductos: number;
}

export interface EstadoConexionDto {
  ok: boolean;
  servicio: string;
  mensaje: string;
  latenciaMs: number | null;
  verificadoEn: string;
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

function normalizarRolGraphql(rolDb: unknown): RolGraphql {
  const upper = String(rolDb ?? 'CLIENTE').trim().toUpperCase();
  if ((ROLES_VALIDOS as readonly string[]).includes(upper)) {
    return upper as RolGraphql;
  }
  return 'CLIENTE';
}

export function exigirAdmin(contexto: ContextoGraphql): {
  id: string;
  rol: 'admin';
} {
  const usuario = contexto.usuario as
    | { id?: string | number; rol?: string }
    | null
    | undefined;

  if (!usuario) {
    throw new GraphQLError('Debés iniciar sesión para realizar esta acción', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }

  if (String(usuario.rol ?? '').toLowerCase() !== 'admin') {
    throw new GraphQLError('No tenés permisos de administrador', {
      extensions: { code: 'FORBIDDEN' },
    });
  }

  return {
    id: String(usuario.id ?? ''),
    rol: 'admin',
  };
}

export async function listarUsuariosService(
  args: ListarUsuariosArgs = {},
  contexto: ContextoGraphql
): Promise<UsuarioAdminDto[]> {
  exigirAdmin(contexto);

  const valores: unknown[] = [];
  let where = '';

  if (args.rol) {
    valores.push(String(args.rol).toLowerCase());
    where = 'WHERE LOWER(rol) = $1';
  }

  const sql = `
    SELECT id, usuario, rol
    FROM usuarios
    ${where}
    ORDER BY id ASC
  `;

  const resultado = await db.query(sql, valores);

  return resultado.rows.map((fila: Record<string, unknown>) => ({
    id: String(fila.id),
    usuario: String(fila.usuario),
    rol: normalizarRolGraphql(fila.rol),
  }));
}

export async function cambiarRolService(
  input: CambiarRolInput,
  contexto: ContextoGraphql
): Promise<UsuarioAdminDto> {
  exigirAdmin(contexto);

  const usuarioIdNum = Number(input.usuarioId);
  if (!Number.isInteger(usuarioIdNum) || usuarioIdNum <= 0) {
    throw new GraphQLError('El usuarioId indicado no es válido', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  const nuevoRolUpper = String(input.nuevoRol ?? '').toUpperCase();
  if (!(ROLES_VALIDOS as readonly string[]).includes(nuevoRolUpper)) {
    throw new GraphQLError('El rol indicado no es válido', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  const actualRes = await db.query(
    'SELECT id, usuario, rol FROM usuarios WHERE id = $1',
    [usuarioIdNum]
  );

  if (actualRes.rows.length === 0) {
    throw new GraphQLError('Usuario no encontrado', {
      extensions: { code: 'NOT_FOUND' },
    });
  }

  const usuarioObjetivo = actualRes.rows[0] as Record<string, unknown>;
  const rolActualDb = String(usuarioObjetivo.rol ?? '').toLowerCase();
  const nuevoRolDb = nuevoRolUpper.toLowerCase();

  if (rolActualDb === 'admin' && nuevoRolDb !== 'admin') {
    const adminsRes = await db.query(
      "SELECT COUNT(*)::int AS total FROM usuarios WHERE LOWER(rol) = 'admin'"
    );
    const totalAdmins = Number(adminsRes.rows[0]?.total ?? 0);

    if (totalAdmins <= 1) {
      throw new GraphQLError(
        'No se puede quitar el rol de administrador si es el único administrador del sistema',
        {
          extensions: { code: 'BAD_USER_INPUT' },
        }
      );
    }
  }

  const updateRes = await db.query(
    'UPDATE usuarios SET rol = $1 WHERE id = $2 RETURNING id, usuario, rol',
    [nuevoRolDb, usuarioIdNum]
  );

  const actualizado = updateRes.rows[0] as Record<string, unknown>;

  return {
    id: String(actualizado.id),
    usuario: String(actualizado.usuario),
    rol: normalizarRolGraphql(actualizado.rol),
  };
}

export async function obtenerReportePorOrigen(
  args: ReportePorOrigenArgs = {},
  contexto: ContextoGraphql
): Promise<ReporteOrigenDto[]> {
  exigirAdmin(contexto);

  const valores: unknown[] = [];
  let where = "WHERE p.origen IS NOT NULL AND TRIM(p.origen) <> ''";

  if (args.origen?.trim()) {
    valores.push(args.origen.trim());
    where += ' AND LOWER(p.origen) = LOWER($1)';
  }

  const sql = `
    SELECT
      p.origen AS origen,
      COUNT(DISTINCT p.id)::int AS total_productos,
      COUNT(c.id)::int AS total_resenas,
      COALESCE(ROUND(AVG(c.calificacion)::numeric, 2), 0)::float AS promedio_calificacion
    FROM productos p
    LEFT JOIN comentarios c ON c.producto_id = p.id
    ${where}
    GROUP BY p.origen
    ORDER BY total_resenas DESC, p.origen ASC
  `;

  const resultado = await db.query(sql, valores);

  return resultado.rows.map((fila: Record<string, unknown>) => ({
    origen: String(fila.origen),
    totalResenas: Number(fila.total_resenas ?? 0),
    promedioCalificacion: Number(fila.promedio_calificacion ?? 0),
    totalProductos: Number(fila.total_productos ?? 0),
  }));
}

export async function verificarConexion(
  contexto: ContextoGraphql
): Promise<EstadoConexionDto> {
  exigirAdmin(contexto);

  const inicio = Date.now();
  await db.query('SELECT 1 AS ok');
  const latenciaMs = Date.now() - inicio;

  return {
    ok: true,
    servicio: 'postgresql',
    mensaje: 'Conexión a la base de datos operativa',
    latenciaMs,
    verificadoEn: new Date().toISOString(),
  };
}