# Sesión 1 — Análisis y especificación

- **Herramienta:** Claude Code (Claude Opus 5.5), en un hilo de un proyecto de claude.ai.
- **Usuario:** Mateo Barrera (BarreraMateo).
- **Fechas:** 17/12/2026, 20:19 a 21:55 (hora de Argentina), y 18/12/2026, 19:39 a 20:15.
- **Qué se pidió:** analizar el proyecto del grupo contra la consigna, verificar con pruebas reales qué no funcionaba, y escribir las specs OpenSpec que faltaban.

> **Cómo se armó este archivo.** Son extractos textuales del hilo, exportados desde el historial de la conversación. Se copiaron los mensajes tal cual. Se sacaron los mensajes de estado automáticos y se recortaron las salidas largas de la terminal. El registro interno de herramientas del agente (comandos que corrió, archivos que leyó) no se puede exportar desde el hilo, así que no está acá. Lo que el agente hizo con esas herramientas se ve en sus respuestas y en los archivos que entregó.

---

### Mateo — 17/12 20:19

```text
[adjuntos: cafeteria-origen-TP4Grupo2.zip, TP_final_GraphQL.pdf, division_tp_final_graphql.pdf]
```

### Claude — 17/12 20:19

Primero leo las dos consignas y el proyecto del zip, y después te explico qué falta y cómo corregirlo.

### Claude — 17/12 20:22

Ya leí las consignas y el proyecto. Según la división, a vos te toca la base de GraphQL y las sesiones (Apollo, esquema, contexto, login, logout, yo, DataLoader) y las fallas 25 y 31, así que me enfoco en eso. Lo de tus compañeros lo reviso y te lo dejo anotado, sin tocarlo.

Primer hallazgo importante: la falla 31 está corregida solo a medias. En producción, si mandás una variable con un valor mal escrito (por ejemplo `estado: "PENDIENT"`), la respuesta sigue diciendo *Did you mean "PENDIENTE"?*. Lo probé y pasa. Además, un error interno devuelve el texto del SQL al cliente. Ya estoy armando los tests en rojo y la corrección, en commits separados para que se vea el TDD.

### Claude — 17/12 20:31

Listo, Mateo: tu parte quedó corregida y completa en 9 commits con el orden que pide la consigna (spec → test en rojo → código en verde). Ahora hay **65 tests en verde** (antes 45), TypeScript sin errores y `test:seguridad` 29/29. Además lo probé en un navegador real contra PostgreSQL: login, recarga, pedido, cola de la barra y logout.

**Qué corregí**
1. **Falla 31.** En producción ya no salen sugerencias de enums ni de campos de input en los errores de variables. Antes salía *Did you mean "PENDIENTE"?*.
2. **Errores internos.** Un error de la base ya no muestra SQL ni el stack. Ahora responde `Error interno del servidor.`
3. **CSRF.** Ninguna pantalla mandaba el token, así que la barista logueada recibía 403 en la barra. Ahora sí lo manda, y el rechazo sale en formato GraphQL.
4. **Cliente `public/js/graphql.js`.** Tiene `consultar(operacion, variables)`, y el panel ya hace login, logout y yo por GraphQL.

En GUIA-REVISION.md te explico cada cambio como en clase, te dejo preguntas para la defensa y te digo cómo aplicarlo en Windows. Lo más simple es el `.bundle`, con un solo `git fetch`. No subí nada al repo del grupo: lo aplicás vos y abrís el PR.

**Lo más importante que te queda:** el esquema inicial no coincide con el de la consigna. Le faltan el tipo `Mesa` y `ItemPedido.producto`, y sin eso no se puede escribir el test de N+1. No lo cambié porque rompe los módulos de Lucía y Franco, así que conviene decidirlo con el grupo hoy. En la guía también anoté lo que encontré en las partes de tus compañeros. Lo más grave: la query `resenas` falla contra la base real, y las fallas 27 y 28 de Lucía no están conectadas a Apollo.

### Mateo — 17/12 20:38 (pedido reenviado desde el chat del proyecto, resumido)

```text
Mateo quiere ver qué falta para cumplir toda la consigna. Te reenvía el enunciado del TP.
```

### Claude — 17/12 20:39

