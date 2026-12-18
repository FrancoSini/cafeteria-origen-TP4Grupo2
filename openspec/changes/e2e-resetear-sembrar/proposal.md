# Proposal — E2E con Playwright y datos de prueba repetibles

**Módulos:** pruebas (todo el grupo). Cambio coordinado por Mateo.

## Why

La consigna pide al menos dos recorridos E2E con Playwright contra la API real, con `resetear` y `sembrar` antes de cada test, y que `npm run test:e2e` quede en verde. También pide que esas dos mutaciones existan solo con `NODE_ENV=test` y no estén en el esquema de producción.

## What Changes

- Con `NODE_ENV=test`, el esquema suma `resetear: Boolean!` (borra todos los datos) y `sembrar: Boolean!` (carga los usuarios, las 12 mesas y el catálogo con `inicializarBase()`). En cualquier otro entorno no existen.
- `npm run test:e2e` levanta el servidor real en el puerto 3100 con una base PGlite en memoria (no hace falta Docker) y corre los recorridos de `e2e/`.
- `src/db.ts` acepta un ejecutor alternativo **solo** con `NODE_ENV=test`, para que el servidor E2E use PGlite.

## Impact

`src/graphql/entorno-test.ts` (nuevo), `src/graphql/schema.ts`, `src/graphql/middleware.ts`, `src/db.ts`, `scripts/servidor-e2e.ts` (nuevo), `playwright.config.ts` (nuevo), `e2e/`.
