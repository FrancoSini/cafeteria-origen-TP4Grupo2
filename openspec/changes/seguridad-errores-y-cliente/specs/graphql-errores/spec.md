# Spec Delta — Errores seguros y CSRF en GraphQL

## SDL involucrado

No agrega tipos. Afecta la forma de `errors[]` de cualquier operación:

```graphql
# Sin cambios de SDL: se usan los enums e inputs existentes,
# por ejemplo EstadoPedido y NuevoPedidoInput, para observar la falla.
```

## ADDED Requirements

### Requirement: CA-20 - Sin sugerencias en errores de variables (falla 31)

En producción, el sistema MUST NOT revelar nombres de valores de enums ni de campos de inputs en los errores de conversión de variables.

#### Scenario: CA-20.1 - Valor de enum mal escrito
- **GIVEN** que la API corre con `NODE_ENV=production`
- **WHEN** un cliente envía `pedidos(estado: $e)` con la variable `e = "PENDIENT"`
- **THEN** la respuesta trae `errors[0].extensions.code = BAD_USER_INPUT`
- **AND** el mensaje no contiene `Did you mean` ni `PENDIENTE`

#### Scenario: CA-20.2 - Campo de input inexistente
- **GIVEN** que la API corre con `NODE_ENV=production`
- **WHEN** un cliente envía `crearPedido(input: $i)` con un campo `mesaa`
- **THEN** la respuesta trae `BAD_USER_INPUT`
- **AND** el mensaje no contiene `Did you mean` ni repite la entrada del usuario

#### Scenario: CA-20.3 - En desarrollo se conserva la ayuda
- **GIVEN** que la API corre con `NODE_ENV=development`
- **WHEN** se envía el mismo valor de enum mal escrito
- **THEN** el mensaje conserva la sugerencia, para facilitar la depuración

### Requirement: CA-21 - Errores internos genéricos (fallas 21–22)

El sistema MUST responder cualquier error no previsto con `INTERNAL_SERVER_ERROR`, el mensaje `Error interno del servidor.` y sin `stacktrace`, en todos los entornos.

#### Scenario: CA-21.1 - Error de base de datos
- **GIVEN** que un servicio lanza un `Error` cuyo mensaje contiene SQL
- **WHEN** un cliente ejecuta la query que usa ese servicio
- **THEN** el mensaje es `Error interno del servidor.`
- **AND** la respuesta no contiene `SELECT`, el nombre de la tabla ni `stacktrace`

#### Scenario: CA-21.2 - Errores esperados intactos
- **GIVEN** un error con código `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN` o `TOO_MANY_REQUESTS`
- **WHEN** se formatea
- **THEN** conserva su mensaje en castellano y su código
- **AND** nunca se convierte en `INTERNAL_SERVER_ERROR`

### Requirement: CA-22 - CSRF en GraphQL (falla 8)

#### Scenario: CA-22.1 - Petición simple bloqueada por Apollo
- **GIVEN** que `csrfPrevention` está activo
- **WHEN** llega un POST con `Content-Type: text/plain` y sin header propio
- **THEN** la respuesta es HTTP 400 y ningún resolver se ejecuta

#### Scenario: CA-22.2 - Sesión sin token CSRF
- **GIVEN** un usuario con sesión iniciada
- **WHEN** envía una operación a `/graphql` sin `x-csrf-token`
- **THEN** la respuesta es HTTP 403 con `errors[0].extensions.code = FORBIDDEN`
- **AND** el cuerpo tiene el formato de GraphQL (`errors[]`), no `{ error }`

#### Scenario: CA-22.3 - Sesión con token CSRF válido
- **GIVEN** un usuario con sesión iniciada
- **WHEN** envía `yo` con el `x-csrf-token` correcto
- **THEN** recibe sus datos sin errores