Ya revisé todo el TP contra la consigna (el PDF que mandaste es el mismo de antes). Te dejo el detalle punto por punto en FALTANTES-CONSIGNA.md.

La respuesta corta: **falta bastante, pero llega para el 21 si lo hacemos en orden.** Lo que más puntos cuesta:
1. **Esquema y N+1.** No existen el tipo `Mesa` ni `ItemPedido.producto`, así que tampoco el test que cuenta consultas SQL, que la consigna pide explícitamente.
2. **Fallas 26 a 29.** Las funciones de profundidad, costo y alias existen pero no están conectadas a Apollo, y faltan sus tests.
3. **REST.** Las rutas REST siguen montadas y `test:seguridad` sigue probando REST.
4. **Pruebas y documentación.** Faltan los E2E con Playwright, el README nuevo y `REST-VS-GRAPHQL.md`.
5. **Reseñas.** La query `resenas` falla contra la base real.

Lo que ya está bien: el endpoint, el catálogo, los pedidos y sus estados, la administración, las fallas 25, 31 y 32, el cliente `graphql.js` y la bitácora de IA.

En la guía te propongo 7 pasos ordenados. ¿Por cuál arrancamos?

### Mateo — 17/12 20:40 (pedido reenviado desde el chat del proyecto, resumido)

```text
Antes de tocar nada de sus compañeros, Mateo quiere que confirmes con pruebas reales que cada faltante de verdad no funciona. Hasta entonces, no cambies código.
```

### Claude — 17/12 20:42

Lo comprobé con pruebas reales: levanté `dev` **tal como está en el repo**, contra una base PostgreSQL real, y no toqué código de nadie. El detalle con cada respuesta está en VERIFICACION-CON-PRUEBAS.md.

**Esto está roto de verdad, no es tocar por tocar:**
1. **Reseñas y administración (Franco):** `resenas`, `crearResena`, `reportePorOrigen`, `usuarios` y `cambiarRol` dan error interno con la base real, porque el SQL usa columnas que no existen. Sus tests pasan porque simulan la base.
2. **Cola de la barra (Lucía):** `pedidos` devuelve `items: []` aunque la base tiene los ítems, así que la barista no ve qué preparar.
3. **`crearPedido` (Lucía):** acepta la mesa "999", que no existe, y si falta el nombre del cliente responde en inglés.
4. **Las rutas REST que siguen activas:** sin iniciar sesión, pude **cancelar un pedido** con `PATCH /api/pedidos/4/estado` y ver los pedidos de todos los clientes.
5. **Fallas 26 y 28:** una consulta con 300 alias se ejecutó entera, sin ningún límite.

**Esto funciona, pero no cumple la consigna:** falta el tipo `Mesa` y `ItemPedido.producto`, `probarConexion` no recibe `host`, `reportePorOrigen` cuenta reseñas y no ventas, y el panel sigue usando REST.

**Esto está bien y lo confirmé:** el precio de $7.360, los filtros del catálogo, el login, y las fallas 25, 29 y 32.

Te recomiendo pasarle hoy el punto 1 a Franco y el 2 y el 3 a Lucía. El 4 es compartido: alcanza con sacar las rutas REST, que es lo que pide la consigna. La tarjeta de arriba sigue abierta para cuando quieras arrancar.

### Mateo — 17/12 21:11 (pedido reenviado desde el chat del proyecto, resumido)

```text
Mateo aprueba corregir lo que verificaste que está roto, ajustándose siempre a la consigna.
```

### Claude — 17/12 21:41

Ya terminé de corregir todo lo que estaba roto, sin salirme de la consigna. Son 32 commits en el orden spec → test rojo → verde, y quedaron así:

- **169 tests en verde**, sin necesitar Docker.
- `test:seguridad` prueba las fallas 1 a 32 contra `/graphql`.
- `check:security` da 37/37.

Además lo recorrí entero en Chrome: pedido, cola de la barra, panel y reseñas, sin ningún error.

Los cambios principales: las rutas REST ya no existen (solo quedan salud e imágenes), las fallas 26 a 30 están conectadas y documentadas, y el panel funciona entero por GraphQL. De paso encontré un bug que venía del TP4: cada reinicio devolvía a todos los usuarios su contraseña inicial. También quedó corregido.

