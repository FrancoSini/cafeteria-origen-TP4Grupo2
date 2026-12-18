# Spec Delta — Límites por operación

## ADDED Requirements

### Requirement: CA-50 - Alias (falla 26)
#### Scenario: CA-50.1 - Demasiados alias
- **WHEN** una operación trae 11 alias
- **THEN** responde `BAD_USER_INPUT` y ningún resolver se ejecuta
#### Scenario: CA-50.2 - Uso normal
- **WHEN** la cola de la barra usa 2 alias (`pendientes` y `enPreparacion`)
- **THEN** se ejecuta normalmente

### Requirement: CA-51 - Profundidad (falla 27)
#### Scenario: CA-51.1 - Ciclo pedido → mesa → pedidos
- **WHEN** se pide `pedido { mesa { pedidos { mesa { pedidos { mesa { pedidos { id } } } } } } }` (profundidad 8)
- **THEN** responde `BAD_USER_INPUT` antes de tocar la base
#### Scenario: CA-51.2 - Escondida en fragmentos
- **WHEN** la misma profundidad se arma con fragmentos con nombre
- **THEN** también se rechaza
#### Scenario: CA-51.3 - Profundidad 6
- **THEN** se acepta

### Requirement: CA-52 - Costo (falla 28)
#### Scenario: CA-52.1 - Consulta costosa
- **WHEN** se pide `pedidos(limit: 100) { mesa { pedidos { items { producto { nombre } } } } }`
- **THEN** responde `TOO_MANY_REQUESTS` y ningún resolver se ejecuta
#### Scenario: CA-52.2 - Pantallas reales
- **THEN** la cola de la barra y la lista del panel quedan por debajo del máximo

### Requirement: CA-53 - Batching (falla 29)
#### Scenario: CA-53.1 - Arreglo de operaciones
- **WHEN** se envía un arreglo con 2 operaciones en un solo POST
- **THEN** responde HTTP 400 y no ejecuta ninguna
