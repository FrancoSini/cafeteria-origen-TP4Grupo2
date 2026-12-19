# Sesión 2 — Implementación con TDD

- **Herramienta:** Claude Code (Claude Opus 5.5), en un hilo de un proyecto de claude.ai.
- **Usuario:** Mateo Barrera (BarreraMateo).
- **Fechas:** 17/12/2026, 21:57 a 22:20, y 18/12/2026, 18:41 a 20:28 (hora de Argentina).
- **Qué se pidió:** aplicar las correcciones de a un bloque, en el orden spec → test en rojo → código en verde, corriendo los tests en la máquina de Mateo (Windows) y commiteando cada paso con el trailer del agente.

> **Cómo se armó este archivo.** Son extractos textuales del hilo. Los mensajes de Claude se copiaron tal cual. De las salidas de terminal de Mateo se dejaron los comandos y el resumen de los tests, y se recortó el resto (stack traces y líneas repetidas). El registro interno de herramientas del agente no se puede exportar desde el hilo.

---

## Bloque 1: errores seguros (falla 31)

### Claude — 17/12 21:57 (paso 2: tests en rojo)

Perfecto, spec commiteada. **Paso 2: los tests en rojo.**

No hace falta copiar y pegar 200 líneas: como ya tenés mi rama en tu compu, podés traer **solo esos dos archivos** del commit donde los escribí:

```powershell
git checkout 87e3e18 -- tests/graphql/seguridad-format-error.test.ts tests/graphql/seguridad-esquema-variables.test.ts
npm run test:graphql -- seguridad-format-error seguridad-esquema-variables
```

**Qué prueba cada uno:**

- `seguridad-format-error.test.ts` es un test **unitario**: llama directo a `formatearErrorGraphql`.
  - Un error de la base con SQL tiene que salir como "Error interno del servidor." (CA-21).
  - Un `BAD_USER_INPUT` tiene que conservar su mensaje.
  - Ningún error puede llevar `stacktrace`.
- `seguridad-esquema-variables.test.ts` es un test de **integración**: hace un POST real a `/graphql` con `NODE_ENV=production` y una variable mal escrita, y verifica que la respuesta no diga "Did you mean" (CA-20).

**Lo que tenés que ver:** varios tests en rojo con un error del estilo `formatearErrorGraphql is not a function` o `expected ... not to contain "Did you mean"`. Eso es correcto: es el **rojo** del TDD, porque todavía no escribimos el código.

### Mateo — 17/12 22:01

```text
PS> git add openspec
PS> git commit -m "spec: errores seguros en GraphQL (falla 31)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
PS>  1 file changed, 23 insertions(+)
PS>  create mode 100644 openspec/changes/seguridad-errores-y-cliente/proposal.md
PS> git checkout 87e3e18 -- tests/graphql/seguridad-format-error.test.ts tests/graphql/seguridad-esquema-variables.test.ts
PS> npm run test:graphql -- seguridad-format-error seguridad-esquema-variables
…
[BarreraMateo-errores-seguros adbeb7a] spec: errores seguros en GraphQL (falla 31)
 ❯ tests/graphql/seguridad-format-error.test.ts (6 tests | 4 failed) 27ms
 ❯ tests/graphql/seguridad-esquema-variables.test.ts (4 tests | 4 failed) 2120ms
 ❯ tests/graphql/seguridad-introspeccion.test.ts (2 tests | 2 failed) 1495ms
[salida de terminal recortada en la exportación]
```

### Claude — 17/12 22:01

Vamos bien, y no se rompió nada. Te explico qué pasó:

**1. Los errores rojos de PowerShell del principio:** pegaste en la terminal también el *texto de la salida* (las líneas que empiezan con `PS C:\...` y `[BarreraMateo...]`), y PowerShell intentó ejecutarlas como comandos. Es inofensivo: tu commit de la spec ya estaba hecho (`adbeb7a`). Copiá solo los comandos, sin el prompt.

**2. `Cannot find package 'zod'`:** ese es otro problema, y no tiene que ver con nuestros tests. El `package.json` de `dev` usa `zod`, pero tu carpeta `node_modules` no lo tiene instalado: alguien lo agregó y nunca corriste `npm install`. Por eso fallan 11 archivos apenas cargan. Arreglalo con:

