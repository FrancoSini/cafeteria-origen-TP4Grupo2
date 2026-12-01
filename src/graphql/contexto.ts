
import type { Request, Response } from 'express';

import { obtenerSesion } from '../middleware/sesion';

import {
  buscarProductosPorIds,
  crearDataLoaders,
} from './dataloaders';

export function crearContexto(
  req: Request,
  res: Response
) {
  const sesion = obtenerSesion(req);

  return {
    req,
    res,
    usuario: sesion?.usuario ?? null,

    // Cada solicitud recibe su propia instancia.
    // No se comparte caché con otros usuarios.
    loaders: crearDataLoaders(buscarProductosPorIds),
  };
}

export type ContextoGraphql =
  ReturnType<typeof crearContexto>;
