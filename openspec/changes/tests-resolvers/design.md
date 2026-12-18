# Design — tests-resolvers

## Por qué executeOperation

`server.executeOperation(operación, { contextValue })` ejecuta el pipeline de GraphQL (parseo, validación contra el esquema y resolvers) **sin HTTP**. El contexto se arma a mano, así que probar la autorización con cada rol no necesita login, cookies ni CSRF: es el nivel de la pirámide que va entre los unitarios y los de integración.

## Contextos

| Contexto | usuario |
|---|---|
| anónimo | `null` |
| cliente | id 4, `cliente` |
| mozo | id 3, `mozo` |
| barista | id 2, `barista` |
| admin | id 1, `valentina` / `admin` |

Cada contexto trae sus propios loaders (`crearDataLoaders`), igual que `crearContexto` en producción. `req` y `res` son dobles mínimos: `login` y `logout` solo los usan para las cookies.

## Base de datos

PGlite en memoria con el esquema de Docker (`helpers/base-memoria.ts`): los resolvers llaman a los servicios reales y ejecutan el SQL real.

## TDD

Estos tests describen comportamiento que ya está implementado y probado por HTTP, así que **no pasan por rojo**: se agregan en un commit `test:` y se espera que queden en verde. Si alguno fallara, el problema se corrige en la spec o el código, nunca en el test.
