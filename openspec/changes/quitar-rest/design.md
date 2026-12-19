# Design — quitar-rest

## Qué queda en REST

| Ruta | Por qué |
|---|---|
| `GET /api/salud` | healthcheck de Docker; no expone datos |
| `POST /api/admin/imagenes` | subida de archivos (ver `panel-graphql/design.md`) |

Todo lo demás responde 404. `rest-eliminado.test.ts` recorre las rutas viejas y espera 404 en cada una.

## Batería de seguridad

Cada test REST del TP4 pasa a `tests/seguridad/fallas-tp4.test.ts` con su equivalente contra `/graphql`:

| Fallas TP4 | Ejemplo REST | Equivalente GraphQL |
|---|---|---|
| 1–4 SQLi | `GET /api/productos?q=' OR 1=1` | `productos(filtro: { texto: "' OR 1=1" })` |
| 5–7 XSS | reseña con `<script>` | `crearResena` y el front con `textContent` |
| 12–17 sesión | `POST /api/auth/login` | `login`, cookie `HttpOnly`, `logout` |
| 18–19 autorización | `GET /api/admin/usuarios` como cliente | `usuarios` como cliente → `FORBIDDEN` |
| 20 comandos | `POST /api/admin/probar-conexion` | `probarConexion(host: "127.0.0.1; id")` |
| 21–24 configuración | `GET /api/_diagnostico` | ya no existe; cabeceras de Helmet |

Los tests usan PGlite (PostgreSQL en memoria), así que `npm run test:seguridad` no necesita Docker.

## `inicializarBase()` y las contraseñas

Antes hacía `ON CONFLICT DO UPDATE SET password = ...`: cada reinicio devolvía a todos su contraseña inicial. Ahora solo reemplaza las que siguen en texto plano (`WHERE usuarios.password NOT LIKE '$2_$%'`).

## `check:security`

Ningún control se borró: solo cambió el archivo donde se busca cada uno. CFG-03 pasó de "el diagnóstico está protegido" a "el diagnóstico no existe".
