# Design — pedidos-mesas-dataloader

## Modelo

```
mesas (id, numero)           -- id = numero (CA-82), 1 a 12
pedidos (id, mesa_id NULL, cliente, estado, total, creado_en)
pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
```

`mesa_id = NULL` significa "para retirar en la barra". El precio unitario se guarda al crear el pedido, así un cambio de precio posterior no altera pedidos viejos.

## Resolvers de campo y DataLoader

| Campo | Loader | Consulta en lote |
|---|---|---|
| `Pedido.items` | `itemsPorPedido` | `WHERE pedido_id = ANY($1)` |
| `ItemPedido.producto` | `productoPorId` | `WHERE id = ANY($1)` |
| `Pedido.mesa` | `mesaPorId` | `WHERE id = ANY($1)` |
| `Mesa.pedidos` | `pedidosPorMesa` | `WHERE mesa_id = ANY($1)` |

Los loaders se crean en `crearContexto()`, **uno por petición**: la caché no se comparte entre usuarios. Con 20 pedidos la cola hace 4 consultas SQL en vez de 1 + 20 + 20·n + 20 (test "20 pedidos ... con 4 consultas SQL" en `pedidos.test.ts`).

## Estados

```
PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO
PENDIENTE → CANCELADO
```

La tabla `TRANSICIONES` vive en `pedidos.service.ts` (dominio). El resolver solo pregunta `esTransicionValida()` y traduce el rechazo a `BAD_USER_INPUT`.

## Autorización (falla 30)

`pedido(id)` es pública para que el cliente siga su pedido, pero desde ahí se llega a `mesa → pedidos`. Por eso el control está en el **campo** `Mesa.pedidos` (solo personal), no en la query de entrada.
