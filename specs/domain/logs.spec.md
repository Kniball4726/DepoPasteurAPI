# Spec de Dominio: Auditoría (`logs`)

## 1. Propósito
Registrar de forma inmutable las acciones relevantes realizadas sobre usuarios, autenticación, pedidos y archivos para trazabilidad operativa del depósito.

## 2. Matriz RBAC

| Operación | Endpoint | `operario` | `admin` |
|---|---|:---:|:---:|
| Listar logs de auditoría | `GET /api/v1/logs` | No | Sí |

## 3. Modelo y Eventos Auditados

Campos de `Log`:
- `userId`: `ObjectId | null` ref `User` (`null` en intentos de login fallidos con usuario inexistente).
- `username`: `string` (o email intentado en login fallido).
- `action`: string estandarizado:
  - `LOGIN_SUCCESS`, `LOGIN_FAILED`, `SESSIONS_REVOKED`
  - `USER_CREATED`, `USER_UPDATED`, `USER_ROLE_CHANGED`, `USER_STATUS_CHANGED`, `USER_PASSWORD_CHANGED`, `USER_DELETED`
  - `PEDIDO_CREATED`, `PEDIDO_UPDATED`, `PEDIDO_DELETED`
  - `STORAGE_UPLOADED`, `STORAGE_DELETED`
- `module`: `auth | users | pedidos | storages`.
- `resourceId`: `string | null`.
- `metadata`: objeto sanitizado (sin contraseñas ni tokens).
- `createdAt`: fecha automática.

### Reglas
1. Los registros de `logs` son **inmutables** (no existen endpoints `PUT`/`PATCH`/`DELETE`).
2. `GET /api/v1/logs` soporta paginación (`page`, `limit`) y filtros (`module`, `action`, `userId`), ordenados por `createdAt` descendente.
3. Un fallo transitorio al persistir un log no debe tumbar la operación principal si ya se completó, pero sí debe reportarse al logger estructurado.
4. Retención TTL configurable mediante `LOG_RETENTION_DAYS` (default `365` días; `0` deshabilita expiración automática).

## 4. Criterios de Aceptación (Given / When / Then)

- **Escenario L1 — Registro automático en acciones clave:**
  *Given* un `operario` autenticado que crea un pedido, *When* `admin` consulta `GET /api/v1/logs?module=pedidos`, *Then* encuentra un evento `PEDIDO_CREATED` con `resourceId` igual al ID del pedido creado.
- **Escenario L2 — Acceso restringido a admin:**
  *Given* un `operario` autenticado, *When* llama a `GET /api/v1/logs`, *Then* recibe `403` (`FORBIDDEN`).
