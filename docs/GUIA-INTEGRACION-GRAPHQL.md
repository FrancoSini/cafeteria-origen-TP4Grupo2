# Guía de integración GraphQL — Cafetería Origen

**Equipo:** TP4 Grupo 2 · Programación IV · UTN-FRBB  
**Rama de desarrollo de la infraestructura:** `feature/graphql-base`  
**Estado:** base implementada; integración de módulos de negocio pendiente.

## 1. Qué está disponible

La aplicación Express 4 monta Apollo Server 4 en `POST /graphql`, sin reemplazar las rutas REST. Está implementado el contrato inicial de autenticación:

```graphql
enum Rol { ADMIN BARISTA MOZO CLIENTE }
type Usuario { id: ID!, usuario: String!, rol: Rol! }
type Query { yo: Usuario }
type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
}
```

La autenticación usa las sesiones y cookies (`sid`, `csrf`) del TP4. Las operaciones con sesión están sujetas al middleware CSRF existente; el cierre de sesión invalida la sesión y elimina ambas cookies. REST y GraphQL comparten el límite de intentos de login en el proceso Node.js. Cada operación recibe un contexto y una instancia de DataLoader independientes por solicitud. El esquema deshabilita introspección en producción y reduce la exposición de sugerencias de campos en errores de validación.

**No están implementados todavía los resolvers GraphQL de productos, pedidos y reportes**, ni sus políticas de autorización por rol; esas piezas deben acordarse e integrarse entre los integrantes. El DataLoader existe, pero todavía no está enlazado a un resolver de relación de negocio.

## 2. Archivos y responsabilidades

| Ruta | Para qué sirve | Precaución |
|---|---|---|
| `src/graphql/schema.graphql` | SDL: tipos, enums, Query y Mutation | Coordinar campos y nombres antes de editar |
| `src/graphql/schema.ts` | Lee el SDL desde el archivo anterior | Mantener una sola fuente de verdad |
| `src/graphql/resolvers/` | Un archivo por tipo (`usuario`, `producto`, `pedido`, `mesa`, `resena`, `reporte`) unidos en `index.ts` | Un resolver valida, controla el rol y llama a un servicio |
| `src/graphql/contexto.ts` | `req`, `res`, `usuario`, `loaders` por solicitud | No guardar identidad ni loaders globalmente |
| `src/graphql/loaders.ts` | DataLoader: productos, ítems, mesas y pedidos por mesa | No compartir entre solicitudes |
| `src/graphql/autorizacion.ts` | `exigirRol` y `exigirSesion` | No repetir chequeos de rol a mano |
| `src/graphql/validaciones.ts` | Esquemas Zod de los argumentos | Mensajes en español |
| `src/graphql/generated/graphql.ts` | Tipos generados del SDL | No editar a mano |
| `src/graphql/middleware.ts` | Inicio de Apollo y contexto Express | Evitar alterar el orden de seguridad |
| `src/graphql/autenticacion.ts` | Login GraphQL | Reutilizar servicios y limitador existentes |
| `src/graphql/cierre-sesion.ts` | Logout GraphQL | Mantener invalidación y limpieza de cookies |
| `src/graphql/limite-login.ts` | Limitador compartido con REST | No duplicar contadores |
| `codegen.ts` | Configuración GraphQL Code Generator | Mantener ruta de SDL y contexto |
| `tests/graphql/` | Pruebas con Vitest/Supertest | Añadir pruebas por requisito |

## 3. Cómo ampliar el contrato sin romper autenticación

1. Acordar entre el grupo tipos, campos, argumentos, valores nulos y permisos. Actualizar el SDL de `src/graphql/schema.graphql`.
2. Generar de nuevo los tipos:

   ```powershell
   npx graphql-codegen --config codegen.ts
   ```

3. Agregar el resolver en el archivo de su tipo dentro de `src/graphql/resolvers/` (si es un tipo nuevo, crear el archivo y sumarlo en `index.ts`). Mantener el chequeo de tipos:

   ```ts
   import type { ContextoGraphql } from './contexto';
   import type { Resolvers } from './generated/graphql';
   // ...
   export const resolvers = { /* Query, Mutation y relaciones */ }
     satisfies Resolvers<ContextoGraphql>;
   ```

4. Reutilizar los servicios/consultas del TP4, sin crear una segunda lógica de negocio. Comprobar permisos antes de ejecutar operaciones protegidas.
5. Agregar tests que cubran respuesta correcta, datos inexistentes, errores, permisos y protección CSRF según cada operación.

**Cuidado:** la propiedad del SDL `usuario` se corresponde con `username` en la sesión REST; `convertirUsuarioGraphql` ya realiza esa adaptación. Los roles GraphQL se expresan en mayúsculas (`ADMIN`, `BARISTA`, `MOZO`, `CLIENTE`).

## 4. Contexto y DataLoader

