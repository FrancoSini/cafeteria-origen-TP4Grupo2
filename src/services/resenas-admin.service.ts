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

export async function crearResenaService(
  input: CrearResenaInput,
  contexto: ContextoGraphql
) {
  const productoIdNum = Number(input.productoId);
  if (!Number.isInteger(productoIdNum) || productoIdNum <= 0) {
    throw new GraphQLError('El ID de producto no es válido', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  if (
    !Number.isInteger(input.calificacion) ||
    input.calificacion < 1 ||
    input.calificacion > 5
  ) {
    throw new GraphQLError('La calificación debe ser un número entero entre 1 y 5', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  const textoLimpio = (input.comentario ?? '').trim();
  if (textoLimpio.length > MAX_COMENTARIO_CARACTERES) {
    throw new GraphQLError(
      `El comentario no puede superar los ${MAX_COMENTARIO_CARACTERES} caracteres`,
      {
        extensions: { code: 'BAD_USER_INPUT' },
      }
    );
  }

  const productoExiste = await db.query(
    'SELECT id FROM productos WHERE id = $1',
    [productoIdNum]
  );
  if (productoExiste.rows.length === 0) {
    throw new GraphQLError('El producto indicado no existe', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  const ctx = contexto as unknown as {
    usuario?: {
      usuario?: string;
      username?: string;
    } | null;
  };

  const autor = ctx?.usuario?.usuario ?? ctx?.usuario?.username ?? 'anonimo';

  const { rows } = await db.query(
    `INSERT INTO comentarios (autor, texto, calificacion)
     VALUES ($1, $2, $3)
     RETURNING id, autor, texto, calificacion, creado_en`,
    [autor, textoLimpio.length > 0 ? textoLimpio : null, input.calificacion]
  );

  const creada = rows[0];
  return {
    id: String(creada.id),
    productoId: String(productoIdNum),
    autorId: null,
    autorUsuario: creada.autor != null ? String(creada.autor) : autor,
    calificacion: Number(creada.calificacion),
    comentario: creada.texto != null ? String(creada.texto) : null,
    creadaEn: creada.creado_en
      ? new Date(String(creada.creado_en)).toISOString()
      : new Date().toISOString(),
  };
}

export async function listarUsuariosService(
  args: ListarUsuariosArgs = {},
  contexto: ContextoGraphql
) {
  exigirAdmin(contexto);

  const params: unknown[] = [];
  let whereSql = '';

  if (args.rol) {
    params.push(aRolDb(args.rol));
    whereSql = 'WHERE LOWER(rol) = $1';
  }

  const { rows } = await db.query(
    `SELECT id, username, rol
     FROM usuarios
     ${whereSql}
     ORDER BY id ASC`,
    params
  );

  return rows.map((usuario) => ({
    id: String(usuario.id),
    usuario: String(usuario.username),
    rol: aRolGraphql(usuario.rol),
  }));
}

export async function cambiarRolService(
  input: CambiarRolInput,
  contexto: ContextoGraphql
) {
  exigirAdmin(contexto);

  const usuarioIdNum = Number(input.usuarioId);
  if (!Number.isInteger(usuarioIdNum) || usuarioIdNum <= 0) {
    throw new GraphQLError('El ID de usuario no es válido', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  const rolDestinoGraphql = aRolGraphql(input.nuevoRol);
  const rolDestinoDb = aRolDb(rolDestinoGraphql);

  const actualRes = await db.query(
    'SELECT id, username, rol FROM usuarios WHERE id = $1',
    [usuarioIdNum]
  );

  if (actualRes.rows.length === 0) {
    throw new GraphQLError('El usuario no existe', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  const actual = actualRes.rows[0];
  const rolActualDb = String(actual.rol ?? '').toLowerCase();

  if (rolActualDb === 'admin' && rolDestinoDb !== 'admin') {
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

  const actualizadoRes = await db.query(
    `UPDATE usuarios
     SET rol = $1
     WHERE id = $2
     RETURNING id, username, rol`,
    [rolDestinoDb, usuarioIdNum]
  );

  const actualizado = actualizadoRes.rows[0];
  return {
    id: String(actualizado.id),
    usuario: String(actualizado.username),
    rol: aRolGraphql(actualizado.rol),
  };
}

export async function obtenerReportePorOrigen(
  args: ReportePorOrigenArgs = {},
  contexto: ContextoGraphql
) {
  exigirAdmin(contexto);

  const params: unknown[] = [];
  let whereSql = '';

  if (args.origen && args.origen.trim() !== '') {
    params.push(`%${args.origen.trim()}%`);
    whereSql = `WHERE COALESCE(p.variedad, '') ILIKE $1`;
  }

  const resumenResenas = await db.query(
    `SELECT
       COUNT(*)::int AS total_resenas,
       COALESCE(ROUND(AVG(calificacion)::numeric, 2)::float, 0) AS promedio_calificacion
     FROM comentarios`
  );

  const totalResenas = Number(resumenResenas.rows[0]?.total_resenas ?? 0);
  const promedioCalificacion = Number(
    resumenResenas.rows[0]?.promedio_calificacion ?? 0
  );

  const { rows } = await db.query(
    `SELECT
       COALESCE(NULLIF(TRIM(p.variedad), ''), 'Sin origen') AS origen,
       COUNT(p.id)::int AS total_productos
     FROM productos p
     ${whereSql}
     GROUP BY COALESCE(NULLIF(TRIM(p.variedad), ''), 'Sin origen')
     ORDER BY origen ASC`,
    params
  );

  return rows.map((row) => ({
    origen: String(row.origen),
    totalResenas,
    promedioCalificacion,
    totalProductos: Number(row.total_productos ?? 0),
  }));
}

export async function verificarConexion(contexto: ContextoGraphql) {
  exigirAdmin(contexto);

  const inicio = Date.now();
  try {
    await db.query('SELECT 1');
    return {
      ok: true,
      servicio: 'postgresql',
      mensaje: 'Conexión a la base de datos operativa',
      latenciaMs: Date.now() - inicio,
      verificadoEn: new Date().toISOString(),
    };
  } catch {
    return {
      ok: false,
      servicio: 'postgresql',
      mensaje: 'No se pudo verificar la conexión a la base de datos',
      latenciaMs: Date.now() - inicio,
      verificadoEn: new Date().toISOString(),
    };
  }
}