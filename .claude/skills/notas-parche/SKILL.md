---
name: notas-parche
description: Redacta notas de versión profesionales de ArtTracker desde commits verificables para documentación, interfaz existente y GitHub Release. Usar en releases o cuando el usuario pida "notas del parche", "novedades", "qué cambió" o detectar versiones sin documentar.
---

# Notas de parche

1. Ordenar tags por fecha y reunir commits desde el corte anterior. Si todavía
   no hay tags, usar el rango acordado con el usuario o el historial completo
   del producto sin inventar un límite.
2. Agrupar por beneficio: cartera y proyectos, cronograma, calendario, equipo y
   responsabilidades, bitácora, carga, control, escritorio y confiabilidad.
3. Redactar de cuatro a siete highlights: primero novedades, luego mejoras y
   finalmente correcciones. Consolidar series de commits; no hacer inventario.
4. Mantener sincronizadas solo las superficies que existan o hayan sido
   autorizadas: `docs/producto/versiones-app.md`, una fuente in-app de novedades y las
   notas de GitHub Release. Si una superficie no existe, registrarlo; no crear
   una función de producto fuera del alcance del release.
5. Verificar cualquier archivo ejecutable o fuente de interfaz con el build.

Escribir en español profesional y cálido. Explicar qué puede hacer mejor la
persona usuaria, no cómo está implementado. Evitar nombres de archivos,
funciones, SHAs, jerga de refactor y menciones a herramientas de IA. No atribuir
al corte cambios que no estén respaldados por commits o diff.
