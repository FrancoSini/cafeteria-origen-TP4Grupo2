import { z } from 'zod';

import * as db from '../db';
import type { ContextoGraphql } from '../graphql/contexto';
import { errorDeZod, errorSinSesion } from '../graphql/errores';

const MAX_LIMIT = 100;

export interface ResenaDto {
  id: string;
  autor: string;
  texto: string;
  puntaje: number;
  creadaEn: string;
}

interface FilaComentario {
  id: number;
  autor: string | null;
  texto: string | null;
  calificacion: number | null;
  creado_en: Date | string;
}

const limiteSchema = z
  .number()
  .int()
  .min(1, 'El límite debe ser al menos 1.')
  .max(MAX_LIMIT, `El límite no puede superar ${MAX_LIMIT}.`);

const nuevaResenaSchema = z.object({
  // El texto se guarda tal cual: se escapa al mostrarlo (falla 6 del TP4).
  texto: z
    .string()
    .trim()
    .min(1, 'El texto de la reseña no puede estar vacío.')
    .max(500, 'El texto de la reseña no puede superar los 500 caracteres.'),
  puntaje: z
    .number()
    .int('El puntaje debe ser un número entero.')
    .min(1, 'El puntaje debe estar entre 1 y 5.')
    .max(5, 'El puntaje debe estar entre 1 y 5.'),
});

function aDto(fila: FilaComentario): ResenaDto {
  const fecha = fila.creado_en instanceof Date ? fila.creado_en : new Date(fila.creado_en);
  return {
    id: String(fila.id),
    autor: fila.autor ?? 'Anónimo',
    texto: fila.texto ?? '',
    puntaje: Number(fila.calificacion ?? 0),
    creadaEn: fecha.toISOString(),
  };
}

export async function listarResenas(args: { limit?: number | null } = {}): Promise<ResenaDto[]> {
  let limite = 50;
  if (args.limit != null) {
    const parsed = limiteSchema.safeParse(args.limit);
    if (!parsed.success) throw errorDeZod(parsed.error);
    limite = parsed.data;
  }

  const { rows } = await db.query<FilaComentario>(
    `SELECT id, autor, texto, calificacion, creado_en
       FROM comentarios
      ORDER BY creado_en DESC, id DESC
      LIMIT $1`,
    [limite]
  );
  return rows.map(aDto);
}

export async function crearResenaService(
  input: { texto: string; puntaje: number },
  contexto: ContextoGraphql
): Promise<ResenaDto> {
  if (!contexto.usuario) {
    throw errorSinSesion('Debés iniciar sesión para publicar una reseña.');
  }

  const parsed = nuevaResenaSchema.safeParse(input);
  if (!parsed.success) throw errorDeZod(parsed.error);

  const { rows } = await db.query<FilaComentario>(
    `INSERT INTO comentarios (autor, texto, calificacion)
     VALUES ($1, $2, $3)
     RETURNING id, autor, texto, calificacion, creado_en`,
    [contexto.usuario.username, parsed.data.texto, parsed.data.puntaje]
  );
  return aDto(rows[0]);
}
