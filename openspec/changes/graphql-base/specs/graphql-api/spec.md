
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

### Requirement: CA-5 - Compatibilidad durante la migración

El sistema MUST conservar los endpoints REST expresamente requeridos por la consigna y no eliminar rutas de negocio antes de disponer de reemplazos GraphQL verificados.

#### Scenario: CA-5.1 - Ruta de salud conservada
- **GIVEN** que la aplicación se encuentra disponible
- **WHEN** un cliente consulta GET /api/salud
- **THEN** obtiene una respuesta de salud compatible con el TP4

#### Scenario: CA-5.2 - Carga de imágenes conservada
- **GIVEN** que un administrador autenticado cumple los controles de seguridad
- **WHEN** utiliza POST /api/admin/imagenes con una solicitud válida
- **THEN** la operación de carga conserva el comportamiento autorizado del TP4

#### Scenario: CA-5.3 - Migración progresiva
- **GIVEN** que una operación de negocio todavía no cuenta con reemplazo GraphQL validado
- **WHEN** se incorpora la infraestructura GraphQL
- **THEN** el comportamiento REST existente permanece disponible
- **AND** sus pruebas de regresión continúan aprobando
