# Proposal — El producto informa su origen con nombre y descripción

**Módulo:** catálogo. Cambio coordinado por Mateo.

## Why

El esquema de referencia de la consigna tiene `type Variedad { nombre, descripcion }` y `Producto.variedad: Variedad`. El nuestro solo devolvía el nombre del origen como texto. La consigna permite cambiar los nombres de los campos, pero no la información: faltaba la descripción del origen ("Acidez media, cuerpo equilibrado..."), que ya existe en el dominio (`NOTAS_ORIGEN` en `catalogo.ts`).

## What Changes

- Tipo nuevo `Variedad { nombre, descripcion }` y campo `Producto.origen: Variedad` (null para pastelería).
- `Producto.variedad: String` **se conserva**: el formulario del panel, el filtro `origen` y los tests existentes la usan. Cambiarle el tipo obligaba a tocar archivos de otros integrantes sin necesidad.
- El menú pide `origen { descripcion }` y la muestra al pasar el mouse sobre la etiqueta del origen.

## Impact

`schema.graphql`, `generated/graphql.ts` (Codegen), `catalogo.ts`, `adaptadores.ts`, `public/js/app.js`.
