# SEGURIDAD-GRAPHQL.md

# TP Final — Cafetería Origen: de REST a GraphQL

## Objetivo

En este documento registramos las vulnerabilidades de seguridad GraphQL trabajadas durante el TP Final de Programación IV.

Para cada vulnerabilidad describimos el problema, el riesgo, la corrección realizada, las pruebas utilizadas y una reflexión sobre lo aprendido.

La documentación incluye las vulnerabilidades 25 a 32. Las secciones correspondientes a otros integrantes se completarán una vez que sus correcciones y pruebas estén integradas y verificadas.

---

## Vulnerabilidad 25 — Introspección abierta en producción

**Responsable:** Mateo.

### Qué es

GraphQL permite pedirle al propio servidor la descripción completa de su esquema con `__schema` y `__type` (introspección). Es lo que usan Apollo Sandbox y los autocompletados. En producción le regala a un atacante el mapa de la API, incluidas las operaciones de administración (`usuarios`, `cambiarRol`, `probarConexion`). Deshabilitarla reduce la información expuesta, pero **no reemplaza el control de permisos** en cada resolver.

### Cómo se observó

En Docker con `NODE_ENV=development`, `POST http://localhost:8080/graphql` con `query ConsultarEsquema { __schema { queryType { name } } }` respondió HTTP 200 con el esquema (ver "Evidencias manuales" al final).

### Cómo se corrigió

- `src/graphql/seguridad.ts`: `introspeccionHabilitada()` devuelve `false` cuando `NODE_ENV === 'production'`.
- `src/graphql/middleware.ts`: Apollo usa ese valor en `introspection`.
- `GET /graphql` responde 405, así que no se sirve ninguna página de Sandbox ni Playground.

### Qué test la cubre

`tests/graphql/seguridad-introspeccion.test.ts` (desarrollo: HTTP 200 con tipos; producción: HTTP 400 con `GRAPHQL_VALIDATION_FAILED` y sin `data`).

```bash
npm run test:graphql -- tests/graphql/seguridad-introspeccion.test.ts
```

### Reflexión

La introspección simplifica el desarrollo, pero conviene apagarla cuando la API está publicada. En un proyecto real, además, se puede usar una lista de operaciones permitidas (*persisted queries*) para que el servidor solo ejecute las consultas que el propio front conoce.

---

## Vulnerabilidad 26 — Pendiente de integración grupal

**Responsable:** Joaquín.

**Problema y riesgo:** pendiente.

**Corrección:** pendiente.

**Pruebas y evidencias:** pendiente.

**Reflexión:** pendiente de completar por el responsable del módulo.

---

## Vulnerabilidad 27 — Pendiente de integración grupal

**Responsable:** Lucía.

**Problema y riesgo:** pendiente.

**Corrección:** pendiente.

**Pruebas y evidencias:** pendiente.

**Reflexión:** pendiente de completar por el responsable del módulo.

---

## Vulnerabilidad 28 — Pendiente de integración grupal

**Responsable:** Lucía.

**Problema y riesgo:** pendiente.

**Corrección:** pendiente.

**Pruebas y evidencias:** pendiente.

**Reflexión:** pendiente de completar por el responsable del módulo.

---

## Vulnerabilidad 29 — Pendiente de integración grupal

**Responsable:** Joaquín.

**Problema y riesgo:** pendiente.

**Corrección:** pendiente.

**Pruebas y evidencias:** pendiente.

**Reflexión:** pendiente de completar por el responsable del módulo.

---

## Vulnerabilidad 30 — Pendiente de integración grupal

**Responsable:** Franco.

### Problema y riesgo:
 Un usuario sin rol ADMIN (o sin ser el propio usuario consultado) podía acceder al campo Usuario.rol o invocar operaciones administrativas (usuarios, cambiarRol, reportePorOrigen, probarConexion), exponiendo roles internos y permitiendo escalada o alteración de privilegios.

### Corrección implementada: 
Se implementó exigirAdmin(contexto) en src/services/admin.service.ts para exigir sesión activa y rol ADMIN en las operaciones administrativas (además de bloquear quitar el rol al último administrador), y se agregó el resolver de campo Usuario.rol en src/graphql/resolvers.ts para permitir el acceso únicamente a administradores o al propio usuario.

