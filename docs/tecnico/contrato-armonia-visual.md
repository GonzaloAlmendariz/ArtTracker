# ArtTracker — Contrato de Armonía Visual

| Campo | Valor |
| --- | --- |
| Versión | 1.0.0 |
| Fecha | 21 de julio de 2026 |
| Autoridad | `govern-visual-harmony` (capa compositiva de la identidad) |
| Identidad gobernada | `marca/identity.json` v1.2.0 (frozen) — este contrato no toca color, marca ni semántica |
| Referencias de dirección | `referencias/Ideas_Frontend/ANALISIS.md` + `docs/historial/qa-visual-tabs_21_07.md` + `docs/tecnico/patron-shell-navegacion-reutilizable.md` |
| Alcance | 5 módulos · 26 destinos actuales · inspectores, workbenches y estados vacíos |
| Builders obligados | Primitivas compartidas (`theme.css`, `ui.jsx`) e implementación por módulo |

Este contrato es **normativo**: toda subtab debe poder auditarse contra sus
reglas con evidencia medible (clases presentes, dueños de scroll, alturas
computadas). No introduce una segunda identidad: gobierna la geometría con los
tokens ya ratificados en `tokens.css`.

## 1. Diagnóstico que motiva el contrato

1. Solo 5 vistas adoptan `page-frame-body.es-workbench` (alto completo, scroll
   interno). El resto usa el scroll de página del `page-frame-body`, con pilas
   de tarjetas de altura intrínseca: columnas hermanas terminan con **alturas
   dispares** y aparecen **vacíos pasivos** bajo la columna corta.
2. Los estados sin datos usan `empty-state` con padding propio, pero al vivir
   en tarjetas de altura intrínseca **colapsan la composición** en lugar de
   ocupar la celda completa que ocuparía el dato.
3. La tipografía está tokenizada, pero conviven títulos de panel expresados a
   veces como `.section-title`, a veces como `<strong>` o `h3/h4` ad hoc: la
   **voz tipográfica no es uniforme** entre subtabs.
4. Las referencias (`Ideas_Frontend`) muestran la meta: shell estable, el
   contenido siempre ocupa el lienzo completo y **cada región gestiona su
   propio desborde** sin que la página crezca.

## 2. Baseline geométrico recuperado (no se impone; se recupera)

- **Escala de espaciado:** `--space-1…--space-9` (tokens.css). Es la única
  fuente de separación; `--content-gutter` es el gutter entre regiones.
- **Módulo de grilla:** `--grid-module` = `space-9 + space-6`; raíles de
  columna nombrados (`--column-label`, `--column-project`, `--column-context*`,
  `--column-inspector*`) — los anchos de paneles laterales SIEMPRE usan estos
  raíles.
- **Alturas de fila:** `--row-compact/standard/relaxed/comfortable/tall`.
- **Tipos:** `--text-display · kpi · title · section · body · note · caption ·
  micro` con jerarquía por peso (680/650/640/600 títulos · 500 labels · 400
  cuerpo).
- **Radios:** `--radius-compact/small/medium/card/panel/overlay/pill`.
- **Motion:** firma PageFrame (`route-enter/forward/back`, header 150 ·
  toolbar 160 · body 190).

## 3. Los diez principios, vinculados (MUST)

| # | Principio | Regla vinculante en ArtTracker |
| --- | --- | --- |
| 1 | Grilla | Todo subtab monta `page-frame` (+`has-toolbar` si aplica). El cuerpo es una **grilla de vista** (`view-grid`) que reparte el 100 % del alto con `minmax(0, 1fr)`; nada queda "flotando" fuera de la grilla. |
| 2 | Escala de espaciado | Solo `var(--space-*)`/`--content-gutter`. Cero literales `px` de separación nuevos (gate `check-visual-kit` vigente). |
| 3 | Alineación | Los bordes de paneles caen en los raíles nombrados; los laterales usan `--column-context*`/`--column-inspector*`. Texto y números alineados a la izquierda; números tabulares (`tnum`) en columnas de datos. |
| 4 | Proximidad | Dentro de un panel: título↔cuerpo a `--space-2/3`; entre paneles: `--content-gutter`. La distancia intra-grupo SIEMPRE menor que la inter-grupo. |
| 5 | Repetición | Un solo vocabulario de superficie: `panel` (región de trabajo), `card` (objeto discreto), `mod-kpi-band` (lectura ejecutiva), `view-toolbar` (controles), `inspector` (detalle). Prohibido inventar variantes locales que dupliquen estos roles. |
| 6 | Gestalt | Cada región cerrada (panel con borde) es una unidad de sentido con UNA pregunta; el ojo recorre header → dominante → detalle. Sin tarjetas anidadas en tarjetas. |
| 7 | Balance | En una misma fila de la grilla, los paneles hermanos se **estiran a la misma altura** (`stretch`); el interior absorbe el sobrante con su región flexible. Prohibidas alturas fijas en paneles hermanos y prohibido el vacío pasivo bajo una columna corta. |
| 8 | Jerarquía | Por vista: 1 dominante (respuesta sobre el pliegue), 2–4 secundarias, resto detalle. Tipografía: `module-heading` (título de ruta) → `.section-title` (título de panel) → `.micro-label` (etiqueta) → cuerpo `--text-note/body`. Ninguna otra voz para esos roles. |
| 9 | Tokens | Geometría solo por token o raíl derivado; excepciones documentadas como "pin gobernado" con comentario en línea. |
| 10 | Estilo suizo | Densidad media aireada, color solo en datos (chrome monocromo teal/oliva D14), sombra suave sobre línea dura, retícula visible por alineación — no por cajas decorativas. |

