# Spec Delta — Tamaño de la petición (falla 32)

## SDL

No cambia el esquema.

## ADDED Requirements

### Requirement: CA-101 - Body de /graphql de hasta 64 KB

#### Scenario: CA-101.1 - Documento demasiado grande
- **DADO** una sesión de cliente
- **CUANDO** se envía a `POST /graphql` un body de más de 64 KB
- **ENTONCES** responde HTTP 413 y no se ejecuta ningún resolver

#### Scenario: CA-101.2 - Operación normal
- **CUANDO** se envía la operación de la cola de la barra (menos de 2 KB)
- **ENTONCES** responde 200

#### Scenario: CA-101.3 - Imágenes aparte
- **CUANDO** se sube una imagen válida de 1 MB a `POST /api/admin/imagenes`
- **ENTONCES** el límite de `/graphql` no se aplica y responde 201

## Errores

| Caso | Código |
|---|---|
| Body de más de 64 KB | HTTP 413 (antes de GraphQL) |
