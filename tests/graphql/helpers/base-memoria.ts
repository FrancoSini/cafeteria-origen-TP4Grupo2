/**
 * Base PostgreSQL en memoria para los tests (PGlite: PostgreSQL compilado a
 * WebAssembly). Se carga con el MISMO esquema de docker/initdb, así que los
 * tests ejecutan el SQL real de los servicios sin necesitar Docker.
 *
 * Uso:
 *   const base = await crearBaseEnMemoria();   // beforeAll
 *   base.conectar();                            // beforeEach (redirige db.query)
 *   await base.vaciar();                        // beforeEach
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { QueryResult, QueryResultRow } from 'pg';
import { vi } from 'vitest';

import * as db from '../../../src/db';
import { sesiones } from '../../../src/middleware/sesion';
import type { Rol } from '../../../src/tipos';

const ESQUEMA = readFileSync(
  join(__dirname, '../../../docker/initdb/01-esquema.sql'),
  'utf8'
);

export interface BaseEnMemoria {
  pg: PGlite;
  /** Texto de cada consulta SQL ejecutada desde el último vaciar(). */
  consultas: string[];
  conectar(): void;
  vaciar(): Promise<void>;
  cerrar(): Promise<void>;
}

export async function crearBaseEnMemoria(): Promise<BaseEnMemoria> {
  const pg = new PGlite();
  await pg.exec(ESQUEMA);
  const consultas: string[] = [];

  return {
    pg,
    consultas,
    conectar() {
      vi.spyOn(db, 'query').mockImplementation(
        async <T extends QueryResultRow>(text: string, params: unknown[] = []) => {
          consultas.push(text);
          const r = await pg.query<T>(text, params);
          const resultado: QueryResult<T> = {
            rows: r.rows,
            rowCount: r.affectedRows ?? r.rows.length,
            command: '',
            oid: 0,
            fields: [],
          };
          return resultado;
        }
      );
    },
    async vaciar() {
      consultas.length = 0;
      // Vacía todas las tablas del esquema (también las que se agreguen).
      const { rows } = await pg.query<{ tablename: string }>(
        "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
      );
      const tablas = rows.map((r) => `"${r.tablename}"`).join(', ');
      await pg.exec(`TRUNCATE ${tablas} RESTART IDENTITY CASCADE`);
    },
    async cerrar() {
      await pg.close();
    },
  };
}

/** Crea una sesión del TP4 y devuelve los headers para usarla. */
export function sesionDe(
  id: number,
  username: string,
  rol: Rol
): { Cookie: string; 'x-csrf-token': string } {
  const sid = `sid-test-${username}-${id}`;
  const csrf = `csrf-test-${username}`;
  sesiones.set(sid, {
    usuario: { id, username, nombre: username, rol },
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
    csrfToken: csrf,
  });
  return { Cookie: `sid=${sid}; csrf=${csrf}`, 'x-csrf-token': csrf };
}

/** Usuarios de prueba (id 1 a 4). La contraseña no importa en estos tests. */
export async function sembrarUsuarios(base: BaseEnMemoria): Promise<void> {
  await base.pg.exec(`
    INSERT INTO usuarios (username, password, rol, nombre) VALUES
      ('valentina', 'hash', 'admin', 'Valentina'),
      ('barista', 'hash', 'barista', 'Barista'),
      ('mozo', 'hash', 'mozo', 'Mozo'),
      ('cliente', 'hash', 'cliente', 'Cliente');
  `);
}

/** Inserta el catálogo real del dominio (src/catalogo.ts). */
export async function sembrarCatalogo(base: BaseEnMemoria): Promise<void> {
  const { CATALOGO } = await import('../../../src/catalogo');
  for (const p of CATALOGO) {
    await base.pg.query(
      `INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [p.nombre, p.tipo, p.variedad, p.tamano, p.gramos, p.precio_base, p.precio_por_gramo, p.descripcion]
    );
  }
}
