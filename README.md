# ☕ Cafetería Origen — de REST a GraphQL

**TP Final · Programación IV · UTN FRBB · Grupo 2**
Mateo Barrera · Joaquín · Lucía · Franco

La API REST del TP4 se migró a **GraphQL** (Apollo Server 4 + Express). Las reglas del
dominio (`calcularPrecio()`, las transiciones de estado) y las correcciones de seguridad
del TP4 se conservan, y se agregan las defensas propias de GraphQL (fallas 25 a 32).

| Documento | Qué tiene |
|---|---|
| [`SEGURIDAD-GRAPHQL.md`](SEGURIDAD-GRAPHQL.md) | Una reflexión por cada falla de la 25 a la 32 |
| [`REST-VS-GRAPHQL.md`](REST-VS-GRAPHQL.md) | Qué ganamos y qué perdimos con la migración |
| [`USO-DE-IA.md`](USO-DE-IA.md) | Bitácora del uso de agentes |
| [`AGENTS.md`](AGENTS.md) | Instrucciones para el agente |
| [`openspec/changes/`](openspec/changes/) | Especificaciones (SDD) |
| [`docs/sesiones/`](docs/sesiones/) | Sesiones exportadas del agente |

**Video:** https://drive.google.com/drive/folders/1ibJtHg0B2C2wBDycHwdVlGHU9hwKhUlx?usp=sharing

---

## 1. Levantar el proyecto

Requisitos: **Docker Desktop** (o Docker Engine + Compose v2) y **Node 20+** para los tests.

La primera vez hay que crear el `.env` (Docker lo exige: la base usa un usuario propio y
contraseña, falla 24) y cambiar `DB_PASSWORD` y `SESSION_SECRET` por valores propios:

```bash
cp .env.example .env                # PowerShell: Copy-Item .env.example .env
docker compose up -d --build
```

| Qué | Dónde |
|---|---|
| Sitio web | http://localhost:8080 |
| Panel de administración | http://localhost:8080/admin.html |
| Cola de la barra | http://localhost:8080/barra.html |
| API GraphQL | `POST` http://localhost:8080/graphql |
| Healthcheck | http://localhost:8080/api/salud |

> **Si venís de una versión anterior:** el esquema de la base cambió (tabla `mesas`).
> `docker/initdb` solo corre con el volumen vacío, así que hay que ejecutar una vez
> `docker compose down -v` y volver a levantar.

> **Puerto 8080 ocupado:** `$env:APP_PORT=8090` (PowerShell) o `export APP_PORT=8090`
> antes de `docker compose up -d`.

### Usuarios de prueba

| Usuario | Contraseña | Rol |
|---|---|---|
| `valentina` | `origen2024` | admin |
| `admin` | `admin` | admin |
| `barista` | `cafe123` | barista |
| `mozo` | `mozo123` | mozo |
| `cliente` | `cliente` | cliente |

Se guardan con **bcrypt** al iniciar. Un reinicio no pisa una contraseña cambiada con
`cambiarContrasena` (CA-72).

---

## 2. Tests

Los tests unitarios, de resolvers, de integración y de seguridad usan **PGlite**
(PostgreSQL real compilado a WebAssembly, en memoria), así que **no necesitan Docker**.

```bash
npm install
npx playwright install chromium   # solo la primera vez, para los E2E
```

| Nivel | Comando | Qué prueba | Dónde |
|---|---|---|---|
| Unitarios | `npm test -- tests/graphql/validaciones.test.ts tests/graphql/autorizacion.test.ts tests/seguridad/seguridad-format-error.test.ts` | Esquemas Zod, `exigirRol`, transiciones de estado, `formatError` | `tests/graphql/`, `tests/seguridad/` |
| Resolvers | `npm test -- tests/graphql/resolvers` | Cada Query y Mutation con `executeOperation` y contextos anónimo, cliente, mozo, barista y admin | `tests/graphql/resolvers/` |
| Integración | `npm run test:graphql` | `POST /graphql` con Supertest: cookies, CSRF, DataLoader (sin N+1), front sin REST | `tests/graphql/` |
| Seguridad | `npm run test:seguridad` | Batería del TP4 migrada a `/graphql` (fallas 1 a 24) y fallas 25 a 32 | `tests/seguridad/` |
| E2E | `npm run test:e2e` | Playwright: un cliente arma un pedido y la barista lo pasa a LISTO | `e2e/` |
| Todo (menos E2E) | `npm test` | | |
| Análisis estático | `npm run check:security` | Checklist de controles del TP4 sobre el código | `scripts/` |
| Tipos | `npm run typecheck` | `tsc --noEmit` con `strict: true` | |

