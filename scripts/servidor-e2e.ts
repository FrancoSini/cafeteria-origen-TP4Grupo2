/**
 * Servidor para los E2E (npm run test:e2e lo levanta solo).
 *
 * Es el servidor REAL (src/server.ts, Express + Apollo) con NODE_ENV=test y
 * una base PostgreSQL en memoria (PGlite) cargada con el esquema de Docker.
 * Así los E2E no necesitan Docker y arrancan siempre limpios.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

import * as db from '../src/db';

async function main(): Promise<void> {
  const pg = new PGlite();
  await pg.exec(readFileSync(join(__dirname, '../docker/initdb/01-esquema.sql'), 'utf8'));

  db.usarEjecutorDeTest(async (text, params) => {
    const r = await pg.query(text, params);
    return { rows: r.rows as Record<string, unknown>[], rowCount: r.affectedRows ?? r.rows.length, command: '', oid: 0, fields: [] };
  });

  await import('../src/server');
}

main().catch((error: unknown) => {
  console.error('[e2e] no se pudo levantar el servidor:', error);
  process.exit(1);
});
