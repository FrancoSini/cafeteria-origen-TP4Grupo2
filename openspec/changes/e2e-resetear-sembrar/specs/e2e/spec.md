# Spec Delta — E2E y datos de prueba

## ADDED Requirements

### Requirement: CA-80 - resetear y sembrar solo en test
#### Scenario: CA-80.1 - Producción
- **GIVEN** el esquema de `NODE_ENV=production` (o `development`)
- **WHEN** se busca `resetear` o `sembrar`
- **THEN** no existen, y una operación que los use falla con `GRAPHQL_VALIDATION_FAILED`
#### Scenario: CA-80.2 - Segunda barrera
- **GIVEN** que el resolver de `resetear` se ejecuta fuera de `NODE_ENV=test`
- **THEN** lanza `FORBIDDEN` y no borra nada
#### Scenario: CA-80.3 - resetear
- **GIVEN** una base con pedidos, reseñas y usuarios
- **WHEN** se ejecuta `resetear`
- **THEN** responde `true` y todas las tablas quedan vacías
#### Scenario: CA-80.4 - sembrar
- **GIVEN** una base vacía
- **WHEN** se ejecuta `sembrar`
- **THEN** hay 5 usuarios con contraseña hasheada, 12 mesas y el catálogo completo

### Requirement: CA-81 - Recorridos E2E
#### Scenario: CA-81.1 - El cliente arma y envía un pedido
- **GIVEN** la base reseteada y sembrada
- **WHEN** un cliente agrega dos productos, indica la mesa 4 y envía el pedido
- **THEN** ve el número del pedido, su total y la mesa
#### Scenario: CA-81.2 - La barista lo pasa a LISTO
- **GIVEN** un pedido PENDIENTE de la mesa 4
- **WHEN** la barista inicia sesión, abre la cola de la barra y lo avanza dos veces
- **THEN** ve los ítems y la mesa en la cola, y el pedido termina en LISTO

### Requirement: CA-82 - El id de una mesa es su número
El front y la consigna usan `mesaId: 4` para "la mesa 4". Detectado por el E2E: después de `resetear`, la secuencia de `mesas.id` sigue contando y la mesa 4 pasaba a tener id 16.
#### Scenario: CA-82.1 - Después de resetear y sembrar
- **GIVEN** que se ejecutó `resetear` y `sembrar` dos veces
- **THEN** la mesa con `numero` 4 tiene `id` 4, y `crearPedido` con `mesaId: 4` la usa
