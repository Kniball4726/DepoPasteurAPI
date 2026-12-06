# MEMORY.md — Memoria Técnica Viva de DepoPasteurAPI

Este archivo mantiene el contexto arquitectónico, decisiones congeladas y estado evolutivo del proyecto para garantizar continuidad entre sesiones y evitar regresiones.

---

## 1. Identidad del Proyecto

- **Nombre:** DepoPasteurAPI (`backendpedidoswebsup` v2.0.0)
- **Dominio:** API REST para gestión y seguimiento de pedidos del depósito de *Web Supplements* (Pasteur 731).
- **Stack vigente:** Node.js 22 + TypeScript (`strict`) + Express 5 + MongoDB (Mongoose 9) + Zod + Pino + Sentry opcional + AWS SDK S3/R2 + Vitest + Supertest + Redocly CLI + Docker + GitHub Actions.
- **Metodología:** Spec-Driven Development (SDD) — fuente de verdad en `specs/`.

---

## 2. Regla Innegociable de Ingeniería (Definition of Done)

> **Al implementar cualquier feature, corrección o spec, al finalizar y pasar las pruebas en verde es OBLIGATORIO ejecutar un pase dedicado de refactorización y modularidad (ver [`AGENTS.md`](./AGENTS.md)).**
> - Evitar a toda costa archivos o funciones monolíticas (objetivo ≤ 150 líneas por archivo, máx. 200).
> - Delegar responsabilidades respetando las capas `routes -> schema -> controller -> service -> policy/mapper/provider -> repository -> model`.
> - Re-ejecutar toda la suite (`npm run verify`) después de refactorizar y actualizar este archivo.

---

## 3. Decisiones de Negocio y Arquitectura Vigentes

| Área | Decisión congelada | Referencia |
|---|---|---|
| **Contratos, errores y trazabilidad** | Endpoints bajo `/api/v1/*`, `/health`, `/ready`. Header `X-Request-Id` en toda respuesta y `error.requestId` en errores. Listados vacíos devuelven `200 []`. | `specs/decisions/001-api-contract-and-errors.md` |
| **Auth, RBAC y Revocación** | Roles: `operario` y `admin`. Sin registro público; solo `admin` da de alta usuarios (`POST /api/v1/users`) + `seed:admin`. Cuentas con `isActive` y `tokenVersion` (`PATCH /:id/status`, `POST /:id/revoke-sessions`, `POST /auth/logout-all`). | `specs/decisions/002-auth-jwt-and-rbac.md`, `005-production-hardening-and-session-revocation.md` |
| **Permisos y Modelo de Pedidos** | `operario` y `admin` crean, listan, consultan y editan todos los pedidos; solo `admin` elimina (soft-delete). `nota_pedido` único (`num_pedido` repetible), máquina de estados y `bultos >= 1`. | `specs/domain/pedidos.spec.md` |
| **Storage Cloud-Ready** | `StorageProvider` desacoplado (`local` y `s3` para AWS S3 / Cloudflare R2), descarga privada (`/:id/download` y `/:id/url`), rollback ante error DB, bloqueo `409` si está referenciado. | `specs/decisions/004-storage-provider-and-private-access.md` |
| **Operación DB y Auditoría** | Soft-delete explícito (`deletedAt: Date | null`), `autoIndex: false` en prod + `npm run db:sync-indexes`, retención TTL configurable en `logs` (`LOG_RETENTION_DAYS`), runbook operativo de backups/deploy. | `specs/decisions/003-soft-delete-and-storage.md`, `006-database-operations-and-retention.md` |
| **Producción y CI/CD** | Guardrails `parseEnv` en prod (`CORS_ORIGINS !== '*'`, `JWT_SECRET >= 32`, `ENABLE_DOCS=false`, `TRUST_PROXY=1`), `Dockerfile` multi-stage, `docker-compose.yml`, GitHub Actions CI + Dependabot. | `docs/runbooks/production-ops.md`, `.github/workflows/ci.yml` |

---

## 4. Mapa de Módulos

- `specs/`: Fuente de verdad SDD (`openapi.yaml`, `domain/*.spec.md`, `decisions/001..006-*.md`).
- `docs/runbooks/production-ops.md`: Guía de despliegue sin downtime, backups Atlas y respuesta a incidentes.
- `src/shared/`: `config/env.ts`, `database/mongo.ts`, `errors/AppError.ts`, `health/health.routes.ts`, `http/{pagination,responses}.ts`, `logger/{logger,slackNotifier}.ts`, `observability/sentry.ts`, `middleware/{requestId,auth,role,validate,rateLimit,error}.middleware.ts`, `security/password.ts`, `docs/openapi.ts`.
- `src/modules/auth/`: `auth.{routes,schema,controller,service}.ts`, `token.service.ts`.
- `src/modules/users/`: `users.{routes,schema,controller,service,policy,mapper,repository}.ts`, `profile.service.ts`, `sessions.service.ts`, `user.model.ts`.
- `src/modules/storages/`: `storages.{routes,controller,service,repository}.ts`, `upload.middleware.ts`, `storage.model.ts`, `providers/{storage.provider,local.provider,s3.provider,storage.provider.factory}.ts`.
- `src/modules/pedidos/`: `pedidos.{routes,schema,controller,service,mapper,repository}.ts`, `pedido.{model,state}.ts`.
- `src/modules/logs/`: `logs.{routes,schema,controller,service,repository}.ts`, `log.model.ts`.
- `src/scripts/`: `seedAdmin.ts`, `syncIndexes.ts`.
- `tests/`: `setup/{testDb,inMemoryRepos}.ts`, `unit/{pedido.state,env.config,s3.provider}.test.ts`, `contract/{auth-users,pedidos,storages-logs}.contract.test.ts`, `integration/mongo.integration.test.ts`.

---

## 5. Estado de Fases y Refactorización

- [x] Migración base SDD + TypeScript estricto (Fases 0–4).
- [x] Paquete de Salida a Producción (Fases 1–6): observabilidad (`X-Request-Id`, Sentry, `/ready`), hardening + revocación de sesiones (`isActive`, `tokenVersion`), `StorageProvider` local + S3/R2 con descarga privada, `db:sync-indexes` + TTL logs + runbook operativo, Docker + `docker-compose.yml`, GitHub Actions CI + Dependabot + PR template.
- [x] Pase de refactorización modular aplicado (`users.mapper.ts`, `sessions.service.ts`, `health.routes.ts`, `providers/*`): todos los archivos de `src/` estrictamente ≤ 140 líneas.

### Deuda técnica activa
- Ninguna crítica. Al aprovisionar MongoDB Atlas + bucket R2/S3, completar las variables de entorno en `staging` usando `.env.staging.example` y ejecutar el primer simulacro de restauración del runbook.
