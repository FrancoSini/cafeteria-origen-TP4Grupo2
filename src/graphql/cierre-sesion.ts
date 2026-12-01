
import { destruirSesion } from '../middleware/sesion';
import type { ContextoGraphql } from './contexto';

export function cerrarSesionGraphql(
  contexto: ContextoGraphql
): boolean {
  destruirSesion(contexto.req);
  return true;
}
