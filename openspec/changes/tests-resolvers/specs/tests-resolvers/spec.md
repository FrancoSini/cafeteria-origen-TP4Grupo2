# Spec Delta — Tests de resolvers

## ADDED Requirements

### Requirement: CA-95 - Cada operación con su caso feliz y sus errores
#### Scenario: CA-95.1 - Caso feliz
- **GIVEN** un contexto con el rol que la operación permite
- **WHEN** se ejecuta cada query y cada mutación del esquema con `executeOperation`
- **THEN** devuelve `data` sin `errors`
#### Scenario: CA-95.2 - Errores de entrada y de existencia
- **WHEN** la entrada es inválida o el recurso no existe
- **THEN** el error tiene `extensions.code` = `BAD_USER_INPUT` o `NOT_FOUND`

### Requirement: CA-96 - Autorización por rol
#### Scenario: CA-96.1 - Anónimo
- **WHEN** un contexto anónimo ejecuta una operación que exige sesión
- **THEN** `extensions.code` = `UNAUTHENTICATED`
#### Scenario: CA-96.2 - Rol insuficiente
- **WHEN** un cliente usa una operación de personal, o un barista una de admin
- **THEN** `extensions.code` = `FORBIDDEN`
