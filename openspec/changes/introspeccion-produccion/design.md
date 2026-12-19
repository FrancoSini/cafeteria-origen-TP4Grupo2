# Design — introspeccion-produccion

| Pieza | Archivo | Qué hace |
|---|---|---|
| `introspeccionHabilitada()` | `src/graphql/seguridad.ts` | `false` cuando `NODE_ENV=production` |
| `introspection:` | `src/graphql/middleware.ts` | Apollo usa ese valor |
| Rechazo de `GET` | `src/graphql/middleware.ts` | `GET /graphql` responde 405: no hay Sandbox ni Playground en ningún entorno |
| Sugerencias | `formatearErrorGraphql` (falla 31) | El error de validación no dice "Did you mean" |

**Riesgo:** la introspección no es la única forma de conocer el esquema. Las sugerencias (falla 31) y el código del front (`graphql.js`, `admin.js`) también lo revelan. Por eso la autorización nunca depende de que una operación "no se conozca".

**Desarrollo:** queda abierta para que Codegen y las herramientas del equipo funcionen.
