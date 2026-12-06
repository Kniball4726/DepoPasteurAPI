# Política de Seguridad — DepoPasteurAPI

## Versiones Soportadas

| Versión | Soportada |
| ------- | --------- |
| 2.x     | Sí        |
| < 2.0   | No        |

## Controles de Seguridad Implementados

- Autenticación mediante JWT (`jsonwebtoken`) con `Authorization: Bearer <token>` y validación por solicitud de usuario activo (`deletedAt: null`), cuenta habilitada (`isActive: true`) y versión de sesión (`tokenVersion`) para revocación inmediata.
- Control de acceso basado en roles (`operario`, `admin`) sin registro público; únicamente `admin` crea usuarios, cambia roles, suspende cuentas o revoca sesiones.
- Contraseñas hasheadas con `bcryptjs` (nunca expuestas en respuestas, logs ni eventos de Sentry/Slack).
- Guardrails *fail-fast* de producción en variables de entorno: prohíbe `CORS_ORIGINS=*`, exige `JWT_SECRET >= 32` caracteres, configura `trust proxy` y deshabilita Swagger UI y `/uploads` público por defecto en `NODE_ENV=production`.
- Validación estricta de entrada con Zod (`.strict()`), `helmet` y `express-rate-limit` sobre `/api/v1/auth/login`.
- Carga segura de archivos con buffering en memoria, whitelist MIME, límite de tamaño y descargas privadas autenticadas (`StorageProvider` local o S3/R2).
- Trazabilidad mediante `X-Request-Id` y redacción automática de credenciales en `pino` y `@sentry/node`.

## Reportar una Vulnerabilidad

Si detectas una vulnerabilidad de seguridad, no abras un issue público. Repórtala directamente al mantenedor del repositorio indicando:
1. Descripción detallada y pasos de reproducción.
2. Endpoint o módulo afectado e impacto estimado.
3. Evidencia o prueba de concepto (sin incluir credenciales reales).

Se confirmará recepción en un plazo máximo de 72 horas hábiles.
