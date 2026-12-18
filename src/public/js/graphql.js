/* =============================================================================
   Cafetería Origen — cliente GraphQL único del front
   -----------------------------------------------------------------------------
   Es el ÚNICO archivo del front que hace fetch. Las pantallas definen sus
   operaciones como constantes con nombre y llaman a:

       consultar(OPERACION, { variable: valor })

   Reglas:
   - Los valores del usuario viajan siempre en `variables`, nunca concatenados
     en el texto de la consulta (eso sería inyección de GraphQL).
   - Se manda el token CSRF de la sesión del TP4 en el header x-csrf-token.
   - En GraphQL un error puede llegar con HTTP 200: siempre se revisa `errors`.
   - El mensaje del error se muestra con textContent (nunca con innerHTML).
   ============================================================================= */
(function (global) {
  'use strict';

  var ENDPOINT = '/graphql';

  /** Error de una operación GraphQL, con el extensions.code del servidor. */
  function ErrorGraphQL(mensaje, codigo, errores) {
    this.name = 'ErrorGraphQL';
    this.message = mensaje;
    this.code = codigo || 'ERROR_DESCONOCIDO';
    this.errores = errores || [];
  }
  ErrorGraphQL.prototype = Object.create(Error.prototype);
  ErrorGraphQL.prototype.constructor = ErrorGraphQL;

  function leerCookie(nombre) {
    var cookies = (global.document && global.document.cookie) || '';
    var partes = cookies.split(';');

    for (var i = 0; i < partes.length; i++) {
      var parte = partes[i].trim();
      var separador = parte.indexOf('=');
      if (separador > 0 && parte.slice(0, separador) === nombre) {
        return decodeURIComponent(parte.slice(separador + 1));
      }
    }
    return null;
  }

  /** "query Menu(...)" → "Menu". Sirve para los logs y para MSW. */
  function nombreDeOperacion(operacion) {
    var coincidencia = operacion.match(/\b(?:query|mutation)\s+([A-Za-z_][A-Za-z0-9_]*)/);
    return coincidencia ? coincidencia[1] : undefined;
  }

  /**
   * Ejecuta una operación GraphQL.
   * @param {string} operacion  Texto constante de la query o mutation.
   * @param {object} [variables] Valores ingresados por el usuario.
   * @returns {Promise<object>} El objeto `data` de la respuesta.
   */
  function consultar(operacion, variables) {
    var headers = { 'Content-Type': 'application/json' };
    var csrf = leerCookie('csrf');
    if (csrf) {
      headers['x-csrf-token'] = csrf;
    }

    var cuerpo = {
      query: operacion,
      variables: variables || {},
    };
    var nombre = nombreDeOperacion(operacion);
    if (nombre) {
      cuerpo.operationName = nombre;
    }

    return global
      .fetch(ENDPOINT, {
        method: 'POST',
        credentials: 'same-origin',
        headers: headers,
        body: JSON.stringify(cuerpo),
      })
      .then(
        function (res) {
          return res
            .json()
            .catch(function () {
              return null;
            })
            .then(function (json) {
              if (json && Array.isArray(json.errors) && json.errors.length > 0) {
                var primero = json.errors[0] || {};
                throw new ErrorGraphQL(
                  primero.message || 'Error desconocido.',
                  primero.extensions && primero.extensions.code,
                  json.errors
                );
              }

              if (!res.ok || !json || !json.data) {
                throw new ErrorGraphQL(
                  'Respuesta inválida del servidor.',
                  'RESPUESTA_INVALIDA'
                );
              }

              return json.data;
            });
        },
        function () {
          throw new ErrorGraphQL('Error de conexión con el servidor.', 'NETWORK_ERROR');
        }
      );
  }

  /**
   * Sube una imagen del panel. Es la ÚNICA ruta REST que queda en el TP final
   * (la de imágenes): la consigna la deja fuera de GraphQL. Vive acá
   * para que este siga siendo el único archivo del front que hace fetch.
   * @param {string} nombre          Nombre original (el servidor lo descarta).
   * @param {string} contenidoBase64 Contenido del archivo en base64.
   * @returns {Promise<{url: string}>}
   */
  function subirImagen(nombre, contenidoBase64) {
    var headers = { 'Content-Type': 'application/json' };
    var csrf = leerCookie('csrf');
    if (csrf) {
      headers['x-csrf-token'] = csrf;
    }

    return global
      .fetch('/api/admin/imagenes', {
        method: 'POST',
        credentials: 'same-origin',
        headers: headers,
        body: JSON.stringify({ nombre: nombre, contenidoBase64: contenidoBase64 }),
      })
      .then(
        function (res) {
          return res
            .json()
            .catch(function () {
              return {};
            })
            .then(function (json) {
              if (!res.ok) {
                throw new ErrorGraphQL(json.error || 'No se pudo subir el archivo.', 'HTTP_' + res.status);
              }
              return json;
            });
        },
        function () {
          throw new ErrorGraphQL('Error de conexión con el servidor.', 'NETWORK_ERROR');
        }
      );
  }

  global.consultar = consultar;
  global.subirImagen = subirImagen;
  global.ErrorGraphQL = ErrorGraphQL;
})(typeof window !== 'undefined' ? window : this);
