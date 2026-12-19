/**
 * Mutaciones resetear y sembrar (CA-80): SOLO existen con NODE_ENV=test,
 * para que los E2E arranquen siempre con los mismos datos.
 *
 * Dos barreras para que nunca lleguen a producción:
 *  1. No están en schema.graphql: se agregan al SDL solo en test, así que en
 *     producción Apollo rechaza la operación (GRAPHQL_VALIDATION_FAILED).
 *  2. El resolver vuelve a comprobar el entorno antes de borrar nada.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import * as db from '../db';
import { inicializarBase } from '../inicializar';
import { sesiones } from '../middleware/sesion';
import { errorSinPermiso } from './errores';
import { reiniciarLimiteLoginParaTests } from './limite-login';

const SDL_TEST = `
extend type Mutation {
  "Solo NODE_ENV=test. Borra todos los datos."
  resetear: Boolean!
  "Solo NODE_ENV=test. Carga usuarios, mesas y catálogo."
  sembrar: Boolean!
}
`;

export const esEntornoTest = (entorno: string | undefined): boolean => entorno === 'test';

export function construirTypeDefs(entorno: string | undefined): string {
  const base = readFileSync(join(__dirname, 'schema.graphql'), 'utf8');
  return esEntornoTest(entorno) ? base + SDL_TEST : base;
}

// Orden: primero las tablas que referencian a otras. DELETE y no TRUNCATE,
// porque origen_app no tiene permiso de TRUNCATE (mínimos privilegios).
const TABLAS = ['pedido_items', 'pedidos', 'comentarios', 'mesas', 'productos', 'usuarios'] as const;

export function resolversDeTest(entorno: string | undefined) {
  function exigirTest(): void {
    if (!esEntornoTest(entorno)) throw errorSinPermiso('Operación disponible solo en el entorno de test.');
  }

  return {
    Mutation: {
      resetear: async (): Promise<boolean> => {
        exigirTest();
        for (const tabla of TABLAS) await db.query(`DELETE FROM ${tabla}`);
        sesiones.clear();
        reiniciarLimiteLoginParaTests();
        return true;
      },
      sembrar: async (): Promise<boolean> => {
        exigirTest();
        await inicializarBase();
        return true;
      },
    },
  };
}