Cada test nombra el criterio que cubre (por ejemplo
`CA-41.4: limit mayor a 100 → BAD_USER_INPUT`).

**E2E:** Playwright levanta solo el servidor (`npm run servidor:e2e`) con `NODE_ENV=test`
y una base PGlite. Antes de cada recorrido llama a las mutaciones `resetear` y `sembrar`,
que **solo existen con `NODE_ENV=test`** (CA-80).

---

## 3. Metodología: SDD con OpenSpec + TDD

Herramienta de especificación: **OpenSpec**. Cada cambio vive en
`openspec/changes/<cambio>/` con `proposal.md`, `design.md`, `tasks.md` y
`specs/<capacidad>/spec.md` (criterios Dado / Cuando / Entonces numerados, SDL y
códigos de error).

Cada funcionalidad sigue el orden **spec → test en rojo → código en verde → refactor**,
y cada paso es un commit propio. Una rama por funcionalidad, integrada con un Pull
Request revisado por otro integrante.

---

## 4. Estructura

```
src/
├── app.ts                    Express: Helmet, límites de body, /graphql, /api/salud, /api/admin/imagenes
├── graphql/
│   ├── schema.graphql        el contrato (SDL); Codegen genera generated/graphql.ts
│   ├── resolvers/            un archivo por tipo: usuario, producto, pedido, mesa, resena, reporte
│   ├── contexto.ts           usuario de la sesión + loaders nuevos por petición
│   ├── loaders.ts            DataLoader: productoPorId, itemsPorPedido, mesaPorId, pedidosPorMesa
│   ├── seguridad.ts          introspección, formatError, límites de alias/profundidad/costo
│   ├── autorizacion.ts       exigirRol / exigirSesion
│   ├── validaciones.ts       esquemas Zod de cada argumento
│   └── middleware.ts         ApolloServer + expressMiddleware
├── services/                 reglas de negocio y SQL parametrizado (no conocen GraphQL)
├── routes/imagenes.routes.ts única ruta REST de negocio
└── public/                   sitio, panel y barra; js/graphql.js es el único fetch
tests/
├── graphql/                  unitarios, resolvers (executeOperation) e integración
├── seguridad/                fallas 1 a 32
└── graphql/helpers/          base PGlite y helper de executeOperation
e2e/                          Playwright
```

Un resolver valida con Zod, controla el rol y llama a un servicio. Nunca escribe SQL.

---

## 5. Esquema final

Archivo completo: [`src/graphql/schema.graphql`](src/graphql/schema.graphql).

