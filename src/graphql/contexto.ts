
import type { Request } from 'express';
import { obtenerSesion } from '../middleware/sesion';

export function crearContexto(req: Request) {
  const sesion = obtenerSesion(req);

  return {
    usuario: sesion?.usuario ?? null,
  };
}

export type ContextoGraphql = ReturnType<typeof crearContexto>;
