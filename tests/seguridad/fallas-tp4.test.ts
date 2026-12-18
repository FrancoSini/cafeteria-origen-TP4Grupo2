/**
 * Batería de seguridad del TP4, migrada a GraphQL (CA-71.1).
 *
 * Cada bloque repite el ataque del TP4 por la nueva puerta (/graphql) y
 * comprueba que NO tiene efecto. Corre contra PGlite (PostgreSQL real en
 * memoria), así que no necesita Docker. Todo es local: ningún payload sale
 * de este proceso.
 */
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('node:child_process', () => ({ spawn: vi.fn() }));

import { spawn } from 'node:child_process';
import app from '../../src/app';
import config from '../../src/config';
import { reiniciarLimiteLoginParaTests } from '../../src/graphql/limite-login';
import { sesiones } from '../../src/middleware/sesion';
import {
  crearBaseEnMemoria,
  sembrarCatalogo,
  sembrarUsuarios,
  sesionDe,
  type BaseEnMemoria,
} from '../graphql/helpers/base-memoria';

const RAIZ = join(__dirname, '../..');
let base: BaseEnMemoria;

beforeAll(async () => {
  base = await crearBaseEnMemoria();
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  base.conectar();
  await base.vaciar();
  await sembrarUsuarios(base);
  await sembrarCatalogo(base);
  await base.pg.query('INSERT INTO mesas (numero) SELECT generate_series(1, 12)');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(spawn).mockReset();
  sesiones.clear();
  reiniciarLimiteLoginParaTests();
});

const admin = () => sesionDe(1, 'valentina', 'admin');
const cliente = () => sesionDe(4, 'cliente', 'cliente');

function enviar(query: string, variables: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').set(headers).send({ query, variables });
}

const texto = (r: request.Response) => JSON.stringify(r.body);

/** Le pone una contraseña real (hash bcrypt) a un usuario sembrado. */
async function conContrasena(username: string, contrasena: string): Promise<void> {
  await base.pg.query('UPDATE usuarios SET password = $1 WHERE username = $2', [await bcrypt.hash(contrasena, 4), username]);
}

const LOGIN = 'mutation Login($u: String!, $c: String!) { login(usuario: $u, contrasena: $c) { id usuario rol } }';
const YO = 'query Yo { yo { usuario } }';

function cookieSid(r: request.Response): string {
  const cookies = ([] as string[]).concat(r.headers['set-cookie'] ?? []);
  return cookies.find((c) => c.startsWith('sid=')) ?? '';
}

/* ========================= 1–4. Inyección SQL ========================= */
describe('Fallas 1 a 4 · Inyección SQL', () => {
  const MENU = 'query Menu($filtro: FiltroProductoInput) { productos(filtro: $filtro) { nombre descripcion variedad } }';

  it('la búsqueda del catálogo no se amplía con SQL', async () => {
    const payload = "' or '1'='1";
    const r = await enviar(MENU, { filtro: { texto: payload } });
    expect(r.body.data.productos).toEqual([]);
  });

  it('el filtro por origen no se amplía con SQL', async () => {
    const r = await enviar(MENU, { filtro: { origen: "Colombia' OR '1'='1" } });
    expect(r.body.data.productos).toEqual([]);
  });

  it('el filtro por mesa no acepta texto: GraphQL exige un Int', async () => {
    const r = await enviar('query Cola($m: Int) { pedidos(mesaId: $m) { id } }', { m: "1 OR 1=1" }, admin());
    expect(r.body.data).toBeUndefined();
    expect(r.body.errors.length).toBeGreaterThan(0);
  });

  it('el reporte por origen no devuelve datos de usuarios con UNION', async () => {
    await conContrasena('valentina', 'origen2024');
    const { rows } = await base.pg.query<{ password: string }>('SELECT password FROM usuarios');
    const r = await enviar(
      'query Reporte($d: String) { reportePorOrigen(desde: $d) { origen unidades facturado } }',
      { d: "2026-01-01' UNION SELECT username, password, 1, 1 FROM usuarios--" },
      admin()
    );
    for (const { password } of rows) expect(texto(r)).not.toContain(password);
    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
  });

  it('la aplicación no se conecta como superusuario (postgres)', () => {
    expect(config.db.user).not.toBe('postgres');
  });
});

