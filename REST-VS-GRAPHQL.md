# REST vs GraphQL — qué ganamos y qué perdimos

Comparamos la API REST del TP4 con la API GraphQL del TP Final, sobre la misma
cafetería y las mismas reglas de negocio.

## Resumen

| Tema | REST (TP4) | GraphQL (TP Final) | Balance |
|---|---|---|---|
| Peticiones de la pantalla de pedidos | 1 + N para ver los ítems | 1 | **Ganamos** |
| Forma de la respuesta | La decide el servidor | La decide el cliente | **Ganamos** |
| Caché HTTP | `GET` cacheable por URL | `POST` a una sola URL: no se cachea | **Perdimos** |
| Códigos de estado | 200, 201, 400, 401, 403, 404, 409, 500 | casi siempre 200 y el error en `extensions.code` | **Perdimos** |
| Subida de archivos | `POST` con el archivo | Se queda en REST | **Empate** (con costo) |
| Superficie de ataque | Una ruta por operación | Una ruta y un lenguaje de consultas | **Perdimos**: fallas 25 a 32 |
| Contrato | Implícito (cada ruta) | `schema.graphql` + tipos de Codegen | **Ganamos** |
| Reportes | 5 rutas hechas a medida | 1 query `reportePorOrigen` | **Ganamos** |

## 1. Cantidad de peticiones: la pantalla de pedidos

En el TP4, `GET /api/pedidos` devolvía la lista **sin los ítems**. Para que la barra
supiera qué preparar, había que pedir `GET /api/pedidos/:id` por cada pedido: con
N pedidos son **1 + N peticiones**, y cada una con su propio viaje a la base.

En GraphQL la cola es **una sola operación**:

```graphql
query ColaBarra {
  pedidos(estado: PENDIENTE) { id mesa { numero } items { cantidad producto { nombre } } }
}
```

En el servidor, DataLoader junta las relaciones: 20 pedidos con ítems, productos y mesas
se resuelven con **4 consultas SQL** (test de N+1 en `tests/graphql/pedidos.test.ts`).

### Medición con las DevTools

Pasos: abrir la pantalla, F12 → pestaña **Network** → filtro **Fetch/XHR** → marcar
**Disable cache** → recargar con 10 pedidos pendientes en la base → anotar las peticiones
de la primera carga y los KB transferidos (barra inferior de la pestaña). La barra repite
la consulta cada 10 segundos: contar solo la primera carga.

| Pantalla | Peticiones esperadas (según el código) | Peticiones medidas | KB transferidos |
|---|---|---|---|
| TP4: pedidos con ítems (`/api/pedidos` + `/api/pedidos/:id`) | 1 + 10 = 11 | 11 (esperado, no medido) | 10.3 kB (55.8 kB de recursos) |
| TP Final: `barra.html` (`query ColaBarra`) | 1 | 2('ColaBarra'+'yo'de la sesion) | 3.3 kB (39.2 kB de recursos) |

> Para medir el TP4: `git checkout 5fe00c5`, `docker compose down -v && docker compose up -d --build`,
> crear 10 pedidos y abrir el panel. Después volver a la rama actual.

## 2. Caché HTTP

**Perdimos.** En REST, `GET /api/productos?tipo=espresso` tiene una URL propia: el
navegador, un proxy o un CDN pueden guardarla con `Cache-Control` y `ETag`. En GraphQL
todo va por `POST /graphql` (no aceptamos `GET`: responde 405, por la falla 8 de CSRF), y
los `POST` no se cachean.

Lo que hacemos en su lugar:

- **DataLoader** cachea dentro de una misma petición (un producto se busca una sola vez).
  Es una caché **por petición**, no compartida entre usuarios.
- El costo se nota en la barra: refresca la cola cada 10 segundos y cada refresco es un
  `POST` completo que llega a la base, aunque nada haya cambiado.

Para recuperar caché HTTP haría falta `GET` con *persisted queries* (un hash en la URL) y
cabeceras de caché por campo. No lo hicimos: agrega complejidad y obliga a revisar CSRF
de nuevo.

## 3. Códigos de estado

**Perdimos.** En REST el código HTTP decía qué pasó (404 no existe, 403 sin permiso). En
GraphQL una operación con error suele responder **200** y el detalle va en el cuerpo:

```json
{ "data": null, "errors": [{ "message": "No tenés permisos para realizar esta acción.",
                             "extensions": { "code": "FORBIDDEN" } }] }
```

Consecuencias:

- Los logs de acceso y los monitores que miran el código HTTP ya no ven los errores.
- El front tiene que leer `errors` siempre; lo centralizamos en `public/js/graphql.js`.
- Una respuesta puede ser **parcial**: datos en `data` y errores en `errors` a la vez.

Lo mitigamos con códigos fijos y documentados (`UNAUTHENTICATED`, `FORBIDDEN`,
`BAD_USER_INPUT`, `NOT_FOUND`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`, ver el README)
y con los errores que sí corta HTTP antes de GraphQL: 405 para `GET`, 413 para un body de
más de 64 KB y 400 para una consulta inválida.

## 4. Subida de archivos

**Empate, con costo.** GraphQL no trae subida de archivos. La opción habitual
(`graphql-upload`, multipart) obliga a aceptar `multipart/form-data` en `/graphql`, que es
justo el tipo de petición "simple" que Apollo bloquea para evitar CSRF.

Decidimos dejar **`POST /api/admin/imagenes`** en REST (lo permite la consigna), con las
defensas del TP4: solo admin, token CSRF, extensión en lista blanca, revisión del
contenido real (*magic bytes*), 5 MB como máximo y un nombre aleatorio. El costo es tener
dos estilos de API y dos lugares donde controlar permisos.

## 5. Seguridad

GraphQL nos dio un problema nuevo: el cliente arma la consulta. Eso abrió fallas que en
REST no existían (detalle en `SEGURIDAD-GRAPHQL.md`):

- introspección y sugerencias que revelan el esquema (25 y 31);
- alias, profundidad, costo y batching para pedir mucho con una sola petición (26 a 29);
- autorización por campo: desde una query pública se llega a datos privados (30);
- documentos enormes (32).

Lo bueno: los controles quedan **en un solo lugar** (`seguridad.ts`, `autorizacion.ts`,
`validaciones.ts`) en vez de repetirse en cada ruta.

## 6. Conclusión

Para esta cafetería GraphQL conviene en las pantallas que combinan datos (la barra, el
panel, los reportes): menos peticiones, menos rutas y un contrato tipado. A cambio
perdimos la caché HTTP y los códigos de estado como señal, y tuvimos que agregar defensas
propias de GraphQL. Para el catálogo público, que casi no cambia, REST con caché HTTP
habría sido igual o mejor.
