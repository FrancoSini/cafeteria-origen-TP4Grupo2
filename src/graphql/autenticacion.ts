
import { GraphQLError } from 'graphql';

import * as usuarios from '../services/usuarios.service';
import { crearSesion } from '../middleware/sesion';

import type { ContextoGraphql } from './contexto';
import { convertirUsuarioGraphql } from './adaptadores';

export interface ArgumentosLogin {
  usuario: string;
  contrasena: string;
}

// Seguridad: límite de intentos por dirección IP.
const MAX_INTENTOS = 5;
const VENTANA_MS = 15 * 60 * 1000;

interface RegistroIntentos {
  cantidad: number;
  expiraEn: number;
}

const intentosLogin = new Map<string, RegistroIntentos>();

function verificarLimiteLogin(ip: string): void {
  const ahora = Date.now();
  const registro = intentosLogin.get(ip);

  // Primer intento o ventana de tiempo vencida.
  if (!registro || ahora >= registro.expiraEn) {
    intentosLogin.set(ip, {
      cantidad: 1,
      expiraEn: ahora + VENTANA_MS,
    });
    return;
  }

  // Bloquear si ya se alcanzaron cinco intentos.
  if (registro.cantidad >= MAX_INTENTOS) {
    throw new GraphQLError(
      'Demasiados intentos de inicio de sesión. Intentá nuevamente más tarde.',
      {
        extensions: {
          code: 'TOO_MANY_REQUESTS',
        },
      }
    );
  }

  // Registrar el intento antes de autenticar.
  registro.cantidad++;
}

export async function iniciarSesionGraphql(
  args: ArgumentosLogin,
  contexto: ContextoGraphql
) {
  const username = args.usuario.trim();
  const password = args.contrasena;

  // Validación de datos obligatorios.
  if (!username || !password) {
    throw new GraphQLError('Falta usuario o contraseña.', {
      extensions: {
        code: 'BAD_USER_INPUT',
      },
    });
  }

  // Seguridad: controlar cada intento de autenticación.
  // Se ejecuta también cuando se usan alias GraphQL.
  verificarLimiteLogin(
    contexto.req.ip ??
      contexto.req.socket.remoteAddress ??
      'desconocida'
  );

  // Reutilizamos la autenticación existente del TP4.
  const usuario = await usuarios.autenticar(username, password);

  if (!usuario) {
    throw new GraphQLError('Credenciales inválidas.', {
      extensions: {
        code: 'UNAUTHENTICATED',
      },
    });
  }

  // Reutilizamos las sesiones y cookies existentes del TP4.
  crearSesion(contexto.req, contexto.res, {
    id: usuario.id,
    username: usuario.username,
    rol: usuario.rol,
    nombre: usuario.nombre,
  });

  // Devolvemos solamente los datos públicos del usuario.
  return convertirUsuarioGraphql({
    id: usuario.id,
    username: usuario.username,
    rol: usuario.rol,
    nombre: usuario.nombre,
  });
}
