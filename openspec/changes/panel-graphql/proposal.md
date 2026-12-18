# Proposal — El panel y el sitio hablan solo con /graphql

**Módulos:** catálogo (Joaquín), reseñas y administración (Franco), sesión y cliente (Mateo). Cambio coordinado por Mateo.

## Why

La consigna pide que el front "funcione igual que antes, pero hablando solamente con `/graphql`" y que `public/js/graphql.js` sea el único archivo que hace `fetch`. Al 18/12/2026 el panel todavía usaba REST para productos, reportes, usuarios, contraseña, probar conexión y diagnóstico, y el sitio leía las reseñas de `/api/comentarios`. Mientras el front dependa de esas rutas, no se pueden borrar (paso siguiente).

## What Changes

- **Catálogo (ADMIN):** `crearProducto`, `editarProducto` y `eliminarProducto`, con validación Zod y mensajes en español. `Producto` suma `precioBase` y `precioPorGramo`, que el formulario de edición necesita.
- **Contraseña:** `cambiarContrasena(actual, nueva)` para el usuario logueado. Pide la contraseña actual y una nueva de 8 caracteres o más (en el TP4 bastaba con la nueva).
- **Reportes:** el resumen y la pestaña de reportes usan `reportePorOrigen(desde, hasta)`. Las cinco rutas REST de reportes hechas a medida se reemplazan por una sola consulta: es justamente lo que motivó la migración.
- **Diagnóstico:** se quita del panel. La consigna (fallas 21 y 22) pide que no exista ninguna query de diagnóstico.
- **Imágenes:** la subida pasa a `POST /api/admin/imagenes`, la única ruta REST que la consigna conserva, con las validaciones del TP4. La llamada vive en `graphql.js` para que siga siendo el único archivo con `fetch`.
- **Sitio:** las reseñas se leen con `resenas` y se crean con `crearResena`.

## Impact

`src/graphql/schema.graphql`, `src/graphql/productos.resolver.ts` (nuevo), `src/routes/imagenes.routes.ts` (nuevo), `src/app.ts`, `src/public/js/*.js`, `src/public/admin.html`, `src/public/index.html`.
