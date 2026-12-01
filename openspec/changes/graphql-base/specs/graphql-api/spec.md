# Spec Delta

## Purpose

Permitir que los clientes de Cafetería Origen consulten y modifiquen información mediante una API GraphQL tipada, conservando la compatibilidad necesaria durante la migración desde REST.

## ADDED Requirements

### Requirement: CA-1 - Endpoint GraphQL

El sistema SHALL ofrecer el endpoint POST /graphql para recibir y ejecutar operaciones GraphQL válidas mediante solicitudes HTTP con contenido JSON.

#### Scenario: CA-1.1 - Consulta válida
- **GIVEN** que el servidor se encuentra disponible
- **WHEN** un cliente envía una consulta GraphQL válida a POST /graphql
- **THEN** el servidor devuelve una respuesta GraphQL con la propiedad data
- **AND** los campos devueltos corresponden a los solicitados

#### Scenario: CA-1.2 - Solicitud JSON inválida
- **GIVEN** que el endpoint GraphQL está disponible
- **WHEN** un cliente envía un cuerpo JSON malformado
- **THEN** el servidor rechaza la solicitud
- **AND** no ejecuta ninguna operación de negocio

### Requirement: CA-2 - Validación del contrato GraphQL

El sistema MUST validar las operaciones contra un esquema tipado antes de ejecutarlas y rechazar las que no cumplan el contrato.

#### Scenario: CA-2.1 - Campo inexistente
- **GIVEN** que el esquema GraphQL está cargado
- **WHEN** un cliente solicita un campo inexistente
- **THEN** el servidor devuelve una respuesta con errors
- **AND** la operación no ejecuta sus resolvers

#### Scenario: CA-2.2 - Tipo de argumento incorrecto
- **GIVEN** que un campo requiere un argumento de tipo Int
- **WHEN** un cliente proporciona una variable String incompatible
- **THEN** el servidor informa un error de validación
- **AND** no ejecuta la operación

### Requirement: CA-3 - Contrato SDL compartido

El sistema SHALL disponer de un esquema GraphQL compartido que defina los tipos, enumeraciones y operaciones acordados para la aplicación Cafetería Origen.

#### Scenario: CA-3.1 - Contrato disponible
- **GIVEN** que la aplicación inicia correctamente
- **WHEN** se construye el esquema GraphQL
- **THEN** los tipos Query y Mutation están definidos
- **AND** las operaciones del contrato acordado están representadas

#### Scenario: CA-3.2 - Esquema inconsistente
- **GIVEN** que el esquema contiene referencias a tipos inexistentes
- **WHEN** la aplicación intenta construir el esquema
- **THEN** la inicialización falla de forma controlada
- **AND** no se publica un endpoint GraphQL parcialmente funcional

#### SDL de referencia

```graphql
enum TipoProducto {
  EXPRESO
  FILTRADO
  PASTELERIA
}

enum EstadoPedido {
  PENDIENTE
  EN_PREPARACION
  LISTO
  ENTREGADO
  CANCELADO
}

enum Rol {
  ADMIN
  BARISTA
  MOZO
  CLIENTE
}

type Query {
  yo: Usuario
}

type Mutation {
  logout: Boolean!
}
```

El fragmento es parcial. El contrato completo deberá incorporar los tipos y operaciones de productos, mesas, pedidos, reseñas, reportes y usuarios definidos en la consigna y revisados por el equipo.

### Requirement: CA-4 - Formato de respuestas y errores

El sistema SHALL entregar respuestas compatibles con GraphQL, diferenciando los datos obtenidos de los errores de ejecución o validación.

#### Scenario: CA-4.1 - Operación exitosa
- **GIVEN** que una consulta válida puede resolverse
- **WHEN** el cliente ejecuta la operación
- **THEN** la respuesta contiene data con los resultados correspondientes

#### Scenario: CA-4.2 - Operación rechazada
- **GIVEN** que una operación contiene un error
- **WHEN** el servidor procesa la solicitud
- **THEN** la respuesta contiene un arreglo errors
- **AND** no expone trazas internas, credenciales ni detalles sensibles

#### Scenario: CA-4.3 - Error de transporte y error de ejecución
- **GIVEN** que una solicitud llega al endpoint GraphQL
- **WHEN** el contenido es incompatible con el transporte o el documento GraphQL no puede ejecutarse
- **THEN** el servidor diferencia el rechazo HTTP del error de ejecución GraphQL
- **AND** no informa trazas internas ni transforma una falla de transporte en una ejecución parcial

### Requirement: CA-19 - Batching HTTP deshabilitado

El sistema MUST rechazar inicialmente los cuerpos HTTP de batching que representen varias operaciones GraphQL, mientras no exista una especificación aprobada que las permita.

#### Scenario: CA-19.1 - Cuerpo batch rechazado
- **GIVEN** que el endpoint GraphQL está disponible
- **WHEN** el cliente envía un arreglo de operaciones en lugar de una única operación GraphQL
- **THEN** el servidor rechaza la solicitud como error de transporte
- **AND** no ejecuta ninguno de los resolvers incluidos

#### Scenario: CA-19.2 - Operación única aceptada
- **GIVEN** que el cliente envía una operación GraphQL única en formato compatible
- **WHEN** el documento es válido y cumple los controles HTTP
- **THEN** el servidor puede procesar la operación según su autenticación y autorización
- **AND** no se aplica ninguna semántica batch no aprobada

### Requirement: CA-20 - Control de versiones

El sistema SHALL permitir la coexistencia de múltiples versiones del esquema GraphQL para soportar una transición gradual entre versiones.

#### Scenario: CA-20.1 - Consulta de versión específica
- **GIVEN** que el esquema tiene versiones
- **WHEN** un cliente solicita una versión específica
- **THEN** el servidor responde con el esquema correspondiente a esa versión
- **AND** las versiones anteriores siguen disponibles

#### Scenario: CA-20.2 - Mutación en nueva versión
- **GIVEN** que una mutación se ha modificado en una nueva versión
- **WHEN** un cliente intenta usar la mutación de la versión anterior
- **THEN** el servidor puede redirigir o adaptar la solicitud a la nueva versión
- **AND** se registra el uso de versiones antiguas para análisis de migración
