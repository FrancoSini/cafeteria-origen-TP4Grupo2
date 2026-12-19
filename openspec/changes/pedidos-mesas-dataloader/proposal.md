# Proposal — Pedidos con Mesa, ítems con Producto y sin N+1

**Módulo:** pedidos y cola de la barra (responsable original: Lucía), y loaders compartidos (Mateo). Cambio coordinado por Mateo después de la verificación del 17/12/2026.

## Why

Contra PostgreSQL real se comprobó lo siguiente:

- `pedidos(estado)` devolvía `items: []` aunque la base tenía ítems, porque la lista nunca los cargaba. La barra no mostraba qué preparar.
- `crearPedido` aceptaba una mesa inexistente (`"999"`). Si el cliente venía vacío, respondía con un mensaje de Zod en inglés.
- No existían el tipo `Mesa` ni `ItemPedido.producto`, que la consigna exige, ni el test que demuestra que no hay N+1 (funcionalidad 10).
- La ruta REST `/api/pedidos` permitía a un anónimo listar todos los pedidos y **cambiarles el estado**.

## What Changes

- **Base:** se agrega la tabla `mesas (id, numero)` y la columna `pedidos.mesa_id` (NULL = para retirar en la barra). El estado por defecto pasa a ser `PENDIENTE`. Las mesas 1 a 12 se siembran al iniciar.
- **SDL de la consigna:** `Mesa`, `Pedido.mesa: Mesa`, `ItemPedido { producto, cantidad, subtotal }`, `NuevoPedidoInput { mesaId: Int, cliente, items }`, `pedidos(mesaId, estado, limit)` y `total: Int`.
- **Resolvers de campo:** `Pedido.items`, `Pedido.mesa`, `ItemPedido.producto` y `Mesa.pedidos`, con DataLoader (`itemsPorPedido`, `productoPorId`, `mesaPorId` y `pedidosPorMesa`).
- **Falla 30:** `Mesa.pedidos` exige rol de personal, aunque se llegue desde la query pública `pedido(id)`.
- Se elimina la ruta REST `/api/pedidos`, y el panel lista y cambia estados por GraphQL.
- **Front:** el carrito manda `mesaId` numérico, y la barra muestra `producto { nombre }` y `mesa { numero }`.

### Tests que se reemplazan (justificación)

`tests/graphql/pedidos.test.ts` mockeaba el servicio y usaba el contrato viejo (`mesa: String`, `productoNombre`). Se reemplaza por tests contra la base en memoria con el contrato de la consigna. Sus criterios se conservan: crear pedido, cantidades fuera de rango, `pedido(id)` público, permisos de la cola, transición inválida y `limit` máximo. El test de profundidad se rehace en el cambio de seguridad (fallas 26 a 28).

**Migración:** como `docker/initdb` solo corre con el volumen vacío, hay que ejecutar `docker compose down -v` una vez.
