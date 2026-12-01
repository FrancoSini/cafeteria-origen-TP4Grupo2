# Proposal — Base de GraphQL para Cafetería Origen

## Why

La API REST de Cafetería Origen requiere múltiples solicitudes para obtener datos relacionados, como pedidos, productos y mesas, y devuelve información que algunas pantallas no necesitan.

Se necesita establecer una API GraphQL con un esquema tipado que permita solicitar únicamente los campos necesarios, conservando las reglas de negocio y las medidas de seguridad implementadas en el TP4.

## What Changes

- Incorporar Apollo Server 4 y GraphQL 16 sobre la aplicación Express existente.
- Habilitar `POST /graphql` como punto de entrada para las operaciones GraphQL.
- Definir el contrato inicial en `src/graphql/schema.graphql`, utilizando los tipos, consultas y mutaciones establecidos en la consigna.
- Preparar un contexto GraphQL por petición que reutilice las sesiones del TP4 y cree los DataLoader dentro de ese contexto.
- Deshabilitar inicialmente el batching HTTP de GraphQL; el endpoint aceptará una sola operación por solicitud mientras el comportamiento no tenga una especificación aprobada.
- Reutilizar el limitador de intentos de login del TP4 para que una mutation GraphQL no permita eludir el límite de autenticación.
- Diferenciar los rechazos de transporte HTTP de los errores de ejecución GraphQL.
- Usar Vitest para las pruebas nuevas, manteniendo los tests existentes y su infraestructura actual.
- Configurar GraphQL Code Generator para generar tipos TypeScript a partir del SDL.
- Incorporar la infraestructura compartida de DataLoader para resolver relaciones de forma eficiente y prevenir consultas N+1.
- Mantener los servicios y las reglas de negocio existentes, sin trasladarlos a los resolvers.
- Conservar las medidas de seguridad del TP4, especialmente las relacionadas con sesiones, CSRF, autenticación y control de acceso.
- Preparar la estructura necesaria para que los integrantes del grupo implementen sus resolvers de manera independiente.
- **BREAKING:** La migración completa sustituirá las rutas REST de negocio por operaciones GraphQL. Su eliminación definitiva se realizará cuando los módulos y sus tests hayan sido migrados.

### Fuera del alcance

- Implementar los resolvers funcionales de productos, pedidos, reseñas, reportes y administración.
- Migrar las pantallas del frontend.
- Implementar las vulnerabilidades nuevas 25 a 32, que tendrán sus propias especificaciones y pruebas.
- Eliminar las rutas REST antes de disponer de sus equivalentes GraphQL.
- Habilitar batching HTTP de GraphQL antes de disponer de una especificación verificable y aprobada.
- Modificar el almacenamiento o las cookies de sesión existentes del TP4.
- Definir permisos definitivos por rol antes de la revisión grupal del contrato y los casos de uso.

## Capabilities

### New Capabilities

- `graphql-api`: ejecutar operaciones mediante `POST /graphql` utilizando un esquema tipado, con validación de operaciones y respuestas GraphQL.
- `graphql-session-context`: proporcionar a los resolvers la identidad y los datos de la sesión autenticada, reutilizando la gestión de sesiones existente.
- `graphql-data-loading`: permitir la carga agrupada y eficiente de entidades relacionadas para prevenir consultas N+1.

### Modified Capabilities

Ninguna. El proyecto todavía no cuenta con especificaciones OpenSpec existentes.

## Impact

### Código afectado

- `src/app.ts`: integración del middleware GraphQL.
- `src/server.ts`: inicialización de Apollo antes de aceptar solicitudes.
- `src/middleware/sesion.ts`: reutilización de las funciones de sesión existentes.
- `src/graphql/schema.graphql`: contrato SDL compartido.
- `src/graphql/contexto.ts`: construcción del contexto por petición.
- `src/graphql/loaders.ts`: infraestructura DataLoader.
- `src/graphql/resolvers/`: estructura inicial de resolvers.
- `src/graphql/seguridad.ts`: punto de integración de controles de seguridad.
- `tests/`: incorporación de pruebas para las capacidades nuevas.
- `package.json`: incorporación de dependencias y scripts.

### Dependencias técnicas

- Apollo Server 4.
- GraphQL 16.
- GraphQL Code Generator.
- DataLoader.
- TypeScript en modo estricto.
- Vitest para las pruebas nuevas.
- Supertest para las pruebas HTTP de integración, cuando sea necesario.

### Dependencias con el equipo

- Joaquín utilizará el esquema y la infraestructura compartida para productos y catálogo.
- Lucía utilizará el esquema y DataLoader para pedidos, mesas y cola de la barra.
- Franco utilizará el contexto y los controles de autorización para reseñas y administración.
- El contrato SDL deberá revisarse y acordarse entre los cuatro integrantes antes de implementar los módulos.

### Seguridad y testing

Se mantendrán las 24 correcciones del TP4 y se utilizará SDD seguido de TDD, con tests en rojo antes de implementar y commits separados para cada etapa.

El desarrollo permanecerá en ramas locales, sin realizar `git push` hasta que el grupo decida publicar los cambios.