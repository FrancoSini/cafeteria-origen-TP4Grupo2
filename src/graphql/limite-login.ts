
import { GraphQLError } from 'graphql';
import type { Request } from 'express';

const MAX_INTENTOS = 5;
const VENTANA_MS = 15 * 60 * 1000;

interface RegistroIntentos {
  cantidad: number;
  expiraEn: number;
}

// Intentos fallidos acumulados por IP.
const intentosFallidos = new Map<string, RegistroIntentos>();

// Autenticaciones que todavía están en ejecución.
const intentosPendientes = new Map<string, number>();

// Cantidad de logins ejecutados en una misma petición HTTP.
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

function obtenerFallosVigentes(ip: string): number {
  const registro = intentosFallidos.get(ip);

  if (!registro) {
    return 0;
  }

  if (Date.now() >= registro.expiraEn) {
    intentosFallidos.delete(ip);
    return 0;
  }

  return registro.cantidad;
}

export function verificarLimiteLogin(req: Request): void {
  const ip = obtenerIp(req);

  // Protección contra múltiples alias en la misma solicitud.
  const cantidadSolicitud = intentosPorSolicitud.get(req) ?? 0;

  if (cantidadSolicitud >= MAX_INTENTOS) {
    throw errorLimiteLogin();
  }

  // Protección contra fuerza bruta y concurrencia.
  const fallidos = obtenerFallosVigentes(ip);
  const pendientes = intentosPendientes.get(ip) ?? 0;

  if (fallidos + pendientes >= MAX_INTENTOS) {
    throw errorLimiteLogin();
  }

  // Reservamos el intento antes de ejecutar autenticación.
  // No existe un await entre comprobar y reservar.
  intentosPorSolicitud.set(req, cantidadSolicitud + 1);
  intentosPendientes.set(ip, pendientes + 1);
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

export function liberarIntentoLogin(req: Request): void {
  const ip = obtenerIp(req);
  const pendientes = intentosPendientes.get(ip) ?? 0;

  if (pendientes <= 1) {
    intentosPendientes.delete(ip);
    return;
  }

  intentosPendientes.set(ip, pendientes - 1);
}

// Exclusivo para aislar las pruebas automatizadas.
export function reiniciarLimiteLoginParaTests(): void {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error(
      'El reinicio del limitador solo está permitido en tests.'
    );
  }

  intentosFallidos.clear();
  intentosPendientes.clear();
  intentosPorSolicitud = new WeakMap<Request, number>();
}
