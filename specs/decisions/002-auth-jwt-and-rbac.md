# ADR-002: Autenticación JWT, RBAC y Política de Caché

- **Estado:** Aceptada
- **Fecha:** 2026-12-06

## Contexto
La implementación anterior utilizaba `jwt-simple` + `moment` (paquetes legados), no aceptaba el prefijo `Bearer `, tenía un registro público que permitía auto-asignarse `admin`, y ejecutaba `express-expeditious` antes de `authMiddleware`, provocando filtración de datos privados cacheados a usuarios no autenticados.

## Decisión
1. **JWT estándar:** Migrar a `jsonwebtoken` firmando con `JWT_SECRET` y expiración configurable mediante `JWT_EXPIRES_IN` (ej. `7d`, `8h`). El header requerido es `Authorization: Bearer <token>`.
2. **Roles del dominio (RBAC):** Únicamente `operario` y `admin`.
3. **Alta restringida de usuarios:** Se elimina el registro público. Solo un `admin` autenticado puede crear cuentas (`POST /api/v1/users`). El primer `admin` se aprovisiona mediante un script explícito (`npm run seed:admin`) que lee variables de entorno.
4. **Caché:** Se retira `express-expeditious` de los endpoints autenticados y mutables del depósito. Si en el futuro se requiere caché de lectura, deberá ejecutarse **después** de autenticación/RBAC con clave segregada e invalidación explícita.
5. **Hardening:** `helmet`, `cors` configurable mediante `CORS_ORIGINS`, y `express-rate-limit` sobre `/api/v1/auth/login`.

## Consecuencias
- Elimina escalación de privilegios, IDOR y fuga de información vía caché.
- Reduce superficie de ataque en el despliegue interno/externo del depósito.
