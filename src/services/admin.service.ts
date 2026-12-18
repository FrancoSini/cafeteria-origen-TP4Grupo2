/**
 * Administración: usuarios, reporte por origen y prueba de conexión.
 *
 * Reciben datos ya validados por el resolver (que también controla el rol).
 * Acá quedan las reglas de negocio y el SQL parametrizado.
 */
import * as db from '../db';
import { hacerPing, hostPermitido } from './conexion.service';
import { ErrorDominio } from './errores';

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

export async function listarUsuarios(): Promise<UsuarioAdminDto[]> {
  // Nunca se selecciona la columna password.
  const { rows } = await db.query<FilaUsuario>('SELECT id, username, rol FROM usuarios ORDER BY id');
  return rows.map(aDto);
}

export async function cambiarRol(
  adminId: number,
  { usuarioId, rol }: { usuarioId: number; rol: RolGraphql }
): Promise<UsuarioAdminDto> {
  // Falla 19 del TP4: nadie puede cambiarse su propio rol.
  if (usuarioId === adminId) {
    throw new ErrorDominio('PROHIBIDO', 'No podés cambiar tu propio rol.');
  }

  const { rows: actuales } = await db.query<FilaUsuario>(
    'SELECT id, username, rol FROM usuarios WHERE id = $1',
    [usuarioId]
  );
  const objetivo = actuales[0];
  if (!objetivo) {
    throw new ErrorDominio('NO_ENCONTRADO', 'Usuario no encontrado.');
  }

  if (objetivo.rol.toLowerCase() === 'admin' && rol !== 'ADMIN') {
    const { rows } = await db.query<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM usuarios WHERE LOWER(rol) = 'admin'"
    );
    if (Number(rows[0]?.total ?? 0) <= 1) {
      throw new ErrorDominio('ENTRADA_INVALIDA', 'No se puede quitar el rol al único administrador.');
    }
  }

  const { rows } = await db.query<FilaUsuario>(
    'UPDATE usuarios SET rol = $1 WHERE id = $2 RETURNING id, username, rol',
    [rol.toLowerCase(), usuarioId]
  );
  return aDto(rows[0]);
}

export async function obtenerReportePorOrigen({
  desde,
  hasta,
}: {
  desde?: string | null;
  hasta?: string | null;
}): Promise<ReporteOrigenDto[]> {
  // `hasta` es inclusivo: se toma hasta el final de ese día.
  const inicio = desde ? new Date(desde) : null;
  const fin = hasta ? new Date(Date.parse(hasta) + 24 * 60 * 60 * 1000) : null;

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
    [inicio, fin]
  );

  return rows.map((f) => ({
    origen: f.origen,
    unidades: Number(f.unidades),
    facturado: Number(f.facturado),
  }));
}

export async function probarConexion(host: string): Promise<boolean> {
  // Falla 20: solo hosts de la lista blanca. El mensaje no repite el host recibido.
  if (!hostPermitido(host)) {
    throw new ErrorDominio('ENTRADA_INVALIDA', 'Host no permitido.');
  }
  return hacerPing(host);
}
