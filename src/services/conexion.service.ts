import { spawn } from 'node:child_process';

/**
 * Falla 20 del TP4 (inyección de comandos): el host se valida contra una
 * LISTA BLANCA y el proceso se lanza con spawn, argumentos separados y
 * shell: false. Nunca se arma una línea de comandos con texto del usuario.
 */
export const HOSTS_PERMITIDOS: ReadonlySet<string> = new Set(['db', 'localhost', '127.0.0.1']);

const TIMEOUT_MS = 5000;

export function hostPermitido(host: string): boolean {
  return HOSTS_PERMITIDOS.has(host.trim());
}

/** Hace un ping al host (ya validado). Resuelve true si responde. */
export function hacerPing(host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const proceso = spawn('ping', ['-c', '1', host], { shell: false, timeout: TIMEOUT_MS });
    proceso.on('error', () => resolve(false));
    proceso.on('close', (codigo: number | null) => resolve(codigo === 0));
  });
}
