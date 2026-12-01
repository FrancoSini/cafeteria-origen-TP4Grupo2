
import { GraphQLError } from 'graphql';
import type { Request } from 'express';

const MAX_INTENTOS = 5;
const VENTANA_MS = 15 * 60 * 1000;

interface RegistroIntentos {
  cantidad: number;
  expiraEn: number;
}

// Solo contabiliza autenticaciones fallidas por IP.
const intentosFallidos = new Map<string, RegistroIntentos>();

// Contabiliza cada ejecución de login dentro de una petición HTTP.
let intentosPorSolicitud = new WeakMap<Request, number>();

function obtenerIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? 'desconocida';
}

function errorLimiteLogin(): GraphQLError {
  return new GraphQLError(
    'Demasiados intentos de inicio de sesión. Intentá nuevamente más tarde.',
    {
      extensions: {
        code: 'TOO_MANY_REQUESTS',
      },
    }
  );
}

export function verificarLimiteLogin(req: Request): void {
  // Primero verificamos el límite por solicitud.
  // Esto evita que los alias GraphQL salteen la protección.
  const cantidadSolicitud = intentosPorSolicitud.get(req) ?? 0;

  if (cantidadSolicitud >= MAX_INTENTOS) {
    throw errorLimiteLogin();
  }

  intentosPorSolicitud.set(req, cantidadSolicitud + 1);

  // Después verificamos los fallos acumulados por IP.
  const ip = obtenerIp(req);
  const registro = intentosFallidos.get(ip);

  if (!registro) {
    return;
  }

  if (Date.now() >= registro.expiraEn) {
    intentosFallidos.delete(ip);
    return;
  }

  if (registro.cantidad >= MAX_INTENTOS) {
    throw errorLimiteLogin();
  }
}

export function registrarFalloLogin(req: Request): void {
  const ip = obtenerIp(req);
  const ahora = Date.now();

  const registro = intentosFallidos.get(ip);

  if (!registro || ahora >= registro.expiraEn) {
    intentosFallidos.set(ip, {
      cantidad: 1,
      expiraEn: ahora + VENTANA_MS,
    });
    return;
  }

  registro.cantidad++;
}

// Utilidad exclusiva para aislar los tests.
export function reiniciarLimiteLoginParaTests(): void {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error(
      'El reinicio del limitador solo está permitido en tests.'
    );
  }

  intentosFallidos.clear();
  intentosPorSolicitud = new WeakMap<Request, number>();
}
