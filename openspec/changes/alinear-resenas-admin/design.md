# Design — Reseñas y administración

- **Resolvers delgados:** validan con Zod, controlan el rol con `exigirAdmin` y llaman a `services/`.
- **Columnas reales:** `comentarios(autor, texto, calificacion, creado_en)` y `usuarios(username, rol)`. La columna `calificacion` se expone como `puntaje`.
- **Reporte:** se arma con `pedido_items`, `productos` y `pedidos`. El origen es `productos.variedad`, se excluye `UPPER(estado) = 'CANCELADO'` y el facturado es `SUM(cantidad * precio_unitario)`, redondeado a pesos.
- **Conexión:** usa la lista blanca `db`, `localhost` y `127.0.0.1`, y `spawn` sin shell, con un timeout de 5 s.
- **Tests:** usan PGlite, cargado con `docker/initdb/01-esquema.sql`. `db.query` se redirige a esa base con `vi.spyOn`, así que se ejecuta el SQL real.

## Riesgos

- Ping a hosts arbitrarios (SSRF, inyección de comandos): se mitiga con la lista blanca y sin shell.
- Falla 30: `usuarios` y `reportePorOrigen` controlan el rol en su propio resolver, no en el front.
