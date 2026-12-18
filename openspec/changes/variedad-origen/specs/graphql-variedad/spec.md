# Spec Delta — Origen del producto

## SDL

```graphql
"Origen del café: nombre y notas de cata."
type Variedad {
  nombre: String!
  descripcion: String!
}

extend type Producto {
  "null para pastelería."
  origen: Variedad
}
```

## ADDED Requirements

### Requirement: CA-110 - Producto.origen

#### Scenario: CA-110.1 - Café con origen
- **CUANDO** se pide `producto(id) { origen { nombre descripcion } }` del Espresso Mediano Colombia
- **ENTONCES** `origen.nombre` es `"Colombia"` y `origen.descripcion` es la nota de Colombia del dominio

#### Scenario: CA-110.2 - Pastelería
- **CUANDO** se pide `origen` de un producto de pastelería
- **ENTONCES** es `null`, sin error

#### Scenario: CA-110.3 - En la lista del menú
- **CUANDO** se piden `productos(filtro: { origen: "Etiopía" }) { origen { nombre } }`
- **ENTONCES** todos tienen `origen.nombre = "Etiopía"`

#### Scenario: CA-110.4 - El menú muestra la descripción
- **DADO** `public/js/app.js`
- **ENTONCES** la operación `Productos` pide `origen { descripcion }` y la muestra sin `innerHTML`

## Errores

No agrega errores: `origen` nunca falla, devuelve `null` si no hay origen.
