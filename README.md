# DepoPasteurAPI

Backend REST en **TypeScript estricto** bajo metodología **SDD (Spec-Driven Development)** para la gestión y seguimiento de pedidos del depósito de *Web Supplements* (Pasteur 731).

---

## Arquitectura, SDD y Producción

- **Fuente única de verdad:** [`specs/openapi.yaml`](./specs/openapi.yaml), [`specs/domain/`](./specs/domain/) y [`specs/decisions/`](./specs/decisions/).
- **Gobernanza y refactorización obligatoria:** [`AGENTS.md`](./AGENTS.md) y [`MEMORY.md`](./MEMORY.md).
- **Operación en producción:** [`docs/runbooks/production-ops.md`](./docs/runbooks/production-ops.md), [`Dockerfile`](./Dockerfile), [`docker-compose.yml`](./docker-compose.yml) y [`.github/workflows/ci.yml`](./.github/workflows/ci.yml).
- **Módulos por dominio (`src/modules/`):**
  - `auth`: inicio de sesión JWT (`Bearer <token>`) con `tokenVersion`, rate limiting, `POST /api/v1/auth/logout-all` y sin registro público.
  - `users`: perfil propio (`/me`, `/me/password`) y administración de cuentas, roles (`operario` / `admin`), suspensión (`/:id/status`) y revocación de sesiones (`/:id/revoke-sessions`) exclusiva para `admin`.
  - `pedidos`: gestión de pedidos con `nota_pedido` único, máquina de estados (`pendiente`, `en_preparacion`, `despachado`, `entregado`, `cancelado`), filtros y paginación.
  - `storages`: `StorageProvider` desacoplado (`local` o `s3` para AWS S3 / Cloudflare R2), whitelist MIME (`JPEG`, `PNG`, `WEBP`, `PDF`, máx. 5 MB), descargas privadas (`/:id/download`, `/:id/url`) y borrado protegido por referencias activas.
  - `logs`: auditoría inmutable consultable por `admin` con retención TTL configurable (`LOG_RETENTION_DAYS`).
- **Observabilidad y health:** `X-Request-Id` en todas las respuestas y errores, logs estructurados `pino` con redacción de credenciales, integración opcional con Sentry (`SENTRY_DSN`) y Slack (`SLACK_WEBHOOK_URL`), liveness en `GET /health` y readiness en `GET /ready`.

---

## Requisitos y Puesta en Marcha

- Node.js >= 20 (o Docker + Docker Compose)
- MongoDB >= 7

### Opción A — Local con Node.js
```bash
npm install
cp .env.example .env
npm run db:sync-indexes
npm run seed:admin
npm run dev
```

### Opción B — Docker Compose (API + MongoDB 7)
```bash
docker compose up --build
```

- **Liveness:** `GET /health`
- **Readiness (DB):** `GET /ready`
- **Documentación OpenAPI interactiva:** `GET /api/docs` *(deshabilitada por defecto en `NODE_ENV=production`)*

---

## Scripts de Calidad y Operación

| Comando | Descripción |
|---|---|
| `npm run spec:lint` | Valida `specs/openapi.yaml` con Redocly CLI |
| `npm run typecheck` | Verificación estática de tipos TypeScript (`strict`) |
| `npm run lint` | Análisis ESLint con límites de modularidad y prohibición de `any`/`console.log` |
| `npm test` | Suite unitaria y de contrato HTTP (Vitest + Supertest) |
| `npm run test:integration` | Suite E2E con MongoDB (`TEST_DB_URI_MONGO` o `mongodb-memory-server`) |
| `npm run verify` | Ejecuta el pipeline completo (`spec:lint` + `typecheck` + `lint` + `test`) |
| `npm run build` | Compila a `dist/` |
| `npm run db:sync-indexes` | Sincroniza índices Mongoose de forma controlada en producción |
| `npm run seed:admin` | Aprovisiona de forma idempotente el administrador inicial |
