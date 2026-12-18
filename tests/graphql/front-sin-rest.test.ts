import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const JS = join(__dirname, '../../src/public/js');
const archivos = readdirSync(JS).filter((f) => f.endsWith('.js'));
const leer = (f: string) => readFileSync(join(JS, f), 'utf8');

describe('El front habla solo con /graphql (CA-65)', () => {
  it('CA-65.1: solo graphql.js llama a fetch', () => {
    const conFetch = archivos.filter((f) => /\bfetch\s*\(/.test(leer(f)));
    expect(conFetch).toEqual(['graphql.js']);
  });

  it('CA-65.2: la única ruta REST que aparece es /api/admin/imagenes', () => {
    const rutas = archivos.flatMap((f) => (leer(f).match(/\/api\/[\w/-]*/g) ?? []).map((r) => `${f}: ${r}`));
    expect(rutas).toEqual(['graphql.js: /api/admin/imagenes']);
  });

  it('CA-65.3: todas las operaciones tienen nombre', () => {
    const anonimas = archivos.flatMap((f) =>
      (leer(f).match(/`\s*(query|mutation)\s*[{(]/g) ?? []).map((o) => `${f}: ${o.trim()}`)
    );
    expect(anonimas).toEqual([]);
  });

  it('CA-65: el sitio lee y crea reseñas por GraphQL', () => {
    const app = leer('app.js');
    expect(app).toMatch(/query \w+[^`]*resenas\s*\(/);
    expect(app).toMatch(/mutation \w+[^`]*crearResena\s*\(/);
  });
});
