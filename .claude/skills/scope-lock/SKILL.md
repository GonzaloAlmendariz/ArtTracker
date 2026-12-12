---
name: scope-lock
description: Acota una feature, corrección o refactor no trivial de ArtTracker antes de editar, con archivos previstos, exclusiones, riesgo, validación y stopping rule. Usar al iniciar trabajo complejo, cuando el árbol ya contiene cambios o cuando el usuario pida trabajar con alcance controlado.
---

# Scope lock

1. Inspeccionar `git status --short` y `git diff --stat`. Identificar cambios a
   preservar y no asumir que todo el árbol pertenece a la solicitud actual.
2. Elegir el baseline más estrecho de `docs/tecnico/loops-reparacion.md` que pueda
   detectar el problema antes del cambio; ejecutar o justificar su omisión.
3. Mostrar:
   ```text
   SCOPE LOCK
   Módulo:
   Archivos previstos:
   Explícitamente fuera:
   Riesgo principal:
   Validación mínima:
   Stopping rule:
   ```
4. Si existen al menos dos líneas independientes, usar `orquestar-trabajo` y
   congelar ownership antes de delegar. Si el contrato o los archivos se
   solapan, trabajar en serie.
5. Registrar cada iteración con comportamiento, decisión, archivos, evidencia,
   resultado y siguiente acción. Un hallazgo fuera del scope se documenta; no
   se arregla silenciosamente.
6. Cerrar con el gate proporcional y sugerir `cerrar-trabajo` solo si el usuario
   quiere convertir la unidad en commits.

Para ArtTracker, tratar `app/src/lib/store.jsx`, `app/src/lib/domain.js`,
`app/electron/persistence.cjs`, `app/src/app/theme.css` y `app/package.json`
como contratos compartidos: una sola persona o agente los posee por oleada.
