---
name: auditoria-deuda
description: Mide periódicamente la deuda técnica de ArtTracker contra un baseline reproducible y prioriza correcciones sin mezclar implementación. Usar cuando el usuario pida auditoría, estado del código, deuda técnica, mantenibilidad o una revisión previa a una etapa de crecimiento.
disable-model-invocation: true
---

# Auditoría de deuda

Realizar una auditoría read-only salvo que el usuario pida actualizar el
baseline en `docs/tecnico/deuda-baseline.md`.

Medir ocho ejes:

1. build y pruebas: resultados, duración y suites omitidas;
2. tamaño de archivos: componentes, CSS y módulos de dominio que concentran
   demasiadas responsabilidades;
3. duplicación UI/CSS: controles, diálogos, fechas, tokens y reglas repetidas;
4. accesibilidad y consola: nombres, foco, contraste, errores y warnings;
5. dependencias y seguridad: paquetes, Electron, preload y exposición IPC;
6. persistencia y datos: migraciones, validación y compatibilidad histórica;
7. empaquetado: integridad, firma, tamaño y reproducibilidad;
8. documentación operativa: comandos, release y sincronía Claude/Codex.

Registrar commit, fecha, comandos, valores y comparación con el corte anterior.
Priorizar por impacto y costo: P0 bloqueo de datos/seguridad, P1 confiabilidad o
release, P2 mantenibilidad perceptible, P3 mejora oportunista. Separar hechos de
inferencias y no convertir la auditoría en un refactor no solicitado.
