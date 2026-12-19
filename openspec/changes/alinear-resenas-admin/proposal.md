# Proposal — Reseñas y administración alineadas con la consigna y con la base real

**Módulo:** reseñas y administración (responsable original: Franco). Cambio coordinado por Mateo después de la verificación del 17/12/2026 (`VERIFICACION-CON-PRUEBAS.md`).

## Why

Contra una base PostgreSQL real, `resenas`, `crearResena`, `reportePorOrigen`, `usuarios` y `cambiarRol` devolvían `INTERNAL_SERVER_ERROR`. El SQL usaba columnas que no existen en `docker/initdb/01-esquema.sql`: `comentarios.producto_id`, `comentarios.usuario_id`, `productos.origen` y `usuarios.usuario`. Los tests pasaban porque reemplazaban los servicios por mocks.

Además, el contrato se había apartado del esquema de referencia de la consigna:

- `crearResena(input: { productoId, calificacion, comentario })` en lugar de `crearResena(texto, puntaje)`. La tabla `comentarios` no tiene producto.
- `reportePorOrigen` contaba reseñas en lugar de `unidades` y `facturado`.
- `probarConexion` no recibía `host` y hacía ping a la base, cuando la consigna (falla 20) pide validar el host contra una lista blanca y no invocar un shell.
- `cambiarRol` permitía que un admin se cambiara su propio rol (falla 19 del TP4).
- `crearResena` no exigía sesión y guardaba siempre "Anónimo".

## What Changes

- El SDL de reseñas y administración pasa a ser el de la consigna.
- Los servicios usan las columnas reales.
- Zod valida la entrada de las mutaciones.
- `probarConexion` se mueve a `services/conexion.service.ts` con lista blanca y `spawn` sin shell.
- Se agrega un helper de tests con **PGlite** (PostgreSQL real compilado a WebAssembly, en memoria). Los tests ejecutan el SQL de verdad contra el esquema de `docker/initdb` sin necesitar Docker. La consigna permite "una base en memoria o de test".

### Tests que se reemplazan (justificación)

`tests/graphql/admin.test.ts` y `tests/graphql/resenas.test.ts` mockeaban los servicios y usaban el contrato viejo. Se reemplazan por tests contra la base en memoria con el contrato de la consigna. Los casos que tenían sentido se conservan con su intención: permisos de admin, último administrador, puntaje fuera de rango y body de más de 64 KB (falla 32).
