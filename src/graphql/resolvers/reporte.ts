/** Reportes y diagnóstico del panel de administración (solo ADMIN). */
import * as adminService from '../../services/admin.service';
import { SOLO_ADMIN, exigirRol } from '../autorizacion';
import type { ContextoGraphql } from '../contexto';
import { conErroresDeDominio } from '../errores';
import type { Resolvers } from '../generated/graphql';
import { hostSchema, reporteSchema, validar } from '../validaciones';

export const reporteResolvers = {
  Query: {
    reportePorOrigen: (_p, args, contexto) => {
      exigirRol(contexto, SOLO_ADMIN);
      return adminService.obtenerReportePorOrigen(validar(reporteSchema, args));
    },
  },

  Mutation: {
    // Falla 20: el host se valida y pasa por la lista blanca; ping corre sin shell.
    probarConexion: (_p, { host }, contexto) => {
      exigirRol(contexto, SOLO_ADMIN);
      const limpio = validar(hostSchema, host);
      return conErroresDeDominio(() => adminService.probarConexion(limpio));
    },
  },
} satisfies Resolvers<ContextoGraphql>;
