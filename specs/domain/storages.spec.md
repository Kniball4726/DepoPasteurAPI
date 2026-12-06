# Spec de Dominio: Almacenamiento de Archivos (`storages`)

## 1. Propósito
Gestionar la carga, consulta y eliminación controlada de archivos adjuntos (remitos, comprobantes, fotos de bultos) asociados a la operación del depósito.

## 2. Matriz RBAC

| Operación | Endpoint | `operario` | `admin` |
|---|---|:---:|:---:|
| Subir archivo | `POST /api/v1/storages` | Sí | Sí |
| Listar archivos | `GET /api/v1/storages` | Sí | Sí |
| Ver metadata de archivo | `GET /api/v1/storages/:id` | Sí | Sí |
| Descargar archivo (stream privado) | `GET /api/v1/storages/:id/download` | Sí | Sí |
| Obtener URL temporal/descarga | `GET /api/v1/storages/:id/url` | Sí | Sí |
| Eliminar archivo | `DELETE /api/v1/storages/:id` | No | Sí |

## 3. Reglas de Negocio e Invariantes

1. **Acceso protegido:** Ningún endpoint de `/api/v1/storages` es público; todos exigen `Authorization: Bearer <token>`.
2. **Restricciones de subida (`multipart/form-data`, campo `file`):**
   - Tipos MIME permitidos: `image/jpeg`, `image/png`, `image/webp`, `application/pdf`. Otro tipo responde `415 Unsupported Media Type` (`UNSUPPORTED_MEDIA_TYPE`).
   - Tamaño máximo: `5 MB` por defecto (`MAX_UPLOAD_SIZE_MB` configurable). Excederlo responde `413 Payload Too Large` (`FILE_TOO_LARGE`).
   - Si no se adjunta archivo en el campo `file`, responde `400 Bad Request` (`FILE_REQUIRED`).
3. **Almacenamiento desacoplado (`StorageProvider`) y acceso privado:**
   - Soporta `STORAGE_PROVIDER=local` (disco local en `UPLOAD_DIR`) y `STORAGE_PROVIDER=s3` (AWS S3 / Cloudflare R2).
   - El nombre guardado (`storageKey`) se genera con timestamp + sufijo aleatorio + extensión segura (sin path traversal).
   - `GET /api/v1/storages/:id/download` entrega el binario autenticado; `GET /api/v1/storages/:id/url` devuelve `{ url, expiresInSeconds }` (URL prefirmada en S3/R2 o ruta autenticada en local).
   - El estático `/uploads` solo se habilita cuando `STORAGE_PUBLIC_STATIC=true` (desactivado en producción).
4. **Metadata persistida:** `filename`, `storageKey`, `provider`, `originalName`, `mimeType`, `size`, `url`, `uploadedBy` (`ObjectId` ref `User`), `deletedAt`.
5. **Eliminación segura (`DELETE /api/v1/storages/:id`):**
   - Solo `admin`.
   - Si el archivo está referenciado por un pedido activo (`deletedAt: null`), se rechaza con `409 Conflict` (`STORAGE_IN_USE`).
   - Marca `deletedAt` en MongoDB e intenta eliminar el archivo físico en disco (sin fallar si ya no existía en disco).

## 4. Criterios de Aceptación (Given / When / Then)

- **Escenario S1 — Acceso anónimo denegado:**
  *Given* un cliente sin token, *When* intenta `POST`, `GET` o `DELETE` en `/api/v1/storages`, *Then* recibe `401`.
- **Escenario S2 — Subida válida:**
  *Given* un `operario` autenticado, *When* sube un PDF o PNG válido en el campo `file`, *Then* recibe `201` con `data.url` conteniendo `/uploads/` y `uploadedBy` igual a su ID.
- **Escenario S3 — MIME prohibido:**
  *Given* un usuario autenticado, *When* intenta subir un archivo `.exe` o `.txt` (`text/plain`), *Then* recibe `415` (`UNSUPPORTED_MEDIA_TYPE`).
- **Escenario S4 — Archivo en uso no eliminable:**
  *Given* un archivo vinculado a un pedido activo, *When* `admin` intenta `DELETE /api/v1/storages/:id`, *Then* recibe `409` (`STORAGE_IN_USE`).
- **Escenario S5 — Eliminación exitosa por admin:**
  *Given* un archivo no vinculado a ningún pedido activo, *When* `admin` ejecuta `DELETE /api/v1/storages/:id`, *Then* recibe `200`, el registro se marca con `deletedAt` y el objeto se remueve del proveedor (`local` o `s3`).
- **Escenario S6 — Descarga privada y URL temporal:**
  *Given* un archivo subido, *When* un usuario autenticado solicita `GET /api/v1/storages/:id/download` y `GET /api/v1/storages/:id/url`, *Then* recibe `200` con el contenido binario y la URL respectivamente; un cliente sin token recibe `401`.