En CORRECCIONES-18-12.md te explico cada paso, cómo aplicarlo, qué avisarle a cada compañero y qué falta para la entrega. Ojo: hay que correr `docker compose down -v` una vez.

### Mateo — 17/12 21:48

```text
pero si hago eso, va a salir que lo hice yo?
```

### Claude — 17/12 21:48

Sí. Los commits figuran como tuyos, pero también dicen que los hizo un agente.

- **Autor:** `BarreraMateo`, con el mail que ya usabas en el repo. Si ese mail está vinculado a tu cuenta de GitHub, los va a contar en tu perfil y en "la participación de cada integrante".
- **Coautor:** cada commit termina con `Co-Authored-By: Claude Opus 5.5`, y GitHub lo muestra como coautor. Eso no te juega en contra: **la consigna lo exige**. Es el entregable "Commits con el trailer del agente", y sin agentes la nota máxima es 7.

**Dos cosas para hacerlo bien:**
1. **Que lo entiendas.** En la defensa y en el video te van a preguntar por qué está hecho así. Para eso están `CORRECCIONES-18-12.md` y las entradas de `USO-DE-IA.md`. Completá ahí "Lo que revisamos nosotros" con tu propia opinión.
2. **Que el grupo lo sepa.** Varios commits tocan los módulos de Franco, Lucía y Joaquín. En el PR decí claramente qué cambió en cada módulo y por qué, para que ninguno se sorprenda.

### Mateo — 17/12 21:49

```text
si quiero hacerlo yo. Si queres los tests o lo que falte hacer lo hacemos asi como dijiste
```

### Claude — 17/12 21:49

Dale, me parece bien, y así lo vas a entender mejor para la defensa. Una aclaración antes de arrancar:

- **No voy a sacarles el `Co-Authored-By` a mis commits.** Ese código lo escribí yo, y presentarlo como tuyo sería justamente lo que la consigna pide declarar.
- **Si lo escribís vos, es tuyo de verdad.** Yo te explico qué cambiar y por qué, vos lo escribís, corrés los tests y hacés el commit. Ese commit va sin trailer. En `USO-DE-IA.md` alcanza con anotar que usaste el agente como guía.
- **Un dato para que decidas:** la rúbrica de agentes (30 puntos de SDD y 30 de TDD) se evalúa con commits del agente. Si todo queda sin trailer, la nota máxima del TP es 7.

Arrancamos por lo primero que te mandé: **tu parte, la falla 31 y los errores seguros.** Vamos en el orden que pide la consigna: spec, test en rojo, código en verde. [...]

### Claude — 17/12 21:54 (spec de errores seguros, primer borrador para completar)

```markdown
# Proposal — Errores seguros en GraphQL (falla 31)

## Why
<Qué viste que estaba mal. Pista: dos problemas.
 1) Qué devuelve la API en producción si una variable trae un enum mal escrito.
 2) Qué le llega al cliente si falla una consulta a la base.>

## What Changes
<Qué va a hacer formatError con cada caso. Qué mensaje recibe el cliente
 cuando el error es interno. Qué pasa con el stacktrace.>

## Criterios de aceptación
- CA-20: Dado <entorno>, cuando <qué manda el cliente>, entonces <qué NO tiene que aparecer en la respuesta>.
- CA-21: Dado <...>, cuando <falla la base>, entonces <qué mensaje y qué extensions.code>.
- CA-22: Dado NODE_ENV=development, cuando <...>, entonces <¿se siguen viendo las sugerencias? decidilo vos y justificalo>.
```

**Pregunta de profe antes de que escribas:** ¿por qué está bien mostrar *Did you mean...?* en desarrollo y no en producción? Respondelo en una línea dentro del Why.

### Mateo — 17/12 21:55

```text
pasame todo completo
```

### Claude — 17/12 21:55 (spec final, commiteada como adbeb7a con el trailer del agente)

