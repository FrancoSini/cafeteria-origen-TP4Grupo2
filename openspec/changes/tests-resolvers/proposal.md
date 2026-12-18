# Proposal — Tests de resolvers con executeOperation

**Módulos:** testing (todos). Coordinado por Mateo.

## Why

La pirámide de la consigna tiene un nivel propio para los resolvers: "Vitest y `server.executeOperation`. Cada query y cada mutación con un caso feliz y sus casos de error, verificando `extensions.code`. La autorización se prueba con un contexto de anónimo, de cliente, de barista y de admin". Hoy esos casos se prueban solo por HTTP con Supertest (nivel de integración), así que el nivel de resolvers está vacío.

## What Changes

- `tests/graphql/helpers/operacion.ts`: arma un `ApolloServer` con el esquema y los resolvers reales, y contextos de anónimo, cliente, mozo, barista y admin (sin HTTP ni cookies).
- `tests/graphql/resolvers/`: un archivo por tipo (`usuario`, `producto`, `pedido`, `resena`, `reporte`), contra la base PGlite en memoria.
- No cambia código de `src/`: estos tests cubren comportamiento que ya existe (ver design.md).

## Impact

Solo `tests/`. `npm test` suma un nivel nuevo de la pirámide.
