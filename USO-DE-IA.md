# USO-DE-IA.md — TP Final Cafetería Origen

**Materia:** Programación IV — UTN FRBB  
**Responsable:** Mateo Barrera  
**Módulo:** Infraestructura GraphQL, sesiones y seguridad  
**Herramientas:** GitHub Copilot en modo Agente, ChatGPT y Claude Code (Claude Opus 5.5)  
**Metodología:** OpenSpec (SDD) y TDD (ROJO → VERDE → REFACTOR).

## Objetivo

En esta bitácora registramos cómo utilizamos herramientas de inteligencia artificial durante el desarrollo del TP Final.

Documentamos qué se solicitó, qué respondió o propuso la IA, qué problemas encontramos, cómo los detectamos y qué correcciones realizamos.

Diferenciamos el trabajo realizado con GitHub Copilot, el trabajo posterior asistido por ChatGPT y el realizado con Claude Code.

---

## Entrada 1 — Revisión de OpenSpec con GitHub Copilot

**Herramienta:** GitHub Copilot, modo Agente.

**Qué se solicitó:**

Le pedimos analizar los archivos de OpenSpec antes de comenzar a implementar GraphQL.

Debía revisar las especificaciones, el diseño, las tareas, las sesiones, la autenticación, CSRF y posibles regresiones de seguridad respecto del TP4.

También le indicamos que no modificara archivos ni realizara commits.

**Qué respondió:**

La sesión recuperada en VS Code aparece con el estado `Failed — Error during execution`. No contamos con un informe final verificable de esa ejecución.

**Qué estuvo mal:**

El error de ejecución impidió confirmar que el análisis solicitado se completara correctamente.

**Cómo se abordó:**

Continuamos con una revisión asistida y verificamos los requisitos mediante pruebas automatizadas y revisión del código.

**Evidencia:** Conversación original de Copilot conservada en VS Code. Exportación pendiente.

---

## Entrada 2 — Corrección del logout GraphQL

**Herramienta:** ChatGPT.

**Qué se solicitó:**

Revisar el cierre de sesión de GraphQL y comprobar que conservara el comportamiento del TP4.

**Qué se propuso:**

Agregar un test para verificar que `Mutation.logout` invalidara la sesión y eliminara las cookies `sid` y `csrf`.

**Qué estuvo mal:**

El logout eliminaba la sesión del servidor, pero no enviaba las instrucciones para borrar las cookies del navegador.

**Cómo se detectó:**

El test ROJO falló porque no existían las cabeceras `Set-Cookie` esperadas.

**Cómo se corrigió:**

Se agregaron las llamadas a `clearCookie()` y se ejecutaron nuevamente los tests.

**Evidencia:**

- ROJO: `6a2a383`.
- VERDE: `ce33e33`.
- Archivos: `logout.test.ts` y `cierre-sesion.ts`.

---

## Entrada 3 — Límite de login compartido

**Herramienta:** ChatGPT.

**Qué se solicitó:**

Comprobar que los intentos fallidos de autenticación de REST y GraphQL utilizaran un mismo límite.

**Qué se propuso:**

Crear un test con tres intentos fallidos por REST y dos por GraphQL, verificando que el sexto intento fuera rechazado.

**Qué estuvo mal:**

REST y GraphQL tenían contadores independientes.

**Cómo se detectó:**

El test ROJO esperaba `TOO_MANY_REQUESTS`, pero recibió `UNAUTHENTICATED`.

**Cómo se corrigió:**

Se reutilizó el limitador compartido desde el login REST y se ejecutaron las pruebas de regresión.

**Evidencia:**

- ROJO: `6e0843c`.
- VERDE: `c85c393`.
- Checklist actualizado: `e49baf1`.
- 28 tests funcionales REST y 29 de seguridad REST aprobados.

---

## Entrada 4 — Restricción de GraphQL a POST

**Herramienta:** ChatGPT.

**Qué se solicitó:**

