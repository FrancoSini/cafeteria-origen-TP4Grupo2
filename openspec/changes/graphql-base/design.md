# Design — Infraestructura base GraphQL de Cafetería Origen

## Context

El proyecto Cafetería Origen parte del TP4, desarrollado con Node.js, TypeScript, Express y PostgreSQL.

Actualmente dispone de rutas REST, servicios de negocio reutilizables, autenticación mediante cookies de sesión, controles CSRF, validaciones y pruebas funcionales y de seguridad.

La migración debe incorporar GraphQL sin romper el comportamiento existente. El objetivo y las capacidades están definidos en `proposal.md` y en las especificaciones `graphql-api`, `graphql-session-context` y `graphql-data-loading`.

Restricciones técnicas:

- Utilizar Apollo Server 4 y GraphQL 16.
- Mantener Express y los servicios existentes.
- Utilizar TypeScript estricto, sin `any`.
- Generar tipos desde el esquema GraphQL.
- Conservar PostgreSQL y las consultas parametrizadas.
- Mantener los controles de seguridad del TP4.
- Permitir el trabajo independiente de los cuatro integrantes.
- Aplicar SDD antes de TDD.

## Goals / Non-Goals

### Goals

- Integrar un servidor GraphQL con la aplicación Express existente.
- Disponer de un único endpoint `POST /graphql` para las operaciones GraphQL.
- Definir un contrato SDL compartido y verificable.
- Construir un contexto independiente para cada solicitud.
- Reutilizar las sesiones y roles existentes.
- Preparar carga agrupada de entidades relacionadas.
- Generar tipos TypeScript desde el esquema.
- Mantener una estructura modular que permita desarrollar resolvers por dominio.
- Conservar el comportamiento y las pruebas del TP4 durante la migración.

### Non-Goals

- Reescribir los servicios de negocio existentes.
- Cambiar el motor de base de datos.
- Implementar los módulos completos de productos, pedidos, reseñas o reportes.
- Migrar el frontend en este cambio.
- Eliminar inmediatamente las rutas REST.
- Resolver las vulnerabilidades GraphQL 25 a 32 dentro de este cambio base; tendrán especificaciones y pruebas propias.

## Decisions

### D1 — Integrar Apollo Server sobre Express

**Decisión:** utilizar Apollo Server 4 con el middleware de integración para Express 4.

El servidor Apollo se inicializará antes de aceptar solicitudes GraphQL. La aplicación Express conservará sus middlewares generales, rutas REST y manejo de archivos.

El orden funcional previsto será: seguridad de cabeceras con Helmet, parseo JSON con el límite existente, parseo URL-encoded, validación CSRF global sobre solicitudes del TP4 y, a continuación, el montaje de `/graphql` y las rutas REST. La integración deberá registrar el middleware GraphQL después de haber realizado `await apollo.start()`.

La aplicación se podrá construir sin abrir un puerto y el inicio HTTP se realizará solamente después de completar la inicialización. Los tests deberán poder cerrar explícitamente Apollo y el servidor HTTP.

**Motivo:** aprovechar la infraestructura existente y permitir la migración gradual sin montar un servidor HTTP independiente.

**Alternativa descartada:** crear un servidor HTTP independiente para GraphQL.

Se descarta porque duplicaría la configuración, la gestión de sesiones y parte de los controles de seguridad.

**Consideración de pruebas:** se conservará la posibilidad de importar la aplicación Express sin abrir un puerto. La inicialización de Apollo deberá poder ejecutarse y cerrarse explícitamente durante los tests con Vitest y Supertest.

**Criterios relacionados:** CA-1, CA-4 y CA-5.

### D2 — Utilizar un contrato SDL compartido

**Decisión:** mantener el contrato GraphQL en `src/graphql/schema.graphql`.

El esquema definirá los tipos, enumeraciones, consultas y mutaciones establecidos por la consigna.

Su estructura incluirá:

- `Query` y `Mutation`.
- Tipos de productos, mesas, pedidos, reseñas, usuarios y reportes.
- Enumeraciones compartidas.
- Entradas tipadas para las mutaciones.
- Campos de relaciones entre entidades.

El esquema se construirá y validará durante la inicialización. Un contrato inválido impedirá publicar el endpoint.

**Motivo:** disponer de una fuente única de verdad para el backend y los tipos generados.

**Alternativa descartada:** definir el esquema exclusivamente mediante objetos TypeScript.

Se descarta para mantener visible el contrato SDL y facilitar su revisión por el equipo.

**Criterios relacionados:** CA-2 y CA-3.

### D3 — Generar tipos TypeScript desde GraphQL

**Decisión:** incorporar GraphQL Code Generator con generación de tipos para resolvers.

