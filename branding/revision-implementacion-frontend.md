# Revisión profunda — Implementación del branding en la app ArtTracker

> Auditoría de cómo la app **realiza** su identidad frozen (`branding/identity.json` v1.0.9,
> `manifest_hash: sha256:68cded1e…f48b2b8`) frente a lo que la identidad **define**.
> Base: Astryx v0.1.6 vestido con la identidad de ArtTracker, light-only, cascade layers,
> tema precompilado. Insumo adicional: `referencias/Ideas_Frontend/ANALISIS.md`.
>
> Método: lectura del contrato (`architecture`, `systems`, `foundations`) + 3 auditorías
> paralelas de código (chrome, motion, marca) con evidencia `file:line`. Read-only.

---

## 0. Qué NO está mal (para calibrar)

La base es **madura**, no pobre de origen:

- Identidad frozen rica y específica: 5 capas de navegación, command bar de 3 zonas,
  pillbar 32px, Gantt detallado, KPI band, motion completamente tokenizado.
- **Motion casi perfectamente tokenizado:** los 5 `--dur-*` y 5 `--ease-*` calzan
  **exacto** con `systems.motion`. Cero `cubic-bezier` literales fuera de `tokens.css`.
  Cero easings hardcodeados en los ~45 `transition:` de módulos. (`app/tokens.css:115-124`)
- `page-frame`, `phase-pillbar`, `mod-kpi-band`, chips, `log-entry`, `boot-mark`
  bien construidos y compartidos en `theme.css`.
- Contrastes AA/AAA verificados por el validador propio de ArtTracker.
- Voice en pantalla sólida (verbo+objeto, errores que explican; sin "Loading…/Error" genéricos).
- Splash con firma de arranque (stagger 60ms) correcto.

El problema es de **realización desigual**, y un **conflicto de dirección sin resolver**.

---

## 1. ⚠️ Conflicto de dirección — hay que decidirlo antes de tocar color

Existe una contradicción real entre la identidad congelada y el código+memoria del proyecto:

| Fuente | Qué dice |
|---|---|
| **`identity.json` (frozen)** | `architecture.navigation`: "Módulo (homepage, **paleta propia**)". `D13`: "**Ambiente por módulo**: el canvas se tiñe con el acento del módulo al 4%… *cambiar de módulo se siente*". `extensions.arttracker.module_spectrum` define acentos: proyectos `#2563EB`, equipo `#7C3AED`, bitácora `#A16207`, carga `#C2410C`. |
| **`theme.css:20-27` + memoria del proyecto** | "**Chrome monocromo (D14): TODOS los módulos usan el primario Petróleo. El color vive en los datos.**" Fuerza `--module-accent: var(--primary)` en todos los scopes. |

- **"D14" no existe como decisión en `identity.json`** (la última es D13). Vive solo en el
  comentario del CSS y en la memoria del proyecto.
- Efecto actual: los tokens del espectro (`tokens.css:60-75`) están **muertos**; los 6
  módulos se ven idénticos en petróleo; no hay tinte de ambiente 4%; el anillo de foco,
  que debería usar el acento modular, también queda plano.

**Esto es lo que más pesa en la sensación de "branding pobre":** el mecanismo que haría
que cada módulo se sienta distinto está deliberadamente apagado. **No lo cambio por mi
cuenta** — es una decisión de producto tuya (ver §6).

---

## 2. Chrome: capas 3-5 (sidebars, tabs, inspector) — inconsistente

El contrato define 5 capas que "nunca se aplanan". Las capas 1-2 (command bar + pillbar)
están bien y compartidas. Las **capas 3, 4 y 5 las reinventa cada módulo**:

| Módulo | Capa 3 · Sidebar objetos (240px push) | Capa 4 · Tabs locales | Capa 5 · Inspector |
|---|---|---|---|
| puerto | ❌ ninguno | pillbar compartido | ❌ |
| proyectos | ⚠️ `proy-lista` **260px, overlay flotante** (spec: 240px push) | pillbar compartido | ⚠️ Dialog modal |
| calendario | ❌ | `cal-view-switch` propio | ✅ `cal-inspector` aside |
| carga | ❌ | `carga-horizonte` propio | ➖ `carga-detalle` inline |
| bitacora | ❌ | `bitacora-chip` propio | ➖ `seguimiento-panel` 320px |
| equipo | ❌ | ❌ ninguna | ⚠️ Dialog modal |

Inconsistencias priorizadas:

1. **[ALTA] "Tabs locales" = 4 mecanismos distintos.** `phase-pillbar` (puerto/proyectos),
   `cal-view-switch` (`calendario.css:66-82`, radio `--radius-control`), `carga-horizonte`
   (`carga.css:15-28`, radio `--radius-pill`, 28px), `bitacora-chip` (`bitacora.css:40-46`).
   No hay un componente compartido de segmentación.
