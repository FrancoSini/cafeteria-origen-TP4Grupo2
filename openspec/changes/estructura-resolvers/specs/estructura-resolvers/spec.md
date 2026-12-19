# Spec Delta — Estructura de resolvers

## ADDED Requirements

### Requirement: CA-90 - Estructura de la consigna
#### Scenario: CA-90.1 - Un archivo por tipo
- **GIVEN** la carpeta `src/graphql/resolvers/`
- **THEN** contiene `usuario.ts`, `producto.ts`, `pedido.ts`, `mesa.ts`, `resena.ts`, `reporte.ts` e `index.ts`
- **AND** ya no existen `resolvers.ts`, `pedidos.resolver.ts` ni `productos.resolver.ts`
#### Scenario: CA-90.2 - Todas las operaciones tienen resolver
- **GIVEN** los campos de `Query` y `Mutation` de `schema.graphql`
- **THEN** `resolvers/index.ts` exporta un resolver para cada uno
#### Scenario: CA-90.3 - loaders.ts
- **THEN** `src/graphql/loaders.ts` exporta `crearDataLoaders` y `buscarProductosPorIds`, y `dataloaders.ts` ya no existe

### Requirement: CA-91 - Helper que controla el rol
#### Scenario: CA-91.1 - Sin sesión
- **WHEN** se llama a `exigirRol` con un contexto sin usuario
- **THEN** lanza un error con `extensions.code` = `UNAUTHENTICATED`
#### Scenario: CA-91.2 - Rol no permitido
- **WHEN** el usuario es `cliente` y se exige `PERSONAL`
- **THEN** lanza `FORBIDDEN`
#### Scenario: CA-91.3 - Rol permitido
- **WHEN** el usuario es `barista` (en minúscula, como en la base) y se exige `CAMBIAN_ESTADO`
- **THEN** no lanza nada

### Requirement: CA-92 - Validaciones de entrada con Zod
#### Scenario: CA-92.1 - Error legible
- **WHEN** `validar()` recibe datos que no cumplen el esquema
- **THEN** lanza `BAD_USER_INPUT` con el mensaje en castellano del primer problema
#### Scenario: CA-92.2 - Casos de la consigna
- **THEN** se rechazan: cantidad 0 o 21, pedido sin ítems o con 21, puntaje 0 o 6, reseña vacía o de 501 caracteres, rol inexistente, fecha inválida, host vacío, precio negativo y contraseña nueva de menos de 8 caracteres
#### Scenario: CA-92.3 - Datos válidos
- **WHEN** los datos son válidos
- **THEN** `validar()` devuelve los datos transformados (por ejemplo, ids de texto a número)

### Requirement: CA-93 - Los servicios no conocen GraphQL
#### Scenario: CA-93.1 - Sin imports de graphql
- **THEN** ningún archivo de `src/services/` importa de `src/graphql/` ni de `graphql`