Los tipos generados representarán los argumentos, resultados y contratos de los resolvers. La configuración debe ser compatible con `strict: true` y no incorporar `any` en el código desarrollado.

Los servicios conservarán sus modelos de dominio. Cuando los modelos internos difieran del SDL, se utilizarán adaptadores tipados.

**Motivo:** detectar inconsistencias entre el esquema y los resolvers durante el desarrollo.

**Alternativa descartada:** escribir manualmente todas las interfaces de GraphQL.

Se descarta porque permite divergencias entre el SDL y el código.

**Criterios relacionados:** CA-2 y CA-3.

### D4 — Mantener resolvers delgados y reutilizar servicios

**Decisión:** los resolvers se encargarán de recibir argumentos tipados, validar entradas, verificar permisos, invocar servicios y transformar los resultados cuando corresponda.

Las reglas de negocio continuarán en `src/services/`.

La organización prevista será:

```text
src/
  graphql/
    schema.graphql
    contexto.ts
    loaders.ts
    seguridad.ts
    resolvers/
      index.ts
      auth.resolver.ts
      productos.resolver.ts
      pedidos.resolver.ts
      resenas.resolver.ts
      admin.resolver.ts
```

Los archivos por dominio se incorporarán conforme avance el trabajo de cada integrante.

**Motivo:** evitar duplicar las reglas de negocio y reducir conflictos al trabajar en paralelo.

**Alternativa descartada:** trasladar la lógica SQL y de negocio a los resolvers.

Se descarta porque dificulta el testing y debilita la separación de responsabilidades.

**Criterios relacionados:** CA-1, CA-3 y CA-5.

### D5 — Reutilizar las sesiones existentes

**Decisión:** el contexto GraphQL se construirá por cada solicitud y obtendrá la identidad del usuario mediante la infraestructura de sesión del TP4.

El contexto incluirá, como mínimo:

- Identidad autenticada o ausencia de sesión.
- Sesión vigente o ausencia de sesión válida.
- Rol del usuario, sin mantenerlo en una caché compartida.
- Acceso a los servicios necesarios.
- Instancias de carga de datos específicas de la solicitud.

No se creará un segundo sistema de autenticación ni se reemplazarán las cookies por JWT. El contexto deberá usar `obtenerSesion(req)` y deberá evaluar nuevamente el `sid` de cada petición. Las sesiones vencidas o revocadas no podrán actuar como identidad autenticada.

Los resolvers protegidos deberán verificar la autenticación y los permisos correspondientes mediante controles reutilizables propios de GraphQL. El contexto no podrá asumir que `req.usuario` fue establecido por una ruta REST. La ausencia de sesión producirá `UNAUTHENTICATED` cuando la operación la requiera, mientras que la falta de permisos producirá `FORBIDDEN`.

La consulta pública `yo` devolverá `null` si no existe una sesión válida.

**Motivo:** mantener compatibilidad con la autenticación del TP4.

**Alternativa descartada:** implementar sesiones nuevas exclusivamente para GraphQL.

Se descarta porque generaría dos mecanismos de autenticación en una misma aplicación.

**Criterios relacionados:** CA-6, CA-7, CA-8, CA-9 y CA-11.

### D6 — Conservar las protecciones CSRF

**Decisión:** reutilizar la protección CSRF existente para las operaciones autenticadas que ingresen por GraphQL.

El middleware `verificarCsrf()` deberá continuar ejecutándose para solicitudes mutantes mientras exista una sesión vigente. Su integración con Apollo ocurrirá después de `express.json()` y antes de que los resolvers sean ejecutados.

Las mutaciones públicas que no requieran sesión, como un login sujeto a aprobación de contrato, no deberán crear una sesión antes de validar credenciales. Las mutaciones protegidas deberán exigir, además de autenticación y autorización, el token CSRF vigente aceptado por el middleware actual mediante el header `x-csrf-token` o el campo `_csrf` ya previsto.

Las operaciones de consulta no modificarán datos y podrán permanecer sujetas a validación solamente según la presencia de una sesión y las reglas existentes. Si el análisis de una operación descubre una mutación protegida, CSRF deberá rechazarla antes de ejecutar cualquier resolutor de esa petición.

El middleware conservará las propiedades de las cookies del TP4: `HttpOnly`, `SameSite` y `Secure` cuando corresponda. Apollo no reemplazará ni ampliará por sí mismo esta protección. Los errores de seguridad no deberán exponer información sensible ni el token almacenado.

**Motivo:** GraphQL no debe abrir una vía alternativa para eludir las correcciones del TP4.

**Alternativa descartada:** excluir `/graphql` de todos los controles CSRF.

Se descarta porque permitiría operaciones autenticadas sin una protección equivalente.

**Criterios relacionados:** CA-8, CA-9 y CA-10.

### D7 — Utilizar DataLoader por solicitud

