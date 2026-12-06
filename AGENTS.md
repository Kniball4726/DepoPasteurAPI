# AGENTS.md — Reglas de Ingeniería y Gobierno SDD (DepoPasteurAPI)

Este documento define las **reglas innegociables** para cualquier agente de IA o desarrollador que modifique este repositorio.

---

## 1. Principio Central: Spec-Driven Development (SDD)

La carpeta [`specs/`](./specs/) es la **única fuente de verdad (*Single Source of Truth*)** del sistema.

- **Prohibido escribir código antes de la especificación:** Toda nueva funcionalidad, cambio de endpoint, modificación de modelo o ajuste de reglas de negocio **debe** reflejarse primero en:
  1. `specs/domain/<modulo>.spec.md` (reglas de negocio, matriz RBAC, invariantes y escenarios *Given / When / Then*).
  2. `specs/openapi.yaml` (contrato HTTP: rutas, métodos, parámetros, esquemas de entrada/salida, códigos de estado y seguridad).
  3. `specs/decisions/NNN-*.md` (si implica una decisión arquitectónica relevante).
- **Validación del contrato antes de codificar:** Ejecutar `npm run spec:lint` y garantizar cero errores antes de pasar a implementación.
- **Sin divergencias silenciosas:** Ningún endpoint puede devolver campos, códigos HTTP o reglas de permiso que contradigan `specs/openapi.yaml` o `specs/domain/*.spec.md`.

---

## 2. Flujo de Trabajo Obligatorio (6 Pasos)

Todo cambio no trivial debe seguir estrictamente este ciclo:

1. **Specify:** Crear o actualizar el spec de dominio y `specs/openapi.yaml`.
2. **Validate Spec:** Ejecutar `npm run spec:lint`.
3. **Plan:** Definir los archivos por capa respetando las fronteras modulares.
4. **Implement:** Implementar en TypeScript estricto (`strict: true`) siguiendo la arquitectura por módulos.
5. **Verify:** Ejecutar `npm run typecheck`, `npm run lint` y `npm test` (unitarios + integración/contrato contra cada escenario *Given/When/Then*).
6. **Refactor & Modularize (REGLA INNEGOCIABLE):** Una vez que todas las pruebas estén en verde, realizar un **pase dedicado de refactorización y modularidad** antes de dar por finalizada la tarea, y volver a ejecutar toda la batería de verificación (`spec:lint`, `typecheck`, `lint`, `test`).

---

## 3. Regla Innegociable: Refactorización Modular Post-Feature

**Ninguna feature o spec puede marcarse como terminada sin ejecutar su pase de refactorización modular.**

Checklist obligatorio de refactorización:
- [ ] **Cero código monolítico:** Delegar responsabilidades en unidades pequeñas y cohesivas (SRP). Si un archivo o función creció más allá de los umbrales, extraer helpers, mappers, policies o sub-servicios puros.
- [ ] **Fronteras estrictas entre capas:**
  - `*.routes.ts`: solo declara rutas, middlewares y delega al controlador.
  - `*.schema.ts`: solo validación de entrada y tipos DTO (Zod).
  - `*.controller.ts`: solo traduce HTTP (`req`/`res`) <-> llamadas al `service`. **Prohibido acceder a repositorios o modelos de Mongoose aquí.**
  - `*.service.ts`: solo lógica de negocio, invariantes, autorización de dominio y orquestación. **Prohibido importar `Request`/`Response` de Express aquí.**
  - `*.repository.ts`: solo persistencia y queries a Mongoose/MongoDB, retornando entidades limpias.
  - `*.model.ts`: solo definición de esquema e índices Mongoose.
- [ ] **Umbrales de tamaño y complejidad:**
  - Archivos de módulo: objetivo ≤ 150 líneas (máximo duro 200 líneas salvo justificación explícita).
  - Funciones/métodos: objetivo ≤ 35 líneas (máximo 50 líneas), baja complejidad ciclomática y retornos tempranos (*early returns*).
- [ ] **Cero duplicación y cero código muerto:** Eliminar imports sin usar, lógica repetida entre módulos (mover a `src/shared/`) y comentarios obsoletos.
- [ ] **Re-verificación completa:** Tras refactorizar, ejecutar nuevamente `npm run verify` (`spec:lint` + `typecheck` + `lint` + `test`) y confirmar 100% en verde.
- [ ] **Actualizar `MEMORY.md`:** Registrar cualquier nuevo módulo, contrato, ADR o cambio estructural relevante.

---

## 4. Guardrails de Seguridad y Calidad

- **TypeScript estricto:** Prohibido usar `any` implícito o explícito sin justificación documentada; validar siempre entradas externas con Zod.
- **Autenticación y RBAC:** Ningún middleware de caché o respuesta estática puede ejecutarse antes de `authMiddleware` / `roleMiddleware` en rutas privadas.
- **Roles válidos:** Únicamente `operario` y `admin`. Solo `admin` puede crear usuarios o cambiar roles.
- **Errores unificados:** Lanzar únicamente `AppError` (o subclases en `src/shared/errors/`) para que `errorMiddleware` responda siempre `{ error: { code, message, details? } }`.
- **Logging seguro:** Usar el logger estructurado (`src/shared/logger/`). Prohibido `console.log` en `src/` y prohibido loguear contraseñas, hashes o tokens JWT.
- **Soft-delete consistente:** Las entidades de negocio (`User`, `Pedido`, `Storage`) usan `deletedAt: Date | null`. Toda query normal filtra `deletedAt: null`.
