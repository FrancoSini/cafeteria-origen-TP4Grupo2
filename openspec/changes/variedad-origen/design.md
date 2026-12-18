# Design — variedad-origen

## Por qué `origen` y no cambiar `variedad`

| Opción | Ventaja | Costo |
|---|---|---|
| `variedad: Variedad` (como la referencia) | Igual a la consigna | Rompe el panel, el filtro y 5 archivos de tests de otros integrantes |
| **`origen: Variedad` + `variedad: String`** | No rompe nada; la información queda completa | Dos campos dicen el nombre del origen |

Elegimos la segunda. El nombre `origen` coincide con el filtro `productos(filtro: { origen })`.

## Capas

- **Dominio** (`catalogo.ts`): `describirOrigen(variedad)` devuelve `{ nombre, descripcion }` desde `NOTAS_ORIGEN`, o `null` si el producto no tiene origen. La descripción no se guarda en la base: es un dato fijo del dominio, como `PRECIO_POR_GRAMO`.
- **Adaptador** (`adaptadores.ts`): `convertirProductoGraphql` agrega `origen: describirOrigen(producto.variedad)`.
- No hace falta DataLoader: no hay consulta extra.

## Front

`app.js` pide `origen { descripcion }` y la pone en el `title` de la etiqueta del origen (con `textContent`/atributo, nunca `innerHTML`). El panel no la pide: no la muestra.
