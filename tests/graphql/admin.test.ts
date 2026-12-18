import { EventEmitter } from 'node:events';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

vi.mock('node:child_process', () => ({ spawn: vi.fn() }));

import { spawn } from 'node:child_process';
import app from '../../src/app';
import { sesiones } from '../../src/middleware/sesion';
import { crearBaseEnMemoria, sesionDe, sembrarUsuarios, type BaseEnMemoria } from './helpers/base-memoria';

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
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(spawn).mockReset();
  sesiones.clear();
});

const admin = () => sesionDe(1, 'valentina', 'admin');
const barista = () => sesionDe(2, 'barista', 'barista');

function enviar(query: string, variables: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  return request(app).post('/graphql').set('Content-Type', 'application/json').set(headers).send({ query, variables });
}

const USUARIOS = 'query Usuarios { usuarios { id usuario rol } }';
const CAMBIAR_ROL = `
  mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
    cambiarRol(usuarioId: $usuarioId, rol: $rol) { id usuario rol }
  }
`;
const REPORTE = `
  query Reporte($desde: String, $hasta: String) {
    reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
  }
`;
const PROBAR = 'mutation Probar($host: String!) { probarConexion(host: $host) }';

describe('usuarios', () => {
  it('CA-32.1: un admin lista los usuarios de la base', async () => {
    const r = await enviar(USUARIOS, {}, admin());

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.usuarios).toEqual([
      { id: '1', usuario: 'valentina', rol: 'ADMIN' },
      { id: '2', usuario: 'barista', rol: 'BARISTA' },
      { id: '3', usuario: 'mozo', rol: 'MOZO' },
      { id: '4', usuario: 'cliente', rol: 'CLIENTE' },
    ]);
  });

  it('CA-32.2: anónimo → UNAUTHENTICATED, barista → FORBIDDEN', async () => {
    expect((await enviar(USUARIOS)).body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    expect((await enviar(USUARIOS, {}, barista())).body.errors[0].extensions.code).toBe('FORBIDDEN');
  });
});

describe('cambiarRol', () => {
  it('CA-33.1: un admin cambia el rol del mozo a BARISTA', async () => {
    const r = await enviar(CAMBIAR_ROL, { usuarioId: '3', rol: 'BARISTA' }, admin());

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.cambiarRol).toEqual({ id: '3', usuario: 'mozo', rol: 'BARISTA' });
    const { rows } = await base.pg.query('SELECT rol FROM usuarios WHERE id = 3');
    expect(rows).toEqual([{ rol: 'barista' }]);
  });

  it('CA-33.2: un admin no puede cambiarse su propio rol (falla 19)', async () => {
    const r = await enviar(CAMBIAR_ROL, { usuarioId: '1', rol: 'CLIENTE' }, admin());

    expect(r.body.errors[0].extensions.code).toBe('FORBIDDEN');
    const { rows } = await base.pg.query('SELECT rol FROM usuarios WHERE id = 1');
    expect(rows).toEqual([{ rol: 'admin' }]);
  });

  it('CA-33.3: usuario inexistente → NOT_FOUND', async () => {
    const r = await enviar(CAMBIAR_ROL, { usuarioId: '99', rol: 'MOZO' }, admin());
    expect(r.body.errors[0].extensions.code).toBe('NOT_FOUND');
  });

  it('un barista no puede cambiar roles', async () => {
    const r = await enviar(CAMBIAR_ROL, { usuarioId: '3', rol: 'ADMIN' }, barista());
    expect(r.body.errors[0].extensions.code).toBe('FORBIDDEN');
  });
});

describe('reportePorOrigen', () => {
  beforeEach(async () => {
    await base.pg.exec(`
      INSERT INTO productos (nombre, tipo, variedad, precio_base) VALUES
        ('Expreso Colombia', 'espresso', 'Colombia', 0),
        ('Filtrado Brasil', 'filtrado', 'Brasil', 0),
        ('Muffin', 'pasteleria', NULL, 0);
      INSERT INTO pedidos (mesa, cliente, estado, total, creado_en) VALUES
        ('4', 'a', 'ENTREGADO', 0, '2026-12-01T12:00:00Z'),
        ('5', 'b', 'PENDIENTE', 0, '2026-12-10T12:00:00Z'),
        ('6', 'c', 'CANCELADO', 0, '2026-12-10T12:00:00Z');
      INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario) VALUES
        (1, 1, 2, 7360), (1, 3, 1, 2500),
        (2, 1, 1, 7360), (2, 2, 3, 4000),
        (3, 1, 10, 7360);
    `);
  });

  it('CA-34.1: suma unidades y facturado por origen, sin cancelados ni pastelería', async () => {
    const r = await enviar(REPORTE, {}, admin());

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.reportePorOrigen).toEqual([
      { origen: 'Brasil', unidades: 3, facturado: 12000 },
      { origen: 'Colombia', unidades: 3, facturado: 22080 },
    ]);
  });

  it('CA-34.2: filtra por rango de fechas', async () => {
    const r = await enviar(REPORTE, { desde: '2026-12-05', hasta: '2026-12-31' }, admin());

    expect(r.body.data.reportePorOrigen).toEqual([
      { origen: 'Brasil', unidades: 3, facturado: 12000 },
      { origen: 'Colombia', unidades: 1, facturado: 7360 },
    ]);
  });

  it('CA-34.3: una fecha inválida → BAD_USER_INPUT', async () => {
    const r = await enviar(REPORTE, { desde: 'ayer' }, admin());
    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
  });

  it('solo ADMIN puede ver el reporte', async () => {
    const r = await enviar(REPORTE, {}, barista());
    expect(r.body.errors[0].extensions.code).toBe('FORBIDDEN');
  });
});

describe('probarConexion (falla 20)', () => {
  // El proceso falso termina recién después de que el servicio lo creó.
  function procesoQueTermina(codigo: number) {
    return () => {
      const proceso = new EventEmitter();
      setTimeout(() => proceso.emit('close', codigo), 0);
      return proceso as ReturnType<typeof spawn>;
    };
  }

  it('CA-35.1: con un host permitido ejecuta ping sin shell y devuelve true', async () => {
    vi.mocked(spawn).mockImplementation(procesoQueTermina(0));

    const r = await enviar(PROBAR, { host: 'db' }, admin());

    expect(r.body.errors).toBeUndefined();
    expect(r.body.data.probarConexion).toBe(true);
    expect(spawn).toHaveBeenCalledWith('ping', ['-c', '1', 'db'], expect.objectContaining({ shell: false }));
  });

  it('CA-35.1: devuelve false si el ping falla', async () => {
    vi.mocked(spawn).mockImplementation(procesoQueTermina(1));
    const r = await enviar(PROBAR, { host: 'localhost' }, admin());
    expect(r.body.data.probarConexion).toBe(false);
  });

  it('CA-35.2: un host fuera de la lista blanca → BAD_USER_INPUT sin ejecutar nada', async () => {
    const r = await enviar(PROBAR, { host: '8.8.8.8; cat /etc/passwd' }, admin());

    expect(r.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(spawn).not.toHaveBeenCalled();
  });

  it('solo ADMIN puede probar la conexión', async () => {
    const r = await enviar(PROBAR, { host: 'db' }, barista());
    expect(r.body.errors[0].extensions.code).toBe('FORBIDDEN');
    expect(spawn).not.toHaveBeenCalled();
  });
});
