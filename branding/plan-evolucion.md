# ArtTracker — plan de evolución (HANDOFF ejecutable)

Estado base: programa 2026-07-16 completo (identidad v1.0.2 frozen, app
Electron con 5 módulos, auditoría reconciliada). Este plan ordena lo que
sigue por impacto×riesgo, con las decisiones reservadas al dueño marcadas.
Guía de dominio: vault Obsidian «COW PULSO»
(`~/Documents/Pulso/COW PULSO/`), que hoy cumple parte de este propósito
alimentándose de Drive y correo.

## Lo aprendido del vault (evidencia de dominio)

- **Pipeline canónico real**: `Diseño → Campo → Procesamiento → Análisis →
  Informe → Cierre` (Plantilla Proyecto.md:25) + estados «Por iniciar» y
  «en pausa» (000 Dashboard.md:24, Pipeline de proyectos.md:5).
- **Campos de proyecto reales**: codigo, cliente, categoria, estado,
  etapa_pipeline, inicio, fin_estimado, **avance % manual**,
  **confianza_fin (estimada/confirmada)**, links a Drive y cronograma XLSX
  (frontmatter de Plantilla Proyecto.md).
- **Hitos con confianza** y calendario de eventos por proyecto.
- **Correos → resúmenes** como insumo diario del seguimiento
  (Correos/Resúmenes, Plantilla Resumen Correo.md).
- 8 proyectos activos reales (AGENCIA PDM, AGENCIA Comunidad Anfitriona,
  Contabilidad/Ingeniería Acreditación, UNIV-L/UNIV-S Convivencia, Arte y
  Diseño, Juventud Activa) — candidatos a semilla real vía importador.

## Oleadas propuestas

> Estado 2026-07-16: **E1 hecha** (commit ff90fef) · **E3 hecha**
> (`app/scripts/importar-vault.mjs`, probado contra el vault real: 12
> proyectos, 88 entradas) · **E6.2 hecha** (`app/scripts/verificar-marca.mjs`)
> · **E2 hecha** (Puerto → sección Pipeline) + IA de propósitos únicos y
> catálogos editables con paleta asignable (D8, identity v1.0.4).
> Pendientes: E6.1, E6.3, E6.4; QA Windows cuando haya máquina.
> **E8 hecha**: Gantt dinámico (drag & drop, asas, etiquetas en barra,
> alcance Proyecto|Todos con activos primero) — identity v1.0.5, D9.

### E1 — Dominio alineado al vault (riesgo bajo, impacto alto) ✓

| id | unidad | evidencia | riesgo |
| --- | --- | --- | --- |
| E1.1 | Estado de proyecto «pausado» (planificado/activo/pausado/cerrado) | Dashboard.md:24 «en pausa» | nulo (campo + chip) |
| E1.2 | `etapa_pipeline` canónica por proyecto (los 6 pasos) además de las etapas libres | Plantilla:25 | bajo |
| E1.3 | Links por proyecto: carpeta Drive + cronograma XLSX (ficha) | Plantilla:13-14 | nulo |
| E1.4 | `confianza` en deadline y entregables (estimada/confirmada) con tratamiento visual (borde punteado = estimada) | Plantilla:12 | bajo |

### E2 — Vista Pipeline (kanban) ✓

Hecha (decisión del dueño: vive en Puerto como sección). Columnas por
etapa con conteo, tarjetas con categoría/estado/avance y botones ←→ para
mover de etapa (drag & drop queda como refinamiento futuro).

### E3 — Importador COW PULSO → ArtTracker ✓

Script `app/scripts/importar-vault.mjs`: lee frontmatter YAML de
`Proyectos/*.md` (+ tabla de bitácora) y emite `arttracker-data.json` importable
desde la app. Correos/Resúmenes → entradas de bitácora tipo «observación»
con fuente. Deja de mantener dos sistemas a mano. Riesgo bajo (read-only
sobre el vault, import explícito en ArtTracker).

### E4 — Distribución ✓ (opción B: zip local sin firma, decisión del dueño)

Hecha: electron-builder con firma desactivada (identity null), icono icns
desde logo/appicon.svg (PNG 1024 con margen del template), salida en
app/release/. Comandos: npm run empaquetar (mac zip) · npm run
empaquetar:win (zip Windows, pendiente de QA en máquina real). Migrar a
dmg firmado (opción C) es agregar certificado al mismo pipeline si algún
día hace falta auto-update o distribución amplia.

### E5 — Expansión Astryx (D6) ✓

Hecha: CommandPalette (⌘K/Ctrl+K) con grupos Módulos/Proyectos/Acciones y
textos es-PE propios; useToast para confirmaciones transitorias (exportar,
importar, entrada registrada — los errores persistentes siguen en el
banner); Table de Astryx en las etapas de la Ficha. Nota de dev: vite
necesita resolve.dedupe de react/react-dom para los subpaths de Astryx.

### E6 — Deuda registrada por la re-auditoría (fuente: hallazgos V2 del gate)

| id | unidad | fuente | riesgo |
| --- | --- | --- | --- |
| E6.1 | Homologar el indicador de foco de los campos Astryx al outline 2px/offset 2 del sistema (o documentar el mecanismo propio de Astryx como equivalente) | V2-03 | bajo |
| E6.2 | Check automatizado de sincronía del SVG inline del splash contra `identity/brand/isotipo.svg` (script de comparación de coordenadas en CI/verify) | V2-04 | nulo |
| E6.4 | El CommandPalette de Astryx v0.1.6 no auto-resalta el primer resultado tras filtrar (Enter directo es no-op; el flujo ↓+⏎ funciona y está en el pie de la paleta) — cerrar con upgrade de Astryx o swizzle | hallazgo E5 | bajo |
| E6.3 | Cerrar EX3 (strings internos de Astryx en inglés) cuando `@astryxdesign/core` exponga locale, o vía swizzle de Dialog/DateInput | V2-01 / EX3 | bajo |

## Decisiones reservadas al dueño

- Dónde vive la vista Pipeline (Puerto vs módulo nuevo).
- Si el `avance` sigue siendo manual (como en el vault) o computado por
  actividades (como hoy en ArtTracker) — hoy conviven mal; elegir uno o mostrar ambos.
- Alcance del importador: ¿one-shot o sincronización recurrente?
- Distribución: dmg firmado (cuesta certificado) vs zip local.

## NO-HACER (y por qué)

- **Backend multiusuario / auth**: contradice el supuesto A1 aprobado del
  brief; el equipo consulta en la máquina del analista o vía export.
- **Integración directa con Gmail/Drive**: el vault ya resuelve la ingesta;
  ArtTracker importa del vault (E3) en lugar de duplicar OAuth y scraping.
- **Modo oscuro**: ArtTracker es light-only por decisión de la integración Astryx
  (`<Theme mode="light">`); abrirlo exige reabrir el freeze de superficies.
- **Sustituir patrones-firma por componentes Astryx**: prohibido por D6.

## Cómo retomar (para cualquier agente o humano)

1. Lee `branding/README.md` y este plan; el contrato es
   `direccion-creativa.md` + `identity.json` (v1.0.4).
2. Cambios visuales de significado ⇒ reabrir freeze (gobernanza del README).
3. Corre la app: `cd app && npm run dev` (navegador, puerto 5199) o
   `npm run app:dev` (Electron). Build: `npm run build`.
4. Cada oleada: commit atómico con verificación citada + QA runtime sobre
   datos reales + registro en `programa-identidad.md`.
