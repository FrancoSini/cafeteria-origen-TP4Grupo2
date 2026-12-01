# Spec Delta

## Purpose

Permitir que las operaciones GraphQL de Cafetería Origen obtengan entidades relacionadas de forma eficiente y consistente, evitando consultas redundantes y manteniendo aislados los datos de cada solicitud.

## ADDED Requirements

### Requirement: CA-12 - Carga agrupada de entidades relacionadas

El sistema SHALL permitir resolver múltiples referencias a entidades relacionadas mediante cargas agrupadas, evitando una consulta individual por cada referencia.

#### Scenario: CA-12.1 - Consulta de múltiples pedidos
- **GIVEN** que existen varios pedidos relacionados con productos
- **WHEN** una consulta GraphQL solicita los productos de esos pedidos
- **THEN** el sistema agrupa las búsquedas de productos relacionadas
- **AND** evita ejecutar una consulta independiente por cada referencia

#### Scenario: CA-12.2 - Entidades repetidas
- **GIVEN** que varios pedidos hacen referencia al mismo producto
- **WHEN** se resuelven los productos de esos pedidos en una misma solicitud
- **THEN** el sistema evita cargas redundantes del mismo producto

### Requirement: CA-13 - Correspondencia de resultados

El sistema MUST asociar correctamente cada entidad recuperada con su identificador solicitado, incluso cuando los datos se obtengan en un orden diferente.

#### Scenario: CA-13.1 - Resultados desordenados
- **GIVEN** que se solicitan varias entidades por identificador
- **WHEN** el origen de datos devuelve los registros en un orden diferente
- **THEN** cada resultado corresponde al identificador solicitado

#### Scenario: CA-13.2 - Entidad inexistente
- **GIVEN** que se solicitan identificadores existentes e inexistentes
- **WHEN** el sistema resuelve la carga
- **THEN** conserva la correspondencia de posiciones
- **AND** representa las entidades inexistentes sin asignar datos incorrectos

### Requirement: CA-14 - Aislamiento entre solicitudes

El sistema MUST impedir que las cargas almacenadas temporalmente durante una solicitud GraphQL compartan información con solicitudes de otros usuarios.

#### Scenario: CA-14.1 - Solicitudes independientes
- **GIVEN** que dos usuarios realizan solicitudes GraphQL independientes
- **WHEN** ambos consultan entidades relacionadas
- **THEN** cada solicitud utiliza su propio ámbito de carga de datos
- **AND** ninguna solicitud reutiliza información privada de la otra

#### Scenario: CA-14.2 - Cambio de permisos
- **GIVEN** que un usuario pierde acceso a una entidad entre dos solicitudes
- **WHEN** realiza una nueva solicitud GraphQL
- **THEN** el sistema vuelve a evaluar sus permisos
- **AND** no devuelve información privada procedente de cargas anteriores

#### Scenario: CA-14.3 - Contexto y loader creados por solicitud
- **GIVEN** que dos solicitudes GraphQL son procesadas por el servidor
- **WHEN** cada contexto construye sus instancias DataLoader
- **THEN** no existe una caché compartida entre las solicitudes
- **AND** la identidad y los permisos utilizados pertenecen a la solicitud actual

#### Scenario: CA-14.4 - Autorización independiente del loader
- **GIVEN** que una entidad puede ser recuperada por una operación de GraphQL
- **WHEN** el DataLoader devuelve la entidad
- **THEN** el sistema vuelve a aplicar autenticación y autorización para el acceso solicitado
- **AND** una coincidencia válida en el loader no sustituye el control de permisos

### Requirement: CA-15 - Eficiencia de consultas relacionadas

El sistema SHALL mantener controlada la cantidad de accesos al origen de datos cuando aumenta el número de entidades relacionadas solicitadas.

#### Scenario: CA-15.1 - Crecimiento de resultados
- **GIVEN** que una consulta recupera múltiples pedidos con referencias a productos
- **WHEN** aumenta la cantidad de pedidos incluidos en la operación
- **THEN** las consultas para recuperar productos se agrupan
- **AND** su cantidad no crece linealmente por cada referencia individual

#### Scenario: CA-15.2 - Consulta sin relaciones
- **GIVEN** que una operación GraphQL no solicita campos relacionados
- **WHEN** se ejecuta la consulta
- **THEN** el sistema no realiza cargas adicionales para relaciones no solicitadas
