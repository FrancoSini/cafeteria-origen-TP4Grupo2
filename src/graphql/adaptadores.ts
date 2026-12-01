
import type { UsuarioSesion } from '../tipos';
import type { Rol, Usuario } from './generated/graphql';

function convertirRolGraphql(rolSesion: string): Rol {
  const rol = rolSesion.toUpperCase();

  switch (rol) {
    case 'ADMIN':
      return 'ADMIN';
    case 'BARISTA':
      return 'BARISTA';
    case 'MOZO':
      return 'MOZO';
    case 'CLIENTE':
      return 'CLIENTE';
    default:
      throw new Error('Rol de usuario no reconocido');
  }
}

export function convertirUsuarioGraphql(
  usuario: UsuarioSesion
): Usuario {
  return {
    id: String(usuario.id),
    usuario: usuario.username,
    rol: convertirRolGraphql(usuario.rol),
  };
}
