# Spec Delta

## Purpose

Permitir que las operaciones GraphQL utilicen la identidad del usuario autenticado mediante las sesiones existentes de Cafetería Origen, conservando la seguridad y el comportamiento del TP4.

## ADDED Requirements

### Requirement: CA-6 - Reconocimiento de sesión autenticada

El sistema SHALL reconocer las sesiones vigentes del TP4 al procesar solicitudes GraphQL, sin requerir un mecanismo adicional de autenticación.

#### Scenario: CA-6.1 - Usuario con sesión activa
- **GIVEN** que un usuario inició sesión correctamente
- **WHEN** realiza una solicitud GraphQL con su cookie de sesión
- **THEN** el sistema reconoce su identidad
- **AND** dispone de su rol para evaluar los permisos correspondientes

#### Scenario: CA-6.2 - Solicitud sin sesión
- **GIVEN** que un cliente no posee una sesión autenticada
- **WHEN** realiza una operación GraphQL pública
- **THEN** el sistema permite ejecutar la operación si no requiere autenticación
- **AND** no asigna una identidad autenticada al cliente

### Requirement: CA-7 - Identidad del usuario actual

El sistema SHALL ofrecer la operación yo para consultar la identidad asociada a una sesión válida.

#### Scenario: CA-7.1 - Consulta con sesión válida
- **GIVEN** que el usuario tiene una sesión activa
- **WHEN** ejecuta la consulta yo
- **THEN** recibe la información pública de su usuario autenticado

#### Scenario: CA-7.2 - Consulta sin autenticación
- **GIVEN** que el cliente no tiene una sesión válida
- **WHEN** ejecuta la consulta yo
- **THEN** recibe null
- **AND** no obtiene información privada de otros usuarios

#### SDL de referencia

```graphql
type Query {
  yo: Usuario
}
```

### Requirement: CA-8 - Rechazo de sesiones inválidas

El sistema MUST impedir que las sesiones inexistentes, vencidas o revocadas sean utilizadas como prueba de autenticación.

#### Scenario: CA-8.1 - Sesión inexistente
- **GIVEN** que el cliente presenta un identificador de sesión desconocido
- **WHEN** ejecuta una operación GraphQL protegida
- **THEN** la operación es rechazada con UNAUTHENTICATED
- **AND** no se ejecuta ninguna modificación protegida

#### Scenario: CA-8.2 - Sesión cerrada
- **GIVEN** que el usuario cerró su sesión previamente
- **WHEN** intenta ejecutar una operación GraphQL protegida con la cookie anterior
- **THEN** la operación es rechazada con UNAUTHENTICATED

### Requirement: CA-9 - Autorización según rol

El sistema MUST aplicar las restricciones de permisos a las operaciones GraphQL protegidas, independientemente de los argumentos o campos solicitados.

#### Scenario: CA-9.1 - Usuario autorizado
- **GIVEN** que existe una sesión con el rol requerido
- **WHEN** el usuario ejecuta una operación protegida permitida
- **THEN** el sistema permite su ejecución

#### Scenario: CA-9.2 - Usuario sin permisos
- **GIVEN** que existe una sesión autenticada sin el rol requerido
- **WHEN** el usuario intenta ejecutar una operación protegida
- **THEN** el sistema responde con FORBIDDEN
- **AND** no realiza la acción solicitada

#### Scenario: CA-9.3 - Denegación antes del servicio
- **GIVEN** que existe una operación GraphQL protegida
- **WHEN** el usuario no está autenticado o no cumple el rol aprobado para esa operación
- **THEN** el sistema rechaza la operación antes de invocar el servicio de negocio
- **AND** no ejecuta una modificación ni devuelve datos privados

#### Scenario: CA-9.4 - Permisos definidos por contrato aprobado
- **GIVEN** que el grupo aprueba los permisos por rol para una operación determinada
- **WHEN** se implementa la operación GraphQL
- **THEN** el permiso aprobado es obligatorio para ejecutar el resolver
- **AND** las firmas de operación y la matriz de roles quedan documentadas antes de implementar los casos por dominio

### Requirement: CA-10 - Protección de solicitudes autenticadas

El sistema MUST conservar las protecciones de sesión y CSRF del TP4 al procesar operaciones GraphQL autenticadas.

#### Scenario: CA-10.1 - Solicitud con protección válida
- **GIVEN** que un usuario autenticado posee un token CSRF válido
- **WHEN** envía una operación GraphQL protegida con las credenciales y el token requeridos
- **THEN** el sistema permite continuar con la validación y autorización de la operación

#### Scenario: CA-10.2 - Solicitud sin protección CSRF
- **GIVEN** que un usuario posee una sesión autenticada
- **WHEN** envía una operación GraphQL protegida sin cumplir la protección CSRF requerida
- **THEN** el sistema rechaza la solicitud
- **AND** no ejecuta la operación de negocio

