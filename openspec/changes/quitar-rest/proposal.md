# Proposal — Se eliminan las rutas REST y la batería de seguridad pasa a GraphQL

**Módulos:** todos. Cambio coordinado por Mateo.

## Why

La consigna dice que `routes/*.routes.ts` "se eliminan" y que toda la funcionalidad pasa a `POST /graphql`. Solo quedan `POST /api/admin/imagenes` y `GET /api/salud`. El 17/12/2026 comprobamos que las rutas viejas seguían abiertas: un anónimo pudo cancelar un pedido con `PATCH /api/pedidos/4/estado`, y `/api/admin/usuarios` devolvía los hashes de las contraseñas.

También dice que la batería de seguridad "se migra: cada test REST pasa a tener su equivalente contra /graphql", y que cada falla de la 25 a la 32 "se cubre con un test en `npm run test:seguridad`". Hoy `test:seguridad` prueba rutas REST contra la base de Docker.

## What Changes

- Se borran `auth`, `productos`, `reportes`, `comentarios`, `admin` y `debug.routes.ts`. Queda `imagenes.routes.ts`.
- `npm run test:seguridad` corre `tests/seguridad/` con Vitest y PGlite (PostgreSQL en memoria, sin Docker). Ahí están las fallas 1 a 24 migradas a GraphQL y las fallas 25 a 32.
- `npm test` corre todo (funcionales y seguridad).
- `check:security` revisa los mismos controles en los archivos nuevos (por ejemplo, `spawn` ahora está en `conexion.service.ts`).
- `inicializarBase()` ya no pisa una contraseña cambiada: solo hashea las que todavía estén en texto plano.

## Impact

`src/app.ts`, `src/routes/`, `src/inicializar.ts`, `tests/`, `package.json`, `vitest.config.ts`, `scripts/check-security.ts`.
