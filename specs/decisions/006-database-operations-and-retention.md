# ADR-006: Operación de Base de Datos, Índices Controlados y Retención de Logs

- **Estado:** Aceptada
- **Fecha:** 2026-12-06

## Contexto
La creación automática de índices (`autoIndex: true`) en Mongoose puede causar bloqueos inesperados en despliegues de producción con colecciones grandes. Además, la colección inmutable `logs` requiere una política de retención configurable y un mecanismo claro de readiness para orquestadores.

## Decisión
1. **`autoIndex` deshabilitado en producción:** `mongoose.connect` configura `autoIndex: env.NODE_ENV !== 'production'`.
2. **Sincronización explícita de índices:** Script dedicado `npm run db:sync-indexes` (`src/scripts/syncIndexes.ts`) ejecutado como paso controlado de despliegue.
3. **Retención TTL de auditoría:** Índice TTL opcional sobre `logs.createdAt` controlado por `LOG_RETENTION_DAYS` (default `365`; `0` deshabilita expiración).
4. **Liveness vs Readiness:** `/health` reporta vida del proceso (`200`); `/ready` verifica `mongoose.connection.readyState === 1` (`200` listo / `503` no disponible).
5. **Runbook operativo:** Documentar backups en MongoDB Atlas (snapshots diarios + PITR) y pruebas periódicas de restauración en `docs/runbooks/production-ops.md`.

## Consecuencias
- Despliegues predecibles sin sorpresas de índices ni tráfico dirigido a instancias sin conexión a MongoDB.