Verificar que GraphQL respetara la política de utilizar únicamente `POST /graphql`.

**Qué se propuso:**

Crear pruebas para comprobar POST válido y rechazar consultas y mutaciones por GET.

**Qué estuvo mal:**

El servidor ya rechazaba GET con HTTP 400, pero no devolvía el código 405 que establecimos para indicar explícitamente que el método no estaba permitido.

**Cómo se detectó:**

Dos pruebas fallaron esperando HTTP 405 y recibiendo HTTP 400.

**Cómo se corrigió:**

Se modificó el middleware GraphQL para rechazar los métodos distintos de POST y devolver la cabecera `Allow: POST`.

**Evidencia:**

- ROJO: `81e7af5`.
- VERDE: `042c66d`.
- Archivo: `tests/graphql/endpoint.test.ts`.

---

## Entrada 5 — Vulnerabilidad 25: introspección

**Herramienta:** ChatGPT.

**Qué se solicitó:**

Comprobar que la introspección estuviera permitida en desarrollo y bloqueada en producción.

**Qué se propuso:**

Ejecutar consultas `__schema` en ambos entornos, ampliar los tests y comprobar que GET no ofreciera una interfaz de exploración.

**Riesgo identificado:**

La introspección en producción puede revelar los tipos y operaciones del esquema GraphQL.

**Cómo se comprobó:**

En Docker, con `NODE_ENV=development`, se obtuvo información del esquema.

En producción simulada, la misma consulta devolvió HTTP 400 y el código `GRAPHQL_VALIDATION_FAILED`.

También comprobamos que GET `/graphql` devolviera HTTP 405 sin ofrecer una interfaz HTML de Sandbox o Playground.

**Corrección:**

La función `introspeccionHabilitada()` deshabilita la introspección cuando `NODE_ENV=production`.

**Evidencia:**

- Test: `seguridad-introspeccion.test.ts`.
- Commit: `6b0bebd`.
- Documentación: `SEGURIDAD-GRAPHQL.md`.

---

## Entrada 6 — Vulnerabilidad 31: sugerencias del esquema

**Herramienta:** ChatGPT.

**Qué se solicitó:**

Comprobar que los errores GraphQL no revelaran nombres de campos válidos en producción.

**Qué se propuso:**

Consultar el campo inexistente `yoo` en desarrollo y producción simulada.

**Riesgo identificado:**

Los errores de validación pueden revelar campos del esquema mediante sugerencias como `Did you mean "yo"?`.

**Cómo se comprobó:**

En desarrollo, GraphQL mostró la sugerencia del campo `yo`.

En producción simulada, respondió con HTTP 400 y el mensaje genérico `Consulta GraphQL no válida.`

**Corrección:**

La función `formatearErrorGraphql()` reemplaza los mensajes de errores de validación en producción.

**Evidencia:**

- Test: `seguridad-esquema.test.ts`.
- Commit: `f311117`.
- Documentación: `SEGURIDAD-GRAPHQL.md`.

---

## Entrada 7 — Revisión de la vulnerabilidad 31 y de los errores internos

**Herramienta:** Claude Code (Claude Opus 5.5).

**Qué se solicitó:**

Revisar la parte de Mateo (base de GraphQL, sesiones, fallas 25 y 31) contra la consigna, corregir lo que faltara y explicar los cambios.

**Qué devolvió:**

Encontró que la corrección anterior de la falla 31 (Entrada 6) estaba incompleta. En producción, los errores de **variables** seguían sugiriendo valores de enums (`Did you mean the enum value "PENDIENTE"?`) y campos de inputs (`Did you mean "mesa"?`). También vio que un error de PostgreSQL llegaba al cliente con su SQL.

**Qué estaba mal o era inseguro:**

- La Entrada 6 se dio por terminada porque su test pasaba, pero ese test solo cubría el campo inexistente (`GRAPHQL_VALIDATION_FAILED`).
- `formatError` devolvía los errores internos tal cual.
- Ninguna pantalla enviaba `x-csrf-token`, así que la barista recibía 403 en la cola de la barra.

