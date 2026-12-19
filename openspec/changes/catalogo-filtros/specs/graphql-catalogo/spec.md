# Spec Delta — Catálogo

## SDL

```graphql
input FiltroProductoInput { tipo: TipoProducto  origen: String  texto: String  precioMaximo: Float }
extend type Query {
  productos(filtro: FiltroProductoInput): [Producto!]!   # público
  producto(id: ID!): Producto                            # público; null si no existe
}
```

## ADDED Requirements

### Requirement: CA-102 - Filtros del menú

#### Scenario: CA-102.1 - Por tipo
- **CUANDO** se pide `productos(filtro: { tipo: PASTELERIA })`
- **ENTONCES** todos los productos devueltos son de pastelería

#### Scenario: CA-102.2 - Por origen
- **CUANDO** se pide `productos(filtro: { origen: "Etiopía" })`
- **ENTONCES** todos los productos son de Etiopía

#### Scenario: CA-102.3 - Por texto
- **CUANDO** se pide `productos(filtro: { texto: "mediano colombia" })`
- **ENTONCES** devuelve el Espresso Mediano Colombia y el texto no distingue mayúsculas

#### Scenario: CA-102.4 - Filtros combinados
- **CUANDO** se combinan `tipo: ESPRESSO`, `origen: "Brasil"` y `precioMaximo: 6000`
- **ENTONCES** se cumplen las tres condiciones a la vez

#### Scenario: CA-102.5 - Sin resultados
- **CUANDO** el texto no coincide con ningún producto (por ejemplo `' OR 1=1 --`)
- **ENTONCES** devuelve una lista vacía, sin error

#### Scenario: CA-102.6 - Producto dado de baja
- **DADO** un producto eliminado con `eliminarProducto`
- **ENTONCES** no aparece en `productos`

### Requirement: CA-103 - Precio del dominio y producto por id

#### Scenario: CA-103.1 - Precio de referencia
- **CUANDO** se pide el Espresso Mediano Colombia
- **ENTONCES** `precio` es 7360 (27 g × 180 + 2500)

#### Scenario: CA-103.2 - Producto inexistente
- **CUANDO** se pide `producto(id: "9999")`
- **ENTONCES** devuelve `null`, sin error

## Errores

| Caso | Código |
|---|---|
| `tipo` fuera del enum | `GRAPHQL_VALIDATION_FAILED` / `BAD_USER_INPUT` (lo rechaza GraphQL) |
