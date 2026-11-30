
import type { UsuarioSesion } from '../tipos';

export function convertirUsuarioGraphql(usuario: UsuarioSesion) {
  return {
    id: String(usuario.id),
    usuario: usuario.username,
    rol: usuario.rol.toUpperCase(),
  };
}