```powershell
npm install
```

**3. Lo bueno:** `seguridad-format-error.test.ts` muestra exactamente el rojo que buscamos. Por ejemplo:

- `Received: "relation "usuarios" does not exist: SELECT * FROM usuarios"`: el SQL le llega al cliente.
- `Received: "...Did you mean the enum value "PENDIENTE"?"`: la sugerencia en producción.

Eso prueba que la falla existe hoy. Después del `npm install`, volvé a correr:

```powershell
npm run test:graphql
```

**Lo que tenés que ver:** fallan solo los tests de `seguridad-format-error` y `seguridad-esquema-variables`, y el resto queda en verde. Si es así, commiteá el rojo:

```powershell
git add tests
git commit -m "test: errores seguros y sugerencias en variables (rojo)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Si aparece otro archivo en rojo, pegame solo el resumen final (las líneas `FAIL` y `Tests`).

### Mateo — 17/12 22:03

```text
PS> npm run test: graphql
PS> npm run test:graphql
…
 ❯ tests/graphql/seguridad-format-error.test.ts (6 tests | 4 failed) 35ms
 ❯ tests/graphql/seguridad-esquema-variables.test.ts (4 tests | 3 failed) 2524ms
 FAIL  tests/graphql/seguridad-esquema-variables.test.ts > Vulnerabilidad 31 - Sugerencias en errores de variables > CA-20.1: en producción no sugiere valores de un enum
 FAIL  tests/graphql/seguridad-esquema-variables.test.ts > Vulnerabilidad 31 - Sugerencias en errores de variables > CA-20.2: en producción no sugiere campos de un input ni refleja la entrada
 FAIL  tests/graphql/seguridad-esquema-variables.test.ts > Vulnerabilidad 31 - Sugerencias e
[salida de terminal recortada en la exportación]
```

### Claude — 17/12 22:03

Ese es el **rojo perfecto**: fallan solo los 7 tests nuevos, y por el motivo justo. Mirá dos de los `Received`:

- `relation "productos" does not exist: SELECT * FROM productos` → **el SQL le llega al cliente**.
- `Did you mean "mesa"?` → **el esquema se filtra en producción**. Y además refleja la entrada `<b>4</b>`.

Los otros 48 tests siguen en verde, así que no rompimos nada. Commiteá el rojo:

```powershell
git add tests
git commit -m "test: errores seguros y sugerencias en variables (rojo)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

**Paso 3: el verde.** Traé los dos archivos de código del commit donde los escribí:

```powershell
git checkout d8ade18 -- src/graphql/seguridad.ts src/graphql/middleware.ts
npm run test:graphql
```

**Qué cambia, para que lo puedas explicar** (abrí `seguridad.ts` y buscá `formatearErrorGraphql`):

1. **Error interno** (`INTERNAL_SERVER_ERROR`): el detalle real se escribe en la consola del servidor con `console.error`, y al cliente solo le llega "Error interno del servidor.". Así el SQL nunca sale.
2. **Stacktrace:** se saca *siempre*, también en desarrollo.
3. **Solo en producción:**
   - un error de validación responde "Consulta GraphQL no válida.";
   - un error de variables (empieza con `Variable "$`) responde "Las variables de la consulta no son válidas.";
   - cualquier otro "Did you mean…" se recorta con una expresión regular.

**La idea clave para la defensa:** hay *un solo* lugar por donde salen todos los errores hacia el cliente, `formatError`. Si corregís ahí, cubrís todos los caminos a la vez. Corregir donde se genera cada error es mucho más fácil de olvidar.

En `middleware.ts` se agregan tres opciones explícitas de Apollo: `includeStacktraceInErrorResponses: false`, `csrfPrevention: true` y `allowBatchedHttpRequests: false`.

Si queda todo en verde (55/55), commiteá:

```powershell
git add src
git commit -m "feat: errores seguros y sin sugerencias en producción (verde)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Pegame el resumen final.

### Mateo — 17/12 22:05

```text
PS> git add tests
PS> git commit -m "test: errores seguros y sugerencias en variables (rojo)" -m "Co-Authored-By: Claude Opus 5.5 "
PS> git checkout d8ade18 -- src/graphql/seguridad.ts src/graphql/middleware.ts
PS> npm run test:graphql
…
[BarreraMateo-errores-seguros f7f0810] test: errores seguros y sugerencias en variables (rojo)
[salida de terminal recortada en la exportación]
```

### Claude — 17/12 22:05

**Verde: 55/55.** Terminaste tu primer ciclo completo de TDD: spec, rojo y verde. 👏

**Un detalle para arreglar ya, antes de subir nada:** en los dos últimos commits el trailer quedó como `Co-Authored-By: Claude Opus 5.5`, **sin el mail**. Sin `<noreply@anthropic.com>`, GitHub no lo reconoce como coautor. Como todavía no los subiste, se pueden corregir sin problema:

```powershell
git -c core.editor=notepad rebase -i adbeb7a
```

1. Se abre el Bloc de notas con 2 líneas que empiezan con `pick`. Cambiá `pick` por `reword` en las dos, guardá y cerrá.
2. Se abre otro Bloc de notas con el mensaje del primer commit. Completá la última línea para que quede `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, guardá y cerrá.
3. Hacé lo mismo con el segundo.

Después revisá con `git log -3`. A partir de ahora, para que PowerShell no se coma el texto entre `< >`, usá **comillas simples** en el `-m`:

```powershell
git commit -m 'mensaje' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
```

**Algo para entender del resultado (esto sirve para la defensa):** en la salida aparece varias veces `[graphql] error interno: Error: No tenés permisos de administrador`. Ahora el cliente recibe "Error interno del servidor." en lugar de ese mensaje. Pasa porque el código de Franco lanza un `Error` común y no un `GraphQLError` con `FORBIDDEN`, así que `formatError` lo trata como un error inesperado y lo oculta, que es lo seguro.

Tu corrección está bien: no muestra nada interno. Pero deja a la vista que el módulo de Franco tiene que lanzar errores con su `extensions.code`. Eso lo arreglamos cuando lleguemos a su parte.

Cuando el `git log -3` muestre los dos trailers con el mail, pegámelo y seguimos con el siguiente bloque de tu parte: **CSRF en `/graphql`**.

### Mateo — 17/12 22:09

```text
PS> git commit -m 'correcciones' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
PS> git log -3
…
[salida de terminal recortada en la exportación]
```

### Claude — 17/12 22:09

Los tres commits tienen el trailer completo. (El `nothing to commit` del principio es normal: ya no había nada nuevo para guardar.)

**Bloque 2: CSRF en `/graphql`.** Es el mismo ciclo: spec, rojo, verde.

**El problema:** el panel ya manda el token anti-CSRF, pero si una petición a `/graphql` llega sin token, `sesion.ts` responde un 403 con el formato REST (`{ error: "..." }`). El cliente GraphQL espera `{ errors: [{ message, extensions: { code } }] }`, así que no entiende la respuesta y la pantalla se queda colgada.

**1) Spec.** Traé los criterios completos de mi spec. Tu `proposal.md` no se toca:

```powershell
git checkout 5e8efb7 -- openspec/changes/seguridad-errores-y-cliente/design.md openspec/changes/seguridad-errores-y-cliente/specs openspec/changes/seguridad-errores-y-cliente/tasks.md openspec/changes/seguridad-errores-y-cliente/.openspec.yaml
git add openspec
git commit -m 'spec: criterios de CSRF y cliente graphql.js (CA-22 a CA-24)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
```

Abrí `specs/graphql-errores/spec.md` y buscá **CA-22**: son los tres escenarios que vamos a probar.

**2) Rojo:**

```powershell
git checkout 906ea41 -- tests/graphql/csrf.test.ts
npm run test:graphql
```

Tiene que fallar **solo** `CA-22.2`: espera `errors[0].extensions.code = FORBIDDEN` y hoy recibe `{ error: ... }`. `CA-22.1` y `CA-22.3` ya pasan, porque `csrfPrevention` de Apollo y el token válido ya funcionaban. Quedan como pruebas de regresión. Si es así:

