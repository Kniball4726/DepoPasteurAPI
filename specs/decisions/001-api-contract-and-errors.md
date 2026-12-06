# ADR-001: Contrato HTTP, Versionado y Formato de Errores

- **Estado:** Aceptada
- **Fecha:** 2026-12-06

## Contexto
La versión inicial de DepoPasteurAPI presentaba rutas en singular en los comentarios y plural en el código, envelopes JSON inconsistentes (`msg`, `message`, objetos crudos, `usernmame`), uso de `403` para todo tipo de error y retorno de `404` cuando un listado estaba vacío.

## Decisión
1. **Versionado:** Todas las rutas de negocio se exponen bajo `/api/v1/<recurso>`. Se agregan `/health` y `/api/docs`.
2. **Envelope de éxito:**
   - Recurso único o acción: `{ "data": <objeto> }`
   - Listado paginado: `{ "data": [<objetos>], "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }`
   - Listado vacío responde siempre `200 OK` con `data: []`.
   - Eliminación responde `200 OK` con `{ "data": { "id": "...", "deleted": true } }` (o recurso eliminado cuando aplique).
3. **Envelope único de error y trazabilidad (`X-Request-Id`):**
   - Toda respuesta HTTP incluye el header `X-Request-Id` (respetando uno entrante válido o generando un UUID v4).
   - Toda respuesta de error incluye `requestId` para correlación directa con logs y alertas:
   ```json
   {
     "error": {
       "code": "VALIDATION_ERROR",
       "message": "Los datos enviados no son válidos.",
       "requestId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
       "details": [{ "field": "bultos", "message": "Debe ser un entero mayor o igual a 1" }]
     }
   }
   ```
4. **Códigos HTTP semánticos:** `200`, `201`, `400`, `401`, `403`, `404`, `409`, `413`, `415`, `422`, `429`, `500`.
5. **Validación:** Zod es la librería estándar para validar `body`, `params`, `query` y variables de entorno, manteniendo sincronía directa con `specs/openapi.yaml`.

## Consecuencias
- Clientes y tests cuentan con contratos predecibles.
- Se elimina cualquier `handleHttpError` disperso en controladores; todo error fluye hacia `error.middleware.ts`.
