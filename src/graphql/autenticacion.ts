
import { GraphQLError } from 'graphql';

import * as usuarios from '../services/usuarios.service';
import { crearSesion } from '../middleware/sesion';

import type { ContextoGraphql } from './contexto';
import { convertirUsuarioGraphql } from './adaptadores';

import {
  verificarLimiteLogin,
  registrarFalloLogin,
  liberarIntentoLogin,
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

  // Verificamos y reservamos un intento antes de autenticar.
  verificarLimiteLogin(contexto.req);

  try {
    // Reutilizamos el servicio de autenticación del TP4.
    const usuario = await usuarios.autenticar(username, password);

    if (!usuario) {
      // Solo se acumulan las autenticaciones fallidas.
      registrarFalloLogin(contexto.req);

      throw new GraphQLError('Credenciales inválidas.', {
        extensions: {
          code: 'UNAUTHENTICATED',
        },
      });
    }

    // Reutilizamos las sesiones y cookies del TP4.
    crearSesion(contexto.req, contexto.res, {
      id: usuario.id,
      username: usuario.username,
      rol: usuario.rol,
      nombre: usuario.nombre,
    });

    // Devolvemos únicamente los datos públicos.
    return convertirUsuarioGraphql({
      id: usuario.id,
      username: usuario.username,
      rol: usuario.rol,
      nombre: usuario.nombre,
    });
  } finally {
    // Liberamos siempre el intento pendiente.
    // También se ejecuta si la autenticación genera un error.
    liberarIntentoLogin(contexto.req);
  }
}