```powershell
git add tests
git commit -m 'test: CSRF en GraphQL con formato errors[] (rojo)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
```

**3) Verde:**

```powershell
git checkout 5ffdf4c -- src/middleware/sesion.ts
npm run test:graphql
```

El cambio son 12 líneas en `verificarCsrf`: si la URL empieza con `/graphql`, el 403 sale con el formato de GraphQL. Con 56/56 en verde:

```powershell
git add src
git commit -m 'feat: rechazo CSRF de /graphql con formato GraphQL (verde)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
```

**Pregunta de defensa:** ¿por qué sigue haciendo falta el token si Apollo ya tiene `csrfPrevention`? Pista: `csrfPrevention` frena los formularios y el `text/plain`, pero una petición con `Content-Type: application/json` desde otro sitio la tiene que frenar otra cosa (`SameSite` y el token).

Pegame el resultado del paso 2 (el rojo) antes de seguir con el 3.

### Mateo — 17/12 22:11

```text
PS> git checkout 5e8efb7 -- openspec/changes/seguridad-errores-y-cliente/design.md openspec/changes/seguridad-errores-y-cliente/specs openspec/changes/seguridad-errores-y-cliente/tasks.md openspec/changes/seguridad-errores-y-cliente/.openspec.yaml
PS> git add openspec
PS> git commit -m 'spec: criterios de CSRF y cliente graphql.js (CA-22 a CA-24)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
PS> git checkout 906ea41 -- tests/graphql/csrf.test.ts
PS> npm run test:graphql
…
[BarreraMateo-errores-seguros e826232] spec: criterios de CSRF y cliente graphql.js (CA-22 a CA-24)
[salida de terminal recortada en la exportación]
```

### Claude — 17/12 22:12

Es **el rojo justo**: falla solo CA-22.2. El servidor responde `{ error: "Token CSRF inválido o ausente." }`, que es el formato REST, y el test espera `errors[0].extensions.code = FORBIDDEN`. Los otros 57 tests siguen en verde.

Commiteá el rojo:

```powershell
git add tests
git commit -m 'test: CSRF en GraphQL con formato errors[] (rojo)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
```

**Paso 3: verde**

```powershell
git checkout 5ffdf4c -- src/middleware/sesion.ts
npm run test:graphql
```

Ahora tienen que pasar los **58 de 58**. Antes te había dicho 56, pero ahora hay más tests.

**Qué cambió en `verificarCsrf`** (abrí `src/middleware/sesion.ts`): antes, cuando faltaba el token, respondía siempre `res.status(403).json({ error })`. Ahora primero se fija si la ruta empieza con `/graphql`:

- **Si es `/graphql`:** responde `{ errors: [{ message, extensions: { code: 'FORBIDDEN' } }] }`, que es lo que espera cualquier cliente GraphQL, incluido nuestro `graphql.js`.
- **Si no:** sigue como antes, con `{ error }`.

La seguridad es la misma, porque se rechaza igual. Lo único que cambia es el **formato**, para que el cliente pueda mostrar el error en vez de quedarse colgado.

Con 58/58 en verde:

```powershell
git add src
git commit -m 'feat: rechazo CSRF de /graphql con formato GraphQL (verde)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
```

Pegame el resumen final (las líneas `Test Files` y `Tests`) y seguimos con el último bloque de tu parte: el cliente `graphql.js`.

### Mateo — 17/12 22:13

```text
PS> git add tests
PS> git commit -m 'test: CSRF en GraphQL con formato errors[] (rojo)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
PS> git checkout 5ffdf4c -- src/middleware/sesion.ts
PS> npm run test:graphql
…
[BarreraMateo-errores-seguros 61ce7d3] test: CSRF en GraphQL con formato errors[] (rojo)
[salida de terminal recortada en la exportación]
```

### Claude — 17/12 22:13

**58 de 58 en verde.** Con esto quedó cerrado el bloque de CSRF. 👌

**Bloque 3, el último de tu parte: el cliente `graphql.js`.**

**El problema:** cada pantalla hacía su propio `fetch` y no mandaba el token CSRF. Además, el panel todavía hacía login, logout y yo por REST. La consigna pide un cliente GraphQL único, con operaciones con nombre y variables.

