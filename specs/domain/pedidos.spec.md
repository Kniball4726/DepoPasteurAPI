# Spec de Dominio: Pedidos (`pedidos`)

## 1. Propósito
Registrar, consultar, actualizar estados y administrar los pedidos despachados o preparados en el depósito de Web Supplements (Pasteur 731).

## 2. Matriz RBAC

| Operación | Endpoint | `operario` | `admin` |
|---|---|:---:|:---:|
| Crear pedido | `POST /api/v1/pedidos` | Sí | Sí |
| Listar pedidos (con filtros y paginación) | `GET /api/v1/pedidos` | Sí | Sí |
| Ver detalle de un pedido | `GET /api/v1/pedidos/:id` | Sí | Sí |
| Actualizar pedido / cambiar estado | `PATCH /api/v1/pedidos/:id` | Sí | Sí |
| Eliminar pedido (soft-delete) | `DELETE /api/v1/pedidos/:id` | No | Sí |

## 3. Modelo e Invariantes

Campos de `Pedido`:
- `nota_pedido`: `number` (entero positivo, obligatorio, **único** entre pedidos activos `deletedAt: null`).
- `num_pedido`: `number` (entero positivo, obligatorio, **puede repetirse**).
- `cliente`: `string` (obligatorio, 1..150 caracteres).
- `bultos`: `number` (entero `>= 1`, obligatorio).
- `logistica`: `string` (obligatorio, 1..100 caracteres).
- `estado`: enum `pendiente | en_preparacion | despachado | entregado | cancelado` (default: `pendiente`).
- `createdBy`: `ObjectId` ref `User` (asignado automáticamente desde el JWT del usuario autenticado; nunca modificable por el cliente).
- `updatedBy`: `ObjectId` ref `User` (actualizado automáticamente en cada modificación).
- `nota`: `string` opcional (máx. 500 caracteres).
- `archivo`: `ObjectId` opcional ref `Storage` (debe corresponder a un archivo activo existente si se provee; `null` permite desasociarlo).
- `deletedAt`: `Date | null`.

### Máquina de Estados (`estado`)
Transiciones permitidas:
- `pendiente` -> `en_preparacion`, `despachado`, `cancelado`
- `en_preparacion` -> `despachado`, `cancelado`, `pendiente`
- `despachado` -> `entregado`, `cancelado`
- `entregado` -> *(estado terminal; no admite cambios de estado)*
- `cancelado` -> *(estado terminal; no admite cambios de estado)*

Intentar una transición inválida responde `422 Unprocessable Entity` (`INVALID_STATE_TRANSITION`).

### Listado, Filtros y Paginación (`GET /api/v1/pedidos`)
- Query params opcionales:
  - `page` (entero >= 1, default `1`)
  - `limit` (entero 1..100, default `20`)
  - `estado` (uno de los estados válidos)
  - `logistica` (búsqueda case-insensitive parcial)
  - `cliente` (búsqueda case-insensitive parcial)
  - `nota_pedido` (coincidencia exacta)
  - `num_pedido` (coincidencia exacta)
  - `sortBy` (`createdAt` | `nota_pedido` | `bultos` | `estado`, default `createdAt`)
  - `sortOrder` (`asc` | `desc`, default `desc`)
- Si no hay resultados, devuelve `200 OK` con `data: []` y `meta.total = 0`.

## 4. Criterios de Aceptación (Given / When / Then)

- **Escenario P1 — Creación de pedido por operario:**
  *Given* un `operario` autenticado, *When* envía un pedido válido a `POST /api/v1/pedidos`, *Then* recibe `201` con `estado: "pendiente"` y `createdBy` igual al usuario del token.
- **Escenario P2 — `nota_pedido` duplicada vs `num_pedido` repetido:**
  *Given* un pedido activo con `nota_pedido: 1001` y `num_pedido: 500`, *When* se crea otro con `nota_pedido: 1001`, *Then* recibe `409` (`PEDIDO_DUPLICADO`). *When* se crea otro con `nota_pedido: 1002` y `num_pedido: 500`, *Then* recibe `201`.
- **Escenario P3 — Validación de `bultos` y `archivo`:**
  *Given* un usuario autenticado, *When* envía `bultos: 0` o un `archivo` con ID inexistente, *Then* recibe `400` (`VALIDATION_ERROR`) o `404` (`STORAGE_NOT_FOUND`) respectivamente.
- **Escenario P4 — Operario lista y edita pedidos de otro usuario:**
  *Given* un pedido creado por `admin` o por otro operario, *When* un `operario` llama a `GET /api/v1/pedidos` y `PATCH /api/v1/pedidos/:id` cambiando `estado` a `en_preparacion`, *Then* recibe `200` y `updatedBy` refleja al operario editor.
- **Escenario P5 — Transición de estado inválida:**
  *Given* un pedido en estado `entregado`, *When* se intenta cambiar `estado` a `cancelado`, *Then* recibe `422` (`INVALID_STATE_TRANSITION`).
- **Escenario P6 — Borrado restringido a admin:**
  *Given* un `operario` autenticado, *When* llama a `DELETE /api/v1/pedidos/:id`, *Then* recibe `403` (`FORBIDDEN`). *Given* un `admin`, *When* llama a `DELETE /api/v1/pedidos/:id` de un pedido existente, *Then* recibe `200` con soft-delete aplicado; si el ID no existe recibe `404`.
- **Escenario P7 — Acceso no autenticado bloqueado siempre:**
  *Given* que un usuario autenticado acaba de consultar `GET /api/v1/pedidos`, *When* un cliente sin token llama a `GET /api/v1/pedidos`, *Then* recibe `401` (sin filtración por caché).
