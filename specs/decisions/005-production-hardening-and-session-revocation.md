# ADR-005: Endurecimiento de Producción, Trust Proxy y Revocación de Sesiones

- **Estado:** Aceptada
- **Fecha:** 2026-12-06

## Contexto
Para operar detrás de proxies inversos (Render, Railway, Nginx, Cloudflare) y soportar incidentes reales de depósito (pérdida de dispositivos, bajas temporales de operarios), se requiere configurar `trust proxy`, endurecer validaciones de entorno en producción y permitir suspender cuentas o revocar tokens sin eliminar el usuario.

## Decisión
1. **Guardrails de entorno en producción (`NODE_ENV=production`):**
   - `CORS_ORIGINS` no puede ser `*`.
   - `JWT_SECRET` debe tener al menos 32 caracteres.
   - `ENABLE_DOCS` es `false` por defecto en producción (Swagger UI no expuesto públicamente salvo habilitación explícita).
   - `TRUST_PROXY` configurable (default `1` en producción, `0` en desarrollo/test) para que `express-rate-limit` identifique la IP real del cliente.
2. **Estado de cuenta (`isActive`) y revocación (`tokenVersion`):**
   - `User` incorpora `isActive: boolean` (default `true`) y `tokenVersion: number` (default `0`, `select: false`).
   - El JWT incluye `tv: tokenVersion`; `authMiddleware` valida que el usuario exista, esté activo (`isActive === true`) y coincida `payload.tv === user.tokenVersion`.
   - Nuevos endpoints: `PATCH /api/v1/users/:id/status` (`admin`), `POST /api/v1/users/:id/revoke-sessions` (`admin`) y `POST /api/v1/auth/logout-all` (usuario autenticado).
   - No se puede suspender ni degradar al único `admin` activo ni auto-suspenderse (`409`).

## Consecuencias
- Revocación instantánea de sesiones comprometidas sin perder el historial del usuario ni depender de blacklists externas.
- Arranque *fail-fast* si falta hardening mínimo en producción.