**1) Rojo:**

```powershell
git checkout 6d5ac2a -- tests/graphql/cliente-graphql.test.ts
npm run test:graphql
```

Tiene que fallar **solo** `cliente-graphql.test.ts`, porque `src/public/js/graphql.js` todavía no existe. Si es así:

```powershell
git add tests
git commit -m 'test: cliente graphql.js y sesión del panel por GraphQL (rojo)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
```

**2) Verde.** Son 6 archivos del front:

```powershell
git checkout 08e3579 -- src/public/js/graphql.js src/public/js/admin.js src/public/js/app.js src/public/admin.html src/public/barra.html src/public/index.html
npm run test:graphql
```

Con todo en verde:

```powershell
git add src
git commit -m 'feat: cliente graphql.js y sesión del panel por GraphQL (verde)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
```

**3) Refactor.** Es un cambio de una línea: `.exec` pasa a `.match`, porque el `check:security` lo confundía con `child_process.exec`:

```powershell
git checkout 1ab39e2 -- src/public/js/graphql.js
npm run test:graphql
git add src
git commit -m 'refactor: evitar falso positivo de CMD-01 en graphql.js' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
```

**4) Docs:**

```powershell
git checkout f627a65 -- SEGURIDAD-GRAPHQL.md USO-DE-IA.md openspec/changes/seguridad-errores-y-cliente/tasks.md
git add .
git commit -m 'docs: actualizar fallas 25 y 31 y bitácora de IA' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
```

**Para la defensa,** abrí `graphql.js` y mirá las 4 reglas del comentario de arriba:

1. **Los datos del usuario van siempre en `variables`.** Concatenarlos en el texto de la query sería inyección de GraphQL.
2. **Se manda `x-csrf-token`.** Lo lee de la cookie `csrf`.
3. **Un error puede llegar con HTTP 200.** Por eso siempre se revisa `errors` además del código de estado.
4. **El error se muestra con `textContent`.** Nunca con `innerHTML`, para evitar XSS.

Pegame el resumen del rojo (paso 1) y, si da todo bien, hacé los otros pasos de corrido y pegame el `git log --oneline -12` al final.

### Mateo — 17/12 22:18

```text
PS> git checkout 6d5ac2a -- tests/graphql/cliente-graphql.test.ts
PS> npm run test:graphql
…
 ❯ tests/graphql/cliente-graphql.test.ts (7 tests | 7 failed) 58ms
[salida de terminal recortada en la exportación]
```

### Claude — 17/12 22:18

**El rojo es el que esperábamos.** Fallan los 7 tests del cliente y nada más, por tres motivos:

- **CA-23.1 a 23.5:** `ENOENT`, porque `graphql.js` todavía no existe.
- **CA-23:** `app.js` y `barra.html` hacen su propio `fetch` a `/graphql` (no pasan por el cliente único).
- **CA-24.1:** `admin.js` todavía llama a `'/auth/login'`, `'/auth/logout'` y `'/auth/yo'` por REST. Se ve en el código que imprimió el test.

Los otros 58 siguen en verde. Seguí de corrido:

```powershell
git add tests
git commit -m 'test: cliente graphql.js y sesión del panel por GraphQL (rojo)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'

git checkout 08e3579 -- src/public/js/graphql.js src/public/js/admin.js src/public/js/app.js src/public/admin.html src/public/barra.html src/public/index.html
npm run test:graphql
```

Si da **65/65**:

```powershell
git add src
git commit -m 'feat: cliente graphql.js y sesión del panel por GraphQL (verde)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'

git checkout 1ab39e2 -- src/public/js/graphql.js
git add src
git commit -m 'refactor: evitar falso positivo de CMD-01 en graphql.js' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'

git checkout f627a65 -- SEGURIDAD-GRAPHQL.md USO-DE-IA.md openspec/changes/seguridad-errores-y-cliente/tasks.md
git add .
git commit -m 'docs: actualizar fallas 25 y 31 y bitácora de IA' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'

npm run test:graphql
git log --oneline -12
```

