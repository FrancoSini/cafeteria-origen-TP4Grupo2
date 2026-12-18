# Design — tamano-peticion

`express.json({ limit: '64kb' })` se monta en `/graphql` **antes** de Apollo (`src/app.ts`). Un body más grande se corta en `body-parser` con 413: el texto nunca llega al parser de GraphQL.

| Ruta | Límite | Por qué |
|---|---|---|
| `/graphql` | 64 KB | La operación más grande del front (el panel) pesa menos de 2 KB |
| `/api/admin/imagenes` | 8 MB | Imagen de hasta 5 MB en base64 (+33 %) |
| resto | 1 MB | Valor general |

La consigna sugiere 100 KB; elegimos 64 KB porque deja margen de sobra para las pantallas reales y achica la superficie.

**Riesgo:** el límite de bytes no protege contra un documento chico pero costoso; para eso están las fallas 26 a 28 (`limites-consultas`).
