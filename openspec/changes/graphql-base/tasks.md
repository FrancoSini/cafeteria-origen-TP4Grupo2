# Tasks — graphql-base

## 1. Revisión y preparación SDD

- [ ] 1.1 Revisar `proposal.md`, las tres especificaciones y `design.md`; verificar que todos los criterios CA-1 a CA-19 estén cubiertos mediante revisión documental.
- [ ] 1.2 Contrastar el SDL propuesto con la consigna oficial y acordar con Joaquín, Lucía y Franco los tipos, campos, argumentos y resultados; verificar la aprobación grupal documentada.
- [ ] 1.3 Revisar las integraciones actuales de Express, sesiones, CSRF, servicios y tests; verificar mediante inspección del código que se conocen los puntos de integración.
- [ ] 1.4 Validar la planificación con `openspec validate graphql-base --strict` y registrar el resultado.
- [ ] 1.5 Registrar el commit local de SDD después de la revisión y verificarlo mediante `git log -1 --oneline`.

## 2. Preparación del entorno GraphQL

- [ ] 2.1 Incorporar las dependencias compatibles de Apollo Server 4, GraphQL 16 y su integración con Express 4; verificar la instalación y las versiones.
- [ ] 2.2 Preparar Vitest y Supertest para las pruebas GraphQL nuevas sin eliminar ni convertir los tests heredados; verificar que puede ejecutarse un test unitario sin Docker.
- [ ] 2.3 Crear la estructura inicial de `src/graphql/`; verificar que los módulos se pueden importar y compilar.
- [x] 2.4 Registrar y verificar la generación de tipos mediante GraphQL Code Generator; ejecutar el comando de generación y comprobar TypeScript.

## 3. Endpoint GraphQL — CA-1, CA-2 y CA-4

- [ ] 3.1 Escribir un test que exija POST /graphql con una consulta válida; ejecutarlo y verificar que falla por ausencia del endpoint. Registrar commit rojo.
- [ ] 3.2 Integrar Apollo con Express y hacer que el test anterior pase; ejecutar la prueba y registrar commit verde.
- [ ] 3.3 Escribir un test para una solicitud JSON malformada; comprobar el rechazo y la ausencia de ejecución de negocio. Registrar el ciclo rojo correspondiente.
- [ ] 3.4 Implementar el manejo de solicitudes inválidas; verificar el test verde y registrar el commit.
- [ ] 3.5 Escribir tests de validación de campos inexistentes y argumentos incompatibles; verificar el fallo por comportamiento pendiente, cuando corresponda.
- [ ] 3.6 Completar la validación y el formato GraphQL de errores sin exponer información interna; verificar los tests y registrar los commits correspondientes.
- [ ] 3.7 Refactorizar la inicialización de Apollo para permitir pruebas sin abrir un puerto; verificar tests y TypeScript antes del commit de refactor.
- [ ] 3.8 Escribir tests que rechacen un cuerpo HTTP con varias operaciones GraphQL y comprobar que ningún resolver se ejecuta; registrar el ciclo rojo y verde correspondiente a CA-19.
- [ ] 3.9 Escribir tests del orden entre `express.json()`, CSRF, montaje de Apollo y las rutas REST; verificar que una operación protegida no llega a resolvers sin CSRF válido.
- [ ] 3.10 Escribir tests que diferencien JSON inválido o batching rechazado de errores de ejecución GraphQL; verificar que los JSON de respuesta no exponen trazas internas ni credenciales.

## 4. Contrato SDL — CA-3 y CA-18

- [ ] 4.1 Incorporar el SDL compartido aprobado, con tipos, enumeraciones y operaciones; verificar su construcción mediante un test de esquema.
- [ ] 4.2 Incorporar un test para referencias a tipos inexistentes; verificar que el esquema inválido impide una inicialización funcional.
- [ ] 4.3 Ajustar la inicialización para rechazar contratos inválidos; verificar el test verde.
- [x] 4.4 Configurar y comprobar los tipos generados de resolvers; ejecutar generación de código y typecheck.
- [ ] 4.5 Registrar los commits de contrato, tests y refactor según los cambios efectivamente realizados.

## 5. Contexto y aislamiento de sesiones — CA-6, CA-8 y CA-11

