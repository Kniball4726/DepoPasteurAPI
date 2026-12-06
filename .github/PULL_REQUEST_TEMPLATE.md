## Resumen del cambio

<!-- Describe brevemente el objetivo del PR y qué spec o issue implementa. -->

## Checklist SDD y Refactorización Obligatoria (`AGENTS.md`)

- [ ] **Specify:** Se actualizó `specs/domain/*.spec.md`, `specs/openapi.yaml` y (si aplica) `specs/decisions/NNN-*.md`.
- [ ] **Validate Spec:** `npm run spec:lint` pasa con 0 errores y 0 warnings.
- [ ] **Tests:** Se agregaron/actualizaron tests unitarios y de contrato cubriendo todos los escenarios *Given / When / Then*.
- [ ] **Refactorización Modular (INNEGOCIABLE):** Se realizó el pase de refactorización post-feature (sin código monolítico, archivos ≤ 150 líneas, fronteras estrictas entre `routes / schema / controller / service / repository / model`).
- [ ] **Verificación completa:** `npm run verify` y `npm run build` pasan 100% en verde después de refactorizar.
- [ ] **Memoria viva:** Se actualizó `MEMORY.md` si hubo cambios estructurales, de contrato o nuevas decisiones.
