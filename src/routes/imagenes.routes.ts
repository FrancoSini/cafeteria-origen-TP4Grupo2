import express from 'express';
import fs from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';

import config from '../config';
import { requiereSesion, requiereRol } from '../middleware/auth';

/**
 * POST /api/admin/imagenes — la ÚNICA ruta REST que conserva el TP final.
 *
 * La consigna la deja fuera de GraphQL porque subir archivos por GraphQL
 * agrega riesgos (multipart, CSRF, tamaño) que no vale la pena asumir.
 * Mantiene las validaciones del TP4 (falla de subida de archivos):
 *  - solo admin, con sesión y token CSRF (verificarCsrf corre antes);
 *  - extensión en lista blanca (.png, .jpg, .jpeg);
 *  - la firma real del archivo tiene que coincidir con la extensión;
 *  - 5 MB como máximo;
 *  - nombre aleatorio: nunca se usa el nombre que manda el cliente.
 */
const router = express.Router();

const MAX_BYTES = 5 * 1024 * 1024;
const FIRMA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

router.post('/', requiereSesion, requiereRol('admin'), (req, res, next) => {
  try {
    const { nombre, contenidoBase64 } = req.body || {};

    if (typeof nombre !== 'string' || typeof contenidoBase64 !== 'string' || !nombre || !contenidoBase64) {
      return res.status(400).json({ error: 'Falta el archivo.' });
    }

    const extension = path.extname(nombre).toLowerCase();
    if (!['.png', '.jpg', '.jpeg'].includes(extension)) {
      return res.status(400).json({ error: 'Formato de archivo no permitido.' });
    }

    const base64 = contenidoBase64.replace(/^data:image\/\w+;base64,/, '');
    if (base64.length === 0 || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) {
      return res.status(400).json({ error: 'Contenido del archivo inválido.' });
    }

    const buffer = Buffer.from(base64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_BYTES) {
      return res.status(400).json({ error: 'El archivo supera el tamaño permitido.' });
    }

    const esPng = buffer.length >= 8 && buffer.subarray(0, 8).equals(FIRMA_PNG);
    const esJpg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if ((extension === '.png' && !esPng) || (extension !== '.png' && !esJpg)) {
      return res.status(400).json({ error: 'El contenido no coincide con el formato declarado.' });
    }

    const nombreSeguro = `${randomBytes(16).toString('hex')}${extension}`;
    fs.mkdirSync(config.uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(config.uploadsDir, nombreSeguro), buffer, { flag: 'wx' });

    res.status(201).json({ url: `/uploads/${nombreSeguro}`, bytes: buffer.length });
  } catch (err) {
    next(err);
  }
});

export default router;
