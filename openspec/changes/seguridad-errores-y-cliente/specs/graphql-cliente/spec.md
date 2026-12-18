# Spec Delta — Cliente GraphQL único del frontend

## ADDED Requirements

### Requirement: CA-23 - `consultar(operacion, variables)`

El front SHALL tener un único módulo, `public/js/graphql.js`, que expone `consultar(operacion, variables)`. Ningún otro archivo hace `fetch` a `/graphql`.

#### Scenario: CA-23.1 - Envío con variables
- **GIVEN** una operación con nombre y sus variables
- **WHEN** se llama a `consultar`
- **THEN** se hace un único `POST /graphql` con `Content-Type: application/json`
- **AND** el cuerpo lleva `query`, `variables` y `operationName` por separado (sin interpolar valores)

#### Scenario: CA-23.2 - Token CSRF de la sesión
- **GIVEN** que existe la cookie `csrf`
- **WHEN** se llama a `consultar`
- **THEN** la petición incluye el header `x-csrf-token` con ese valor

#### Scenario: CA-23.3 - Errores aunque el HTTP sea 200
- **GIVEN** una respuesta HTTP 200 con `errors[]`
- **WHEN** se resuelve `consultar`
- **THEN** la promesa se rechaza con un `ErrorGraphQL` que tiene `message` y `code`

#### Scenario: CA-23.4 - Respuesta correcta
- **GIVEN** una respuesta con `data` y sin `errors`
- **WHEN** se resuelve `consultar`
- **THEN** la promesa devuelve `data`

#### Scenario: CA-23.5 - Fallo de red
- **GIVEN** que `fetch` falla
- **WHEN** se llama a `consultar`
- **THEN** se rechaza con `ErrorGraphQL` de código `NETWORK_ERROR` y un mensaje en castellano

### Requirement: CA-24 - Sesión del panel por GraphQL

#### Scenario: CA-24.1 - Login, logout y yo
- **GIVEN** el panel de administración
- **WHEN** el usuario inicia sesión, la cierra o recarga la página
- **THEN** se usan las operaciones `Login`, `Logout` y `Yo` por medio de `consultar`
- **AND** el panel no llama a `/api/auth/*`
