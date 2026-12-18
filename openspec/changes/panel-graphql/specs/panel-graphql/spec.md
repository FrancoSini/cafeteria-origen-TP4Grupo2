# Spec Delta — Panel y sitio por GraphQL

## ADDED Requirements

### Requirement: CA-60 - Alta de productos (ADMIN)
#### Scenario: CA-60.1 - Alta válida
- **WHEN** un admin ejecuta `crearProducto` con datos válidos
- **THEN** devuelve el producto con su `precio` calculado por `calcularPrecio()` y aparece en `productos`
#### Scenario: CA-60.2 - Sin permiso
- **WHEN** lo intenta un anónimo o un cliente
- **THEN** responde `UNAUTHENTICATED` o `FORBIDDEN` y no crea nada
#### Scenario: CA-60.3 - Datos inválidos
- **WHEN** el nombre está vacío, el precio es negativo o el nombre ya existe
- **THEN** responde `BAD_USER_INPUT` con un mensaje en español

### Requirement: CA-61 - Edición de productos (ADMIN)
#### Scenario: CA-61.1 - Edición válida
- **THEN** devuelve el producto con los datos y el precio nuevos
#### Scenario: CA-61.2 - Producto inexistente
- **THEN** responde `NOT_FOUND`

### Requirement: CA-62 - Baja de productos (ADMIN)
#### Scenario: CA-62.1 - Baja
- **WHEN** un admin elimina un producto
- **THEN** responde `true` y el producto deja de aparecer en `productos`
#### Scenario: CA-62.2 - Producto inexistente
- **THEN** responde `NOT_FOUND`

### Requirement: CA-63 - Cambio de contraseña
#### Scenario: CA-63.1 - Cambio válido
- **WHEN** un usuario logueado envía su contraseña actual y una nueva de 8 caracteres o más
- **THEN** responde `true` y puede iniciar sesión con la nueva
#### Scenario: CA-63.2 - Contraseña actual incorrecta o nueva corta
- **THEN** responde `BAD_USER_INPUT` y la contraseña no cambia
#### Scenario: CA-63.3 - Sin sesión
- **THEN** responde `UNAUTHENTICATED`

### Requirement: CA-64 - Subida de imágenes (única ruta REST)
#### Scenario: CA-64.1 - PNG válido
- **WHEN** un admin sube un PNG real a `POST /api/admin/imagenes`
- **THEN** responde 201 con la URL, y el nombre del archivo es aleatorio
#### Scenario: CA-64.2 - Sin permiso
- **THEN** sin sesión responde 401, y con un rol que no es admin responde 403
#### Scenario: CA-64.3 - Contenido falso
- **WHEN** el archivo dice `.png` pero no tiene la firma de un PNG
- **THEN** responde 400 y no guarda nada

### Requirement: CA-65 - El front solo habla con /graphql
#### Scenario: CA-65.1 - Un solo fetch
- **THEN** ningún archivo de `public/js`, salvo `graphql.js`, llama a `fetch`
#### Scenario: CA-65.2 - Sin rutas REST
- **THEN** el front no menciona ninguna ruta `/api/` salvo `/api/admin/imagenes`
#### Scenario: CA-65.3 - Operaciones con nombre
- **THEN** cada operación del front tiene nombre