2. **[ALTA] El sidebar de objetos solo existe en Proyectos y viola la spec.** `proy-lista`
   mide 260px y expande como **overlay `position:absolute; z-index:15` sin reflow**
   (`proyectos.css:10-14, 17, 31-41`); la identidad pide **240px que expande empujando**.
3. **[ALTA] "Inspector" resuelto de 3 formas** para el mismo rol: aside lateral
   (`cal-inspector`), panel inline (`carga-detalle`), modal Dialog (proyectos/equipo).
4. **[MEDIA] Calendario no usa el shell `page-frame`;** reinventa `cal-page`/`cal-toolbar`
   (`Calendario.jsx:775-777`) y queda fuera de la firma `route-enter`.
5. **[MEDIA] Anchos de panel derecho sin token común:** 330px vs 320px, elegidos a mano.
6. **[MEDIA] `phase-pillbar` sobrecargado:** sirve como conmutador de módulos (capa 1) y
   como sub-secciones (capa 2/4) — difumina la separación de capas.

**Lo único compartido y consistente:** `page-frame`, `phase-pillbar`, `mod-kpi-band`.

---

## 3. Motion: bien tokenizado, con 3 gaps de contrato

Tokens 100% alineados. Los gaps son de **cobertura de firma**, no de valores sueltos:

1. **[ALTA] Firma "toolbar 160ms" inexistente.** El contrato pide cuerpo 190 / header 150 /
   **toolbar 160**; `page-frame` solo tiene 2 filas (header+body). No hay `.page-frame-toolbar`.
2. **[ALTA] Offsets forward x+12 / back x−12 sin implementar.** Solo existe `enter y+8`
   (`theme.css:424`). Además falta el tracking de dirección: el switch de módulo es un
   `useState` sin historial (`App.jsx:62`) → no hay señal para elegir +12 vs −12.
3. **[MEDIA] Calendario fuera de la firma PageFrame** (mismo hallazgo que §2.4).
4. **[MEDIA] Skeleton de carga estático** (`loading.css:1-6`, sin shimmer) mientras
   respaldos sí anima un spinner → dos lenguajes de "cargando". Existe `--color-skeleton`
   sin keyframe.
5. **[BAJA] Capa alias `--duration-*-min/-max` (215/375/210ms)** en `arttracker.css:174-179`
   introduce duraciones que **no** son del contrato (riesgo si Astryx las consume).
6. **[BAJA] Regla reduced-motion muerta** en `respaldos.css:123` (pisada por el `!important`
   global). reduced-motion global sí está bien (`theme.css:482-488`).
7. **[NOTA] Densidad de micro-interacciones dispar:** Calendario/Gantt ~12-13 estados
   interactivos; equipo/graficos/catalogos ~1; paleta 0.

---

## 4. Marca: dónde la implementación no llega

1. **[CRÍTICO] Espectro modular apagado** → §1.
2. **[ALTO] Reportes exportados off-brand.** `lib/portfolio-report.js:212` y
   `lib/committee-report.js:63` inventan paleta propia (`#006b62`, `#009688` — **no son
   tokens**), fuente `Inter` al frente (viola "sin webfonts"), y dibujan la marca como
   letra "R" en un cuadro (viola "toda reproducción parte de los SVG canónicos; prohibido
   redibujos"). Deberían usar tokens + `brand/isotipo.svg`.
3. **[MEDIO] Estados vacíos delgados y sin marca.** La identidad dice: "los únicos momentos
   visuales de marca son el isotipo y los estados vacíos… isotipo o glifo a trazo, texto
   display 28px". Hoy: solo **Proyectos** usa el isotipo. **Puerto (homepage de mando) y
   Carga no tienen empty state** en instalación limpia. `.empty-state h3` usa 17px/600 en
   vez del display 28px reservado a momentos de marca; el isotipo se dibuja a 44px (pequeño).
4. **[MEDIO] Trazo de iconos fuera de spec.** `systems.iconography` pide **trazo 1.5**;
   `lib/icons.js` re-exporta lucide sin fijar `strokeWidth` → renderiza a **2**. Conviven
   3 trazos (2 / 1.75 / 1.5). Fix: `strokeWidth={1.5}` global en el shim.
5. **[NOTA] Drift de arquitectura.** La identidad congela 5 módulos; la app añadió
   `calendario` (fuera de `module_spectrum`) y una suite de cartera/comité no prevista →
   superficies nuevas sin identidad propia. Es alcance, no branding puro, pero alimenta el
   síntoma. (Nota: esto puede ser evolución legítima posterior al freeze — verificar contra
   `plan-evolucion.md`.)

---

## 5. Aprendizajes de las referencias (`ANALISIS.md`) aplicables

De las 8 referencias, lo que ArtTracker puede adoptar **sin romper la identidad** (estructura, no
color — el acento sigue las reglas de §6):

- **Sidebar de objetos** (capa 3) con el patrón "icono + label + badge de conteo, activo en
  píldora" → unifica Proyectos y habilita el patrón para otros módulos.
- **Inspector/drawer derecho** con `MetadataRow` (icono → label → valor/acción) como átomo →
  unifica cal-inspector / carga-detalle / modales.
- **ViewSwitcher** segmentado único → reemplaza los 4 mecanismos de tabs locales.
- **AvatarStack**, chips de estado/prioridad, badges de conteo en navegación.
- *Misma data, varias vistas* (Kanban/Lista/Calendario) — ya insinuado en Puerto y Gantt.

---

## 6. Decisión pivote que necesito de ti

**¿El chrome sigue monocromo (petróleo) o se reactiva el espectro por módulo?**

- **A) Mantener monocromo (D14 + memoria).** El color vive solo en los datos (proyectos).
  Entonces "branding no tan pobre" se logra por otra vía: material, momentos de marca
  (isotipo/empty states/display 28px), profundidad, micro-interacciones — sin color de chrome.
  *Implica:* formalizar D14 en la identidad (hoy es deriva no gobernada) o dejar constancia.
