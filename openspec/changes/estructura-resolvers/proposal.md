# Proposal — Resolvers por tipo, loaders.ts y resolvers delgados

**Módulos:** estructura compartida (Mateo). Toca archivos de todos, sin cambiar el comportamiento.

## Why

La consigna fija la estructura: `src/graphql/resolvers/` con **un archivo por tipo**, `src/graphql/loaders.ts` con los DataLoader y `src/graphql/contexto.ts` con el usuario de la sesión y los loaders. Hoy los resolvers están repartidos entre `resolvers.ts`, `pedidos.resolver.ts` y `productos.resolver.ts`, y los loaders en `dataloaders.ts`.

También pide **resolvers delgados**: "validan la entrada, controlan el rol y llaman a `services/`". En reseñas y administración el control de rol y la validación con Zod quedaron dentro de los servicios, que así dependen de GraphQL (`ContextoGraphql`, `GraphQLError`). Y la pirámide pide tests unitarios del helper que controla el rol y de las validaciones con Zod, que hoy solo se prueban a través de HTTP.

## What Changes

- `src/graphql/resolvers/`: `usuario.ts`, `producto.ts`, `pedido.ts`, `mesa.ts`, `resena.ts`, `reporte.ts` e `index.ts`, que los une.
- `src/graphql/loaders.ts` reemplaza a `dataloaders.ts` (mismo contenido).
- `src/graphql/autorizacion.ts`: el helper `exigirRol` y los conjuntos de roles (`PERSONAL`, `CAMBIAN_ESTADO`, `SOLO_ADMIN`).
- `src/graphql/validaciones.ts`: todos los esquemas Zod y la función `validar()` que convierte un error de Zod en `BAD_USER_INPUT`.
- `admin.service.ts` y `resenas.service.ts` reciben datos ya validados y no importan nada de `src/graphql/`.
- `check:security` apunta a los archivos nuevos, sin cambiar ningún control.

## Impact

`src/graphql/`, `src/services/admin.service.ts`, `src/services/resenas.service.ts`, `scripts/check-security.ts` y el import de tres tests (`dataloaders` → `loaders`). El esquema y las respuestas no cambian: los 175 tests existentes siguen en verde.
