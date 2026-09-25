---
name: revamp-visual
description: Rediseña o pule una vista de ArtTracker con dirección profesional, implementación consistente y QA visual verificable. Usar cuando el usuario pida modernizar, sofisticar, reorganizar, hacer más profesional o corregir superposiciones, densidad, vacíos y jerarquía visual.
---

# Revamp visual

## Dirección

1. Leer `app/.claude/CLAUDE.md` y usar `frontend-design`; complementar con
   `emil-design-eng` para microinteracciones y `visual-ui-inspector` para QA.
2. Abrir la ruta real con `ver-ui` y capturar el estado previo. Revisar
   jerarquía, densidad, scroll, espacios vacíos, solapamientos, lenguaje,
   estados, lectura/edición y comportamiento compacto.
3. Declarar en tres a cinco líneas qué problema se corrige, qué se conserva y
   cómo se medirá la mejora. No duplicar navegación ni inventar una segunda
   identidad visual.

## Implementación

- Mantener Astryx y los tokens existentes como base; preferir componentes y
  variables compartidas sobre estilos aislados.
- Conservar macros y micros, trazabilidad y modelos Pulso.
- Separar inspectores de lectura de formularios de edición.
- Diseñar primero para la ventana de escritorio real y comprobar que los
  paneles tengan scroll intencional, no recortes accidentales.
- Evitar page-files monolíticos: extraer componentes cuando exista una frontera
  estable, no por fragmentación cosmética.

## QA

1. Ejecutar `cd app && npm run build`.
2. Verificar con `ver-ui` al menos el viewport objetivo y uno más compacto.
3. Revisar consola, foco, nombres accesibles, modales, scroll y estados vacíos.
4. Comparar antes/después y comprobar las interacciones críticas sin confirmar
   acciones destructivas sobre datos reales.
5. Reportar evidencia y pendientes; usar `cerrar-trabajo` solo a petición.
