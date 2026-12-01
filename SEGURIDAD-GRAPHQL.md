# SEGURIDAD-GRAPHQL.md

# TP Final — Cafetería Origen: de REST a GraphQL

## Objetivo

En este documento registramos las vulnerabilidades de seguridad GraphQL trabajadas durante el TP Final de Programación IV.

Para cada vulnerabilidad describimos el problema, el riesgo, la corrección realizada, las pruebas utilizadas y una reflexión sobre lo aprendido.

La documentación incluye las vulnerabilidades 25 a 32. Las secciones correspondientes a otros integrantes se completarán una vez que sus correcciones y pruebas estén integradas y verificadas.

---

## Vulnerabilidad 25 — Introspección abierta en producción

**Responsable:** Mateo.

### Problema y riesgo

GraphQL permite realizar consultas de introspección para conocer los tipos, campos y operaciones que ofrece una API.

Esta funcionalidad resulta útil durante el desarrollo, pero en producción puede facilitar que una persona descubra la estructura de la aplicación y encuentre operaciones que después intente utilizar de manera indebida.

### Corrección implementada

En `src/graphql/seguridad.ts` implementamos la función `introspeccionHabilitada()`, que permite la introspección solamente cuando la aplicación no se ejecuta en producción.

Apollo Server utiliza esta función mediante su propiedad `introspection`.

### Prueba realizada

Archivo: `tests/graphql/seguridad-introspeccion.test.ts`.

Simulamos `NODE_ENV=production` y enviamos una consulta que solicita información mediante `__schema`.

Verificamos que:

- El servidor devuelve HTTP 400.
- No se devuelven datos de introspección.
- La respuesta contiene un error.

**Resultado:** prueba automatizada aprobada.

**Evidencia del estado vulnerable anterior a la corrección:** pendiente de incorporar.

### Reflexión

Con esta vulnerabilidad aprendimos que una funcionalidad útil para programar también puede representar un riesgo cuando una aplicación está publicada.

Nos permitió entender la importancia de diferenciar los entornos de desarrollo y producción, porque no todas las herramientas deben quedar disponibles para cualquier usuario.

También aprendimos que bloquear la introspección ayuda a reducir la información expuesta, pero no reemplaza la autenticación ni los permisos que deben tener las operaciones.

---

## Vulnerabilidad 26 — Pendiente de integración grupal

**Responsable:** pendiente de confirmar.

**Problema y riesgo:** pendiente.

**Corrección:** pendiente.

**Pruebas y evidencias:** pendiente.

**Reflexión:** pendiente de completar por el responsable del módulo.

---

## Vulnerabilidad 27 — Pendiente de integración grupal

**Responsable:** pendiente de confirmar.

**Problema y riesgo:** pendiente.

**Corrección:** pendiente.

**Pruebas y evidencias:** pendiente.

**Reflexión:** pendiente de completar por el responsable del módulo.

---

## Vulnerabilidad 28 — Pendiente de integración grupal

**Responsable:** pendiente de confirmar.

**Problema y riesgo:** pendiente.

**Corrección:** pendiente.

**Pruebas y evidencias:** pendiente.

**Reflexión:** pendiente de completar por el responsable del módulo.

---

## Vulnerabilidad 29 — Pendiente de integración grupal

**Responsable:** pendiente de confirmar.

**Problema y riesgo:** pendiente.

**Corrección:** pendiente.

**Pruebas y evidencias:** pendiente.

**Reflexión:** pendiente de completar por el responsable del módulo.

---

## Vulnerabilidad 30 — Pendiente de integración grupal

**Responsable:** pendiente de confirmar.

**Problema y riesgo:** pendiente.

**Corrección:** pendiente.

**Pruebas y evidencias:** pendiente.

**Reflexión:** pendiente de completar por el responsable del módulo.

---

## Vulnerabilidad 31 — Sugerencias que filtran el esquema GraphQL

**Responsable:** Mateo.

### Problema y riesgo

Cuando enviamos una consulta GraphQL que contiene un campo inexistente, el servidor puede responder con un mensaje que sugiera nombres de campos válidos.

Aunque parezca una ayuda para el desarrollador, en producción puede utilizarse para descubrir la estructura interna de la API mediante consultas incorrectas.

### Corrección implementada

En `src/graphql/seguridad.ts` implementamos `formatearErrorGraphql()`.

Cuando la aplicación se ejecuta en producción y se produce un error `GRAPHQL_VALIDATION_FAILED`, la función reemplaza el mensaje original por:

`Consulta GraphQL no válida.`

De esta forma evitamos que las respuestas de validación revelen nombres de campos o sugerencias del esquema.

### Prueba realizada

Archivo: `tests/graphql/seguridad-esquema.test.ts`.

Simulamos `NODE_ENV=production` y enviamos una consulta con el campo inexistente `yoo`.

Verificamos que:

- El servidor devuelve HTTP 400.
- No devuelve datos.
- El mensaje es exactamente `Consulta GraphQL no válida.`
- No contiene sugerencias como `Did you mean`.
- No revela el nombre del campo válido `yo`.
- Conserva el código `GRAPHQL_VALIDATION_FAILED`.

**Resultado:** prueba automatizada aprobada.

**Evidencia del estado vulnerable anterior a la corrección:** pendiente de incorporar.

### Reflexión

Esta vulnerabilidad nos hizo entender que los mensajes de error también forman parte de la seguridad de una aplicación.

Antes de trabajarla, un mensaje que sugiere el nombre correcto de un campo podía parecer algo sin importancia. Sin embargo, descubrimos que esa información puede ayudar a alguien a conocer operaciones que no debería identificar fácilmente.

Aprendimos que durante el desarrollo podemos necesitar errores detallados, pero en producción es mejor mostrar mensajes controlados que no revelen información interna.

---

## Vulnerabilidad 32 — Pendiente de integración grupal

**Responsable:** pendiente de confirmar.

**Problema y riesgo:** pendiente.

**Corrección:** pendiente.

**Pruebas y evidencias:** pendiente.

**Reflexión:** pendiente de completar por el responsable del módulo.

---

## Verificaciones generales

En la rama `feature/graphql-base` ejecutamos pruebas automatizadas con Vitest y comprobaciones de tipos con TypeScript.

La última ejecución completa de GraphQL registró **21 pruebas aprobadas en 10 archivos**.

Además, posteriormente reforzamos la prueba correspondiente a la vulnerabilidad 31, que también se ejecutó correctamente.

Estas verificaciones corresponden al módulo GraphQL trabajado hasta el momento. La validación final deberá repetirse cuando se integren los módulos de todos los integrantes.

## Conclusión

El trabajo realizado nos permitió comprobar que la seguridad de GraphQL no depende solamente de implementar las consultas y mutaciones.

También debemos controlar qué información exponemos, cómo respondemos ante errores y qué funcionalidades dejamos disponibles en producción.

Como grupo, nos queda completar las demás vulnerabilidades con sus correcciones, pruebas y reflexiones, y ejecutar nuevamente las verificaciones después de integrar todos los módulos.