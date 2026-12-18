# Design — limites-consultas

## Dónde se corta

Los límites viven en `pluginLimitesConsulta` (`src/graphql/seguridad.ts`) y corren en el hook `didResolveOperation` de Apollo. En ese punto el documento ya está parseado y validado contra el esquema, pero **todavía no se ejecutó ningún resolver**: una consulta abusiva se rechaza sin tocar la base.

| Falla | Regla | Constante | Error |
|---|---|---|---|
| 26 Alias | como máximo 10 alias por operación | `MAX_ALIAS = 10` | `BAD_USER_INPUT` |
| 27 Profundidad | como máximo 6 niveles, contando fragmentos con nombre e inline | `MAX_PROFUNDIDAD = 6` | `BAD_USER_INPUT` |
| 28 Costo | cada campo vale 1; una lista multiplica a sus hijos por su `limit` (tope 100) o por 10 si no lo trae | `MAX_COSTO = 20_000` | `TOO_MANY_REQUESTS` |
| 29 Batching | un array de operaciones en un POST se rechaza | `allowBatchedHttpRequests: false` | HTTP 400 |

## Decisiones

- **Un solo recorrido del documento.** Alias, profundidad y costo se calculan juntos para no recorrer el AST tres veces.
- **Fragmentos.** Se expanden los fragmentos con nombre (con protección contra ciclos) porque, si no, la profundidad se esquiva con `...F`.
- **Tipos por nombre, no con `instanceof`.** En Vitest el paquete `graphql` puede cargarse dos veces (ESM y CJS) y `isListType` falla con *another module or realm*. El plugin mira el nombre del tipo (`[Pedido!]!`).
- **`limit` mayor a 100.** En el costo cuenta como 100; el resolver lo rechaza después con `BAD_USER_INPUT` y su propio mensaje (CA-41.4), en vez de dar `TOO_MANY_REQUESTS`.

## Alternativas descartadas

- `graphql-depth-limit` y `graphql-cost-analysis`: resuelven una falla cada uno, suman dependencias y no conocen el `limit` de nuestras listas.