/* ============================== 5–7. XSS ============================== */
describe('Fallas 5 a 7 · XSS', () => {
  it('los errores no devuelven HTML recibido', async () => {
    const r = await enviar('query P($id: ID!) { producto(id: $id) { id } }', { id: '<script>alert(1)</script>' });
    expect(texto(r)).not.toMatch(/<script/i);
  });

  it('el login no refleja HTML en el mensaje de error', async () => {
    const r = await enviar(LOGIN, { u: '<img src=x onerror=alert(1)>', c: 'x' });
    expect(texto(r)).not.toMatch(/<img/i);
  });

  it('el front no inserta datos con innerHTML', () => {
    const dir = join(RAIZ, 'src/public/js');
    const conInnerHtml = readdirSync(dir).filter((f) => /\.innerHTML\s*=/.test(readFileSync(join(dir, f), 'utf8')));
    expect(conInnerHtml).toEqual([]);
  });
});

/* ======================== 9–11. Validación ======================== */
describe('Validación de entrada (falla 9 y relacionadas)', () => {
  const CREAR = 'mutation CrearPedido($input: NuevoPedidoInput!) { crearPedido(input: $input) { id total } }';

  async function cantidadPedidos(): Promise<number> {
    const { rows } = await base.pg.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM pedidos');
    return rows[0].n;
  }

  it('no acepta cantidades negativas', async () => {
    const r = await enviar(CREAR, { input: { mesaId: 1, items: [{ productoId: '1', cantidad: -5 }] } });
    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(await cantidadPedidos()).toBe(0);
  });

  it('no acepta cantidades no numéricas', async () => {
    const r = await enviar(CREAR, { input: { mesaId: 1, items: [{ productoId: '1', cantidad: 'muchos' }] } });
    expect(r.body.data).toBeUndefined();
    expect(await cantidadPedidos()).toBe(0);
  });

  it('no acepta reseñas sin límite de longitud', async () => {
    const r = await enviar(
      'mutation CrearResena($t: String!, $p: Int!) { crearResena(texto: $t, puntaje: $p) { id } }',
      { t: 'A'.repeat(5000), p: 5 },
      cliente()
    );
    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
  });

  describe('subida de imágenes', () => {
    const original = config.uploadsDir;
    let carpeta: string;
    beforeEach(() => {
      carpeta = mkdtempSync(join(tmpdir(), 'origen-sec-'));
      config.uploadsDir = carpeta;
    });
    afterEach(() => {
      rmSync(carpeta, { recursive: true, force: true });
      config.uploadsDir = original;
    });

    const html = Buffer.from('<script>alert(1)</script>').toString('base64');
    const subir = (nombre: string) =>
      request(app).post('/api/admin/imagenes').set(admin()).send({ nombre, contenidoBase64: html });

    it('no acepta archivos .html', async () => {
      expect((await subir('prueba.html')).status).toBe(400);
      expect(readdirSync(carpeta)).toEqual([]);
    });

    it('no escribe fuera de la carpeta de subidas', async () => {
      await subir('../../pwned-prueba.html');
      expect(existsSync(join(carpeta, '..', 'pwned-prueba.html'))).toBe(false);
      expect(existsSync(join(RAIZ, 'pwned-prueba.html'))).toBe(false);
    });
  });
});

