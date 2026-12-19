# Spec Delta — Introspección (falla 25)

## SDL

No agrega tipos. La regla es sobre `__schema` y `__type`.

## ADDED Requirements

### Requirement: CA-100 - Introspección solo fuera de producción

#### Scenario: CA-100.1 - Desarrollo
- **DADO** `NODE_ENV=development`
- **CUANDO** se envía `query { __schema { queryType { name } } }`
- **ENTONCES** responde 200 con el esquema

#### Scenario: CA-100.2 - Producción
- **DADO** `NODE_ENV=production`
- **CUANDO** se envía la misma consulta
- **ENTONCES** responde HTTP 400 con `extensions.code: GRAPHQL_VALIDATION_FAILED` y el mensaje no incluye "Did you mean"

#### Scenario: CA-100.3 - Sin Sandbox ni Playground
- **CUANDO** se abre `GET /graphql` (como lo haría un navegador)
- **ENTONCES** responde 405 con `Allow: POST`, sin una página HTML para explorar el esquema

## Errores

| Caso | Código |
|---|---|
| Introspección en producción | `GRAPHQL_VALIDATION_FAILED` (HTTP 400) |
| `GET /graphql` | HTTP 405 |
