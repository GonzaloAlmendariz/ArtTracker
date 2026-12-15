# Documentación de ArtTracker

Cuatro carpetas: lo que define el producto, lo técnico, los registros de los
loops de mejora y lo histórico. Si un documento contradice al código, manda el
código.

## Producto (`producto/`)

| Documento | Para qué |
| --- | --- |
| [Núcleo de producto](producto/nucleo-producto.md) | Qué es ArtTracker, para quién y qué entra en el núcleo |
| [Decisiones del dueño](producto/decisiones.md) | Lo que falta decidir y lo ya decidido; se pregunta antes de la tanda que frena |
| [Sesión de decisiones](producto/sesion-decisiones/README.md) | Las preguntas abiertas de los loops con capturas, para contestarlas de una vez |
| [Plan para el equipo, versión 1](producto/equipo-plan-v1.md) | Las tandas para llevar ArtTracker al equipo |
| [Propuesta para el equipo](producto/equipo-propuesta.md) | Diseño y funciones de ArtTracker como espacio del equipo |
| [Modelo de trabajo y revisión](producto/plan-trabajo-y-revision.md) | Fases, macros, micros, entregables, series y reporte diario |
| [Esperas, plazos y rondas](producto/plan-esperas-plazos-y-rondas.md) | Cómo se modelan las esperas de otros y las rondas de data |
| [Ir y volver](producto/navegacion-ir-y-volver.md) | Regla de los enlaces entre secciones |
| [Notas rápidas](producto/notas-rapidas.md) | Notas durante una reunión |
| [Catálogo de visualizaciones](producto/catalogo-visualizaciones.md) | Gráficos que usa la app |
| [Versiones](producto/versiones-app.md) | Notas de cada versión |

## Técnico (`tecnico/`)

| Documento | Para qué |
| --- | --- |
| [API y conector para agentes](tecnico/api.md) | API REST y MCP de la versión web |
| [Agentic OS](tecnico/agentic-os.md) | Cómo se sincronizan las skills de Claude y Codex |
| [Guía de diseño común](tecnico/guia-diseno.md) | Criterios de diseño y de revisión que comparte con FlowTracker |
| [Contrato de armonía visual](tecnico/contrato-armonia-visual.md) | Reglas de espaciado, jerarquía y componentes |
| [Guía de UI de escritorio](tecnico/guia-general-ui-alto-sidebar-secciones-pestanas.md) | Barra lateral, secciones y pestañas |
| [Patrón de navegación](tecnico/patron-shell-navegacion-reutilizable.md) | Shell y navegación secundaria reutilizable |
| [Censo de jerga](tecnico/censo-jerga.md) | Palabras que la interfaz evita (lo vigila `qa:jerga`) |
| [Loops de reparación](tecnico/loops-reparacion.md) | Cómo se corrige un fallo de forma acotada |
| [Baseline de deuda](tecnico/deuda-baseline.md) | Punto de partida de la auditoría de deuda técnica |

## Loops de mejora (`loops/`)

Cada `loop-<tema>.md` guarda la vara, el tablero, el registro y lo que quedó
abierto de una tanda de mejoras. `CLAUDE.md` indica cuáles siguen abiertos.

## Historial (`historial/`)

Planes y auditorías que ya se ejecutaron o quedaron atrás. Se conservan como
contexto; no describen la app actual.