- [ ] 5.1 Escribir un test que compruebe la recuperación de una sesión autenticada desde GraphQL; verificar el rojo y registrar commit.
- [ ] 5.2 Implementar el contexto por solicitud reutilizando la infraestructura de sesión del TP4; verificar el verde y registrar commit.
- [ ] 5.3 Escribir tests para solicitudes sin sesión y sesiones inválidas; verificar que ninguna obtiene una identidad autenticada.
- [ ] 5.4 Completar el comportamiento para sesiones inválidas; verificar resultados y registrar los commits correspondientes.
- [ ] 5.5 Escribir un test que utilice dos sesiones diferentes; verificar el aislamiento de identidad entre solicitudes.
- [ ] 5.6 Refactorizar la creación del contexto sin modificar el comportamiento; ejecutar pruebas y typecheck.
- [ ] 5.7 Escribir tests para sesión vencida, sesión revocada y cookie anterior tras logout; verificar que todas producen UNAUTHENTICATED en operaciones protegidas.
- [ ] 5.8 Escribir tests que comprobien que el contexto y el usuario se construyen nuevamente en cada solicitud y nunca se reutilizan entre sesiones diferentes.

## 6. Autenticación GraphQL — CA-7, CA-16, CA-17 y CA-18

- [ ] 6.1 Escribir tests de la consulta yo con sesión válida y sin autenticación; verificar el rojo cuando exista comportamiento pendiente.
- [ ] 6.2 Implementar el resolver yo mediante la sesión existente; verificar el verde y registrar commit.
- [ ] 6.3 Escribir tests de login con credenciales correctas e incorrectas; verificar que detectan la ausencia de implementación.
- [ ] 6.4 Implementar login reutilizando el servicio de usuarios y las cookies existentes; verificar las pruebas y registrar commit verde.
- [ ] 6.5 Escribir tests para los intentos de login que superen el límite establecido, incluyendo intentos agrupados en una solicitud GraphQL; comprobar el comportamiento esperado.
- [ ] 6.6 Aplicar la protección de intentos de autenticación sin permitir que GraphQL eluda el límite del TP4; verificar tests y registrar commit.
- [ ] 6.7 Escribir tests de logout y reutilización de una sesión invalidada; comprobar el rojo.
- [ ] 6.8 Implementar logout mediante la infraestructura existente; verificar el verde y registrar commit.
- [ ] 6.9 Refactorizar los resolvers de autenticación manteniendo sus pruebas verdes; verificar y registrar commit de refactor.
- [ ] 6.10 Escribir tests que ejecuten varios aliases o solicitudes sucesivas de login hasta alcanzar el límite existente y comprobar TOO_MANY_REQUESTS en GraphQL.
- [x] 6.11 Verificar que REST y GraphQL comparten el mismo control de intentos y que GraphQL no crea una sesión independiente ni acepta credenciales incorrectas.
- [ ] 6.12 Escribir tests de logout con CSRF válido e inválido, eliminación de las cookies sid y csrf y reutilización de la cookie de sesión anterior.

## 7. Autorización y CSRF — CA-9 y CA-10

- [ ] 7.1 Escribir tests de operaciones protegidas con usuario autorizado, sin sesión y con rol insuficiente; verificar los códigos esperados.
- [ ] 7.2 Incorporar los controles de autenticación y roles a la integración GraphQL; verificar los tests correspondientes.
- [ ] 7.3 Escribir tests de solicitudes autenticadas con CSRF válido e inválido; comprobar que no existen modificaciones protegidas sin autorización.
- [ ] 7.4 Integrar correctamente la protección CSRF existente y el tratamiento de errores GraphQL; verificar tests y regresión.
- [ ] 7.5 Revisar el orden de los middlewares y refactorizar sin debilitar los controles; ejecutar pruebas funcionales y de seguridad.
- [ ] 7.6 Escribir tests que prueben UNAUTHENTICATED para ausencia de sesión y FORBIDDEN para falta del rol aprobado, sin ejecutar el servicio de negocio.
- [ ] 7.7 Documentar el permiso por rol solamente después de la aprobación grupal y comprobar mediante tests que el contrato acordado coincide con el resolver.
- [ ] 7.8 Escribir tests de login público sin sesión, mutation protegida sin CSRF, mutation protegida con CSRF válido y mutación protegida con token y sesión incompatibles.
- [ ] 7.9 Verificar que el rechazo CSRF ocurre antes de ejecutar resolvers, y que el middleware actual conserva HttpOnly, SameSite y Secure según el entorno.

## 8. DataLoader — CA-12, CA-13 y CA-15

- [ ] 8.1 Escribir un test de carga agrupada con múltiples identificadores; verificar que falla por infraestructura ausente. Registrar commit rojo.
- [ ] 8.2 Implementar una carga agrupada real de entidades mediante servicios o consultas parametrizadas; verificar que el test pasa y registrar commit verde.
- [ ] 8.3 Escribir tests para identificadores repetidos, resultados desordenados y registros inexistentes; comprobar los resultados esperados.
- [ ] 8.4 Implementar la correspondencia correcta de resultados y la reutilización dentro de una solicitud; verificar tests y registrar commits.
- [ ] 8.5 Instrumentar un test que cuente accesos al origen de datos; comprobar que las relaciones solicitadas no generan una consulta individual por referencia.
- [ ] 8.6 Refactorizar los loaders manteniendo sus pruebas verdes y verificar TypeScript.
- [ ] 8.7 Escribir tests que intenten reutilizar entidades cargadas después de un cambio de permisos y comprobar que cada solicitud reevaluará autorización.
- [ ] 8.8 Instrumentar tests de Vitest que verifican una caché independiente por solicitud y ningún loader compartido globalmente.

