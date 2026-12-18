# Proposal — Errores seguros en GraphQL (falla 31)

## Why
En producción, los errores de variables siguen sugiriendo valores ocultos del esquema
(por ejemplo, `estado: "PENDIENT"` responde *Did you mean "PENDIENTE"?*). Además, si falla
una consulta a la base, el cliente recibe el SQL del error.
En desarrollo, las sugerencias ayudan a programar. En producción le muestran a un atacante
nombres de campos, enums y operaciones que no debería conocer.

## What Changes
- `formatError` (`src/graphql/seguridad.ts`) recorta toda sugerencia "Did you mean" en producción.
- Los errores de variables responden "Las variables de la consulta no son válidas.".
- Un error interno responde "Error interno del servidor." con `INTERNAL_SERVER_ERROR`,
  y el detalle se registra solo en el log del servidor.
- Nunca se devuelve el stacktrace (`includeStacktraceInErrorResponses: false`).

## Criterios de aceptación
- CA-20: Dado NODE_ENV=production, cuando una variable trae un enum mal escrito,
  entonces el mensaje no contiene "Did you mean".
- CA-21: Dado cualquier entorno, cuando falla la base de datos, entonces la respuesta
  es "Error interno del servidor." con `INTERNAL_SERVER_ERROR`, sin SQL ni stacktrace.
- CA-22: Dado NODE_ENV=development, cuando hay un error de validación, entonces la
  sugerencia se mantiene, para ayudar a programar.