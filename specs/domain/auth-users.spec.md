# Spec de Dominio: Autenticación y Usuarios (`auth` & `users`)

## 1. Propósito
Gestionar el acceso seguro al sistema mediante JWT y la administración de cuentas de operarios y administradores del depósito.

## 2. Roles y Matriz RBAC

Roles válidos: `operario`, `admin`.

| Operación | Endpoint | Público | `operario` | `admin` |
|---|---|:---:|:---:|:---:|
| Iniciar sesión | `POST /api/v1/auth/login` | Sí | Sí | Sí |
| Cerrar todas mis sesiones | `POST /api/v1/auth/logout-all` | No | Sí | Sí |
| Ver perfil propio | `GET /api/v1/users/me` | No | Sí | Sí |
| Editar perfil propio | `PATCH /api/v1/users/me` | No | Sí | Sí |
| Cambiar contraseña propia | `PATCH /api/v1/users/me/password` | No | Sí | Sí |
| Crear usuario | `POST /api/v1/users` | No | No | Sí |
| Listar usuarios | `GET /api/v1/users` | No | No | Sí |
| Ver usuario por ID | `GET /api/v1/users/:id` | No | No | Sí |
| Actualizar usuario por ID | `PATCH /api/v1/users/:id` | No | No | Sí |
| Cambiar rol de usuario | `PATCH /api/v1/users/:id/role` | No | No | Sí |
| Suspender / reactivar usuario | `PATCH /api/v1/users/:id/status` | No | No | Sí |
| Revocar sesiones de usuario | `POST /api/v1/users/:id/revoke-sessions` | No | No | Sí |
| Eliminar usuario (soft-delete) | `DELETE /api/v1/users/:id` | No | No | Sí |

## 3. Reglas de Negocio e Invariantes

1. **Sin registro público:** No existe endpoint público `/register`. Solo un `admin` autenticado crea nuevos usuarios. El primer `admin` se crea mediante el script `seed:admin`.
2. **Unicidad:** `email` (normalizado en minúsculas) y `dni` (entero positivo) son únicos entre usuarios activos (`deletedAt: null`). Intentar duplicarlos retorna `409 Conflict` (`USER_ALREADY_EXISTS`).
3. **Rol por defecto:** Si `admin` omite `role` al crear un usuario, se asigna `operario`.
4. **Seguridad de contraseñas:**
   - Mínimo 8 caracteres.
   - Nunca se devuelve `password` en ninguna respuesta ni log.
   - Siempre se persiste hasheada con `bcryptjs` (cost >= 10).
   - En `PATCH /api/v1/users/me/password` debe validarse `currentPassword` antes de actualizar.
5. **Protección contra privilegios y auto-bloqueo:**
   - `PATCH /api/v1/users/me` solo permite editar `username` e `imagen` (ignora/rechaza `role`, `password`, `dni`, `email`).
   - Un `admin` no puede eliminarse ni suspenderse a sí mismo, ni degradar/suspender al único `admin` activo (`409 Conflict`).
6. **Autenticación, suspensión y revocación:**
   - `POST /api/v1/auth/login` responde `401 Unauthorized` (`INVALID_CREDENTIALS`) ante email inexistente o contraseña errónea, y `401 ACCOUNT_SUSPENDED` si `isActive === false`.
   - El payload JWT contiene `{ sub: userId, role, tv: tokenVersion }` con expiración `JWT_EXPIRES_IN`.
   - Si el usuario fue eliminado (`deletedAt != null`), suspendido (`isActive === false`) o su `tokenVersion` cambió (`tv !== tokenVersion`), su token deja de ser válido (`401`).

## 4. Criterios de Aceptación (Given / When / Then)

- **Escenario A1 — Login exitoso:**
  *Given* un usuario activo con credenciales válidas, *When* llama a `POST /api/v1/auth/login`, *Then* recibe `200` con `{ data: { token, user: { id, username, email, dni, role, imagen } } }` sin `password` y con el campo `username` correctamente escrito.
- **Escenario A2 — Credenciales inválidas:**
  *Given* un email inexistente o contraseña incorrecta, *When* llama a `POST /api/v1/auth/login`, *Then* recibe `401` con `error.code = "INVALID_CREDENTIALS"`.
- **Escenario A3 — Alta restringida a admin:**
  *Given* un usuario autenticado con rol `operario`, *When* intenta `POST /api/v1/users`, *Then* recibe `403` (`FORBIDDEN`).
- **Escenario A4 — Creación exitosa de operario por admin:**
  *Given* un `admin` autenticado, *When* envía datos válidos a `POST /api/v1/users`, *Then* recibe `201` con el usuario creado (rol `operario` por defecto) y contraseña hasheada en DB.
- **Escenario A5 — Duplicado de email o DNI:**
  *Given* un `email` o `dni` ya registrado, *When* `admin` intenta crear otro usuario con el mismo valor, *Then* recibe `409` (`USER_ALREADY_EXISTS`).
- **Escenario A6 — Cambio de rol controlado:**
  *Given* un `admin` autenticado y un `operario` existente, *When* llama a `PATCH /api/v1/users/:id/role` con `{ role: "admin" }`, *Then* recibe `200` con el rol actualizado y se registra evento en auditoría.
- **Escenario A7 — Prevención de IDOR y elevación en `/me`:**
  *Given* un `operario` autenticado, *When* intenta enviar `role: "admin"` en `PATCH /api/v1/users/me`, *Then* recibe `400` (`VALIDATION_ERROR`) o el campo es rechazado por esquema estricto.
- **Escenario A8 — Cambio de contraseña con hash:**
  *Given* un usuario autenticado, *When* llama a `PATCH /api/v1/users/me/password` con `currentPassword` válida y `newPassword`, *Then* recibe `200` y puede iniciar sesión con la nueva contraseña (almacenada como hash bcrypt).
- **Escenario A9 — Soft-delete de usuario:**
  *Given* un `admin` eliminando a otro usuario válido, *When* llama a `DELETE /api/v1/users/:id`, *Then* recibe `200`, `deletedAt` se establece, el usuario deja de aparecer en listados y su JWT deja de autenticar (`401`).
- **Escenario A10 — Suspensión y revocación inmediata de sesiones:**
  *Given* un `operario` con JWT vigente, *When* `admin` llama a `PATCH /api/v1/users/:id/status` con `{ isActive: false }`, *Then* su JWT y nuevos intentos de login responden `401` (`ACCOUNT_SUSPENDED`). *When* se reactiva y se ejecuta `POST /api/v1/users/:id/revoke-sessions` o `POST /api/v1/auth/logout-all`, *Then* cualquier token previo responde `401` (`TOKEN_REVOKED`).