### Pruebas y evidencias: 
Cubierto en tests/graphql/admin.test.ts mediante casos que verifican el rechazo de consultas y mutaciones administrativas sin rol ADMIN y la restricción de acceso al campo rol.

### Reflexión: 
Separar la validación tanto en el servicio administrativo como en el resolver de campo evita que se filtre Usuario.rol incluso si se consulta dentro de otra query o entidad anidada.

---

## Vulnerabilidad 31 — Sugerencias que filtran el esquema GraphQL

**Responsable:** Mateo.

### Qué es

Cuando algo no coincide con el esquema, `graphql-js` intenta ayudar con mensajes del tipo `Did you mean "cambiarRol"?`. Aunque la introspección esté apagada, un atacante puede probar nombres parecidos y reconstruir el esquema a partir de esas sugerencias. Las sugerencias aparecen en **dos lugares distintos**:

1. En la **validación** del documento (campo inexistente): código `GRAPHQL_VALIDATION_FAILED`.
2. En la **conversión de variables** (valor de enum mal escrito o campo de un `input` que no existe): código `BAD_USER_INPUT`. Por ejemplo, `{"e": "PENDIENT"}` respondía `Did you mean the enum value "PENDIENTE"?` y `{"i": {"mesaa": "4"}}` respondía `Did you mean "mesa"?`. Este mensaje además repetía la entrada del usuario.

### Cómo se observó

- Campo inexistente `query ConsultarCampoInexistente { yoo }` en Docker con `NODE_ENV=development`: HTTP 400 con `Did you mean "yo"?` y el stacktrace.
- Revisión del 17/12/2026 con `NODE_ENV=production`: la primera corrección solo cubría la validación. Las variables mal escritas seguían devolviendo sugerencias de enums y de campos de `input`. Además, un error de base de datos devolvía su mensaje original con el SQL.

### Cómo se corrigió

`formatearErrorGraphql()` en `src/graphql/seguridad.ts` es la única salida de los errores hacia el cliente:

- **Producción, validación:** reemplaza el mensaje por `Consulta GraphQL no válida.`
- **Producción, variables:** los mensajes que empiezan con `Variable "$` se reemplazan por `Las variables de la consulta no son válidas.` y conservan `BAD_USER_INPUT`.
- **Producción, cualquier otro mensaje:** se recorta el fragmento `Did you mean ...?` como defensa en profundidad.
- **Todos los entornos:** un `INTERNAL_SERVER_ERROR` responde `Error interno del servidor.` (el detalle queda en el log del servidor) y nunca se devuelve `stacktrace`. Apollo se configura con `includeStacktraceInErrorResponses: false`.

En desarrollo se conservan los mensajes completos para depurar.

### Qué test la cubre

- `tests/graphql/seguridad-esquema.test.ts`: campo inexistente en desarrollo y en producción.
- `tests/graphql/seguridad-esquema-variables.test.ts`: CA-20.1 (enum), CA-20.2 (campo de input, sin reflejar la entrada), CA-20.3 (desarrollo) y CA-21.1 (error de base sin SQL ni stack).
- `tests/graphql/seguridad-format-error.test.ts`: tests unitarios de `formatearErrorGraphql`.

```bash
npm run test:graphql -- tests/graphql/seguridad-esquema.test.ts tests/graphql/seguridad-esquema-variables.test.ts tests/graphql/seguridad-format-error.test.ts
```

### Reflexión

La primera corrección pasaba su test, pero el test solo miraba un camino (la validación). Aprendimos que una falla se corrige en el lugar por donde **salen** los datos (`formatError`), no en cada lugar donde se generan, y que hay que probar todas las puertas de entrada: el documento, las variables y los errores de ejecución. En un proyecto real también se registraría cada error interno con un identificador para poder buscarlo en los logs sin mostrárselo al cliente.

---

## Vulnerabilidad 32 — Pendiente de integración grupal

**Responsable:** Franco.