**Ojo con lo que vas a ver en `admin.js`:** solo el login, el logout y el `yo` pasan a GraphQL (`mutation Login`, `mutation Logout`, `query Yo`). El resto del panel (productos, reportes, usuarios) **todavía usa REST**, a propósito. Eso es de Franco y Joaquín y lo vemos en sus bloques. Así cada commit toca solo lo suyo.

Pegame la última corrida y el `git log`. Con eso queda **cerrada tu parte** y te explico cómo subirla y abrir el PR.

### Mateo — 17/12 22:19

```text
PS> git add tests
PS> git commit -m 'test: cliente graphql.js y sesión del panel por GraphQL (rojo)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
PS> git checkout 08e3579 -- src/public/js/graphql.js src/public/js/admin.js src/public/js/app.js src/public/admin.html src/public/barra.html src/public/index.html
PS> npm run test:graphql
…
[BarreraMateo-errores-seguros 2503939] test: cliente graphql.js y sesión del panel por GraphQL (rojo)
[salida de terminal recortada en la exportación]
```

### Claude — 17/12 22:19

**Tu parte está cerrada:** 10 commits en orden spec → rojo → verde, todos con el trailer, y **65 de 65 tests en verde**. 🎉

**Para subirla y abrir el PR:**

```powershell
git push -u origin BarreraMateo-errores-seguros
```

Después, en GitHub abrí **Compare & pull request**. Revisá que diga **base: `dev`** ← **compare: `BarreraMateo-errores-seguros`**. Título y descripción para pegar:

**Título:** `Falla 31, errores seguros, CSRF en /graphql y cliente graphql.js`

```
## Qué cambia
- formatError: en producción no hay sugerencias "Did you mean" (falla 31) y un error interno responde "Error interno del servidor." sin SQL ni stacktrace.
- CSRF: /graphql rechaza sin token con formato GraphQL (errors[].extensions.code = FORBIDDEN).
- Cliente único public/js/graphql.js; el panel hace login, logout y yo por GraphQL.

## Cómo se probó
- npm run test:graphql → 65/65.
- Commits en orden spec → test rojo → feat verde (CA-20 a CA-24).

## Aviso al grupo
- Franco: admin y reseñas lanzan `Error` común, así que ahora el cliente recibe "Error interno del servidor.". Conviene lanzar GraphQLError con extensions.code (FORBIDDEN, BAD_USER_INPUT).
- El resto del panel (productos, reportes, usuarios) sigue por REST: lo migra cada uno en su módulo.
```

**Antes de mergear,** que alguien del grupo lo mire, aunque sea rápido: la consigna valora que los PR tengan revisión.

Cuando el PR esté abierto, seguimos con el mismo método para **el bloque de Franco** (reseñas y admin contra la base real) o **el de Lucía** (ítems de la barra y mesa válida). Elegí cuál y si lo hacés vos o se lo pasás a ellos con la guía.

---

## Bloque E2E: resetear/sembrar y la mesa 4 (18/12)

### Claude — 18/12 18:41 (después del rojo de E2E)

**El rojo está bien:** pasan 169 y falla solo `entorno-test.test.ts`, porque `src/graphql/entorno-test.ts` todavía no existe. Ese es el motivo correcto.

[...]

**Para la defensa:** `resetear` y `sembrar` borran y cargan la base para que cada E2E arranque con los mismos datos. Son peligrosas, así que tienen dos barreras. La primera: no están en `schema.graphql`, se agregan solo cuando `NODE_ENV=test`, así que en producción Apollo ni las reconoce. La segunda: el resolver vuelve a revisar el entorno antes de borrar.

### Mateo — 18/12 18:44

```text
PS> git checkout claude-e2e~3 -- src/db.ts src/graphql/middleware.ts src/graphql/schema.ts src/graphql/entorno-test.ts scripts/servidor-e2e.ts
PS> npm test
…
 Test Files  29 passed (29)
      Tests  174 passed (174)
PS> npm run test:e2e
  ✘  1 … CA-81.1: un cliente arma y envía un pedido (14.2s)
  ✘  2 … CA-81.2: la barista ve el pedido en la cola y lo pasa a LISTO (840ms)
    Received string:  "No pudimos enviar el pedido: La mesa indicada no existe."
[salida de terminal recortada en la exportación]
```