**Decisión:** crear instancias de DataLoader independientes para cada contexto GraphQL.

Los loaders agruparán consultas sobre entidades relacionadas y conservarán la correspondencia entre identificadores solicitados y resultados.

Para las relaciones que lo requieran, se utilizarán búsquedas agrupadas mediante servicios o consultas parametrizadas.

Una entidad inexistente deberá representarse de forma explícita, sin desplazar los resultados correspondientes a otros identificadores.

La caché de DataLoader será de alcance limitado a una solicitud, no global.

**Motivo:** prevenir N+1 y evitar que datos almacenados temporalmente se compartan entre usuarios.

**Alternativa descartada:** un DataLoader global compartido por toda la aplicación.

Se descarta por el riesgo de devolver datos desactualizados o correspondientes a otra sesión.

**Criterios relacionados:** CA-12, CA-13, CA-14 y CA-15.

### D8 — Mantener autorización independiente de DataLoader

**Decisión:** DataLoader será una herramienta de eficiencia, no un sustituto de la autorización.

Los accesos a entidades protegidas verificarán permisos antes de entregar los resultados. Cuando un servicio realice una búsqueda agrupada, deberá respetar las restricciones de acceso aplicables.

Los tests comprobarán tanto la correspondencia de resultados como el aislamiento entre solicitudes.

**Motivo:** evitar filtraciones de información por reutilización indebida de datos.

**Alternativa descartada:** asumir que una entidad cargada previamente puede devolverse sin verificar sus permisos.

**Criterios relacionados:** CA-9, CA-11 y CA-14.

### D9 — Validación de entradas y manejo de errores

**Decisión:** utilizar la validación nativa del esquema GraphQL para tipos y estructura, y Zod cuando una operación necesite validaciones adicionales de entrada.

Los errores funcionales se representarán mediante códigos GraphQL definidos por la consigna:

- `BAD_USER_INPUT`
- `NOT_FOUND`
- `UNAUTHENTICATED`
- `FORBIDDEN`
- `TOO_MANY_REQUESTS`
- `INTERNAL_SERVER_ERROR`

Se distinguirán dos niveles:

- Los errores de transporte HTTP corresponden a solicitudes que no pueden ser procesadas por la capa Express o Apollo, como JSON malformado, contenido no compatible, CSRF inválido o una solicitud batch rechazada.
- Los errores de ejecución GraphQL corresponden a validación del documento, errores de resolver o fallos de autorización y deberán aparecer en el arreglo `errors` del documento GraphQL.

Una operación GraphQL válida que resulte en error podrá conservar el estado HTTP esperado por la integración Apollo, pero el cliente deberá inspeccionar `errors`. Los errores HTTP de transporte no deberán presentarse como resolutores ejecutados ni contener trazas internas.

Los detalles internos del servidor no deberán exponerse al cliente. El formateador GraphQL impedirá mostrar stack traces, credenciales, SQL o tokens CSRF.

**Motivo:** mantener contratos de error consistentes y facilitar las pruebas.

**Alternativa descartada:** devolver directamente excepciones internas o errores sin clasificar.

**Criterios relacionados:** CA-2 y CA-4.

### D10 — Migración incremental y estrategia de testing

**Decisión:** incorporar GraphQL manteniendo temporalmente las rutas REST existentes.

El ciclo de cada comportamiento será:

1. Especificación revisada.
2. Test automatizado que falla por la funcionalidad pendiente.
3. Commit local del test rojo.
4. Implementación mínima.
5. Verificación del test verde.
6. Commit local de implementación.
7. Refactorización y ejecución de regresión.
8. Commit local de refactor, cuando corresponda.

Se utilizarán Vitest y Supertest para las pruebas correspondientes, sin eliminar los tests anteriores antes de contar con cobertura equivalente.

Las pruebas que requieran PostgreSQL se ejecutarán en un entorno reproducible. Las pruebas unitarias y de resolvers deberán poder ejecutarse sin depender de una base de datos externa.

**Motivo:** preservar el comportamiento del TP4 y mantener evidencia comprobable del proceso TDD.

**Alternativa descartada:** sustituir todos los endpoints y tests REST en una única implementación.

**Criterios relacionados:** CA-1 a CA-15.

### D11 — Deshabilitar batching HTTP inicialmente

**Decisión:** durante esta fase base, `/graphql` aceptará una sola operación por solicitud HTTP y rechazará cuerpos que representen lotes de operaciones.

La aceptación de batching HTTP queda fuera del alcance hasta que exista una especificación separada que defina contexto por operación, límites, CSRF y contabilidad de intentos de login.

**Motivo:** evitar introducir ambigüedad de sesión, autorización y límite de intentos antes de implementar la infraestructura base.

**Alternativa descartada:** habilitar batching junto con los primeros resolutores.

