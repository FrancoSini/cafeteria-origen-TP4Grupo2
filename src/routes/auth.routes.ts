
import express from 'express';
import { GraphQLError } from 'graphql';

import * as usuarios from '../services/usuarios.service';
import {
  crearSesion,
  destruirSesion,
  obtenerSesion,
} from '../middleware/sesion';

import {
  verificarLimiteLogin,
  registrarFalloLogin,
  liberarIntentoLogin,
} from '../graphql/limite-login';

const router = express.Router();

/**
 * Inicio de sesión REST.
 *
 * Comparte el límite de intentos con Mutation.login
 * de GraphQL.
 */
router.post('/login', async (req, res, next) => {
  const { username, password } = req.body || {};

  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    !username.trim() ||
    !password
  ) {
    return res.status(400).json({
      error: 'Falta usuario o contraseña.',
    });
  }

  // Verificamos y reservamos un intento.
  // REST y GraphQL utilizan el mismo limitador.
  try {
    verificarLimiteLogin(req);
  } catch (error) {
    if (
      error instanceof GraphQLError &&
      error.extensions.code === 'TOO_MANY_REQUESTS'
    ) {
      return res.status(429).json({
        error: 'Demasiados intentos de inicio de sesión. Intentá nuevamente más tarde.',
      });
    }

    return next(error);
  }

  try {
    const usuario = await usuarios.autenticar(
      username.trim(),
      password
    );

    if (!usuario) {
      // El fallo también cuenta para GraphQL.
      registrarFalloLogin(req);

      return res.status(401).json({
        error: 'Credenciales invalidas.',
      });
    }

    // Reutilizamos el sistema de sesiones del TP4.
    crearSesion(req, res, {
      id: usuario.id,
      username: usuario.username,
      rol: usuario.rol,
      nombre: usuario.nombre,
    });

    return res.json({
      mensaje: `¡Bienvenido, ${usuario.nombre}!`,
      usuario: {
        id: usuario.id,
        username: usuario.username,
        rol: usuario.rol,
        nombre: usuario.nombre,
      },
    });
  } catch (error) {
    return next(error);
  } finally {
    // Liberamos el intento incluso si ocurre un error.
    liberarIntentoLogin(req);
  }
});

/**
 * Cierre de sesión REST.
 */
router.post('/logout', (req, res) => {
  destruirSesion(req);

  res.clearCookie('sid', { path: '/' });
  res.clearCookie('csrf', { path: '/' });

  res.json({
    mensaje: 'Sesión cerrada.',
  });
});

/**
 * Devuelve el usuario de la sesión actual.
 */
router.get('/yo', (req, res) => {
  const sesion = obtenerSesion(req);

  if (!sesion) {
    return res.status(401).json({
      error: 'Necesitás iniciar sesión.',
    });
  }

  res.json({
    usuario: sesion.usuario,
  });
});

/**
 * Devuelve el token CSRF de la sesión.
 */
router.get('/csrf-token', (req, res) => {
  const sesion = obtenerSesion(req);

  if (!sesion) {
    return res.status(401).json({
      error: 'Necesitás iniciar sesión.',
    });
  }

  res.json({
    token: sesion.csrfToken,
  });
});

export default router;
