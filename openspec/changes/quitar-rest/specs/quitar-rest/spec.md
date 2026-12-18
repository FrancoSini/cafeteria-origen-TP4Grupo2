# Spec Delta — Sin REST

## ADDED Requirements

### Requirement: CA-70 - Solo quedan dos rutas REST
#### Scenario: CA-70.1 - Rutas que se conservan
- **THEN** `GET /api/salud` responde 200 y `POST /api/admin/imagenes` existe (sin sesión responde 401)
#### Scenario: CA-70.2 - Rutas eliminadas
- **WHEN** se llama a cualquier ruta REST del TP4 (login, productos, pedidos, reportes, comentarios, admin, diagnóstico)
- **THEN** responde 404 y no ejecuta nada

### Requirement: CA-71 - La batería de seguridad prueba GraphQL
#### Scenario: CA-71.1 - Fallas del TP4
- **THEN** `npm run test:seguridad` prueba contra `/graphql` cada grupo de fallas del TP4 (inyección SQL, XSS, CSRF, validación, autenticación y sesiones, autorización, inyección de comandos, exposición de información)
#### Scenario: CA-71.2 - Fallas nuevas
- **THEN** `npm run test:seguridad` tiene al menos un test por cada falla de la 25 a la 32

### Requirement: CA-72 - Las contraseñas cambiadas sobreviven a un reinicio
#### Scenario: CA-72.1 - Reinicio
- **WHEN** un usuario cambió su contraseña y el servidor vuelve a arrancar
- **THEN** `inicializarBase()` no la reemplaza por la contraseña inicial
#### Scenario: CA-72.2 - Base vieja con texto plano
- **WHEN** una contraseña está guardada en texto plano
- **THEN** `inicializarBase()` la reemplaza por un hash bcrypt