Se descarta porque multiplicaría los casos de aislamiento y podría permitir intentos de login agrupados sin una protección explícita.

**Criterios relacionados:** CA-1 y CA-19.

## Risks / Trade-offs

### R1 — Conflictos entre Apollo y los middlewares existentes

**Riesgo:** diferencias en el orden de `express.json()`, CSRF y manejo de errores pueden provocar rechazos incorrectos o permitir solicitudes sin validar.

**Mitigación:** definir explícitamente el orden de middlewares y comprobar solicitudes válidas, inválidas y autenticadas mediante tests de integración.

### R2 — Inicialización asíncrona de Apollo

**Riesgo:** los tests existentes podrían ejecutarse antes de que Apollo termine de inicializarse.

**Mitigación:** separar la inicialización de GraphQL de la apertura del puerto HTTP y proporcionar un mecanismo de cierre para los tests.

### R3 — Desacuerdos en el contrato GraphQL

**Riesgo:** los integrantes pueden implementar campos o argumentos con nombres diferentes.

**Mitigación:** revisar el SDL compartido antes de distribuir las tareas y generar tipos desde el mismo contrato.

### R4 — Filtración de información por sesión o DataLoader

**Riesgo:** una instancia compartida puede conservar datos de otra solicitud.

**Mitigación:** construir contexto y loaders por solicitud; incluir pruebas de aislamiento y autorización.

### R5 — Persistencia del problema N+1

**Riesgo:** utilizar DataLoader sin búsquedas realmente agrupadas puede mantener una consulta por entidad.

**Mitigación:** medir las llamadas realizadas al origen de datos y comprobar que las búsquedas relacionadas se agrupan efectivamente.

### R6 — Regresiones del TP4

**Riesgo:** agregar GraphQL puede afectar rutas, autenticación, CSRF y controles existentes.

**Mitigación:** conservar los tests funcionales y de seguridad y ejecutarlos durante los ciclos TDD.

### R7 — Dependencias y compatibilidad

**Riesgo:** una combinación incompatible de Apollo, Express, GraphQL o herramientas de testing puede impedir compilar o ejecutar el proyecto.

**Mitigación:** instalar versiones compatibles con la consigna, verificar TypeScript y registrar los cambios del archivo de dependencias.

### R8 — Migración incompleta

**Riesgo:** eliminar REST antes de terminar los resolvers y el frontend puede dejar funcionalidades inaccesibles.

**Mitigación:** mantener la compatibilidad hasta que las operaciones GraphQL equivalentes estén implementadas, probadas y acordadas por el equipo.

### R9 — Evasión del limitador de login mediante GraphQL

**Riesgo:** una mutation GraphQL podría reutilizar directamente el servicio de autenticación sin pasar por el limitador REST.

**Mitigación:** centralizar o reutilizar exactamente el control de intentos del TP4 y comprobar todas las mutaciones de login desde GraphQL, incluyendo varias solicitudes sucesivas.

### R10 — Ambigüedad por batching HTTP

**Riesgo:** habilitar batching sin una política compartida podría mezclar operaciones públicas y protegidas o agrupar intentos de login.

**Mitigación:** rechazar cuerpos batch durante esta fase y probar explícitamente el comportamiento hasta que exista una especificación futura aprobada.

## Migration Plan

1. Confirmar que la rama local de trabajo parte de la versión corregida del TP4.
2. Completar y revisar los artefactos SDD.
3. Registrar la aprobación del contrato compartido.
4. Incorporar progresivamente las dependencias de GraphQL y el sistema de pruebas.
5. Integrar Apollo con Express sin eliminar las rutas existentes.
6. Crear el esquema tipado y la estructura modular de resolvers.
7. Incorporar contexto de sesión y controles de seguridad.
8. Implementar y probar la infraestructura DataLoader.
9. Integrar los resolvers desarrollados por los demás integrantes.
10. Migrar el frontend y comprobar los flujos completos.
11. Ejecutar pruebas funcionales, de seguridad, integración y E2E.
12. Retirar las rutas REST de negocio únicamente cuando sus reemplazos GraphQL estén validados.
13. Conservar `GET /api/salud` y `POST /api/admin/imagenes`, según la consigna.

### Rollback

Si la integración GraphQL provoca fallos, se podrá volver al último commit local estable sin modificar el código original del TP4.

Durante la migración progresiva, las rutas REST existentes permitirán mantener disponibles las funcionalidades que todavía no hayan sido sustituidas.

No se realizarán cambios destructivos en la base de datos como parte de la infraestructura inicial.

## Open Questions

- Confirmar con el equipo el contrato SDL definitivo antes de implementar los resolvers por dominio.
- Confirmar el mecanismo de registro de evidencia de revisión grupal mientras el trabajo permanezca exclusivamente en ramas locales.
