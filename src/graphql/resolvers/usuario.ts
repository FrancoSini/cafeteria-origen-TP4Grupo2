/** Usuario: sesión (yo, login, logout), cambio de contraseña y administración de roles. */
import * as adminService from '../../services/admin.service';
import * as usuariosService from '../../services/usuarios.service';
import { convertirUsuarioGraphql } from '../adaptadores';
import { iniciarSesionGraphql } from '../autenticacion';
import { SOLO_ADMIN, exigirRol, exigirSesion } from '../autorizacion';
import { cerrarSesionGraphql } from '../cierre-sesion';
import type { ContextoGraphql } from '../contexto';
import { conErroresDeDominio, errorEntrada } from '../errores';
import type { Resolvers } from '../generated/graphql';
import { cambiarRolSchema, contrasenaSchema, validar } from '../validaciones';

export const usuarioResolvers = {
  Query: {
    yo: (_p, _args, contexto) => (contexto.usuario ? convertirUsuarioGraphql(contexto.usuario) : null),

    usuarios: (_p, _args, contexto) => {
      exigirRol(contexto, SOLO_ADMIN);
      return adminService.listarUsuarios();
    },
  },

  Mutation: {
    login: (_p, args, contexto) => iniciarSesionGraphql(args, contexto),

    logout: (_p, _args, contexto) => cerrarSesionGraphql(contexto),

    cambiarRol: (_p, args, contexto) => {
      const admin = exigirRol(contexto, SOLO_ADMIN);
      const datos = validar(cambiarRolSchema, args);
      return conErroresDeDominio(() => adminService.cambiarRol(Number(admin.id), datos));
    },

    cambiarContrasena: async (_p, args, contexto) => {
      const usuario = exigirSesion(contexto);
      const { actual, nueva } = validar(contrasenaSchema, args);
      const ok = await usuariosService.cambiarPasswordPropia(usuario.username, actual, nueva);
      if (!ok) throw errorEntrada('La contraseña actual no es correcta.');
      return true;
    },
  },
} satisfies Resolvers<ContextoGraphql>;