**Cómo se detectó:**

Con consultas manuales contra la API con `NODE_ENV=production` y con los tests nuevos en rojo `seguridad-esquema-variables.test.ts` y `seguridad-format-error.test.ts` (commit `test: errores seguros y sugerencias en variables (rojo)`).

**Cómo se corrigió:**

Spec `openspec/changes/seguridad-errores-y-cliente` (CA-20 a CA-24), tests en rojo y luego `formatearErrorGraphql` en verde. Además: `csrfPrevention` explícito, rechazo CSRF con formato GraphQL y el cliente único `public/js/graphql.js`.

---

## Entrada 8 — Aplicación paso a paso de las correcciones

**Herramienta:** Claude Code (Claude Opus 5.5).

**Qué se solicitó:**

En lugar de aplicar de una vez todas las correcciones propuestas por el agente, decidí incorporarlas de a un bloque, en mi rama `BarreraMateo-errores-seguros`, para entender cada cambio antes de commitearlo.

**Cómo se hizo:**

Por cada bloque (errores seguros, CSRF y cliente `graphql.js`): primero la spec, después el test en rojo, ejecutar y confirmar que fallaba por el motivo correcto, y recién ahí el código en verde. El código lo escribió el agente; por eso los 10 commits llevan el trailer `Co-Authored-By`.

**Evidencia:**

- Specs: `adbeb7a`, `e826232`.
- Rojos: `ef4dda4` (7 fallos: SQL y "Did you mean" en la respuesta), `61ce7d3` (CA-22.2), `2503939` (7 fallos del cliente).
- Verdes: `1ebcb57`, `a24f177`, `85f6ca0`. Refactor: `9a18a9b`. Docs: `dd84781`.
- Resultado final: 65/65 tests de GraphQL.

**Lo que revisamos nosotros:**

Revisé los tests uno por uno y fui comparando lo que esperaban con lo que devolvía la API, hasta que el resultado coincidió. Lo que más me sirvió fue ver el SQL en el `Received` del test en rojo, y después ver cómo ese mismo test pasaba a verde con el cambio.

No estoy del todo de acuerdo con el mensaje que quedó para los errores de variables en producción ("Las variables de la consulta no son válidas."): es seguro, pero no es claro, porque no dice qué variable está mal. Lo dejo así por seguridad y queda anotado como algo para mejorar.

Para mejorar: tendríamos que decir qué variable falló sin mostrar el valor ni la sugerencia. Por ejemplo: "La variable $estado no es válida." Eso ayuda al que usa la API y no filtra el esquema.

---

## Entrada 9 — Tests que pasaban con la base simulada

**Herramienta:** Claude Code (Claude Opus 5.5).

**Qué se solicitó:**

Verificar con pruebas reales qué partes del TP no funcionaban, sin tocar código, y después corregirlas respetando la consigna.

**Qué devolvió:**

Levantó la rama `dev` contra PostgreSQL real y encontró que `resenas`, `crearResena`, `usuarios`, `cambiarRol` y `reportePorOrigen` daban error interno, que la cola de la barra recibía `items: []` y que las rutas REST seguían abiertas (un anónimo pudo cancelar un pedido). Detalle en `VERIFICACION-CON-PRUEBAS.md`.

**Qué estaba mal o era inseguro:**

- Los tests de reseñas y administración pasaban porque **simulaban `db.query`** con `vi.spyOn`: el SQL nunca se ejecutaba, así que no detectaron que usaba columnas que no existen.
- El mismo agente, al escribir el plugin de límites (fallas 26 a 28), usó `isListType` e `isObjectType` de `graphql`. En Vitest el paquete se carga dos veces (ESM y CJS) y esas funciones usan `instanceof`: 60 tests fallaron con *Cannot use GraphQLNonNull from another module or realm*.
- El cálculo de costo contaba un `limit: 99999` antes de que el resolver lo validara, y respondía `TOO_MANY_REQUESTS` en vez del `BAD_USER_INPUT` que pide CA-41.4.

