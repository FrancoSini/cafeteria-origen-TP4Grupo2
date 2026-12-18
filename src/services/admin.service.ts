import { z } from 'zod';

import * as db from '../db';
import type { ContextoGraphql } from '../graphql/contexto';
import {
  errorDeZod,
  errorEntrada,
  errorNoEncontrado,
  errorSinPermiso,
  errorSinSesion,
} from '../graphql/errores';
import { hacerPing, hostPermitido } from './conexion.service';

const ROLES_VALIDOS = ['ADMIN', 'BARISTA', 'MOZO', 'CLIENTE'] as const;

export type RolGraphql = (typeof ROLES_VALIDOS)[number];

export interface UsuarioAdminDto {
  id: string;
  usuario: string;
  rol: RolGraphql;
}

export interface ReporteOrigenDto {
  origen: string;
  unidades: number;
  facturado: number;
}

interface FilaUsuario {
  id: number;
  username: string;
  rol: string;
}

function normalizarRol(rolDb: string): RolGraphql {
  const upper = rolDb.trim().toUpperCase();
  return (ROLES_VALIDOS as readonly string[]).includes(upper) ? (upper as RolGraphql) : 'CLIENTE';
}

function aDto(fila: FilaUsuario): UsuarioAdminDto {
  return { id: String(fila.id), usuario: fila.username, rol: normalizarRol(fila.rol) };
}

/** Falla 30: el rol se controla en cada resolver sensible, no en el front. */
export function exigirAdmin(contexto: ContextoGraphql): { id: number } {
  if (!contexto.usuario) {
    throw errorSinSesion();
  }
  if (contexto.usuario.rol.toLowerCase() !== 'admin') {
    throw errorSinPermiso('No tenés permisos de administrador.');
  }
  return { id: Number(contexto.usuario.id) };
}

export async function listarUsuariosService(contexto: ContextoGraphql): Promise<UsuarioAdminDto[]> {
  exigirAdmin(contexto);
  // Nunca se selecciona la columna password.
  const { rows } = await db.query<FilaUsuario>('SELECT id, username, rol FROM usuarios ORDER BY id');
  return rows.map(aDto);
}

const cambiarRolSchema = z.object({
  usuarioId: z.string().regex(/^\d+$/, 'El id de usuario no es válido.').transform(Number),
  rol: z.enum(ROLES_VALIDOS, { message: 'El rol indicado no es válido.' }),
});

export async function cambiarRolService(
  input: { usuarioId: string; rol: string },
  contexto: ContextoGraphql
): Promise<UsuarioAdminDto> {
  const yo = exigirAdmin(contexto);

  const parsed = cambiarRolSchema.safeParse(input);
  if (!parsed.success) throw errorDeZod(parsed.error);
  const { usuarioId, rol } = parsed.data;

  // Falla 19 del TP4: nadie puede cambiarse su propio rol.
  if (usuarioId === yo.id) {
    throw errorSinPermiso('No podés cambiar tu propio rol.');
  }

  const { rows: actuales } = await db.query<FilaUsuario>(
    'SELECT id, username, rol FROM usuarios WHERE id = $1',
    [usuarioId]
  );
  const objetivo = actuales[0];
  if (!objetivo) {
    throw errorNoEncontrado('Usuario no encontrado.');
  }

  if (objetivo.rol.toLowerCase() === 'admin' && rol !== 'ADMIN') {
    const { rows } = await db.query<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM usuarios WHERE LOWER(rol) = 'admin'"
    );
    if (Number(rows[0]?.total ?? 0) <= 1) {
      throw errorEntrada('No se puede quitar el rol al único administrador.');
    }
  }

  const { rows } = await db.query<FilaUsuario>(
    'UPDATE usuarios SET rol = $1 WHERE id = $2 RETURNING id, username, rol',
    [rol.toLowerCase(), usuarioId]
  );
  return aDto(rows[0]);
}

const fechaOpcional = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'La fecha debe tener formato ISO 8601 (AAAA-MM-DD).')
  .nullish();

const reporteSchema = z.object({ desde: fechaOpcional, hasta: fechaOpcional });

export async function obtenerReportePorOrigen(
  args: { desde?: string | null; hasta?: string | null },
  contexto: ContextoGraphql
): Promise<ReporteOrigenDto[]> {
  exigirAdmin(contexto);

  const parsed = reporteSchema.safeParse(args);
  if (!parsed.success) throw errorDeZod(parsed.error);

  // `hasta` es inclusivo: se toma hasta el final de ese día.
  const desde = parsed.data.desde ? new Date(parsed.data.desde) : null;
  const hasta = parsed.data.hasta ? new Date(Date.parse(parsed.data.hasta) + 24 * 60 * 60 * 1000) : null;

  const { rows } = await db.query<{ origen: string; unidades: number | string; facturado: number | string }>(
    `SELECT pr.variedad AS origen,
            SUM(pi.cantidad)::int AS unidades,
            ROUND(SUM(pi.cantidad * pi.precio_unitario))::int AS facturado
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
       JOIN pedidos pe ON pe.id = pi.pedido_id
      WHERE pr.variedad IS NOT NULL
        AND UPPER(pe.estado) <> 'CANCELADO'
        AND ($1::timestamptz IS NULL OR pe.creado_en >= $1)
        AND ($2::timestamptz IS NULL OR pe.creado_en < $2)
      GROUP BY pr.variedad
      ORDER BY pr.variedad`,
    [desde, hasta]
  );

  return rows.map((f) => ({
    origen: f.origen,
    unidades: Number(f.unidades),
    facturado: Number(f.facturado),
  }));
}

const hostSchema = z.string().trim().min(1, 'Indicá un host.').max(255, 'El host es demasiado largo.');

export async function probarConexionService(host: string, contexto: ContextoGraphql): Promise<boolean> {
  exigirAdmin(contexto);

  const parsed = hostSchema.safeParse(host);
  if (!parsed.success) throw errorDeZod(parsed.error);

  // El mensaje no repite el host recibido (no refleja la entrada del usuario).
  if (!hostPermitido(parsed.data)) {
    throw errorEntrada('Host no permitido.');
  }
  return hacerPing(parsed.data);
}
