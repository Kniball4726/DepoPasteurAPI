# ADR-004: StorageProvider Desacoplado (Local / S3-R2) y Descargas Privadas

- **Estado:** Aceptada
- **Fecha:** 2026-12-06

## Contexto
Almacenar archivos en disco local funciona en desarrollo, pero en plataformas cloud con contenedores efímeros provoca pérdida de archivos en cada deploy. Además, exponer `/uploads` como estático público permite acceder a remitos o comprobantes sin autenticación.

## Decisión
1. **Abstracción `StorageProvider`:** Desacoplar `storages.service.ts` de `node:fs` y de SDKs cloud mediante la interfaz `StorageProvider` con dos implementaciones:
   - `LocalStorageProvider` (`STORAGE_PROVIDER=local`, default en dev/test).
   - `S3StorageProvider` (`STORAGE_PROVIDER=s3`, compatible con AWS S3 y Cloudflare R2 mediante `@aws-sdk/client-s3` y `@aws-sdk/s3-request-presigner`).
2. **Buffering seguro con rollback:** `multer.memoryStorage()` (límite máximo configurado) evita dejar archivos huérfanos en disco ante errores de validación; si falla la escritura en MongoDB tras subir al proveedor, se intenta eliminar el objeto subido.
3. **Acceso privado autenticado:**
   - `GET /api/v1/storages/:id/download` (autenticado): entrega el archivo en stream con `Content-Type` y `Content-Disposition` sanitizados.
   - `GET /api/v1/storages/:id/url` (autenticado): devuelve `{ data: { url, expiresInSeconds } }` (URL prefirmada de corta duración en `s3` o ruta `/api/v1/storages/:id/download` en `local`).
   - El montaje estático público `/uploads` queda controlado por `STORAGE_PUBLIC_STATIC` (`false` por defecto en producción).

## Consecuencias
- Portabilidad inmediata a AWS S3 o Cloudflare R2 cambiando solo variables de entorno.
- Los adjuntos del depósito quedan protegidos por JWT y RBAC.
