
import type { Request, Response } from 'express';
import { obtenerSesion } from '../middleware/sesion';

export function crearContexto(req: Request, res: Response) {
  const sesion = obtenerSesion(req);

  return {
    req,
    res,
    usuario: sesion?.usuario ?? null,
  };
}

export type ContextoGraphql = ReturnType<typeof crearContexto>;
