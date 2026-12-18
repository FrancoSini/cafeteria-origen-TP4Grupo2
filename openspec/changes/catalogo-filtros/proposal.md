# Proposal — Catálogo con filtros y precio del dominio (funcionalidades 2 y 3)

**Módulo:** Joaquín (catálogo). **Especificación escrita después del código.**

## Why

`productos(filtro)` y `producto(id)` se implementaron al principio del TP (rama de Joaquín) con dos tests, sin spec en OpenSpec. La consigna pide una spec por funcionalidad, y cada criterio con su test. Faltaban tests para el filtro por tipo, por texto, la combinación de filtros y el precio de referencia ($7.360).

## What Changes

- Criterios CA-102 (filtros) y CA-103 (precio y `producto(id)`).
- Tests nuevos en `tests/graphql/catalogo-filtros.test.ts`. El comportamiento ya existe: los tests pasan desde el primer commit (no hay rojo, ver design).
- No cambia código de producción.