```graphql
enum Rol { ADMIN BARISTA MOZO CLIENTE }
enum TipoProducto { ESPRESSO FILTRADO PASTELERIA }
enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }

type Usuario { id: ID!  usuario: String!  rol: Rol! }

type Variedad { nombre: String!  descripcion: String! }   # notas de cata del origen

type Producto {
  id: ID!  nombre: String!  tipo: TipoProducto!
  variedad: String        # nombre del origen (formulario del panel y filtro)
  origen: Variedad        # null para pastelería
  tamano: String  gramos: Float
  precioBase: Int!  precioPorGramo: Int!
  precio: Int!            # calcularPrecio() del TP3, en el servidor
  descripcion: String!
}

type Mesa { id: ID!  numero: Int!  pedidos(estado: EstadoPedido): [Pedido!]! }  # pedidos: solo personal
type ItemPedido { producto: Producto!  cantidad: Int!  subtotal: Int! }
type Pedido {
  id: ID!  mesa: Mesa  cliente: String  estado: EstadoPedido!
  items: [ItemPedido!]!  total: Int!  creadoEn: String!
}
type Resena { id: ID!  autor: String!  texto: String!  puntaje: Int!  creadaEn: String! }
type ReporteOrigen { origen: String!  unidades: Int!  facturado: Int! }

input FiltroProductoInput { tipo: TipoProducto  origen: String  texto: String  precioMaximo: Float }
input ItemPedidoInput { productoId: ID!  cantidad: Int! }
input NuevoPedidoInput { mesaId: Int  cliente: String  items: [ItemPedidoInput!]! }
input ProductoInput {
  nombre: String!  tipo: TipoProducto!  variedad: String  tamano: String  gramos: Int
  precioBase: Int!  precioPorGramo: Int!  descripcion: String
}

type Query {
  yo: Usuario
  productos(filtro: FiltroProductoInput): [Producto!]!
  producto(id: ID!): Producto
  pedido(id: ID!): Pedido
  pedidos(mesaId: Int, estado: EstadoPedido, limit: Int): [Pedido!]!     # BARISTA, MOZO, ADMIN
  resenas(limit: Int): [Resena!]!
  usuarios: [Usuario!]!                                                   # ADMIN
  reportePorOrigen(desde: String, hasta: String): [ReporteOrigen!]!       # ADMIN
}

type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
  cambiarContrasena(actual: String!, nueva: String!): Boolean!            # con sesión
  crearPedido(input: NuevoPedidoInput!): Pedido!
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!            # BARISTA, ADMIN
  crearResena(texto: String!, puntaje: Int!): Resena!                     # con sesión
  crearProducto(input: ProductoInput!): Producto!                         # ADMIN
  editarProducto(id: ID!, input: ProductoInput!): Producto!               # ADMIN
  eliminarProducto(id: ID!): Boolean!                                     # ADMIN
  cambiarRol(usuarioId: ID!, rol: Rol!): Usuario!                         # ADMIN, nunca el propio
  probarConexion(host: String!): Boolean!                                 # ADMIN, lista blanca
}
```

### Errores

| `extensions.code` | Cuándo |
|---|---|
| `UNAUTHENTICATED` | Sin sesión, o login con credenciales inválidas |
| `FORBIDDEN` | Con sesión, pero sin el rol necesario |
| `BAD_USER_INPUT` | Un argumento no pasa Zod, una transición de estado inválida, demasiados alias o demasiada profundidad |
| `NOT_FOUND` | El pedido, producto o usuario no existe |
| `TOO_MANY_REQUESTS` | Consulta demasiado costosa, o demasiados intentos de login |
| `INTERNAL_SERVER_ERROR` | Error inesperado: el mensaje es genérico, sin SQL ni stack |

### Límites (fallas 26 a 29 y 32)

Como máximo 10 alias, profundidad 6, costo 20.000 y `limit` 100. El batching está
deshabilitado y el body de `/graphql` no puede pasar de 64 KB.

---

## 6. Un ejemplo de cada operación

Todas las operaciones van por `POST /graphql` con `Content-Type: application/json`. Las
que necesitan sesión mandan la cookie `sid` y el header `x-csrf-token` con el valor de la
cookie `csrf`. El front lo hace solo en `public/js/graphql.js`.

Con `curl` (Git Bash o Linux):

```bash
# 1. login: guarda las cookies en cookies.txt
curl -s -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"query":"mutation Login { login(usuario: \"barista\", contrasena: \"cafe123\") { id usuario rol } }"}' \
  http://localhost:8080/graphql

# 2. operaciones con sesión: cookies + x-csrf-token
CSRF=$(grep csrf cookies.txt | awk '{print $7}')
curl -s -b cookies.txt -H 'Content-Type: application/json' -H "x-csrf-token: $CSRF" \
  -d '{"query":"query Cola { pedidos(estado: PENDIENTE) { id mesa { numero } items { cantidad producto { nombre } } } }"}' \
  http://localhost:8080/graphql
```

### Sesión

```graphql
mutation Login { login(usuario: "valentina", contrasena: "origen2024") { id usuario rol } }
```
```json
{ "data": { "login": { "id": "2", "usuario": "valentina", "rol": "ADMIN" } } }
```

