import { describe, expect, it, vi } from 'vitest';

import * as conexion from '../../../src/services/conexion.service';
import { codigo, contextoDe, ejecutar } from '../helpers/operacion';
import { usarBase } from './comun';

usarBase();

const REPORTE = 'query Reporte($d: String, $h: String) { reportePorOrigen(desde: $d, hasta: $h) { origen unidades facturado } }';
const PING = 'mutation Ping($host: String!) { probarConexion(host: $host) }';
const CREAR_PEDIDO = 'mutation P($input: NuevoPedidoInput!) { crearPedido(input: $input) { id } }';

describe('Query.reportePorOrigen', () => {
  it('admin ve lo facturado agrupado por origen', async () => {
    await ejecutar(CREAR_PEDIDO, { input: { mesaId: 1, items: [{ productoId: '1', cantidad: 3 }] } });
    const r = await ejecutar(REPORTE, {}, contextoDe('admin'));
    expect(r.errors).toBeUndefined();
    const filas = r.data?.reportePorOrigen as { unidades: number }[];
    expect(filas.reduce((s, f) => s + f.unidades, 0)).toBe(3);
  });

  it('fecha que no es ISO → BAD_USER_INPUT', async () => {
    expect(codigo(await ejecutar(REPORTE, { d: "2026' OR 1=1 --" }, contextoDe('admin')))).toBe('BAD_USER_INPUT');
  });

  it.each([
    ['anonimo', 'UNAUTHENTICATED'],
    ['cliente', 'FORBIDDEN'],
    ['barista', 'FORBIDDEN'],
  ] as const)('%s → %s', async (quien, esperado) => {
    expect(codigo(await ejecutar(REPORTE, {}, contextoDe(quien)))).toBe(esperado);
  });
});

describe('Mutation.probarConexion (falla 20)', () => {
  it('admin con un host de la lista blanca → hace el ping', async () => {
    const ping = vi.spyOn(conexion, 'hacerPing').mockResolvedValue(true);
    const r = await ejecutar(PING, { host: 'db' }, contextoDe('admin'));
    expect(r.data?.probarConexion).toBe(true);
    expect(ping).toHaveBeenCalledWith('db');
  });

  it.each(['127.0.0.1; echo INYECCION', 'google.com', '$(id)'])('host %s → BAD_USER_INPUT sin ejecutar nada', async (host) => {
    const ping = vi.spyOn(conexion, 'hacerPing').mockResolvedValue(true);
    expect(codigo(await ejecutar(PING, { host }, contextoDe('admin')))).toBe('BAD_USER_INPUT');
    expect(ping).not.toHaveBeenCalled();
  });

  it('barista → FORBIDDEN', async () => {
    expect(codigo(await ejecutar(PING, { host: 'db' }, contextoDe('barista')))).toBe('FORBIDDEN');
  });
});
