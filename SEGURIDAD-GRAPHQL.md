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

GraphQL permite consultar los tipos, campos y operaciones de su esquema mediante introspección (`__schema` y `__type`). Es útil para desarrollar, pero en producción puede ayudar a identificar operaciones sensibles y explorar la superficie de ataque. Deshabilitarla reduce información expuesta; **no reemplaza el control de permisos**.

### Corrección implementada

En `src/graphql/seguridad.ts`, `introspeccionHabilitada()` devuelve `false` cuando `NODE_ENV === 'production'`. `src/graphql/middleware.ts` utiliza ese valor en la opción `introspection` de Apollo Server.

### Comprobación automatizada

**Archivo:** `tests/graphql/seguridad-introspeccion.test.ts`.

- Con `NODE_ENV=development`, una consulta nombrada a `__schema { queryType { name } types { name } }` responde HTTP 200 y devuelve tipos.
- Con `NODE_ENV=production`, la misma consulta responde HTTP 400, no devuelve `data` y reporta un error `GRAPHQL_VALIDATION_FAILED`, sin sugerencias del esquema.
- **Resultado registrado el 01/12/2026:** 2/2 tests aprobados.

Comando:

```powershell
node --env-file=.env .
ode_modulesitestitest.mjs run tests/graphql/seguridad-introspeccion.test.ts
```

### Observación manual y evidencia anterior

**Pendiente:** adjuntar capturas o registro de observación manual en localhost con la API configurada en desarrollo y producción. El test automatizado confirma el comportamiento actual, pero **no constituye evidencia histórica de una versión vulnerable antes de la corrección**. También queda por verificar manualmente que no se exponga Sandbox/Playground en producción.

### Reflexión

La introspección simplifica el desarrollo, pero conviene restringirla cuando la API está publicada para reducir la información que se expone. Aprendimos a diferenciar configuraciones por entorno y a comprobarlas con pruebas reproducibles. Esta medida complementa, pero no sustituye, la autenticación y la autorización por resolver.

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

### Problema y riesgo

Si una consulta contiene un campo inexistente, el validador de GraphQL puede sugerir nombres válidos con mensajes como `Did you mean ...?`. En producción estas respuestas pueden servir para enumerar operaciones y campos del esquema.

### Corrección implementada

En `src/graphql/seguridad.ts`, `formatearErrorGraphql()` sustituye los mensajes de error con código `GRAPHQL_VALIDATION_FAILED` por el texto genérico `Consulta GraphQL no válida.` cuando `NODE_ENV === 'production'`. Se conserva el código del error sin divulgar sugerencias. En desarrollo se mantienen los errores detallados para facilitar la depuración.

### Comprobación automatizada

**Archivo:** `tests/graphql/seguridad-esquema.test.ts`.

Se envía una consulta nombrada con el campo inexistente `yoo`:

- En desarrollo, la respuesta HTTP 400 contiene una sugerencia (`Did you mean`) hacia `yo`.
- En producción, la respuesta HTTP 400 no contiene `data`, devuelve exactamente el mensaje genérico y conserva `extensions.code = GRAPHQL_VALIDATION_FAILED`.
- **Resultado registrado el 01/12/2026:** 2/2 tests aprobados.

Comando:

```powershell
node --env-file=.env .
ode_modulesitestitest.mjs run tests/graphql/seguridad-esquema.test.ts
```

### Observación manual y evidencia anterior

**Pendiente:** adjuntar la observación manual en localhost y cualquier registro histórico disponible de una respuesta que exponía sugerencias antes de la corrección. La comparación automatizada desarrollo/producción no prueba por sí sola cómo se comportaba una versión anterior vulnerable.

### Reflexión

Los mensajes de error también pueden divulgar información. Aprendimos a conservar detalles útiles en desarrollo y a devolver mensajes controlados en producción. Ocultar nombres sugeridos reduce filtraciones, aunque los permisos de cada campo sensible deben verificarse igualmente en los resolvers.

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
