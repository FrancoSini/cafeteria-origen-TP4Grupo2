# Proposal — Introspección cerrada en producción (falla 25)

**Módulo:** Mateo. **Especificación escrita después del código** (ver "Por qué ahora").

## Why

Con la introspección abierta, cualquiera descarga el esquema completo con `__schema`, incluidas las operaciones de administración (`cambiarRol`, `probarConexion`). La falla se corrigió el 2026-12-01 con tests (`6b0bebd`, entradas 5 y 6 de `USO-DE-IA.md`), pero nunca tuvo su spec en OpenSpec.

**Por qué ahora:** la consigna pide una especificación por cada falla de la 25 a la 32. Esta spec documenta el comportamiento que ya existe y le da números de criterio a sus tests. No cambia código.

## What Changes

- Criterios CA-100.1 a CA-100.3 y los nombres de los tests que los cubren.
- No cambia código de producción.

## Impact

`tests/seguridad/seguridad-introspeccion.test.ts` (solo los nombres de los tests).