### Problema y riesgo: 
El endpoint /graphql no tenía un límite específico de tamaño de cuerpo JSON, lo que permitía enviar peticiones o campos extensos (por ejemplo, comentarios muy largos) con riesgo de consumo excesivo de memoria o denegación de servicio.

### Corrección: 
Se configuró express.json({ limit: '64kb' }) específicamente para /graphql en src/app.ts antes del handler de GraphQL para rechazar cargas superiores a 64 KB con estado HTTP 413, complementado con el límite de 500 caracteres en crearResenaService (src/services/resenas.service.ts).

### Pruebas y evidencias: 
Cubierto en tests/graphql/resenas.test.ts enviando una mutación con un payload mayor a 120 KB y comprobando que la petición es rechazada con código 413.

### Reflexión: 
Acotar el tamaño del cuerpo a nivel de transporte en /graphql protege el servidor antes de ejecutar el parseo o la lógica del resolver.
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



---

## Evidencias manuales — 01/12/2026

### Vulnerabilidad 25 — Introspección abierta en producción

**Responsable:** Mateo.

**Prueba en desarrollo:**
- Entorno: Docker local, NODE_ENV=development.
- Endpoint: POST http://localhost:8080/graphql.
- Consulta: `query ConsultarEsquema { __schema { queryType { name } } }`
- Resultado: HTTP 200.
- Respuesta: `{"data":{"__schema":{"queryType":{"name":"Query"}}}}`

**Prueba en producción simulada:**
- Entorno: proceso local de Node.js con NODE_ENV=production.
- Se ejecutó la misma consulta mediante Supertest.
- Resultado: HTTP 400.
- Código: GRAPHQL_VALIDATION_FAILED.
- Mensaje: "Consulta GraphQL no válida."
- No se devolvieron datos del esquema.

**Corrección:** configuración `introspection: false` en producción mediante la función `introspeccionHabilitada()`.

**Tests:** `tests/graphql/seguridad-introspeccion.test.ts`, 2 pruebas aprobadas.

**Pendiente:** comprobar que Sandbox o Playground no esté disponible en producción.

### Vulnerabilidad 31 — Sugerencias que filtran el esquema

**Responsable:** Mateo.

**Prueba en desarrollo:**
- Entorno: Docker local, NODE_ENV=development.
- Endpoint: POST http://localhost:8080/graphql.
- Consulta: `query ConsultarCampoInexistente { yoo }`
- Resultado: HTTP 400.
- El servidor respondió con una sugerencia: `Did you mean "yo"?`
- La respuesta incluyó un stacktrace de depuración.

**Prueba en producción simulada:**
- Entorno: proceso local de Node.js con NODE_ENV=production.
- Se ejecutó la misma consulta mediante Supertest.
- Resultado: HTTP 400.
- Código: GRAPHQL_VALIDATION_FAILED.
- Mensaje: "Consulta GraphQL no válida."
- No aparecieron sugerencias ni stacktrace.

**Corrección:** `formatearErrorGraphql()` reemplaza los mensajes de validación por uno genérico en producción.

**Tests:** `tests/graphql/seguridad-esquema.test.ts`, 2 pruebas aprobadas.

### Verificación general

- Suite GraphQL: 26 de 26 tests aprobados.
- TypeScript: sin errores.
- Las demostraciones se realizaron sobre la aplicación local.
- Los archivos temporales utilizados fueron eliminados.
- No se modificó la base de datos durante estas demostraciones.
- Las pruebas con producción simulada no reemplazan la revisión del despliegue definitivo.


### Verificación adicional — Sandbox y Playground

Se realizó una prueba manual sobre la aplicación local con
`NODE_ENV=production`.

Se envió una solicitud GET a `/graphql` indicando
`Accept: text/html`.

Resultados:

- HTTP: 405 Method Not Allowed.
- Content-Type: application/json; charset=utf-8.
- Cabecera Allow: POST.
- La respuesta no contenía Apollo Sandbox ni GraphQL Playground.
- El servidor devolvió un error METHOD_NOT_ALLOWED.

Esta prueba confirma que GET /graphql no ofrece una interfaz HTML
de exploración en la configuración de producción simulada.

La verificación del despliegue definitivo queda pendiente de
la integración grupal.
