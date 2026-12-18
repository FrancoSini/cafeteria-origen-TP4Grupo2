# Design — estructura-resolvers

## Capas

```
POST /graphql → Apollo (seguridad.ts: límites y formatError)
             → resolvers/<tipo>.ts   valida (validaciones.ts) y controla el rol (autorizacion.ts)
             → services/*.service.ts reglas de negocio y SQL parametrizado
             → loaders.ts            relaciones en lote (sin N+1)
```

Un resolver nunca escribe SQL ni repite una regla de negocio; un servicio nunca conoce GraphQL.

## Un archivo por tipo

| Archivo | Query | Mutation | Campos del tipo |
|---|---|---|---|
| `usuario.ts` | `yo`, `usuarios` | `login`, `logout`, `cambiarRol`, `cambiarContrasena` | — |
| `producto.ts` | `productos`, `producto` | `crearProducto`, `editarProducto`, `eliminarProducto` | — |
| `pedido.ts` | `pedido`, `pedidos` | `crearPedido`, `cambiarEstadoPedido` | `Pedido`, `ItemPedido` |
| `mesa.ts` | — | — | `Mesa` (con `pedidos` solo para el personal, falla 30) |
| `resena.ts` | `resenas` | `crearResena` | — |
| `reporte.ts` | `reportePorOrigen` | `probarConexion` | — |

`index.ts` une los `Query` y `Mutation` de cada archivo y se valida con `satisfies Resolvers<ContextoGraphql>` (tipos de Codegen), así que un campo del SDL sin resolver es un error de compilación.

## Autorización

`exigirRol(contexto, roles)`: sin usuario → `UNAUTHENTICATED`; con un rol fuera del conjunto → `FORBIDDEN`. El rol de la sesión se compara en mayúsculas (la base guarda `admin`, el enum es `ADMIN`).

## Validaciones (Zod)

Cada mutación y cada query con argumentos libres tiene su esquema en `validaciones.ts`. `validar(esquema, datos)` devuelve los datos ya transformados o lanza `BAD_USER_INPUT` con el primer mensaje de Zod, en castellano.

## Riesgos

- **Cambiar de lugar la autorización puede dejar un resolver sin control.** Lo cubren los tests de autorización que ya existen (anónimo, cliente, barista y admin por HTTP) y los nuevos de `executeOperation`.
- **`check:security` busca patrones en archivos concretos.** Solo se cambia la ruta donde se busca; el patrón y la cantidad de controles quedan iguales.
