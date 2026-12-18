import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const PUBLIC = join(__dirname, '../../src/public');

interface ErrorGraphQLLike extends Error {
  code: string;
}

type Consultar = (
  operacion: string,
  variables?: Record<string, unknown>
) => Promise<Record<string, unknown>>;

interface VentanaFalsa {
  document: { cookie: string };
  fetch: ReturnType<typeof vi.fn>;
  consultar?: Consultar;
  ErrorGraphQL?: new (mensaje: string, codigo: string) => ErrorGraphQLLike;
}

function respuestaJson(cuerpo: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(cuerpo),
  });
}

function cargarCliente(cookie = '') {
  const ventana: VentanaFalsa = {
    document: { cookie },
    fetch: vi.fn(),
  };
  const codigo = readFileSync(join(PUBLIC, 'js/graphql.js'), 'utf8');
  runInNewContext(codigo, { window: ventana });

  if (!ventana.consultar) {
    throw new Error('graphql.js no expuso consultar()');
  }
  return { ventana, consultar: ventana.consultar };
}

const OPERACION = 'query Menu($filtro: FiltroProductoInput) { productos(filtro: $filtro) { id } }';

describe('Cliente public/js/graphql.js', () => {
  it('CA-23.1: hace un POST /graphql con query, variables y operationName', async () => {
    const { ventana, consultar } = cargarCliente();
    ventana.fetch.mockReturnValue(respuestaJson({ data: { productos: [] } }));

    await consultar(OPERACION, { filtro: { texto: "x' OR 1=1" } });

    expect(ventana.fetch).toHaveBeenCalledTimes(1);
    const [url, opciones] = ventana.fetch.mock.calls[0];
    expect(url).toBe('/graphql');
    expect(opciones.method).toBe('POST');
    expect(opciones.headers['Content-Type']).toBe('application/json');

    const cuerpo = JSON.parse(opciones.body);
    expect(cuerpo.query).toBe(OPERACION);
    expect(cuerpo.operationName).toBe('Menu');
    expect(cuerpo.variables).toEqual({ filtro: { texto: "x' OR 1=1" } });
  });

  it('CA-23.2: envía el token de la cookie csrf en x-csrf-token', async () => {
    const { ventana, consultar } = cargarCliente('sid=abc; csrf=tok%2B123');
    ventana.fetch.mockReturnValue(respuestaJson({ data: { yo: null } }));

    await consultar('query Yo { yo { id } }');

    const [, opciones] = ventana.fetch.mock.calls[0];
    expect(opciones.headers['x-csrf-token']).toBe('tok+123');
  });

  it('CA-23.3: rechaza con ErrorGraphQL si hay errors aunque el HTTP sea 200', async () => {
    const { ventana, consultar } = cargarCliente();
    ventana.fetch.mockReturnValue(
      respuestaJson({
        data: null,
        errors: [
          {
            message: 'La cantidad debe estar entre 1 y 20',
            extensions: { code: 'BAD_USER_INPUT' },
          },
        ],
      })
    );

    await expect(consultar(OPERACION)).rejects.toMatchObject({
      name: 'ErrorGraphQL',
      message: 'La cantidad debe estar entre 1 y 20',
      code: 'BAD_USER_INPUT',
    });
  });

  it('CA-23.4: devuelve data cuando no hay errores', async () => {
    const { ventana, consultar } = cargarCliente();
    ventana.fetch.mockReturnValue(respuestaJson({ data: { productos: [{ id: '1' }] } }));

    await expect(consultar(OPERACION)).resolves.toEqual({ productos: [{ id: '1' }] });
  });

  it('CA-23.5: un fallo de red se informa como NETWORK_ERROR', async () => {
    const { ventana, consultar } = cargarCliente();
    ventana.fetch.mockReturnValue(Promise.reject(new TypeError('Failed to fetch')));

    await expect(consultar(OPERACION)).rejects.toMatchObject({
      name: 'ErrorGraphQL',
      code: 'NETWORK_ERROR',
      message: 'Error de conexión con el servidor.',
    });
  });

  it('CA-23: ningún otro archivo del front hace fetch a /graphql', () => {
    const archivos = [
      ...readdirSync(join(PUBLIC, 'js')).map((f) => join('js', f)),
      ...readdirSync(PUBLIC).filter((f) => f.endsWith('.html')),
    ].filter((f) => f !== join('js', 'graphql.js'));

    const infractores = archivos.filter((f) =>
      /fetch\(\s*['"`]\/graphql/.test(readFileSync(join(PUBLIC, f), 'utf8'))
    );

    expect(infractores).toEqual([]);
  });

  it('CA-24.1: el panel no usa las rutas REST de sesión', () => {
    const admin = readFileSync(join(PUBLIC, 'js/admin.js'), 'utf8');

    expect(admin).not.toMatch(/['"]\/auth\/(login|logout|yo)['"]/);
    expect(admin).toMatch(/mutation Login\(/);
    expect(admin).toMatch(/mutation Logout/);
    expect(admin).toMatch(/query Yo/);
  });
});
