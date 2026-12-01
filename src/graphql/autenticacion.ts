
import { GraphQLError } from 'graphql';

import * as usuarios from '../services/usuarios.service';
import { crearSesion } from '../middleware/sesion';

import type { ContextoGraphql } from './contexto';
import { convertirUsuarioGraphql } from './adaptadores';

import {
  verificarLimiteLogin,
  registrarFalloLogin,
} from './limite-login';

export interface ArgumentosLogin {
  usuario: string;
  contrasena: string;
}

export async function iniciarSesionGraphql(
  args: ArgumentosLogin,
  contexto: ContextoGraphql
) {
  const username = args.usuario.trim();
  const password = args.contrasena;

  if (!username || !password) {
    throw new GraphQLError('Falta usuario o contraseña.', {
      extensions: {
        code: 'BAD_USER_INPUT',
      },
    });
  }

  // Controlamos el límite por solicitud y los fallos por IP.
  verificarLimiteLogin(contexto.req);

  // Reutilizamos la autenticación existente del TP4.
  const usuario = await usuarios.autenticar(username, password);

  if (!usuario) {
    // Solo contabilizamos el intento si la autenticación falló.
    registrarFalloLogin(contexto.req);

    throw new GraphQLError('Credenciales inválidas.', {
      extensions: {
        code: 'UNAUTHENTICATED',
      },
    });
  }

  // Un login correcto no suma al contador de fallos por IP.
  crearSesion(contexto.req, contexto.res, {
    id: usuario.id,
    username: usuario.username,
    rol: usuario.rol,
    nombre: usuario.nombre,
  });

  return convertirUsuarioGraphql({
    id: usuario.id,
    username: usuario.username,
    rol: usuario.rol,
    nombre: usuario.nombre,
  });
}