- **B) Reactivar el espectro modular (identity.json D13).** Cada módulo recupera su acento y
  el canvas se tiñe al 4% → "cambiar de módulo se siente". Máximo ROI visual, pero **contradice
  tu memoria** y reintroduce color en el chrome.
- **C) Híbrido.** Chrome monocromo, pero un **acento de ambiente sutil por módulo** solo en
  detalles no-cromáticos del chrome (hairline del pillbar activo, tinte 4% del canvas),
  manteniendo botones/nav en petróleo. Punto medio entre "se siente" y "monocromo".

Lo demás (§2 chrome, §3 motion, §4.2-4.4 marca) se puede unificar **independiente** de esta
decisión.

---

## 7. Plan por rebanadas — estado

**Decisión §6 tomada (2026-07-18): A) monocromo estricto.** El chrome sigue en petróleo;
el enriquecimiento va por vía no cromática. `module_spectrum` y el ambiente 4% quedan
deliberadamente en reserva (ver memoria del proyecto).

### ✅ Hecho y verificado en navegador (tanda 1)

- **Firma de motion completa:**
  - Capa `toolbar 160ms`: `.page-frame-toolbar` + `.page-frame.has-toolbar` (`theme.css`).
  - Offsets `forward x+12` / `back x−12`: `@keyframes route-forward/route-back` +
    `[data-nav-dir]` en el shell, alimentado por tracking de dirección en `App.jsx`
    (índice de módulo previo vs nuevo).
  - Skeleton de carga con shimmer tokenizado (`loading.css`, easing `--ease-inout`).
- **Segmentado único `.seg-switch`** (capa 4 · ViewSwitcher): primitiva en `theme.css`;
  migrados `cal-view-switch` (Mes/Semana/Agenda) y `carga-horizonte` (4/8/12 sem); CSS
  bespoke eliminado en ambos módulos. *(Los filtros `bitacora-chip` NO se tocan: son un
  filtro multi-valor por tipo, no un segmentado.)*
- **Sidebar de objetos** (capa 3): `proy-body` a `var(--rail-w)` (240px de spec) en vez de 260.
- **Inspector + MetadataRow** (capa 5): primitivas canónicas `.inspector` / `.meta-row`
  (icono → etiqueta → valor) en `theme.css`, listas para adoptar.
- **Momentos de marca (no cromáticos):**
  - `.empty-state` reescrito como momento de marca (título display 20px; variante
    `.empty-brand` con isotipo 56px + display 28px).
  - Empty states de marca añadidos a **Puerto**, **Carga** y **Equipo** (antes ausentes o
    solo texto).
  - **Trazo de iconos 1.5 global** (`svg.lucide { stroke-width: 1.5 }`) — unifica el 2/1.75/1.5.

### ⏳ Staged (siguiente tanda)

1. **Adoptar `.inspector`/`.meta-row`** en `cal-inspector` y `carga-detalle` (hoy solo la
   primitiva existe; falta cablearla a los consumidores) y unificar el ancho de panel derecho
   con un token común.
2. **Calendario al `page-frame`** + firma de ruta (hoy usa `cal-page`/`cal-toolbar` propios;
   único módulo fuera de la firma). Al migrarlo, envolver su `cal-toolbar` en `.page-frame-toolbar`.
3. **ObjectSidebar completo:** extraer `.object-rail`/`.object-rail-item` desde `proy-lista`
   como primitiva compartida y confirmar el comportamiento *push* (no overlay).
4. **Reportes on-brand** (§4.2): tokens reales + `isotipo.svg` en portfolio/committee report.
5. **Gobernanza:** formalizar D14 en `identity.json` vía el pipeline de identidad
   (`create/compile-app-identity`) — hoy el JSON frozen aún dice lo contrario (deriva).
6. **Limpieza motion menor:** `--duration-*-min/-max` fuera de contrato (`arttracker.css`);
   regla reduced-motion muerta en `respaldos.css:123`.

Cada rebanada: verificar en navegador (viewport real, estados rest/hover/focus/empty/loading),
sin romper el resto del trabajo del usuario.
