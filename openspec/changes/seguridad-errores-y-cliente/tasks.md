# Tasks — seguridad-errores-y-cliente

## 1. Especificación
- [x] 1.1 Redactar proposal, design y specs con CA-20 a CA-24.

## 2. Errores seguros (CA-20, CA-21)
- [x] 2.1 Test unitario de `formatearErrorGraphql` (`tests/graphql/seguridad-format-error.test.ts`) — rojo.
- [x] 2.2 Test HTTP de sugerencias en variables y de error interno (`tests/graphql/seguridad-esquema-variables.test.ts`) — rojo.
- [x] 2.3 Implementar en `src/graphql/seguridad.ts` y `src/graphql/middleware.ts` — verde.

## 3. CSRF (CA-22)
- [x] 3.1 Tests `tests/graphql/csrf.test.ts` — rojo.
- [x] 3.2 `csrfPrevention` explícito y respuesta GraphQL en `verificarCsrf` — verde.

## 4. Cliente y panel (CA-23, CA-24)
- [x] 4.1 Tests `tests/graphql/cliente-graphql.test.ts` — rojo.
- [x] 4.2 Crear `src/public/js/graphql.js` y migrar login, logout y yo de `admin.js` — verde.

## 5. Cierre
- [x] 5.1 `npm test` y `npm run typecheck` en verde.
- [x] 5.2 Actualizar `SEGURIDAD-GRAPHQL.md` (25 y 31) y `USO-DE-IA.md`.