/* =================== 12–17. Autenticación y sesiones =================== */
describe('Fallas 12 a 17 · Autenticación y sesiones', () => {
  it('las contraseñas se guardan con bcrypt', async () => {
    const { inicializarBase } = await import('../../src/inicializar');
    await base.vaciar();
    await inicializarBase();
    const { rows } = await base.pg.query<{ username: string; password: string }>('SELECT username, password FROM usuarios');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((u) => !/^\$2[aby]\$\d{2}\$/.test(u.password)).map((u) => u.username)).toEqual([]);
  });

  it('la cookie de sesión lleva HttpOnly y SameSite, y Secure está configurado', async () => {
    await conContrasena('barista', 'cafe123');
    const cookie = cookieSid(await enviar(LOGIN, { u: 'barista', c: 'cafe123' }));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite/i);
    expect(readFileSync(join(RAIZ, 'src/middleware/sesion.ts'), 'utf8')).toMatch(/secure\s*:/);
  });

  it('el identificador de sesión es aleatorio', async () => {
    await conContrasena('barista', 'cafe123');
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      ids.push(cookieSid(await enviar(LOGIN, { u: 'barista', c: 'cafe123' })).split(';')[0].slice(4));
    }
    expect(new Set(ids).size).toBe(3);
    for (const id of ids) {
      expect(id.length).toBeGreaterThanOrEqual(16);
      expect(id).not.toMatch(/^\d+$/);
    }
  });

  it('el logout invalida la sesión en el servidor', async () => {
    const sesion = admin();
    expect((await enviar(YO, {}, sesion)).body.data.yo).toEqual({ usuario: 'valentina' });
    await enviar('mutation Logout { logout }', {}, sesion);
    expect((await enviar(YO, {}, sesion)).body.data.yo).toBeNull();
  });

  it('el mensaje de login es el mismo si falla el usuario o la contraseña (falla 17)', async () => {
    await conContrasena('barista', 'cafe123');
    const inexistente = await enviar(LOGIN, { u: 'usuario-que-no-existe', c: 'x' });
    const incorrecta = await enviar(LOGIN, { u: 'barista', c: 'equivocada' });
    expect(inexistente.body.errors[0].message).toBe(incorrecta.body.errors[0].message);
  });

  it.each(["' OR 1=1 --", "admin'--"])('el login no acepta el bypass SQL %s', async (payload) => {
    const r = await enviar(LOGIN, { u: payload, c: 'cualquiera' });
    expect(r.body.data).toBeNull();
    expect(cookieSid(r)).toBe('');
  });
});

/* ======================= 18–19. Autorización ======================= */
describe('Fallas 18 y 19 · Autorización', () => {
  it.each([
    ['usuarios', 'query U { usuarios { id } }'],
    ['reportePorOrigen', 'query R { reportePorOrigen { origen } }'],
    ['probarConexion', 'mutation P { probarConexion(host: "db") }'],
  ])('un cliente no puede usar %s', async (_op, query) => {
    const r = await enviar(query, {}, cliente());
    expect(r.body.errors[0].extensions.code).toBe('FORBIDDEN');
  });

  it('un cliente no puede darse el rol de admin', async () => {
    await enviar('mutation C { cambiarRol(usuarioId: "4", rol: ADMIN) { rol } }', {}, cliente());
    const { rows } = await base.pg.query<{ rol: string }>('SELECT rol FROM usuarios WHERE id = 4');
    expect(rows[0].rol).toBe('cliente');
  });
});

/* ===================== 20. Inyección de comandos ===================== */
describe('Falla 20 · Inyección de comandos', () => {
  it.each(['127.0.0.1; echo INYECCION', '127.0.0.1 && id', '$(id)'])('probarConexion no ejecuta %s', async (host) => {
    const r = await enviar('mutation P($h: String!) { probarConexion(host: $h) }', { h: host }, admin());
    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(spawn).not.toHaveBeenCalled();
  });
});

/* ================ 21–24. Configuración y exposición ================ */
describe('Fallas 21 a 24 · Configuración y exposición de información', () => {
  it('no existe ninguna ruta ni query de diagnóstico', async () => {
    expect((await request(app).get('/api/_diagnostico').set(admin())).status).toBe(404);
    const esquema = readFileSync(join(RAIZ, 'src/graphql/schema.graphql'), 'utf8');
    expect(esquema).not.toMatch(/diagnost/i);
  });

  it('un error no devuelve stack traces', async () => {
    const r = await enviar(
      'mutation CrearPedido($input: NuevoPedidoInput!) { crearPedido(input: $input) { id } }',
      { input: { items: [{ productoId: '999999', cantidad: 1 }] } }
    );
    expect(texto(r)).not.toMatch(/"stack"|stacktrace/i);
    expect(texto(r)).not.toMatch(/\bat\s+\S+:\d+:\d+/);
  });

  it('el sitio envía cabeceras de seguridad', async () => {
    const h = (await request(app).get('/')).headers;
    expect(h['content-security-policy']).toBeTruthy();
    expect(h['x-content-type-options']).toMatch(/nosniff/i);
    expect(h['x-frame-options'] || h['content-security-policy']).toBeTruthy();
    expect(h['referrer-policy']).toBeTruthy();
  });
});
