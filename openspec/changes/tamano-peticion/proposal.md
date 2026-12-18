# Proposal — Límite de tamaño de la petición (falla 32)

**Módulo:** Franco (reseñas y administración). **Especificación escrita después del código.**

## Why

Un documento GraphQL de varios MB satura el parser antes de que corra ningún límite de alias, profundidad o costo. El límite se agregó en `app.ts` y se probó en `resenas.test.ts` y `fallas-30-32.test.ts`, pero solo se mencionaba en la propuesta de `alinear-resenas-admin`, sin criterios propios. La consigna pide una spec por falla.

## What Changes

- Criterios CA-101.1 a CA-101.3. No cambia código de producción.

## Impact

`tests/seguridad/fallas-30-32.test.ts` (nombre del test).
