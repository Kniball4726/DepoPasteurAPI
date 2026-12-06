# Runbook Operativo de Producción — DepoPasteurAPI

## 1. Variables de Entorno Obligatorias en Producción

La API valida sus variables de entorno al arranque (`src/shared/config/env.ts`) y aborta (*fail-fast*) si falta hardening:
- `NODE_ENV=production`
- `CORS_ORIGINS`: lista explícita separada por comas (prohibido `*`).
- `JWT_SECRET`: mínimo 32 caracteres aleatorios (recomendado 64 bytes hex: `openssl rand -hex 64`).
- `TRUST_PROXY=1` (cuando corre detrás de Nginx, Cloudflare, Render, Railway o ALB).
- `ENABLE_DOCS=false` (Swagger UI deshabilitado en producción).
- `STORAGE_PROVIDER=s3` + `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT` (para Cloudflare R2), `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` y `STORAGE_PUBLIC_STATIC=false`.
- `SENTRY_DSN` y/o `SLACK_WEBHOOK_URL` para alertas 5xx con correlación `X-Request-Id`.

---

## 2. Secuencia de Despliegue Sin Downtime

1. Validar CI en verde (`spec:lint`, `typecheck`, `lint`, `test`, `test:integration`, `build`).
2. Ejecutar sincronización controlada de índices (en producción `autoIndex` está desactivado):
   ```bash
   npm run db:sync-indexes
   ```
3. Si es el primer despliegue del entorno, ejecutar una sola vez el aprovisionamiento del administrador inicial:
   ```bash
   npm run seed:admin
   ```
4. Desplegar la nueva imagen Docker (`Dockerfile` multi-stage, usuario no-root `node`).
5. Configurar el orquestador con:
   - **Liveness probe:** `GET /health` -> espera `200`.
   - **Readiness probe:** `GET /ready` -> espera `200` (devuelve `503` si MongoDB no está conectado).

---

## 3. Backups y Restauración en MongoDB Atlas

1. **Backups continuos:** activar *Cloud Backup* en MongoDB Atlas con:
   - Snapshots diarios (retención mínima 14 días).
   - Snapshots semanales (retención mínima 4 semanas).
   - *Point-in-Time Recovery (PITR)* habilitado en el clúster productivo.
2. **Prueba mensual de restauración (obligatoria):**
   - Restaurar el último snapshot sobre el clúster de `staging` (nunca sobre producción).
   - Verificar conteo de colecciones (`users`, `pedidos`, `storages`, `logs`), ejecutar `GET /ready` y autenticar un usuario de prueba en `staging`.
   - Registrar fecha y resultado del simulacro en el historial operativo.

---

## 4. Incidentes y Respuesta Rápida

- **Trazabilidad de errores:** pedir el `requestId` devuelto en `{ error: { code, message, requestId } }` o header `X-Request-Id`, y filtrar logs JSON de `pino` / Sentry por ese ID.
- **Dispositivo perdido o cuenta comprometida:**
  - Revocar sesiones sin suspender: `POST /api/v1/users/:id/revoke-sessions` (`admin`) o `POST /api/v1/auth/logout-all` (propio usuario).
  - Suspender cuenta inmediatamente: `PATCH /api/v1/users/:id/status` con `{ "isActive": false }`.
- **Retención de auditoría:** `LOG_RETENTION_DAYS` controla la expiración TTL de `logs.createdAt` (por defecto `365` días; tras cambiar su valor, ejecutar `npm run db:sync-indexes`).
