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

## Vulnerabilidad 26 — Alias sin límite

**Responsable:** Joaquín.

### Qué es
GraphQL deja pedir el mismo campo muchas veces con nombres distintos (alias). Una sola petición con cientos de alias multiplica el trabajo del servidor sin que ningún límite de "cantidad de peticiones" lo note.

### Cómo se observó
Antes de la corrección, una consulta con 300 alias sobre `productos` se ejecutó entera y devolvió 300 listas (ver `VERIFICACION-CON-PRUEBAS.md`).

### Cómo se corrigió
`pluginLimitesConsulta` (`src/graphql/seguridad.ts`) cuenta los alias de toda la operación, incluidos los que están dentro de fragmentos, en `didResolveOperation`, es decir **antes** de ejecutar cualquier resolver. Más de `MAX_ALIAS = 10` responde `BAD_USER_INPUT`.

### Qué test la cubre
`tests/graphql/seguridad-limites.test.ts`, CA-50.1 (11 alias: rechazo y el servicio del catálogo no se llama) y CA-50.2 (la cola de la barra, que usa 2 alias, sigue funcionando).

### Reflexión
El límite tiene que dejar pasar el uso real de nuestras pantallas. Por eso el test que acepta una consulta legítima es tan importante como el que la rechaza.

---

## Vulnerabilidad 27 — Consultas con profundidad sin límite

**Responsable:** Lucía.

### Qué es
El esquema tiene un ciclo: `Pedido.mesa → Mesa.pedidos → Pedido.mesa → …`. Sin límite, un cliente puede anidarlo tantas veces como quiera y cada nivel multiplica las consultas a la base.

### Cómo se observó
El ciclo apareció al agregar el tipo `Mesa` que pide la consigna; en `dev` no había ningún límite de profundidad conectado a Apollo (las funciones existían pero nadie las llamaba).

### Cómo se corrigió
El mismo plugin mide la profundidad máxima de la operación. Los fragmentos con nombre e inline se recorren como si estuvieran escritos en el lugar, para que no sirvan para esconder niveles; un fragmento que se usa a sí mismo no se recorre dos veces. Más de `MAX_PROFUNDIDAD = 6` responde `BAD_USER_INPUT` sin tocar la base.

### Qué test la cubre
`tests/graphql/seguridad-limites.test.ts`, CA-51.1 (profundidad 8), CA-51.2 (la misma profundidad escondida en fragmentos) y CA-51.3 (profundidad 6 se acepta). En los dos rechazos se verifica que `db.query` no se llamó.

### Reflexión
Contar solo los campos escritos a la vista no alcanza: los fragmentos son la forma obvia de saltearse un límite ingenuo.

---

## Vulnerabilidad 28 — Consultas costosas

**Responsable:** Lucía.

### Qué es
Una consulta poco profunda y sin alias igual puede ser carísima si pide listas grandes dentro de listas grandes (100 pedidos × sus ítems × su producto…).

### Cómo se observó
En `dev` no había ningún cálculo de costo conectado, así que el servidor ejecutaba cualquier combinación de listas.

### Cómo se corrigió
El plugin estima el costo: cada campo suma lo que vale su multiplicador, y una lista multiplica a sus hijos por su `limit` (o por `FACTOR_LISTA_SIN_LIMIT = 10` si no lo tiene). Un `limit` mayor al máximo permitido (100) se cuenta como 100 y lo rechaza después el propio resolver con un mensaje más claro. Si el total supera `MAX_COSTO = 20000`, responde `TOO_MANY_REQUESTS`.

### Qué test la cubre
`tests/graphql/seguridad-limites.test.ts`, CA-52.1 (consulta costosa rechazada sin ejecutarse) y CA-52.2 (la lista del panel de pedidos pasa).

### Reflexión
El costo es una estimación, no una medida exacta. Lo importante es que se calcule antes de ejecutar y que los números se elijan mirando las consultas reales del front.

---

## Vulnerabilidad 29 — Batching de operaciones

**Responsable:** Joaquín.

### Qué es
Apollo puede aceptar un arreglo de operaciones en una sola petición HTTP. Eso permite, por ejemplo, probar cientos de contraseñas en un solo request y saltear el límite de intentos de login.

### Cómo se observó
En la verificación contra la base real, un arreglo de operaciones ya respondía 400: `allowBatchedHttpRequests` está en `false` (es el valor por defecto de Apollo 4, y lo dejamos escrito para que se vea).

### Cómo se corrigió
`src/graphql/middleware.ts`: `allowBatchedHttpRequests: false`. No hizo falta más código, pero ahora hay un test que lo garantiza.

### Qué test la cubre
`tests/graphql/seguridad-limites.test.ts`, CA-53.1: un arreglo con dos consultas responde 400 y el servicio del catálogo no se llama.

### Reflexión
Una protección que depende de un valor por defecto se puede perder en una actualización. Escribirla explícitamente y testearla la convierte en una decisión del equipo.

---

## Vulnerabilidad 30 — Autorización por campo

**Responsable:** Franco.

### Qué es
En GraphQL un dato sensible se puede alcanzar por varios caminos. Proteger solo la query de arriba no alcanza: si un campo anidado lleva a datos de otros, ese campo también tiene que controlar quién pregunta.

### Cómo se observó
La versión anterior de este documento mencionaba un resolver `Usuario.rol`, pero en `dev` ese resolver no existía. Al agregar el tipo `Mesa` que pide la consigna apareció el caso real: `pedido(id) { mesa { pedidos { cliente items { … } } } }` dejaría a un cliente ver los pedidos de toda la mesa.

### Cómo se corrigió
- `Mesa.pedidos` (`src/graphql/resolvers/mesa.ts`) exige rol de personal (BARISTA, MOZO o ADMIN) **en el resolver de campo**, no solo en la query raíz.
- Las operaciones administrativas (`usuarios`, `cambiarRol`, `reportePorOrigen`, `probarConexion`) pasan por `exigirAdmin` en `src/services/admin.service.ts`. Además, un admin no puede cambiarse su propio rol ni quitarle el rol al último admin.

### Qué test la cubre
`tests/graphql/pedidos.test.ts`, CA-44 (un anónimo que llega a `Mesa.pedidos` por `pedido → mesa` recibe `UNAUTHENTICATED` y no ve el nombre del otro cliente; la barista sí ve los dos pedidos) y `tests/graphql/admin.test.ts` (operaciones administrativas sin rol ADMIN).

### Reflexión
La autorización va en el campo que entrega el dato, porque en GraphQL no sabemos de antemano por qué camino va a llegar el cliente.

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

## Vulnerabilidad 32 — Cuerpos de petición sin límite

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
