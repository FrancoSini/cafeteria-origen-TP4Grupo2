# Design — catalogo-filtros

## Capas

`resolvers/producto.ts` → `catalogo.service.listar(filtros)` → SQL con `$1, $2…` → `calcularPrecio()`.

| Filtro GraphQL | Columna | Cómo se aplica |
|---|---|---|
| `tipo` | `tipo` | `tipo = $n` (el enum se pasa a minúsculas) |
| `origen` | `variedad` | `variedad = $n` |
| `texto` | `nombre`, `descripcion` | `ILIKE $n` con `%texto%` |
| `precioMaximo` | — | sobre el precio final de `calcularPrecio()`, en memoria |

Todos los valores viajan como parámetros: el SQL nunca se arma con texto del usuario (falla 2 del TP4). Solo se listan productos con `activo = true` (la baja de `eliminarProducto`).

`precioMaximo` se filtra después de calcular el precio para no duplicar la fórmula del dominio en SQL.

## Sin rojo

Estos tests no pasan por rojo porque el código es anterior a la spec. Para comprobar que detectan algo, se quitó a mano el filtro por tipo en `catalogo.service.ts` y fallaron CA-102.1 y CA-102.4.