## 4. Arquetipos de composición (el corazón del contrato)

Cada subtab declara UNO de estos dos arquetipos. Ambos **ocupan siempre la
ventana completa**; difieren en quién scrollea.

### 4.1 `Workbench` (default — datos operativos)

```
page-frame [ has-toolbar ]
├─ page-frame-header      → module-heading (+ acciones de ruta)
├─ page-frame-toolbar?    → view-toolbar (modos, filtros, CTA)
└─ page-frame-body.es-workbench
   └─ view-grid …         → grilla que reparte TODO el alto restante
      ├─ view-region      → panel con scroll interno propio
      ├─ view-region      → (hermanos SIEMPRE igual altura)
      └─ aside inspector  → raíl --column-inspector*, scroll propio
```

- `view-grid` define filas/columnas con `minmax(0, 1fr)`: el alto sobrante se
  reparte, jamás se acumula como espacio en blanco.
- `view-region` = `panel` estructurado en `head (auto) · body (1fr, scroll)`.
  **Un dueño de scroll por región; el body de página no scrollea.**
- Si el contenido no llena la región, el body la sigue ocupando por completo
  (fondo del panel continuo) — el vacío es interior a la región, no un hueco
  del layout.

### 4.2 `Documento` (lectura/edición larga y deliberada: Cierre, formularios)

- El `page-frame-body` scrollea verticalmente **como única región de scroll**,
  con `content-max` centrado; columnas laterales (compuertas, resúmenes)
  acompañan con `position: sticky` para que la ventana nunca muestre un carril
  vacío.
- El arquetipo Documento es la excepción justificada, no la inercia: solo
  Cierre y diálogos largos lo usan.

### 4.3 Reglas duras derivadas (auditable con DOM computado)

- **H-1** `page-frame-body` sin `es-workbench` está prohibido en subtabs de
  datos (arquetipo Workbench).
- **H-2** En cualquier viewport soportado (1280×800 y 1440×1000), la suma de
  alturas de las filas del `view-grid` = alto disponible del body (±1 px). En la Lista de lectura (ver H-3) el alto sigue al contenido.
- **H-3** Paneles hermanos de una misma fila: misma altura computada, salvo
  en el arquetipo **Lista de lectura** (enmienda del 12 dic 2026, aprobada por
  el dueño): en Hoy, Todos los proyectos y el Resumen del proyecto la columna principal llena el ancho y el carril mide 300 px
  (`--lectura-carril`), con `align-items: start` (el dueño prefirió llenar el
  ancho a una lectura de 760 px con hueco a la derecha, que se leía como un
  corte). Cada panel mide su contenido; un panel vacío o
  corto no se estira para igualar a su vecino. Bajo 1100 px el carril baja
  debajo de la principal. Receta: `.lista-lectura` en `app/src/app/theme.css`.
  Plan, Gantt y Calendario siguen siendo «Mesa de trabajo» (ancho y alto
  completos) y conservan la regla original. Bitácora mantiene el pulso de
  14 días como banda superior a todo el ancho (el dueño lo prefirió a un
  carril con vacío debajo).
- **H-4** `overflow-y: auto` solo dentro de `view-region-body`, `inspector`,
  o regiones designadas (`heatmap-table-scroll`, workbench del Gantt). Nunca
  scroll horizontal de página.