El contexto se construye en `crearContexto(req, res)` y ofrece:

```ts
contexto.req;                  // Request de Express
contexto.res;                  // Response de Express
contexto.usuario;              // Usuario de la sesión, o null
contexto.loaders.productoPorId; // DataLoader<number, ProductoConPrecio | null>
```

Para cargar productos desde un resolver de relación, **una vez que el SDL defina esa relación y el tipo generado sea compatible**, usar:

```ts
const producto = await contexto.loaders.productoPorId.load(idProducto);
```

El DataLoader agrupa solicitudes en un acceso parametrizado a PostgreSQL, mantiene la correspondencia por ID aunque la base devuelva filas desordenadas y retorna `null` para IDs inexistentes. Su caché es **por solicitud**, no global. Los permisos de lectura de relaciones sensibles deben verificarse aparte: DataLoader no reemplaza la autorización.

## 5. Autenticación, sesiones y CSRF

- `Query.yo` responde un usuario si la sesión existe y `null` si no hay sesión.
- `Mutation.login` reutiliza el servicio de autenticación y las cookies de sesión del TP4.
- `Mutation.logout` invalida la sesión y envía limpieza de `sid` y `csrf`.
- El limitador de fallos de login es compartido entre REST y GraphQL dentro de una misma instancia Node.js. Si el despliegue usa múltiples instancias, necesitará un almacenamiento compartido para el contador.
- Las mutaciones protegidas necesitan validar identidad, rol y CSRF; no basta con que un cliente envíe un ID de usuario. No agregar resolvers que confíen en un rol enviado en argumentos.
- Mantener el orden del middleware Express: parseo del cuerpo, sesión/CSRF y GraphQL según la integración existente. Verificarlo con tests antes de mover rutas.

## 6. Comandos de validación

Desde la raíz del repositorio en PowerShell:

```powershell
# Generar tipos cuando cambie el SDL
npx graphql-codegen --config codegen.ts

# Validación estática
npm run typecheck

# Tests de GraphQL
node --env-file=.env .\node_modules\vitest\vitest.mjs run tests/graphql

# Pruebas heredadas (en Docker, con base de datos)
docker compose up -d --build app
docker compose exec -T app npm test
docker compose exec -T app npm run test:seguridad

# Checklist estático
npm run check:security

# Revisar cambios antes de commits
git diff --check
git status --short
```

Si Docker indica `Cannot find module 'dataloader'`, reconstruir la imagen y verificar la dependencia con `docker compose exec -T app npm ls dataloader`. No ejecutar `docker compose down -v` para no eliminar datos del volumen PostgreSQL.

## 7. Evidencia de la base (01/12/2026)

- 22/22 pruebas GraphQL aprobadas (última ejecución reportada).
- 28/28 pruebas funcionales REST aprobadas dentro de Docker.
- 29/29 pruebas de seguridad REST aprobadas dentro de Docker.
- `npm run typecheck` y `git diff --check` sin errores.
- Checklist estático: **37/37 controles críticos** detectados, con recomendaciones **CSRF-03, AUTH-13 y CFG-05** todavía pendientes.
- El caso de test CA-16.4 comprueba un límite de cinco fallos combinados entre REST y GraphQL.

Estas pruebas acreditan la infraestructura y regresión ejecutadas; **no equivalen a aprobación integral de los futuros resolvers de negocio**.

## 8. Acuerdos para trabajar en equipo

1. Definir una persona responsable de coordinar cambios en `schema.graphql`, `resolvers/index.ts` y los tipos generados, para evitar conflictos.
2. Cada integrante propone sus nuevas operaciones y sus permisos antes de incorporarlas al contrato compartido.
3. Evitar editar manualmente `generated/graphql.ts`; actualizar SDL y ejecutar Codegen.
4. Acompañar cada funcionalidad con pruebas unitarias/de integración y registrar los commits TDD (rojo/verde/refactor cuando corresponda).
5. Antes de integrar módulos: correr GraphQL, typecheck y regresión REST/seguridad. Comprobar el comportamiento de sesiones, permisos, CSRF y consultas agrupadas.
6. Mantener por ahora `feature/graphql-base` **local**, sin push ni Pull Request hasta que el equipo autorice integrar después de la corrección del TP4. No añadir `.vscode/` al commit.

## 9. Pendientes concretos para integrar

- Contrato completo de productos, pedidos y reportes aprobado entre integrantes.
- Resolvers y tests de esas operaciones, con autorización por roles definida por el equipo.
- Resolver(es) de relación que usen realmente `productoPorId` y prueba de ausencia de N+1 en la consulta GraphQL completa.
- Pruebas específicas de rechazo de HTTP batching, operaciones protegidas y escenarios completos de CSRF y autorización.
- Revisión del checklist de OpenSpec; no marcar criterios sin tests o evidencia.
- Documentación grupal y revisión del equipo antes de hacer PR.
