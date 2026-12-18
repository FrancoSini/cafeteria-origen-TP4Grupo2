# Design — E2E y datos de prueba

## SDL (solo con NODE_ENV=test)

```graphql
extend type Mutation {
  "Solo NODE_ENV=test. Borra todos los datos."
  resetear: Boolean!
  "Solo NODE_ENV=test. Carga usuarios, mesas y catálogo."
  sembrar: Boolean!
}
```

## Decisiones

- **Dónde se decide el entorno:** `construirTypeDefs(entorno)` y `construirResolvers(entorno)` reciben el entorno como parámetro. Así el test puede comprobar el esquema de producción sin cambiar `process.env`.
- **resetear** usa `DELETE`, no `TRUNCATE`: el usuario `origen_app` de Docker tiene permiso de `DELETE` pero no de `TRUNCATE` (mínimos privilegios, falla 24). También vacía las sesiones y el contador de intentos de login.
- **sembrar** reutiliza `inicializarBase()`: los E2E arrancan con los mismos datos que el servidor real.
- **Base del servidor E2E:** PGlite cargado con `docker/initdb/01-esquema.sql`. `db.ts` expone `usarEjecutorDeTest()`, que lanza un error fuera de `NODE_ENV=test`.

## Riesgos de seguridad

- Que `resetear` llegue a producción sería un borrado total sin autenticación. Por eso: (1) no está en el SDL de producción, así que Apollo lo rechaza con `GRAPHQL_VALIDATION_FAILED`, y (2) el resolver comprueba el entorno de nuevo antes de borrar. Hay un test para cada barrera.

## Tareas

1. Tests de `resetear` y `sembrar`, y de su ausencia en producción (`tests/graphql/entorno-test.test.ts`).
2. Recorridos E2E (`e2e/pedido-y-barra.spec.ts`).
3. Implementación y `npm run test:e2e`.