- **H-5** Un estado vacío se renderiza centrado dentro del `view-region-body`
  flexible y la región conserva su tamaño de grilla.
- **H-6** Roles tipográficos: título de panel ⇒ `.section-title`; etiqueta ⇒
  `.micro-label`; metadato ⇒ `--text-caption`; celda ⇒ `--text-note`. Cero
  `font-size` locales para estos roles.

## 5. Catálogo de elementos (kit gobernado)

Recetas obligatorias por tipo; todas existentes o añadidas por este contrato.

| Elemento | Clase(s) | Receta compositiva |
| --- | --- | --- |
| Marco de ruta | `page-frame(+has-toolbar)` | filas `auto (auto) minmax(0,1fr)`; gap `--content-gutter` |
| Encabezado | `module-heading` | icono `--h-control-standard` + eyebrow micro + h1 `--text-section` |
| Toolbar | `view-toolbar` | min-height `space-9+space-3`; controles `--h-control-*` |
| Grilla de vista | `view-grid` (+modificadores) | grid `min-height:0`; columnas por raíles; filas `minmax(0,1fr)` |
| Región | `view-region` (`panel`) | `head auto · body 1fr scroll`; padding `--space-3/4` |
| Banda KPI | `mod-kpi-band` + `mod-kpi` | fila `auto`; auto-fit sobre `--column-project` |
| Tabla densa | `AppDataTable` | dentro de `view-region-body`; cabecera sticky |
| Heatmap | `HeatmapTable` | scroll horizontal interno contenido |
| Inspector | `ReadInspector/DetailPanel` | raíl `--column-inspector*`; scroll propio |
| Vacío | `EmptyState` | centrado en el body flexible; variante `compact` en regiones bajas |
| Chips/badges | `chip*`, `avatar*` | altura `--h-chip`/`--h-badge`; semántica, no decoración |
| Gráficas | `chart-frame` + `graficos.jsx` | ejes/leyendas tokenizados; sin datos ⇒ `ChartEmptyState` ocupando la celda |

## 6. Briefs vinculantes

### 6.1 Brief a primitivas compartidas (`theme.css` / `ui.jsx`)

1. Introducir `view-grid` con modificadores de plantilla (`--rows-hero`,
   `--rows-split`, `--cols-main-aside`, `--cols-split`, `--rows-band-main`) —
   todos con `minmax(0,1fr)` y `min-height:0`.
2. Introducir `view-region` (`head/body`) con dueño de scroll interno,
   `overscroll-behavior: contain` y `scrollbar-gutter: stable`.
3. Introducir arquetipo Documento: `es-documento` con `content-max` y soporte
   sticky del carril lateral.
4. Cabeceras de tabla sticky dentro de regiones con scroll.
5. Componente `ViewSection`/`ViewRegion` en `ui.jsx` para que los módulos no
   re-inventen la estructura.

### 6.2 Brief a los módulos (implementación por tab)

Cada subtab: declarar arquetipo, montar `view-grid`, mover todo scroll a
regiones, igualar alturas de hermanos, unificar los cuatro roles tipográficos
y garantizar que el vacío ocupa la celda. Sin cambios de dominio, datos ni
navegación; sin colores nuevos.

### 6.3 Directivas de token (para ratificación futura en `identity.json`)

Este contrato NO edita `identity.json`. Propone ratificar en la próxima
revisión de identidad: `--view-gap` (alias de `--content-gutter`),
`--region-head-h` (`space-9+space-3`) y `--content-max` de Documento
(`column-inspector-wide + column-inspector-max + column-label`). Mientras
tanto viven como derivaciones en `theme.css` bajo comentario de procedencia.

## 7. Auditoría (Modo B)

Checklist reproducible por subtab × viewport (1280/1440) × tema:

1. sin scroll de página (workbench) y sin desborde horizontal;
2. filas del `view-grid` suman el alto disponible;
3. hermanos con igual altura computada;
4. dueños de scroll = regiones designadas;
5. vacíos ocupan su celda;
6. roles tipográficos canónicos;
7. gates: build · dominio · Electron · `check-visual-kit` · sync agentic.

Veredicto por vista: PASS / PASS_WITH_EXCEPTIONS (pins documentados) / FAIL.

## 8. Versionado

- v1.0.0 — contrato inicial (este documento). Cambios de regla ⇒ bump menor;
  cambios de arquetipo ⇒ bump mayor. Cada QA visual referencia la versión
  auditada.
