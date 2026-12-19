# Proposal — Límites de alias, profundidad, costo y batching (fallas 26 a 29)

**Módulos:** fallas 26 y 29 (responsable original: Joaquín) y 27 y 28 (responsable original: Lucía). Cambio coordinado por Mateo.

## Why

El 17/12/2026, contra la API real, **una consulta con 300 alias de `productos` se ejecutó entera**. `seguridad.ts` tenía funciones de profundidad y costo, pero nadie las llamaba. Además, la profundidad ignoraba los *fragment spreads*, así que se podía esquivar con fragmentos con nombre. Ahora que existe `Mesa.pedidos`, el esquema tiene un ciclo (`pedido → mesa → pedidos → mesa …`), así que la falla 27 ya se puede explotar.

## What Changes

- Un plugin de Apollo (`pluginLimitesConsulta`) revisa el documento en `didResolveOperation`, **antes de ejecutar cualquier resolver**:
  - **Alias (26):** como máximo 10 por operación → `BAD_USER_INPUT`.
  - **Profundidad (27):** como máximo 6, contando fragmentos con nombre e inline → `BAD_USER_INPUT`.
  - **Costo (28):** cada campo cuesta 1, y las listas multiplican a sus hijos por su `limit` (o por 10 si no tiene). El máximo es 20.000 → `TOO_MANY_REQUESTS`.
- **Batching (29):** queda deshabilitado (`allowBatchedHttpRequests: false`) y se agrega su test.
