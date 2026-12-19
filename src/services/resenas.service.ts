/**
 * Reseñas del sitio. Reciben datos ya validados por el resolver
 * (src/graphql/validaciones.ts acota longitud y puntaje).
 */
import * as db from '../db';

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

export async function listarResenas(limite: number): Promise<ResenaDto[]> {
  const { rows } = await db.query<FilaComentario>(
    `SELECT id, autor, texto, calificacion, creado_en
       FROM comentarios
      ORDER BY creado_en DESC, id DESC
      LIMIT $1`,
    [limite]
  );
  return rows.map(aDto);
}

export async function crearResena(autor: string, { texto, puntaje }: { texto: string; puntaje: number }): Promise<ResenaDto> {
  // El texto se guarda tal cual: se escapa al mostrarlo (falla 6 del TP4).
  const { rows } = await db.query<FilaComentario>(
    `INSERT INTO comentarios (autor, texto, calificacion)
     VALUES ($1, $2, $3)
     RETURNING id, autor, texto, calificacion, creado_en`,
    [autor, texto, puntaje]
  );
  return aDto(rows[0]);
}