#### Scenario: CA-10.3 - Protección aplicada antes de los resolvers
- **GIVEN** que una petición GraphQL contiene una mutación que requiere autenticación
- **WHEN** la sesión existe pero el middleware CSRF rechaza el token
- **THEN** el sistema rechaza la petición antes de ejecutar el resolver protegido
- **AND** no modifica datos ni reemplaza el CSRF del TP4

#### Scenario: CA-10.4 - Mutación pública sin sesión
- **GIVEN** que una mutación pública no requiere una sesión previa
- **WHEN** el cliente la ejecuta sin cookie de sesión
- **THEN** el middleware no considera que exista una identidad autenticada
- **AND** la mutación puede seguir su validación de credenciales o entradas

### Requirement: CA-11 - Aislamiento de identidad entre solicitudes

El sistema MUST evaluar la identidad del usuario para cada solicitud y evitar que los datos de una sesión se compartan con otra.

#### Scenario: CA-11.1 - Solicitudes de usuarios distintos
- **GIVEN** que dos usuarios poseen sesiones diferentes
- **WHEN** ambos realizan consultas GraphQL
- **THEN** cada solicitud utiliza exclusivamente la identidad de su propia sesión
- **AND** ningún usuario recibe información de autenticación del otro

### Requirement: CA-16 - Inicio de sesión GraphQL

El sistema SHALL permitir iniciar sesión mediante la mutación login, reutilizando la autenticación y las cookies de sesión existentes en el TP4.

#### Scenario: CA-16.1 - Credenciales correctas
- **GIVEN** que existe un usuario habilitado con credenciales válidas
- **WHEN** ejecuta login con su usuario y contraseña correctos
- **THEN** el sistema autentica al usuario
- **AND** establece una sesión utilizando las cookies del TP4

#### Scenario: CA-16.2 - Credenciales incorrectas
- **GIVEN** que un cliente proporciona credenciales incorrectas
- **WHEN** ejecuta login
- **THEN** el sistema rechaza la autenticación
- **AND** no establece una sesión autenticada

#### Scenario: CA-16.3 - Límite de intentos
- **GIVEN** que un cliente alcanza el límite de intentos de autenticación
- **WHEN** realiza otro intento de login dentro del período restringido
- **THEN** el sistema rechaza el intento con TOO_MANY_REQUESTS
- **AND** no permite eludir el límite mediante múltiples llamadas GraphQL

#### Scenario: CA-16.4 - Limitador compartido con REST
- **GIVEN** que el cliente intenta autenticarse desde REST o desde GraphQL
- **WHEN** alcanza el límite de intentos definido por la protección del TP4
- **THEN** cada intento posterior GraphQL recibe TOO_MANY_REQUESTS
- **AND** GraphQL no usa una segunda ventana de intentos independiente

#### Scenario: CA-16.5 - Contexto aislado por login
- **GIVEN** que dos solicitudes GraphQL representan usuarios diferentes
- **WHEN** una solicitud inicia una sesión válida
- **THEN** el contexto y la identidad creados pertenecen solamente a esa solicitud
- **AND** otra solicitud no recibe el usuario recién autenticado

### Requirement: CA-17 - Cierre de sesión GraphQL

El sistema SHALL permitir cerrar la sesión mediante la mutación logout, invalidando la sesión existente y las cookies de autenticación correspondientes.

#### Scenario: CA-17.1 - Cierre exitoso
- **GIVEN** que el usuario posee una sesión válida
- **WHEN** ejecuta logout
- **THEN** el sistema invalida esa sesión
- **AND** elimina las cookies de sesión y protección CSRF correspondientes

#### Scenario: CA-17.2 - Sesión anterior invalidada
- **GIVEN** que un usuario ejecutó logout exitosamente
- **WHEN** intenta acceder a una operación protegida con la sesión anterior
- **THEN** el sistema rechaza el acceso con UNAUTHENTICATED

#### Scenario: CA-17.3 - Logout protegido por CSRF
- **GIVEN** que el usuario posee una sesión válida
- **WHEN** ejecuta logout sin el token CSRF vigente
- **THEN** el sistema rechaza la operación antes de destruir la sesión
- **AND** conserva el contrato de seguridad del TP4

#### Scenario: CA-17.4 - Logout elimina ambos cookies
- **GIVEN** que el usuario ejecuta logout con una sesión y CSRF válidos
- **WHEN** la operación finaliza correctamente
- **THEN** el sistema elimina las cookies `sid` y `csrf`
- **AND** elimina la entrada de sesión del almacenamiento existente

### Requirement: CA-18 - Contrato de autenticación

El sistema SHALL exponer las operaciones login, logout y yo con los nombres y tipos aprobados en el contrato GraphQL compartido.

#### Scenario: CA-18.1 - Operaciones declaradas
- **GIVEN** que el esquema GraphQL se construye correctamente
- **WHEN** se comprueba el contrato de autenticación
- **THEN** están declaradas las operaciones login, logout y yo
- **AND** sus argumentos y resultados corresponden al SDL aprobado

#### SDL de referencia

```graphql
type Query {
  yo: Usuario
}

type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
}
```

La firma de login es una propuesta inicial y deberá contrastarse con el contrato definitivo de la consigna antes de implementar.
