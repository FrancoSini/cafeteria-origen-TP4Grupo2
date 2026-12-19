
import { describe, expect, it } from 'vitest';
import type { Request, Response } from 'express';

import { crearContexto } from '../../src/graphql/contexto';

describe('DataLoader GraphQL - aislamiento por solicitud', () => {
  it('crea una instancia independiente de DataLoader por contexto', () => {
    const req = {
      headers: {},
    } as Request;

    const res = {} as Response;

    const contextoA = crearContexto(req, res);
    const contextoB = crearContexto(req, res);

    expect(contextoA.loaders).toBeDefined();

    expect(contextoA.loaders.productoPorId).not.toBe(
      contextoB.loaders.productoPorId
    );
  });
});
