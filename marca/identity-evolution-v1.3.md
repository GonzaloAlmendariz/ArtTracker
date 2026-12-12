# ArtTracker — propuesta de evolución de identidad 1.3

| Campo | Valor |
| --- | --- |
| Modo | `evolution` |
| Estado | `frozen` — refreeze aprobado por el dueño el 12 de diciembre de 2026 (D25) |
| Fecha | 19 de julio de 2026 |
| Fuente de producto | `docs/producto/nucleo-producto.md` |
| Identidad vigente | `marca/identity.json` 1.2.0 `frozen` |

## Por qué existe esta propuesta

La identidad congelada 1.2.0 describe a ArtTracker principalmente como una vista de
mando para proyectos cuantitativos y declara `Puerto` y `Carga` como nombres
operativos. El producto observado y el núcleo aprobado son más amplios: ArtTracker
opera una cartera de investigación y consultoría, y su resultado es permitir
decidir a tiempo, no solo mostrar seguimiento.

La navegación implementada adopta `Cartera` y `Capacidad` como labels públicos,
manteniendo `Puerto` y `Carga` como aliases de transición. Esto cambia semántica
y arquitectura, pero no requiere cambiar territorio, marca, paleta, tipografía,
geometría, motion ni plataforma.

## Antes → después propuesto

| Contrato | 1.2.0 vigente | 1.3.0 propuesto |
| --- | --- | --- |
| Propósito | Dar al analista una vista de mando sobre proyectos cuantitativos, tareas, carga y bitácora. | Permitir al analista o líder de cartera detectar desviaciones y decidir a tiempo sobre proyectos de investigación y consultoría en un sistema local y trazable. |
| Promesa | Todo el paralelismo del equipo, legible en una pantalla. | Se conserva: es una promesa de experiencia subordinada al objetivo de decisión. |
| Posicionamiento | Herramienta especializada del equipo cuantitativo. | Centro operativo local-first para una cartera de investigación y consultoría; conserva la especialización de etapas, macros, micros, capacidad y memoria. |
| Navegación | Puerto, Proyectos, Calendario, Equipo, Bitácora y Carga; solo Puerto y Proyectos tienen secciones. | Cartera, Proyectos, Calendario, Equipo, Capacidad y Bitácora; todos exponen destinos estables cuando existe una intención recuperable. |
| Vocabulario | La metáfora puede vivir en nombres de módulo como Puerto. | La metáfora queda en marca y aliases; los labels operativos principales son literales. |
| Éxito | Lectura desde Puerto, registro y carga visibles. | Conserva esos umbrales y añade encontrabilidad de destinos, coherencia de escala y recuperación de contexto. |

## Arquitectura que debe incorporarse al manifiesto

```text
Cartera
├── Resumen
├── Alertas
├── (Flujo) Oportunidades · Proyectos por etapa
├── Cronograma maestro
├── (Desempeño) Salud de cartera · Indicadores y cobertura
└── Comité de cartera
Proyectos/:projectId
├── Datos y alcance
├── Equipo y roles
├── Plan de trabajo
├── Cronograma
├── Insumos y entregables
└── Control y riesgos
Calendario ─ Calendario · Conflictos
Equipo ─ Personas y tareas · Cobertura de roles · Directorio y grupos
Capacidad ─ Diagnóstico · Ajustes propuestos
Bitácora ─ Registro · Seguimiento
```

Los grupos `Flujo` y `Desempeño` no son rutas. Mes/Semana/Agenda y 4/8/12
semanas siguen siendo controles internos. `Puerto`, `Ficha`, `Actividades`,
`Control`, `Responsabilidades`, `Gestión del equipo` y `Carga` permanecen como
aliases durante la migración, no como una segunda arquitectura.

## Evidencia y decisión propuesta

- **Evidencia de producto:** `docs/producto/nucleo-producto.md`, diagnóstico y objetivo
  actualizado al 19 de julio de 2026.
- **Evidencia de código:** `app/src/app/navigation.js` y sus pruebas de rutas,
  aliases y grupos.
- **Decisión de brief:** el encargo del propietario autoriza ejecutar el núcleo
  y la nueva IA; puede registrarse como gate de brief aprobado.
- **Decisión de freeze:** permanece pendiente. Un agente no puede atribuirse la
  aprobación humana del refreeze.

## Cambios canónicos al aprobar

1. Reabrir `marca/identity.json` 1.2.0 en modo `evolution` y estado
   `proposed`.
2. Actualizar `brief`, `strategy.positioning`, `systems.voice` y
   `architecture.navigation`; preservar las decisiones y evidencia anteriores.
3. Añadir evidencia estable del núcleo y del contrato de navegación, una
   decisión de brief y una decisión de freeze todavía `proposed`.
4. Tras aprobación humana explícita, pasar a `frozen`, incrementar a 1.3.0,
   recalcular el hash y recompilar todos los mirrors/outputs de forma
   determinista.
5. Ejecutar la validación canónica y la auditoría de identidad antes de tratar
   los artefactos generados como vigentes.

No se edita silenciosamente el JSON congelado ni se actualizan hashes de
artefactos sin recompilarlos. Hasta el refreeze, el núcleo de producto gobierna
la IA y la identidad 1.2.0 continúa gobernando el sistema visual.

## Adenda visual

El 12 de diciembre de 2026 el dueño aprobó el refreeze 1.3 junto con la
investigación de estética de ese día (D25). Además del propósito y el
posicionamiento de arriba, la 1.3 cambia la ejecución visual: tres pesos
tipográficos, sin rótulos en MAYÚSCULAS sobre los títulos, tinta 2 separada
de la 3, radios 6/8/12/16, dos sombras, primario plano, color de proyecto
apagado al pintar, oscuro tranquilo y movimiento en tres duraciones. El detalle
está en `CHANGELOG-identidad.md` › D25. La navegación de arriba quedó superada
por las olas 1 y 2 (`app/src/app/navigation.js` manda).