```markdown
# Proposal — Errores seguros en GraphQL (falla 31)

## Why
En producción, los errores de variables siguen sugiriendo valores ocultos del esquema
(por ejemplo, `estado: "PENDIENT"` responde *Did you mean "PENDIENTE"?*). Además, si falla
una consulta a la base, el cliente recibe el SQL del error.
En desarrollo, las sugerencias ayudan a programar. En producción le muestran a un atacante
nombres de campos, enums y operaciones que no debería conocer.

## What Changes
- `formatError` (`src/graphql/seguridad.ts`) recorta toda sugerencia "Did you mean" en producción.
- Los errores de variables responden "Las variables de la consulta no son válidas.".
- Un error interno responde "Error interno del servidor." con `INTERNAL_SERVER_ERROR`,
  y el detalle se registra solo en el log del servidor.
- Nunca se devuelve el stacktrace (`includeStacktraceInErrorResponses: false`).

## Criterios de aceptación
- CA-20: Dado NODE_ENV=production, cuando una variable trae un enum mal escrito,
  entonces el mensaje no contiene "Did you mean".
- CA-21: Dado cualquier entorno, cuando falla la base de datos, entonces la respuesta
  es "Error interno del servidor." con `INTERNAL_SERVER_ERROR`, sin SQL ni stacktrace.
- CA-22: Dado NODE_ENV=development, cuando hay un error de validación, entonces la
  sugerencia se mantiene, para ayudar a programar.
```

---

## Segunda parte: verificación final contra la consigna y specs faltantes (18/12)

### Mateo — 18/12 19:35 (pedido reenviado desde el chat del proyecto, resumido)

```text
ahora quedo asi el tp, verificar
[adjunto: zip del repo en dev]
```

### Claude — 18/12 19:39

**Verifiqué el zip: todo lo que se puede ejecutar está en verde, pero quedan 3 huecos en las specs y algunos entregables del grupo.** El zip está en `dev`, con el PR #21 (resolvers) ya mergeado.

**Lo que corrí, todo en verde:** `tsc` sin errores; `npm test`: 266/266; `test:seguridad`: 78/78; `check:security`: 37/37 críticos; E2E: 2/2.

[...]

3. **Hay 3 cosas sin spec**, y la consigna pide una por funcionalidad y por falla: la **falla 25** (introspección), la **falla 32** (tamaño del body) y la **funcionalidad 2** (filtros del catálogo). Ya tienen tests. Se pueden agregar las specs ahora, aclarando en `USO-DE-IA.md` que se escribieron después del código.
4. **`Producto.variedad` es un texto**, pero en el esquema de referencia es `Variedad { nombre, descripcion }`. Los nombres pueden cambiar, la información no. Las descripciones ya existen en `NOTAS_ORIGEN`, así que es un cambio chico (spec → rojo → verde).
5. **Detalles menores:** los criterios están escritos como GIVEN/WHEN/THEN en vez de Dado/Cuando/Entonces, y `openspec/specs/` está vacía porque no se archivó ningún cambio.

### Mateo — 18/12 20:09

```text
haceme eso que me dijiste y pasame lo que  faltaria y se lo doy a franco que lo haga
```

### Claude — 18/12 20:15

**Listo: te armé las dos cosas que faltaban y la lista para Franco.** En mi copia pasan 281/281 tests y 2/2 E2E, `tsc` no da errores y `check:security` da 37/37.

- **`BarreraMateo-specs-faltantes`:** specs de la falla 25, la falla 32 y los filtros del catálogo (CA-100 a CA-103), con 11 tests nuevos o renombrados. Como el código ya existía, no hay rojo, y cada `proposal.md` lo dice. Para comprobar que los tests detectan algo, saqué el filtro por tipo y fallaron 2.
- **`BarreraMateo-variedad`:** el tipo `Variedad { nombre, descripcion }`, que llega como `Producto.origen` y toma las descripciones de `NOTAS_ORIGEN`. Va con spec, rojo (4 fallan por `Cannot query field "origen"`) y verde. Dejé `variedad: String` tal cual para no romper el panel ni los tests de los demás; el `design.md` explica por qué.

---

### Qué hay que mirar de esta sesión para USO-DE-IA.md

- **Error del agente detectado por verificación:** la corrección anterior de la falla 31 pasaba su test pero estaba incompleta (solo cubría campos inexistentes, no variables).
- **Tests engañosos:** los tests de reseñas y administración pasaban porque simulaban `db.query`; la verificación contra PostgreSQL real mostró que el SQL estaba roto.
- **Specs escritas después del código** (CA-100 a CA-103): se declaró en cada `proposal.md`.
