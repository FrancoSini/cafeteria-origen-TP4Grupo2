/**
 * Helper que controla el rol (falla 30 y fallas 18–19 del TP4).
 *
 * Cada resolver protegido lo llama ANTES de tocar un servicio. El rol de la
 * sesión viene de la base en minúscula (`barista`); se compara en mayúsculas
 * para que coincida con el enum Rol del esquema.
 */
import type { UsuarioSesion } from '../tipos';
import { errorSinPermiso, errorSinSesion } from './errores';

type RolGraphql = 'ADMIN' | 'BARISTA' | 'MOZO' | 'CLIENTE';

/** Barista, mozo y admin: ven la cola y los pedidos de las mesas. */
export const PERSONAL: ReadonlySet<RolGraphql> = new Set(['BARISTA', 'MOZO', 'ADMIN']);
/** Barista y admin: cambian el estado de un pedido. */
export const CAMBIAN_ESTADO: ReadonlySet<RolGraphql> = new Set(['BARISTA', 'ADMIN']);
/** Solo admin: catálogo, usuarios, reportes y diagnóstico de conexión. */
export const SOLO_ADMIN: ReadonlySet<RolGraphql> = new Set(['ADMIN']);

/** Lanza UNAUTHENTICATED sin sesión y FORBIDDEN con un rol fuera de `roles`. */
export function exigirRol(
  contexto: { usuario: UsuarioSesion | null },
  roles: ReadonlySet<RolGraphql>
): UsuarioSesion {
  if (!contexto.usuario) throw errorSinSesion();
  if (!roles.has(contexto.usuario.rol.toUpperCase() as RolGraphql)) throw errorSinPermiso();
  return contexto.usuario;
}

/** Solo exige una sesión, con cualquier rol (reseñas, cambio de contraseña). */
export function exigirSesion(contexto: { usuario: UsuarioSesion | null }, mensaje?: string): UsuarioSesion {
  if (!contexto.usuario) throw errorSinSesion(mensaje);
  return contexto.usuario;
}
