# ADR-003: Soft-Delete Explícito, Almacenamiento Seguro y Auditoría

- **Estado:** Aceptada
- **Fecha:** 2026-12-06

## Contexto
`mongoose-delete` parchea prototipos de Mongoose y presenta riesgos de compatibilidad con Mongoose 9; además los `DELETE` anteriores llamaban `deleteOne(id)` de forma errónea. En almacenamiento, cualquier usuario anónimo podía subir o borrar archivos sin restricciones y las URLs no coincidían con `/uploads`.

## Decisión
1. **Soft-delete nativo y explícito:** Las entidades `User`, `Pedido` y `Storage` incorporan `deletedAt: { type: Date, default: null, index: true }`. Todos los repositorios filtran `deletedAt: null` por defecto y el borrado actualiza `deletedAt = new Date()`.
2. **Almacenamiento endurecido:**
   - Todos los endpoints de `/api/v1/storages` requieren JWT válido.
   - Multer valida tipos MIME permitidos (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`) y tamaño máximo (5 MB por defecto, configurable).
   - El directorio de almacenamiento se asegura al arranque (`fs.mkdirSync(..., { recursive: true })`) y la URL pública se construye como `${PUBLIC_URL}/uploads/${filename}`.
   - Al eliminar un archivo (`admin`), se impide borrarlo si está referenciado por un pedido activo (`409 Conflict`), se marca `deletedAt` en DB y se remueve el archivo físico si existe.
3. **Auditoría inmutable (`Logs`):** Las acciones críticas registran eventos en la colección `logs` (`userId`, `username`, `action`, `module`, `resourceId`, `metadata`, `createdAt`) consultables solo por `admin`. Las alertas a Slack son opcionales, sanitizadas y exclusivas para errores `5xx`.

## Consecuencias
- Total compatibilidad con Mongoose 9 y TypeScript estricto.
- Integridad referencial controlada entre `Pedido`, `User` y `Storage`.