**Cómo se detectó:**

Lo primero, con la verificación manual contra la base real. Lo segundo y lo tercero, porque la suite completa quedó en rojo después del commit del plugin.

**Cómo se corrigió:**

- Los tests de integración ahora usan **PGlite** (PostgreSQL real en memoria, `tests/graphql/helpers/base-memoria.ts`): el SQL se ejecuta de verdad y no hace falta Docker.
- El plugin lee los tipos por su nombre (`[Pedido!]!`) en vez de usar `instanceof`.
- Un `limit` mayor a 100 se cuenta como 100 en el costo, y el resolver lo rechaza con su mensaje.

---

## Entrada 10 — Quitar REST sin perder la seguridad del TP4

**Herramienta:** Claude Code (Claude Opus 5.5).

**Qué se solicitó:**

Eliminar las rutas REST (salvo salud e imágenes) y migrar `npm run test:seguridad` a GraphQL.

**Qué devolvió:**

Borró las rutas, pasó la batería a `tests/seguridad/` (fallas 1 a 24 por `/graphql`, más las 25 a 32) y adaptó `check:security`, que buscaba código en archivos que ya no existen.

**Qué estaba mal o era inseguro:**

- Al migrar la batería apareció un error que existía desde el TP4: `inicializarBase()` hacía `ON CONFLICT DO UPDATE SET password`, así que **cada reinicio devolvía a todos los usuarios su contraseña inicial** (incluido `admin/admin`). Con `cambiarContrasena` nuevo, cambiar la contraseña no servía de nada.
- Cambiar `check:security` es delicado: es fácil "pasarlo" relajando un control. Se revisó control por control que solo cambiara el archivo donde se busca, no lo que se busca.

**Cómo se detectó:**

Con el test `CA-72.1: un reinicio no pisa una contraseña cambiada`, que quedó en rojo.

**Cómo se corrigió:**

`inicializarBase()` solo reemplaza contraseñas que siguen en texto plano (`WHERE usuarios.password NOT LIKE '$2_$%'`). En `check:security` ningún control se borró: CFG-03 pasó de "el diagnóstico está protegido" a "el diagnóstico no existe", que es lo que pide la consigna.

Se eliminó `limite-compartido.test.ts` (Entrada 3): sin login REST no hay límite que compartir. El límite de GraphQL sigue probado en `seguridad-login.test.ts`.

---

## Resultados de las verificaciones

- `npm test`: 169/169 (funcionales y seguridad, con PGlite, sin Docker).
- `npm run test:seguridad`: fallas 1 a 32 contra `/graphql`.
- TypeScript: sin errores.
- `npm run check:security`: 37/37.
- Recorrido manual en el navegador con Docker: pedido, cola de la barra, panel y reseñas.

## Evidencias pendientes

- [ ] Exportar tres sesiones reales del agente: especificación, implementación con TDD y seguridad.
- [ ] Revisar los commits que corresponda para comprobar los trailers `Co-Authored-By`.
- [ ] Verificar la aprobación grupal de las especificaciones.
- [ ] Incorporar al README el enlace del video grupal.
- [ ] Ejecutar las pruebas finales después de la integración.

## Conclusión

La utilización de herramientas de IA nos ayudó a revisar la arquitectura, preparar pruebas y detectar problemas que inicialmente no habíamos contemplado.

También comprobamos que las respuestas de la IA deben verificarse. Un ejemplo fue el caso del endpoint GraphQL: las pruebas demostraron que GET ya era rechazado, aunque devolvía un código HTTP distinto del esperado.

Aprendimos que el agente puede ayudar durante el desarrollo, pero la revisión humana, las especificaciones y las pruebas son necesarias para comprobar que una solución funciona correctamente.