```graphql
query Yo { yo { id usuario rol } }                    # null si no hay sesión
mutation Logout { logout }                             # true; borra la sesión y las cookies
mutation CambiarContrasena { cambiarContrasena(actual: "origen2024", nueva: "tostado-medio-2026") }
```

### Catálogo (público)

```graphql
query Productos {
  productos(filtro: { tipo: ESPRESSO, origen: "Colombia", precioMaximo: 6000 }) {
    id nombre tamano precio origen { nombre descripcion }
  }
}
query Producto { producto(id: "1") { nombre precio descripcion } }
```

### Catálogo (ADMIN)

```graphql
mutation CrearProducto {
  crearProducto(input: {
    nombre: "Expreso doble de Brasil", tipo: ESPRESSO, variedad: "Brasil",
    tamano: "Pocillo", gramos: 14, precioBase: 2500, precioPorGramo: 140
  }) { id precio }                                     # precio = 2500 + 14 × 140 = 4460
}
mutation EditarProducto {
  editarProducto(id: "21", input: {
    nombre: "Expreso doble de Brasil", tipo: ESPRESSO, variedad: "Brasil",
    tamano: "Pocillo", gramos: 16, precioBase: 2500, precioPorGramo: 140
  }) { id gramos precio }
}
mutation EliminarProducto { eliminarProducto(id: "21") }   # baja lógica: deja de aparecer en el menú
```

### Pedidos

```graphql
# Público: sin mesaId es para retirar en la barra.
mutation CrearPedido {
  crearPedido(input: { mesaId: 4, cliente: "Ana", items: [{ productoId: "1", cantidad: 2 }] }) {
    id estado total mesa { numero }
  }
}

# Público: el cliente sigue su pedido con el id.
query Pedido { pedido(id: "1") { estado items { cantidad subtotal producto { nombre } } total } }

# BARISTA, MOZO, ADMIN: la cola de la barra.
query Cola {
  pedidos(estado: PENDIENTE, limit: 20) {
    id cliente creadoEn mesa { numero } items { cantidad producto { nombre } }
  }
}

# BARISTA, ADMIN: PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO (o PENDIENTE → CANCELADO).
mutation Avanzar { cambiarEstadoPedido(id: "1", estado: EN_PREPARACION) { id estado } }
```

Error de una transición inválida:

```json
{ "errors": [{ "message": "No se puede pasar un pedido de PENDIENTE a ENTREGADO.",
               "extensions": { "code": "BAD_USER_INPUT" } }] }
```

### Reseñas

```graphql
query Resenas { resenas(limit: 10) { autor texto puntaje creadaEn } }          # público
mutation Resenar { crearResena(texto: "El filtrado de Etiopía, increíble.", puntaje: 5) { id autor } }  # con sesión; el autor sale de la sesión
```

### Administración (ADMIN)

```graphql
query Usuarios { usuarios { id usuario rol } }
mutation CambiarRol { cambiarRol(usuarioId: "5", rol: MOZO) { id rol } }
query Reporte { reportePorOrigen(desde: "2026-12-01", hasta: "2026-12-31") { origen unidades facturado } }
mutation Ping { probarConexion(host: "db") }          # solo db, localhost o 127.0.0.1
```

### Solo con `NODE_ENV=test` (E2E)

```graphql
mutation Resetear { resetear }   # vacía todas las tablas
mutation Sembrar { sembrar }     # usuarios, 12 mesas y el catálogo
```

### Subida de imágenes (REST)

`POST /api/admin/imagenes` (ADMIN, con `x-csrf-token`), body JSON
`{ "nombre": "expreso.png", "contenidoBase64": "<base64>" }`. Solo PNG o JPG (se revisa
la extensión y el contenido real), de hasta 5 MB, y se guarda con un nombre aleatorio.
Responde `201 { "url": "/uploads/<nombre>.png", "bytes": ... }`.

---

## 7. Reglas de negocio

`total de un pedido = Σ (calcularPrecio(producto) × cantidad)`
`calcularPrecio = gramos × precioPorGramo + precioBase`

Precio por gramo: Brasil 140 · Colombia 180 · Etiopía 240.
Precio base: espresso 2500 · filtrado 3200 · muffin 2500 · torta 4200.
