
import { GraphQLError } from 'graphql';

const MAX_INTENTOS = 5;
const VENTANA_MS = 15 * 60 * 1000;

interface RegistroIntentos {
  cantidad: number;
  expiraEn: number;
}

const intentosLogin = new Map<string, RegistroIntentos>();

export function verificarLimiteLogin(ip: string): void {
  const ahora = Date.now();
  const registro = intentosLogin.get(ip);

  if (!registro || ahora >= registro.expiraEn) {
    intentosLogin.set(ip, {
      cantidad: 1,
      expiraEn: ahora + VENTANA_MS,
    });
    return;
  }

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

  registro.cantidad++;
}

export function reiniciarLimiteLoginParaTests(): void {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('El reinicio del limitador solo está permitido en tests.');
  }

  intentosLogin.clear();
}
