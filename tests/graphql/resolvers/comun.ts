/** Base en memoria compartida por los tests de resolvers (un archivo = una base). */
import { afterAll, beforeAll, beforeEach } from 'vitest';

import { reiniciarLimiteLoginParaTests } from '../../../src/graphql/limite-login';
import { sesiones } from '../../../src/middleware/sesion';
import {
  crearBaseEnMemoria,
  sembrarCatalogo,
  sembrarUsuarios,
  type BaseEnMemoria,
} from '../helpers/base-memoria';

export function usarBase(): { base: () => BaseEnMemoria } {
  let base: BaseEnMemoria;

  beforeAll(async () => {
    base = await crearBaseEnMemoria();
  });

  beforeEach(async () => {
    base.conectar();
    await base.vaciar();
    await sembrarUsuarios(base);
    await sembrarCatalogo(base);
    await base.pg.exec('INSERT INTO mesas (numero) SELECT generate_series(1, 12)');
    sesiones.clear();
    reiniciarLimiteLoginParaTests();
  });

  afterAll(async () => {
    await base.cerrar();
  });

  return { base: () => base };
}
