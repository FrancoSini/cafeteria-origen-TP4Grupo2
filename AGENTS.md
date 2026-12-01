
# AGENTS.md — Cafetería Origen

## Contexto del proyecto

Trabajo Práctico Final de Programación IV — UTN FRBB.

El proyecto migra la API REST del TP4 a GraphQL,
conservando las reglas del dominio y las correcciones
de seguridad existentes.

## Tecnologías

- Node.js y Express.
- TypeScript con strict: true.
- Apollo Server 4 y GraphQL 16.
- PostgreSQL.
- Vitest y Supertest.
- GraphQL Code Generator.
- DataLoader.
- Docker.

## Metodología obligatoria

Utilizar SDD con OpenSpec y TDD.

Para cada funcionalidad:

1. Redactar la especificación y sus criterios de aceptación.
2. Revisar y aprobar la especificación antes de implementar.
3. Escribir el test que comprueba el criterio.
4. Ejecutar el test y comprobar que falla (ROJO).
5. Registrar el commit del test.
6. Implementar la solución mínima para aprobarlo (VERDE).
7. Ejecutar los tests nuevamente.
8. Registrar el commit VERDE.
9. Refactorizar cuando sea necesario, manteniendo los tests verdes.

## Reglas para el agente de IA

- No modificar tests únicamente para conseguir que pasen.
- Si un test es incorrecto, revisar primero la especificación.
- No inventar evidencias, ejecuciones ni resultados.
- No utilizar `any` en TypeScript.
- No modificar los servicios del dominio sin justificación.
- No duplicar reglas de negocio en los resolvers.
- No interpolar datos del usuario directamente en SQL.
- No introducir credenciales ni secretos en el código.
- Mantener la compatibilidad con las sesiones y cookies del TP4.
- Comprobar autorización en los resolvers de operaciones protegidas.
- Validar entradas de mutaciones con Zod.
- Mantener las protecciones CSRF y contra fuerza bruta.
- Evitar consultas N+1 mediante DataLoader.
- Restringir profundidad, complejidad, alias y tamaño de solicitudes.
- No reactivar introspección ni sugerencias del esquema en producción.
- No eliminar tests heredados sin justificarlo.
- No modificar archivos de otros integrantes sin coordinación.

## Comandos de verificación

Generar tipos:
`npm run codegen`

Comprobar TypeScript:
`npm run typecheck`

Ejecutar tests GraphQL:
`node --env-file=.env ./node_modules/vitest/vitest.mjs run tests/graphql`

Ejecutar tests heredados:
`npm test`

Ejecutar seguridad:
`npm run test:seguridad`

Ejecutar checklist:
`npm run check:security`

Los tests heredados deben ejecutarse en un entorno
de prueba configurado correctamente.

## Git

- Utilizar una rama por funcionalidad.
- Mantener trazabilidad entre especificaciones, tests y commits.
- Crear Pull Requests hacia la rama de integración.
- Solicitar revisión antes de fusionar.
- No incluir `.env`, `node_modules` ni `.vscode` en los commits.

## Evidencia del agente

Registrar el uso de agentes en `USO-DE-IA.md`.

Conservar sesiones reales de especificación, implementación
con TDD y seguridad, cuando puedan exportarse.

No declarar como realizadas actividades que no puedan verificarse.
