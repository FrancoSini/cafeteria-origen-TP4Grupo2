# Design — Errores seguros, CSRF y cliente único

## D1 — `formatError` como única puerta de salida de los errores

Apollo llama a `formatError(errorFormateado, errorOriginal)` antes de responder. Ahí se aplican, en este orden:

1. **Errores internos.** Si el código es `INTERNAL_SERVER_ERROR` (Apollo lo asigna a cualquier `Error` que no sea `GraphQLError`), se registra el original con `console.error` y se devuelve `{ message: 'Error interno del servidor.', extensions: { code } }`. Se aplica en todos los entornos, porque la consigna dice "nunca".
2. **Producción.**
   - `GRAPHQL_VALIDATION_FAILED` → `Consulta GraphQL no válida.` (comportamiento existente).
   - Errores de conversión de variables (mensaje que empieza con `Variable "$`) → `Las variables de la consulta no son válidas.` con `BAD_USER_INPUT`. Así no se filtran sugerencias ni se refleja la entrada del usuario.
   - Cualquier otro mensaje: se quita el fragmento `Did you mean ...?` como defensa en profundidad.
3. **Siempre:** se elimina `extensions.stacktrace`.

Además se configura `includeStacktraceInErrorResponses: false`.

**Alternativa descartada:** desactivar las sugerencias reemplazando las reglas de validación de `graphql-js`. Es más invasivo y no cubre los errores de variables, que no pasan por la validación.

## D2 — CSRF en dos capas

- **Apollo `csrfPrevention: true`:** rechaza peticiones "simples" (formularios, `text/plain`) que un sitio ajeno podría enviar sin preflight.
- **Token de sesión del TP4 (`verificarCsrf`):** si hay sesión, exige `x-csrf-token`. Para `/graphql` la respuesta pasa a tener el formato `errors[]` con `FORBIDDEN`, para que el cliente la maneje como cualquier otro error.

## D3 — Cliente `public/js/graphql.js`

Script clásico (sin bundler), en una IIFE que publica `window.consultar` y `window.ErrorGraphQL`. Lee la cookie `csrf` (no es HttpOnly a propósito) y la manda como `x-csrf-token`. Revisa `errors` aunque el HTTP sea 200.

## Riesgos

- Ocultar mensajes en producción dificulta depurar. Mitigación: el detalle queda en el log del servidor y en desarrollo los mensajes siguen completos.
- La cookie `csrf` es legible por JavaScript. Es el patrón *double submit* del TP4; el XSS se mitiga con CSP y `textContent`.
