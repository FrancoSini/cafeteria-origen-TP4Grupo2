# Design — panel-graphql

## Un solo cliente

`src/public/js/graphql.js` es el único archivo del front que llama a `fetch`. Expone `consultar(query, variables)`, que:

1. manda siempre `POST /graphql` con `Content-Type: application/json` (Apollo rechaza las peticiones "simples": falla 8);
2. lee la cookie `csrf` y la reenvía en `x-csrf-token`;
3. si la respuesta trae `errors`, rechaza la promesa con el primer mensaje, que ya viene en español y sin detalles internos (`formatError`).

`app.js` (sitio) y `admin.js` (panel) solo arman operaciones con nombre (`query Productos`, `mutation CrearPedido`...). El test `front-sin-rest.test.ts` lo verifica leyendo los archivos.

## Qué reemplaza a qué

| Antes (REST) | Ahora (GraphQL) |
|---|---|
| `GET/POST/PUT/DELETE /api/admin/productos` | `crearProducto`, `editarProducto`, `eliminarProducto` |
| 5 rutas `/api/reportes/*` | `reportePorOrigen(desde, hasta)` |
| `PUT /api/auth/password` | `cambiarContrasena(actual, nueva)` |
| `GET/POST /api/comentarios` | `resenas`, `crearResena` |
| `GET /api/_diagnostico` | se elimina (fallas 21 y 22) |
| `POST /api/admin/subir-archivo` | `POST /api/admin/imagenes` (única ruta REST de negocio) |

## Imágenes

Subir un archivo por GraphQL obliga a usar multipart (`graphql-upload`), que abre otra superficie de CSRF. La consigna permite dejar esa ruta en REST; `graphql.js` la llama para seguir siendo el único archivo con `fetch`.

## Precio

`Producto.precio` lo calcula `calcularPrecio()` del TP3 en el servidor. El formulario manda `precioBase` y `precioPorGramo`, nunca el precio final.
