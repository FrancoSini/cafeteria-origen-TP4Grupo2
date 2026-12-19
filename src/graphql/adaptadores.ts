import { describirOrigen } from '../catalogo';

import type { UsuarioSesion, ProductoConPrecio } from '../tipos';
import type {
  Rol,
  Usuario,
  TipoProducto,
  Producto,
} from './generated/graphql';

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

function convertirTipoProductoGraphql(tipo: string): TipoProducto {
  const valor = tipo.toUpperCase();

  switch (valor) {
    case 'ESPRESSO':
      return 'ESPRESSO';
    case 'FILTRADO':
      return 'FILTRADO';
    case 'PASTELERIA':
      return 'PASTELERIA';
    default:
      throw new Error('Tipo de producto no reconocido');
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

export function convertirProductoGraphql(
  producto: ProductoConPrecio
): Producto {
  return {
    id: String(producto.id),
    nombre: producto.nombre,
    tipo: convertirTipoProductoGraphql(producto.tipo),
    variedad: producto.variedad,
    origen: describirOrigen(producto.variedad),
    tamano: producto.tamano,
    gramos: producto.gramos,
    precioBase: Number(producto.precio_base),
    precioPorGramo: Number(producto.precio_por_gramo),
    precio: producto.precio,
    descripcion: producto.descripcion,
  };
}
