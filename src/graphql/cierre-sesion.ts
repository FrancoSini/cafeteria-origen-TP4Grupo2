
import { destruirSesion } from '../middleware/sesion';
import type { ContextoGraphql } from './contexto';

export function cerrarSesionGraphql(
  contexto: ContextoGraphql
): boolean {
  // Invalidamos la sesión almacenada en el servidor.
  destruirSesion(contexto.req);

  // Indicamos al navegador que elimine las cookies del TP4.
  contexto.res.clearCookie('sid', { path: '/' });
  contexto.res.clearCookie('csrf', { path: '/' });

  return true;
}
