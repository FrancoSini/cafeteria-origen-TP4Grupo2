/** Reseña: lectura pública y publicación con sesión. */
import * as resenasService from '../../services/resenas.service';
import { exigirSesion } from '../autorizacion';
import type { ContextoGraphql } from '../contexto';
import type { Resolvers } from '../generated/graphql';
import { limiteResenasSchema, nuevaResenaSchema, validar } from '../validaciones';

export const resenaResolvers = {
  Query: {
    resenas: (_p, args) => resenasService.listarResenas(validar(limiteResenasSchema, args.limit ?? 50)),
  },

  Mutation: {
    crearResena: (_p, args, contexto) => {
      const usuario = exigirSesion(contexto, 'Debés iniciar sesión para publicar una reseña.');
      return resenasService.crearResena(usuario.username, validar(nuevaResenaSchema, args));
    },
  },
} satisfies Resolvers<ContextoGraphql>;