## 9. Aislamiento de DataLoader — CA-14

- [ ] 9.1 Escribir tests que comprueben que dos solicitudes no comparten la caché de DataLoader; verificar el comportamiento inicial.
- [ ] 9.2 Garantizar que cada contexto crea sus propios loaders; verificar tests y registrar commit verde.
- [ ] 9.3 Escribir tests de cambios de permisos entre solicitudes; comprobar que no se reutilizan datos privados de cargas anteriores.
- [ ] 9.4 Completar los controles de acceso necesarios y verificar el aislamiento entre solicitudes.
- [ ] 9.5 Refactorizar la construcción de los loaders sin alterar su comportamiento; verificar pruebas y typecheck.

## 10. Compatibilidad y regresión — CA-5

- [ ] 10.1 Verificar mediante tests que GET /api/salud conserva el comportamiento del TP4.
- [ ] 10.2 Verificar mediante tests que POST /api/admin/imagenes conserva sus controles de acceso y funcionamiento.
- [x] 10.3 Ejecutar las pruebas funcionales heredadas y comprobar que GraphQL no rompe las rutas REST que todavía no fueron migradas.
- [x] 10.4 Ejecutar las pruebas de seguridad heredadas y el checklist de controles críticos; registrar los resultados.
- [ ] 10.5 Ejecutar generación de tipos, typecheck, las pruebas nuevas de Vitest y las pruebas de regresión heredadas; registrar resultados y corregir cualquier fallo.
- [ ] 10.6 Revisar el historial Git, los criterios de aceptación, las tareas completadas y la evidencia de TDD; verificar que todos los commits son locales y corresponden a cambios reales.
- [ ] 10.7 Ejecutar una regresión integral de Vitest y Supertest que comprueba sesión, CSRF, autorización, batching rechazado, login limitado y aislamiento de DataLoader.

## Workflow follow-up

- Mantener la implementación en la rama local acordada hasta que el TP4 sea corregido.
- Registrar la evidencia del agente de IA y la revisión grupal conforme a la consigna.
- Publicar y solicitar revisión mediante Pull Request cuando el equipo autorice trabajar con el repositorio remoto.
- Archivar el cambio OpenSpec únicamente después de cumplir los requisitos de revisión y cierre.

### Evidencia de regresión — 01/12/2026

- GraphQL: 22/22 tests aprobados con Vitest.
- REST funcional: 28/28 tests aprobados dentro de Docker.
- Seguridad REST: 29/29 tests aprobados dentro de Docker.
- TypeScript: `npm run typecheck` sin errores.
- Checklist: 37/37 controles críticos cubiertos.
- Controles recomendados pendientes: CSRF-03, AUTH-13 y CFG-05.
- Límite compartido REST/GraphQL: test CA-16.4 aprobado.
- Rama local: `feature/graphql-base`.

### Evidencia de generación de tipos — 01/12/2026

- Apollo Server: 4.13.0.
- GraphQL: 16.15.0.
- `npm run codegen`: correcto, generación completada.
- `npm run typecheck`: correcto, sin errores TypeScript.
- Tareas verificadas: 2.4 y 4.4.


### Regresión GraphQL — 01/12/2026

- Comando: `docker compose exec -T -e NODE_ENV=test app npx vitest run tests/graphql`.
- Resultado: 11 archivos de tests aprobados; 26/26 pruebas aprobadas.
- Cobertura ejecutada: endpoint, login, logout, sesiones, limitador compartido REST/GraphQL, DataLoader y vulnerabilidades 25 y 31.
- Observación: la ejecución local en Windows requiere configurar `DB_PASSWORD`; dentro de Docker debe utilizarse `NODE_ENV=test` para habilitar el reinicio del limitador de autenticación exclusivamente durante las pruebas.
- Pendiente: comprobar la ejecución de los tests correspondientes sin Docker, según la consigna.

### Ejecución local de pruebas — 01/12/2026

- `npm test`: 26/26 pruebas GraphQL aprobadas sin Docker.
- `npm run typecheck`: correcto.
- Se incorporó `cross-env@7` para configurar el entorno de pruebas.
- Las pruebas REST heredadas se conservaron mediante `npm run test:rest`.
- Pendiente: integrar los módulos GraphQL del resto del equipo y comprobar la regresión final.