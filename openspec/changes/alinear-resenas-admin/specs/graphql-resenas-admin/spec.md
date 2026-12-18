# Spec Delta — Reseñas y administración

## SDL

```graphql
type Resena { id: ID! autor: String! texto: String! puntaje: Int! creadaEn: String! }
type ReporteOrigen { origen: String! unidades: Int! facturado: Int! }

extend type Query {
  resenas(limit: Int): [Resena!]!                                    # público, limit máx. 100
  usuarios: [Usuario!]!                                              # ADMIN
  reportePorOrigen(desde: String, hasta: String): [ReporteOrigen!]!  # ADMIN
}

extend type Mutation {
  crearResena(texto: String!, puntaje: Int!): Resena!                # usuario logueado
  cambiarRol(usuarioId: ID!, rol: Rol!): Usuario!                    # ADMIN
  probarConexion(host: String!): Boolean!                            # ADMIN
}
```

## ADDED Requirements

### Requirement: CA-30 - Listar reseñas
#### Scenario: CA-30.1 - Lista pública
- **GIVEN** dos reseñas guardadas
- **WHEN** un anónimo consulta `resenas { autor texto puntaje creadaEn }`
- **THEN** recibe las dos, la más nueva primero, con `creadaEn` en ISO 8601
#### Scenario: CA-30.2 - Límite máximo
- **WHEN** se pide `resenas(limit: 1000)`
- **THEN** responde `BAD_USER_INPUT`

### Requirement: CA-31 - Crear reseña
#### Scenario: CA-31.1 - Caso feliz
- **GIVEN** un cliente logueado como `cliente`
- **WHEN** envía `crearResena(texto: "<b>Rico</b>", puntaje: 5)`
- **THEN** se guarda con autor `cliente` y el texto **tal cual** (se escapa al mostrarlo, falla 6)
#### Scenario: CA-31.2 - Sin sesión
- **WHEN** un anónimo envía `crearResena`
- **THEN** responde `UNAUTHENTICATED` y no se guarda nada
#### Scenario: CA-31.3 - Validaciones
- **WHEN** el puntaje es 0 o 6, o el texto está vacío o supera los 500 caracteres
- **THEN** responde `BAD_USER_INPUT` con un mensaje en castellano

### Requirement: CA-32 - Usuarios
#### Scenario: CA-32.1 - Admin lista usuarios
- **GIVEN** un admin logueado
- **WHEN** consulta `usuarios { usuario rol }`
- **THEN** recibe los usuarios de la base, sin la contraseña
#### Scenario: CA-32.2 - Permisos
- **WHEN** lo consulta un anónimo o un barista
- **THEN** responde `UNAUTHENTICATED` o `FORBIDDEN`, según el caso

### Requirement: CA-33 - Cambiar rol
#### Scenario: CA-33.1 - Caso feliz
- **WHEN** un admin cambia al mozo a `BARISTA`
- **THEN** la base guarda `barista` y la respuesta trae `rol: BARISTA`
#### Scenario: CA-33.2 - Propio rol (falla 19)
- **WHEN** un admin intenta cambiar su propio rol
- **THEN** responde `FORBIDDEN` y el rol no cambia
#### Scenario: CA-33.3 - Usuario inexistente
- **THEN** responde `NOT_FOUND`

### Requirement: CA-34 - Reporte por origen
#### Scenario: CA-34.1 - Unidades y facturado
- **GIVEN** pedidos con cafés de Colombia y Brasil, y uno cancelado
- **WHEN** un admin consulta `reportePorOrigen`
- **THEN** recibe unidades y facturado por origen, sin contar el cancelado ni la pastelería
#### Scenario: CA-34.2 - Rango de fechas
- **WHEN** se indica `desde` y `hasta`
- **THEN** solo cuenta los pedidos creados en ese rango
#### Scenario: CA-34.3 - Fecha inválida
- **THEN** responde `BAD_USER_INPUT`

### Requirement: CA-35 - Probar conexión (falla 20)
#### Scenario: CA-35.1 - Host permitido
- **WHEN** un admin prueba `db`
- **THEN** se ejecuta `spawn('ping', ['-c', '1', 'db'], { shell: false })` y devuelve `true` si el código de salida es 0
#### Scenario: CA-35.2 - Host fuera de la lista blanca
- **WHEN** prueba `8.8.8.8; cat /etc/passwd`
- **THEN** responde `BAD_USER_INPUT` y no ejecuta ningún proceso
