# Spec Delta — Pedidos, mesas y DataLoader

## SDL

```graphql
type Mesa { id: ID! numero: Int! pedidos(estado: EstadoPedido): [Pedido!]! }
type ItemPedido { producto: Producto! cantidad: Int! subtotal: Int! }
type Pedido { id: ID! mesa: Mesa cliente: String estado: EstadoPedido! items: [ItemPedido!]! total: Int! creadoEn: String! }
input NuevoPedidoInput { mesaId: Int cliente: String items: [ItemPedidoInput!]! }
extend type Query {
  pedido(id: ID!): Pedido
  pedidos(mesaId: Int, estado: EstadoPedido, limit: Int): [Pedido!]!   # BARISTA, MOZO, ADMIN
}
```

## ADDED Requirements

### Requirement: CA-40 - Crear pedido
#### Scenario: CA-40.1 - Pedido del TP3
- **GIVEN** las mesas sembradas y el catálogo
- **WHEN** se crea un pedido para la mesa 4 con 2 expresos medianos de Colombia y 1 producto más
- **THEN** queda en `PENDIENTE`, con `mesa { numero: 4 }` y `total` = suma de `calcularPrecio()` × cantidad
#### Scenario: CA-40.2 - Para retirar
- **WHEN** no se indica `mesaId`
- **THEN** el pedido se crea con `mesa: null`
#### Scenario: CA-40.3 - Mesa o producto inexistente
- **THEN** responde `BAD_USER_INPUT` en castellano y no crea nada
#### Scenario: CA-40.4 - Cantidades e ítems fuera de rango
- **WHEN** la cantidad es 0 o 21, o hay 0 o 21 ítems
- **THEN** responde `BAD_USER_INPUT`
#### Scenario: CA-40.5 - Cliente vacío
- **WHEN** `cliente` es `""`
- **THEN** se crea igual (el cliente es opcional)

### Requirement: CA-41 - Seguir y listar
#### Scenario: CA-41.1 - pedido(id) público
- **THEN** un anónimo ve estado, ítems con producto y total
#### Scenario: CA-41.2 - Cola con ítems
- **GIVEN** una barista logueada
- **WHEN** consulta `pedidos(estado: PENDIENTE) { items { cantidad producto { nombre } } mesa { numero } }`
- **THEN** recibe solo los pendientes, cada uno con sus ítems y su mesa
#### Scenario: CA-41.3 - Permisos
- **THEN** un anónimo recibe `UNAUTHENTICATED` y un cliente recibe `FORBIDDEN`
#### Scenario: CA-41.4 - limit máximo
- **WHEN** `limit` es mayor a 100
- **THEN** responde `BAD_USER_INPUT`

### Requirement: CA-42 - Transiciones
- PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO, y CANCELADO solo desde PENDIENTE. Cualquier otra transición responde `BAD_USER_INPUT`.

### Requirement: CA-43 - Sin N+1 (funcionalidad 10)
#### Scenario: CA-43.1 - 20 pedidos
- **GIVEN** 20 pedidos con 2 ítems cada uno, en mesas distintas
- **WHEN** una barista pide `pedidos(limit: 20) { mesa { numero } items { cantidad producto { nombre precio } } }`
- **THEN** se ejecutan como máximo 4 consultas SQL: pedidos, ítems, productos y mesas

### Requirement: CA-44 - Autorización por campo (falla 30)
#### Scenario: CA-44.1 - Relación hacia pedidos ajenos
- **GIVEN** un anónimo que conoce el id de su pedido
- **WHEN** consulta `pedido(id) { mesa { pedidos { id cliente } } }`
- **THEN** `mesa.pedidos` responde `UNAUTHENTICATED` y no se filtran los pedidos de otros clientes
#### Scenario: CA-44.2 - Personal
- **THEN** una barista sí ve `mesa.pedidos`