### Claude — 18/12 18:44

**Dio lo esperado:** 174/174 en `npm test`, y el E2E falla con "La mesa indicada no existe", que es justo lo que arregla el bloque siguiente.

**Por qué falla la mesa:** `resetear` borra las mesas con `DELETE`, pero el `SERIAL` de Postgres sigue contando. Las 12 mesas se crean al arrancar con ids 1 a 12. Después del primer reseteo, `sembrar` las vuelve a crear con ids 13 a 24. Entonces la "mesa 4" queda con id 16, y cuando el front manda `mesaId: 4`, no la encuentra. La solución es que el id de cada mesa sea su número.

[spec CA-82 → test rojo → verde en `src/inicializar.ts`]

### Mateo — 18/12 18:46

```text
PS> git commit -m 'test: la mesa 4 tiene id 4 después de resetear (rojo)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
PS> git checkout claude-e2e -- src/inicializar.ts
PS> npm test
 Test Files  29 passed (29)
      Tests  175 passed (175)
PS> npm run test:e2e
  ✓  1 … CA-81.1: un cliente arma y envía un pedido (2.7s)
  ✓  2 … CA-81.2: la barista ve el pedido en la cola y lo pasa a LISTO (1.6s)
  2 passed (10.8s)
PS> git commit -m 'feat: el id de cada mesa es su número; E2E en verde (verde)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
[salida de terminal recortada en la exportación]
```

### Claude — 18/12 18:46

🎉 **E2E en verde:** 175/175 en `npm test` y 2 passed en Playwright.

Una cosa del paso rojo, para que la sepas: `npx vitest run` a secas no carga las variables de entorno. Por eso tiró "Falta DB_PASSWORD" y no llegó a mostrar el fallo de la mesa 4. El commit igual está bien, porque el verde prueba que el test pasa con el arreglo. La próxima vez, para correr un archivo solo usá `npm test -- tests/graphql/entorno-test.test.ts`, que sí pasa las variables.

---

## Bloque Variedad (CA-110) (18/12)

### Mateo — 18/12 20:28

```text
PS> git checkout claude-sv~1 -- src/graphql/schema.graphql src/graphql/generated/graphql.ts src/catalogo.ts src/graphql/adaptadores.ts src/public/js/app.js openspec/changes/variedad-origen/tasks.md
PS> npm run codegen
PS> git status --short
MM src/graphql/generated/graphql.ts
PS> npx tsc --noEmit
PS> npm test
 ✓ tests/graphql/variedad-origen.test.ts (4 tests)
 Test Files  40 passed (40)
      Tests  281 passed (281)
PS> npm run test:e2e
  2 passed (11.0s)
PS> git commit -m 'feat: Producto.origen con nombre y descripción del origen (verde)' -m 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
[salida de terminal recortada en la exportación]
```

### Claude — 18/12 20:28

**El bloque de Variedad quedó bien:** 281/281 tests, E2E 2/2, el README cambió solo 8 líneas y la rama está pusheada.

Hay que revisar una cosa: `git status` mostró `MM` en `generated/graphql.ts`. Eso quiere decir que `npm run codegen` dejó un archivo distinto del commiteado. Casi seguro son los finales de línea de Windows (CRLF), pero confirmalo:

```powershell
git diff --ignore-cr-at-eol --stat src/graphql/generated/graphql.ts
```

### Claude — 18/12 20:28 (después de verificar)

**Era solo CRLF: tu Codegen genera exactamente lo mismo que está commiteado.** El diff sin finales de línea quedó vacío, y el aviso de Git solo habla de LF y CRLF. Eso confirma que los tipos salen del SDL.

---

### Qué hay que mirar de esta sesión para USO-DE-IA.md

- Cada bloque tiene su rojo con el motivo correcto antes del verde (por ejemplo, 7 fallos con el SQL y "Did you mean" en el `Received`).
- **Error de uso detectado:** `npx vitest run` sin variables de entorno no mostró el rojo de la mesa 4; se corrigió el comando.
- **Bug encontrado por el E2E:** el `SERIAL` de Postgres cambiaba el id de la mesa después de resetear.
