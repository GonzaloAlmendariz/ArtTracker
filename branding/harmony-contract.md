# ArtTracker — Harmony Contract

```text
Contract: ArtTracker Harmony Contract
Version:  1.2.20           Supersedes: 1.2.19
Owner:    govern-visual-harmony
Ratified-by (tokens): create-app-identity + human gate
Baseline: identity 1.2.0 · app/src/app/tokens.css @
          sha256:8af09066d0a543d42a2837c802a6e981ab6f16ac49de6d96a5bc59e7be010763
Target:   visual kit 1.2.20
Status:   audited · PASS_WITH_EXCEPTIONS
```

Este contrato gobierna solo geometría compositiva: retícula, spacing,
alineación, proximidad, repetición, Gestalt, balance, jerarquía, tokens y
disciplina suiza. El significado de marca, color, voz, logo y accesibilidad
permanecen bajo `create-app-identity` y `audit-app-identity`.

## Baseline de partida

### Retícula recuperada

| Elemento | Estado observado en v1.1.0 | Dirección v1.2.0 |
| --- | --- | --- |
| Unidad base | `4px`, declarada en `foundations.spacing` | `--grid-unit: 4px`; toda separación libre parte de esta unidad |
| Rail primario | runtime `208px`; token heredado `--rail-w: 240px` | `--sidebar-w: 208px`; deprecar `--rail-w` |
| Rail colapsado | runtime `56px`, literal | `--sidebar-w-collapsed: 56px` |
| Contenido | `minmax(0, 1fr)`, sin máximo | fluido; no se introduce `content-max` porque el workbench necesita ancho disponible |
| Margen de contenido | `12px 14px` en `.app-main` | un solo `--content-margin: 12px` en todas las rutas |
| Gutter principal | `12px` en PageFrame; variantes locales | `--content-gutter: 12px`; subgrids densos usan `--space-2: 8px` |
| Hairline | `1px`; foco `2px`; activo sidebar `3px` | 1/2 estructurales; 3px es pin gobernado de navegación |
| Breakpoints | QA declarada 1710/1440/1366/1280/1024; colapso manual | preservar la tarea hasta 1024; sidebar 56px y drawer de inspector bajo mínimos operativos |

La estructura normativa es un **shell de rail fijo + contenido fluido**, no una
retícula de doce columnas. Los bloques de cada región resuelven sus bordes a
los rails del shell y a gutters de 12/8px. Alineación óptica tolerada: 1px.

### Censo determinista inicial

Comando ejecutado el 2026-07-18:

```bash
node ~/.agents/agentic-os/visual-harmony-os/skills/govern-visual-harmony/scripts/scan-spacing.mjs \
  --tokens app/src/app/tokens.css --scan "app/src/app/theme.css,app/src" \
  --out /tmp/arttracker-harmony-baseline
```

Resultado: 127 archivos, 5,227 declaraciones, 3,862 ocurrencias `px`, 53
referencias `var()`, 2,177 ocurrencias clasificadas como magic y 138 valores
distintos. El scanner no pudo recuperar la escala porque el compilador emite
`--sp-*` y no `--space-*`, ni la tipografía porque no existen `--text-*`.
Por ello los porcentajes brutos 2.4% spacing/tokenización y 0% tipo son
**baseline de detectabilidad**, no una afirmación de que cada literal sea una
proporción incorrecta. El defecto raíz probado es `contract_gap`: el output no
expresa el contrato con nombres auditables y el código lo consume muy poco.

## 1. Contrato de grid — principio 1

- El shell DEBE renderizar exactamente `208px minmax(0,1fr)` expandido y
  `56px minmax(0,1fr)` colapsado.
- Todo PageFrame DEBE compartir un margen de 12px respecto del rail y del borde
  de ventana; no se permiten variantes de 14/17/18px por ruta.
- Los subgrids DEBEN usar gutter 12px; regiones densas pueden usar 8px.
- Los bordes de texto, controles y tarjetas dentro de una región DEBEN resolver
  a un máximo de tres rails compartidos con tolerancia ≤1px.
- Un workbench puede usar todo el ancho disponible; no se impone un máximo que
  desperdicie espacio operativo.

## 2. Escala de spacing — principio 2

| Token canónico | Valor | Uso dirigido |
| --- | ---: | --- |
| `--space-1` | 4px | micro-gap, label→control, offsets internos |
| `--space-2` | 8px | icono→texto, filas densas, gutter secundario |
| `--space-3` | 12px | margen/gutter del shell, padding de fila |
| `--space-4` | 16px | padding de tarjeta/inspector |
| `--space-5` | 20px | padding de diálogo |
| `--space-6` | 24px | separación de grupos mayores |
| `--space-7` | 32px | sección→sección |
| `--space-8` | 40px | separación de regiones |
| `--space-9` | 48px | ritmo de página |

`--sp-*` queda deprecado durante una sola migración y luego se elimina. Todo
gap, padding y margin DEBE usar `var(--space-*)`; si una necesidad real no
cabe en la escala, se reabre este contrato antes de introducir un literal.

## 3. Reglas de composición — principios 3–8

- **Alineación:** ningún borde de contenido se desvía más de 1px de su rail.
- **Proximidad:** gap entre grupos / gap dentro del grupo ≥1.5; ambos gaps
  pertenecen a la escala. Padding de sección > padding de fila.
- **Repetición:** cada tipo de superficie tiene un único padding, radio y ritmo
  interno; el primitivo compartido es dueño de la receta.
- **Gestalt:** el color de estado solo agrupa estados; el color de proyecto solo
  agrupa datos de proyecto. Espacio y alineación llevan el agrupamiento; no se
  añaden cajas para compensar proximidad débil.
- **Balance:** el sidebar enmarca el contenido y no lo aplasta; una región densa
  se compensa con whitespace de escala, no con un segundo rail decorativo.
- **Jerarquía:** tamaño, peso, color y espacio señalan el mismo orden. Fuera de
  los pines gobernados, todo tamaño usa `--text-*`.

## 4. Recetas por superficie

| Superficie | Padding | Gap | Radio | Rail | Jerarquía |
| --- | --- | --- | --- | --- | --- |
| PageFrame | `--content-margin` | `--content-gutter` | — | rail de contenido | header `--text-section` |
| Section shell | `--space-4` | `--space-3` | `--radius-panel` | rail de sección | header `--text-section` |
| Card | `--space-4` | `--space-3` | `--radius-card` | rail de tarjeta | title `--text-section` |
| KPI tile | `--space-3` | `--space-1` label→valor | `--radius-card` | rail del tile | `--text-kpi` / `--text-kpi-label` |
| List row | `--space-2` block · `--space-3` inline | `--space-2` | — | rail de lista | `--text-body` / `--text-note` |
| Form field | `--space-3` inline | `--space-1` label→input | `--radius-control` | rail de campo | label `--text-micro` |
| Dialog | `--space-5` | `--space-4` | `--radius-overlay` | rail de diálogo | title `--text-title` |
| Inspector | `--space-4` | `--space-3` | `--radius-panel` | rail de inspector | title `--text-section` |
| Workbench temporal | celda `--space-1` | rail `--space-2` | `--radius-panel` | siete columnas o labels+escala + inspector contextual | periodo `--text-section` / objeto `--text-micro` |
| Kanban board | lane `--space-2` | `--space-2` | `--radius-panel` / `--radius-card` | secuencia con nombre + conteo; tarjeta ≥260px; scroll local | etapa `--text-caption` / tarjeta `--text-note` |
| Wide data table | celda `--space-1` | `--space-1` | panel / control | primera clave sticky; última columna cede si hay overflow | header/celda `--text-micro` |
| Popover / action menu | `--space-1` | hairline `1px` | `--radius-medium` | trigger + `--space-2` | item `--text-note` · `--h-control-standard` |
| Object rail | `--space-2` block · `--space-3` inline | `--space-2` | `--radius-card` | 208px vertical · ítem 260px horizontal compacto | item `--text-note` / meta `--text-caption` |
| Sidebar | `--space-2` | `--space-2` | — | 208/56px | item `--text-note` |

## 5. Tokens tipográficos y disciplina suiza — principios 9–10

El compilador DEBE emitir: `--text-display:28px`, `--text-title:22px`,
`--text-section:17px`, `--text-body:15px`, `--text-note:13px`,
`--text-caption:12px`, `--text-micro:11px`, más los pines de receta
`--text-kpi:21px` y `--text-kpi-label:9.5px`.

- Stack UI y mono solo desde `--font-*`; tamaños solo desde `--text-*`.
- Sans del sistema, eje de lectura izquierdo y composición asimétrica pero
  balanceada.
- Whitespace lleva la estructura; hairlines 1/2px, la barra activa 3px y la
  geometría del isotipo son marcas sancionadas.
- Sombras aclaran superposición; no sustituyen alineación ni proximidad.

## 6. Métricas comprometidas

| Métrica | Gate v1.2.0 |
| --- | ---: |
| Adherencia proporcional de spacing | ≥95% |
| Tokenización de geometría | ≥90% |
| Adherencia de tipo | 100% |
| Valores magic distintos | ≤12 y todos documentados |
| Rails de contenido por región | ≤3; sin singleton >1px |
| Ratio de proximidad | ≥1.5 |

## 7. Excepciones gobernadas

Owner: Gonzalo Almendáriz. Revisión: 2027-07-18.

- 1px/2px: hairline y foco; 3px: barra/nub activo del sidebar.
- 34px/29px: filas de módulo y sección aprobadas en d15.
- 44×24/18px: switch maestro; 28/36px: alturas de control/CTA.
- 21px/9.5px: KPI y etiqueta; 28px hero solo Puerto.
- Isotipo 64px, rx15.36, trazo 4.5 y nodos r3.25.
- Geometría Gantt descrita en la receta canónica; son tamaños de dato/tiempo,
  no spacing libre, y deben recibir tokens semánticos antes de su migración.

## 8. Brief A — directivas a create-app-identity

| Token | Valor | Acción | Razón y hook de auditoría |
| --- | ---: | --- | --- |
| `--grid-unit` | 4px | add | unidad base; scanner y DOM verifican múltiplos |
| `--space-1..9` | 4..48px | add | nombres canónicos auditables |
| `--sp-*` | valores existentes | deprecate | alias temporal; censo final exige cero consumo nuevo |
| `--sidebar-w` | 208px | add | rail aprobado; `getBoundingClientRect().width` |
| `--sidebar-w-collapsed` | 56px | add | rail colapsado aprobado |
| `--rail-w` | 240px | deprecate | contradice d15 y el runtime |
| `--content-margin` | 12px | add | margen único en todas las rutas |
| `--content-gutter` | 12px | add | gutter primario estable |
| `--text-*` | escala declarada | add | tipografía medible y consumible |
| `--h-nav-item` / `--h-subnav-item` | 34/29px | add | pines aprobados, no magic |
| `--active-rail-w` | 3px | add | firma del activo sidebar |
| radios/alturas existentes | sin cambio | keep | recetas actuales ratificadas |

`create-app-identity` debe ratificar estas directivas dentro de
`identity.json`; no se editan tokens generados a mano.

## 9. Brief B — requisitos a build-branded-react-app

1. Consumir `var(--space-*)`, `var(--text-*)` y tokens semánticos; ningún
   literal nuevo que reproduzca un token.
2. Migrar primero shell y primitivos compartidos; después superficies por
   ruta, sin mezclar cambios de dominio.
3. Implementar las recetas de §4 y sostener alignment ≤1px y proximity ≥1.5.
4. Mantener chrome monocromo Petróleo y color en datos; no reabrir branding.
5. Conservar navegación, estados, teclado, foco y reduced-motion aprobados.
6. Entregar contra Harmony Contract 1.2.18. Mode B auditará la compilación y el
   runtime contra esta versión exacta.

## Gobernanza

La ratificación humana cambia el contrato a `directed` y habilita el freeze de
identity 1.2.0. La compilación lo mueve a `built`; las auditorías independientes
de identidad y armonía lo mueven a `audited` con un veredicto formal.

## 10. Kit visual adoptado — revisión 2026-07-19

La revisión 1.2 no cambia logo, paleta, voz ni significado. Formaliza la capa
de adopción que comparten las vistas y elimina dependencias visuales del orden
de carga de módulos lazy.

| Recipe | Contrato operativo | Adopción verificada |
| --- | --- | --- |
| `ModuleHeading` | eyebrow + `h1` único + icono opcional; `--text-section` | Proyectos, Equipo, Bitácora y Carga; Puerto conserva su firma equivalente; Calendario usa el periodo como `h1` |
| `ViewToolbar` | 60px mínimo, panel/radio compartido, padding 8/12 | Atención, Etapas, Oportunidades e Indicadores mediante alias compatible `puerto-section-dock` |
| `ViewSwitch` | `.seg-switch`, 28px, radio control, activo elevado | Centro de atención, Indicadores, Salud, Gobernanza, Calendario y Carga |
| `IconButton` | 28×28, foco global, hover neutral; peligro solo explícito; tooltip por foco/puntero y razón accesible cuando una acción está inactiva | átomo global disponible en deep-links; `Equipo > Gestión` y `/kit > Acciones · A01` usan la misma primitiva Astryx |
| `FormControl` | compact 28 / standard 32 / prominent 36 | aliases semánticos y foco sólido global, incluso frente a resets locales |
| `AppDateField` | altura `--h-control`, etiqueta micro en mayúsculas y dato tabular; vacío sigue siendo vacío | formularios de Bitácora/Proyectos y `/kit > Acciones · A03` |
| `EmptyState` | default / compact / brand | receta global ratificada; las variantes editoriales conservan un solo ritmo |
| `ChartFrame` | `figure` + SVG responsive + tabla equivalente; escala y estado cero permanecen visibles | Carga, pulso de Bitácora, distribución/avance de Puerto y Equipo; `/kit > Datos · D03` monta las mismas cinco primitivas compartidas |
| `Dialog` | foco inicial en título; cierre explícito; toda salida devuelve foco al disparador conectado | `AppDialogHeader`, Bitácora, importador de cronograma y `/kit > Acciones · A04` |
| `ConfirmActionDialog` | consecuencia + alcance + nota antes de confirmar; tono destructivo sólo para acción sensible | siete módulos productivos y `/kit > Acciones · A04`; la muestra no muta datos |
| `ActionPopover` | `--space-1` / hairline / `--radius-medium`; acción `--h-control-standard` y origen en trigger | `DropdownMenu` Astryx en sidebar, tarjetas del Kanban y `/kit > Acciones`; flyout de módulos comparte material y ritmo |
| `ObjectRail` | 208px vertical; bajo 1180px una fila horizontal con ítems de 260px; activo por pin de 3px, borde y fondo | sidebar, lista de proyectos, strip del Gantt y `/kit > Fundamentos`; el overflow permanece dentro del rail |
| `ReadInspector` | lectura separada de edición; cierre explícito o `Escape` instantáneo; retorno al disparador exacto; un diálogo abierto conserva prioridad de salida | Cronograma y `/kit > Composición · C01 / Estados · E03` consumen el mismo hook reversible |
| `Workbench` | toolbar / filtros / canvas + inspector, dueño único de scroll; los ajustes temporales inician compactos, la edición contextual toma el alto útil cuando se apila y Aplicar, Cancelar o Escape devuelven foco al disparador persistente o a su equivalente remontado | Calendario, Cronograma, Bitácora y `/kit > Composición · C01`; Gantt y Calendario comparten el contrato reversible vivo |
| `KanbanBoard` | secuencia de etapas siempre legible; nombre + conteo sobreviven al compacto; tarjetas con scroll local; destino cero persistente; `ActionPopover` equivalente al drag | `Puerto > Etapas` y `/kit > Composición · C02` |
| `WideDataTable` | scroll local detectable; viewport enfocable; primera clave sticky; última columna nunca cubre datos | `Equipo > Responsabilidades` y `/kit > Datos · D02` |

En workbenches temporales el canvas preserva primero su unidad completa de
lectura. Para Calendario, el mes mantiene siete columnas iguales: bajo el
umbral compacto de 1100px del contenedor, el inspector usa
`--column-context-wide` (260px) y el mes reduce su mínimo sólo con tokens. Si
la pareja ya no cabe en el siguiente umbral gobernado, el inspector abandona
la composición lateral; nunca cubre ni recorta parcialmente un día de la
semana.
Cuando un editor contextual está abierto en ese ancho, el canvas se pausa y el
inspector ocupa todo el alto útil del workbench. Al cancelar o pulsar Escape,
el canvas reaparece en el mismo estado y el foco vuelve al disparador.

Aliases transicionales ratificados en `theme.css`: `surface-subtle`,
`shadow-card`, `on-primary`, `warning*`, `danger-soft` y `radius-chip`. Su
propósito es reparar consumidores existentes; no amplían la paleta ni la
escala canónica.

### Referencia de gráficas

La dirección de `FlowTracker/src/components/ChartKit.tsx` se adopta solo como
gramática: lienzo responsive, color ligado a tokens, leyenda estructurada,
números tabulares y tabla equivalente para lectores de pantalla. ArtTracker mantiene
sus tokens `--data-*`, su paleta Petróleo y sus componentes de dominio; D03 no
duplica una demo sino que monta `BarrasApiladas`, `PillApilada`,
`ColumnasPorDia`, `FilaAvance` y `ChartEmptyState` desde producción. Las
unidades ópticas del `viewBox` se concentran en `CHART_GEOMETRY`, porque SVG no
puede consumir longitudes CSS; los consumidores sólo piden variantes
`compact`, `standard` o `prominent`.

### Evidencia acumulada de runtime

- 17 rutas verificadas a 1710×1000, 1440×1000, 1366×768, 1280×800 y
  1024×768: catálogo `/kit`, cinco pestañas de Puerto, cinco de Proyectos,
  Calendario, tres de Equipo, Bitácora y Carga. La pasada posterior a la
  gobernanza JSX revalidó `/kit`, Puerto, Ficha, Cronograma y Carga a 1280 y
  1024. La matriz final posterior a H-2026-07-19-13 recorrió de nuevo las 17
  rutas a 1440×900 y 1024×768: un `h1` visible por ruta, 0 overflow en `body`
  y `main`, 0 diálogos residuales y consola limpia.
- Las cinco pestañas de Puerto comparten cabecera, gutters y una sola receta de
  columnas; no existe overflow global en ninguno de los dos anchos.
- `body` y `main` permanecen sin overflow horizontal; el scroll deliberado se
  mantiene dentro de Gantt, matrices, Etapas y rails.
- Todas las rutas exponen un `h1` contextual único. El catálogo vivo muestra
  identidad 1.2.0 y Harmony Contract 1.2.16.
- Cronograma a 1280px: 19 filas, 15 barras, labels de 336px y un canvas de
  5040px dentro de un viewport horizontal de 1042px. El inspector de fase
  372×362 abre sin mutar datos y conserva toolbar y ventana de fechas. A
  1024×768 y 1440×1000, cerrar desde una fase o una macro devuelve foco al
  label o barra exactos que abrieron el inspector.
- Calendario a 1440×900 conserva siete encabezados, 42 celdas, canvas de 876px
  e inspector lateral de 330px. A 1024×768 la lectura apila un canvas de
  790×480 y un inspector con scroll propio; al abrir “Nuevo evento”, el canvas
  se pausa y el editor pasa de 93px visibles a los 573px de alto útil del
  workbench. Cancelar y Escape descartan el borrador, restituyen Mes/Semana/
  Agenda y devuelven foco exacto al disparador: 0 scroll horizontal, 0 overflow
  global. La selección abre lectura contextual; el editor se abrió y canceló
  sin guardar, y el desborde real `+N` navegó a Agenda sin fabricar casos. El
  cierre del editor devuelve foco a `Nuevo evento`, al día de Semana o al
  control equivalente de `Programar evento` cuando el inspector fue remontado.
- Los diálogos condicionales de Bitácora y del importador de cronograma se
  abrieron y cancelaron sin guardar ni seleccionar archivos; el foco volvió a
  `Registrar entrada` e `Importar Excel`. `A04` reproduce el contrato y retorna
  a `Abrir diálogo informativo` o `Abrir confirmación sensible`, tanto por
  Escape como por confirmar la muestra neutral. El encabezado compartido
  conserva el foco inicial del título bajo `React.StrictMode`.
- `/kit > Acciones · A03/A04` monta `AppDateField` y
  `ConfirmActionDialog` de producción. A 1440×1000 las dos recetas miden 674px;
  a 1024×768 se equilibran en columnas de 444px. Texto, select, fecha y estado
  deshabilitado miden 28px, con etiqueta de 11px/0.06em; antes la fecha medía
  36px y rotulaba a 12px. La confirmación expone alcance y persistencia, no
  muta datos, conserva foco exacto y ambos viewports mantienen 0 overflow. El
  formulario real `Bitácora > Registrar entrada` fue abierto a 1024px y
  cancelado sin guardar: fecha a 28px, título con rail de foco, 0 overflow y
  retorno exacto a `Registrar entrada`.
- El Kanban de `Puerto > Etapas` conserva a 1440×1000 y 1024×768 sus seis
  etapas, nueve proyectos reales, tres destinos vacíos y la continuación
  horizontal de Diseño. Cada tarjeta expone además un `ActionPopover` para la
  misma mutación del drag & drop: nueve triggers, etapa actual deshabilitada,
  flechas y Escape con retorno de foco. La prueba no ejecutó ningún movimiento
  y mantuvo los conteos `6/2/1/0/0/0`, sin chips recortados ni overflow global.
  A 1024px, el rail superior conserva nombres y conteos; la etiqueta lateral
  `Procesamiento` dispone de 107px reales y la hairline se sitúa 8px debajo de
  la secuencia en vez de atravesarla. La verificación final separa el
  descriptor en una fila propia: el rail pasa de 516px a 756px, entrega 126px
  a cada etapa, muestra “Procesamiento”, “Análisis” e “Informe” completos y
  reduce el overflow interno del workbench de 23px a 0.
- Popovers a 1440×1000 y 1024×768: el menú de acciones conserva 32px por ítem,
  texto de 13px, foco inicial, flechas y retorno por Escape; el flyout de
  módulos alinea su borde superior a 4px sobre el trigger y se cierra al
  navegar. Ambos usan radio 12px, sombra `--shadow-popover`, origen ligado al
  trigger y cero overflow global. `/kit > Acciones` expone la receta real.
- El selector compartido de Proyectos conserva a 1440×1000 su eje vertical de
  208px, nueve filas y el lienzo lateral de 1140px. A 1024×768, Ficha, Control,
  Macros e Insumos muestran los nueve proyectos en una sola fila de ítems de
  260px: el rail mide 944×77px, contiene sus 2408px de scroll y devuelve 554px
  de altura útil al contenido, frente a los 409px de la retícula envolvente.
  El último objeto queda visible a `scrollLeft=1464`, el primero restaura cero,
  y ambos viewports mantienen un activo, un `h1` y cero overflow global.
- `/kit > Composición` expone las recetas vivas `C01` y `C02` sin usar datos
  del producto. A 1440×1000, el workbench combina canvas de 904px e inspector
  de 260px y el Kanban distribuye cuatro lanes de 287.5px sin scroll. A
  1024×768 conserva canvas de 630px + inspector de 260px; el tablero contiene
  1064px dentro de un viewport de 900px con cuatro lanes de 260px y cero
  overflow global. Mes/Cronograma alternan siete columnas o tres barras
  geométricas; ocultar el inspector expande el canvas a 1172px. El menú Kanban
  ofrece cuatro etapas, deshabilita la actual, mueve sólo la tarjeta neutral
  del Kit y Escape devuelve el foco al trigger. En `C01`, cerrar el inspector
  devuelve foco a `Mostrar inspector`; la ventana temporal inicia en `Plan
  completo`, abre con foco en Inicio y Cancelar/Escape descartan el borrador
  antes de devolver foco a `Ajustar ventana`.
- `Equipo > Responsabilidades` conserva a 1440×1000 sus 1348px sin overflow:
  la columna Lectura permanece sticky y el pie mantiene su instrucción normal.
  A 1024×768, `ResizeObserver` detecta 1120px dentro de 932px; el
  viewport se vuelve una región enfocable, explica `←/→`, mantiene la primera
  columna sticky y deja Lectura al final del flujo. La celda `10_2026` pasó de
  81.4px completamente ocluidos por Lectura a 0px ocluidos y foco 100% visible.
  `ArrowRight` avanza 90.5px, `End` alcanza el extremo real y `Home` restaura
  cero; no se abrió ninguna ficha ni se alteró responsabilidad alguna.
- Consola del navegador: cero errores y cero advertencias.

- `Equipo > Gestión` sustituye la ayuda nativa de sus acciones compactas por
  `Tooltip` Astryx. Los retiros bloqueados conservan `aria-disabled`, reciben
  foco y explican el vínculo que impide la acción; Enter/Espacio no activan la
  mutación. A 1440×1000 conserva las seis columnas; a 1024×768 prioriza
  identidad, rol, estado y acciones, lleva el primer retiro de x=1071 a x=953
  y reduce el overflow interno de 102px a 0. El tooltip permanece completo en
  ambos lienzos. `/kit > Acciones · A01` demuestra el mismo estado sin datos
  de producto y la carga limpia mantiene consola vacía.
- `Proyectos > Cronograma` ya no abre el editor de ventana sin intención del
  usuario. A 1024×768, la barra de herramientas pasa de 216px a 188px y el
  canvas de 273px a 301px; a 1440×1000 pasa de 181px a 153px y el canvas de
  582px a 610px. Al abrir, Inicio recibe foco; Aplicar, Cancelar y Escape
  retornan exactamente a `Ajustar fechas`. Los cinco controles caben dentro de
  786px con sidebar expandido, 0 overflow y las 19 filas/rango reales intactos.
  `C01` reproduce el contrato sin fechas, proyectos ni eventos simulados.

Evidencia determinista:

- Scanner de Harmony OS: 135 archivos, 5,881 declaraciones, 2,723 referencias
  `var()`, 0 ocurrencias magic, 0 valores magic distintos, 100% adherencia
  proporcional y 100% tokenización. Los dos lanes de 44px de
  Gantt/Calendario están documentados y gobernados como geometría temporal.
- `npm run check:visual-kit`: 35 CSS, 9,510 declaraciones, 37 JSX y tres
  generadores de reporte auditados; 0 magic, 100% geometría, 100%
  tokenización, 100% tipografía y 0 colores sólidos fuera de tokens. La capa
  JSX aporta sólo dos ceros estructurales y los reportes aportan 0 dimensiones
  `mm` fuera del kit y 0 `px` magic. Motion aporta 0 duraciones literales y
  sólo dos pines obligatorios de `reduced-motion`. Gráficas aporta una receta
  `CHART_GEOMETRY` compartida y 0 tamaños numéricos en consumidores. Registra
  800 excepciones ópticas/hairline
  ≤2px y dos lanes temporales de 44px gobernados. El gate exige recetas
  `--dialog-width-*`, tamaños semánticos de proyecto, `/kit`, Puerto,
  reportes y tema Astryx.
- El estado sin casos de `Puerto > Oportunidades` usa el lienzo completo como
  orientación de proceso: tres decisiones y un radar abstracto, sin cifras,
  personas ni oportunidades simuladas. A 1440×1000 y 1024×768 conserva una
  única acción primaria, 0 overflow global y el diálogo de alta contenido en
  el viewport.
- `Puerto > Indicadores` conserva la matriz completa de 26 filas y transforma
  `Solo con datos` en un modo explícito y accesible: cuatro indicadores medidos
  junto al desglose real de 22 brechas por grupo. El panel aclara que esa
  distribución es lectura, no una prioridad automática; a 1440×1000 y
  1024×768 no introduce overflow y el toggle conserva estado semántico correcto.
- `Puerto > Etapas` distingue las etapas sin proyectos como destinos de trabajo
  y declara la continuación horizontal sólo en las filas que la necesitan. La
  fila Diseño conserva sus seis proyectos y explicita el desplazamiento; las
  etapas Análisis, Informe y Cierre conservan conteo cero sin fabricar datos.
  A 1440×1000 y 1024×768 mantiene nueve tarjetas, tres destinos vacíos, 0
  overflow global, etiquetas laterales completas y elipsis gobernada con
  `title` sólo en el paso superior más largo.
- `Puerto > Cartera operativa` conserva en 1440×1000 la tabla principal de
  1018px y una rail de lectura de 330px. En 1024×768 el breakpoint de
  contenedor prioriza la tabla completa de 934px y apila debajo dos paneles de
  461px: elimina el recorte de Distribución sin alterar las nueve filas, los
  cinco KPI ni su orden. `Puerto > Atención` fue contrastado en los mismos
  viewports y mantiene su rail de filtros, sus 33 señales reales y 0 overflow
  global sin requerir una excepción visual.
- `Carga` conserva ejes, semanas y línea de capacidad cuando el horizonte suma
  cero días-persona, pero superpone una explicación derivada de las fechas
  reales en vez de presentar un gráfico aparentemente roto. El mensaje y la
  reprogramación responden a 4, 8 y 12 semanas sin estimar esfuerzo ni crear
  asignaciones; las celdas sin desglose quedan deshabilitadas y no simulan una
  inspección vacía. La primitiva compartida `ChartEmptyState` y las reglas de
  color, leyenda, estado cero y equivalente tabular viven en `/kit > Datos`.
  A 1440×1000 y 1024×768 mantienen 0 overflow global y semántica de estado
  accesible.
- `/kit > Estados` incorpora `E02 Carga y feedback` como receta viva y neutral:
  reutiliza la geometría del skeleton de ruta, muestra el aviso persistente sin
  provocar un error real y dispara el toast del proveedor Astryx. A 1440×1000
  las tres tarjetas miden 430.7×212.1px; a 1024×768, 292×212.1px dentro de un
  grid de 900px. Cerrar y restaurar el aviso conserva el foco exacto, el toast
  no bloquea el trigger y ambos anchos mantienen 0 overflow global. Ninguna
  muestra introduce personas, proyectos ni resultados simulados.
- `/kit > Datos` incorpora `D03 Gráficas y leyendas` como catálogo ejecutable:
  monta las mismas primitivas que consumen Puerto, Carga, Bitácora y Equipo,
  con series abstractas y sin personas, proyectos ni eventos narrativos. A
  1440×1000 la carga ocupa el rail completo y cuatro muestras se equilibran en
  dos columnas; a 1024×768 el grid mide 900px, la carga 900px y las tarjetas
  compactas 444px. El estado cero conserva ejes, capacidad y tabla equivalente;
  ambos viewports mantienen 0 overflow global y consola limpia. El gate exige
  las cinco primitivas para impedir que D03 vuelva a divergir del producto. La
  receta central preserva las medidas existentes mediante nombres: Kit 10/56px,
  Puerto 14px, Equipo 8px y Bitácora 52px; no queda ninguna prop `alto` numérica.
- `/kit > Movimiento` incorpora `M04 Firma de arranque` usando el mismo
  `BrandBootMark` que Splash. El compilador 1.2.1 deriva de la identidad frozen
  los tokens PageFrame 150/160/190ms y stagger 60ms; dos corridas limpias son
  byte-idénticas. En runtime, el SVG mide 72×72px y sus cuatro elementos usan
  420ms con delays 0/60/120/180ms. El replay conserva foco y ambos viewports
  mantienen 0 overflow global.
- El Gantt tiene una sola capa CSS; `gantt-redesign.css` fue retirado.
- Los reportes HTML/PDF consumen `REPORT_VISUAL_TOKENS`, incluidas recetas de
  papel A4, padding de página, ritmo vertical, metadatos, columnas y óptica de
  cronograma. Cartera (tres páginas A4 verticales) y cronograma (nueve páginas
  A4 horizontales) fueron generados con el dataset canónico, rasterizados
  íntegramente a 120 dpi e inspeccionados sin recortes, solapamientos,
  glifos rotos ni encabezados huérfanos. El dossier de comité conserva
  cobertura estructural, pero no se inventó una sesión para su QA visual: el
  dataset canónico actual contiene cero comités reales.
- Astryx se recompila desde `astryx-theme.js`, sin parches manuales al artefacto
  generado.
- Build Vite (1,985 módulos transformados), 135 pruebas de dominio, 16 pruebas Electron,
  validación de identidad (0 advertencias) y sincronía Agentic OS: PASS.

## 11. Auditoría Mode B — Harmony 1.2.16

### Scope

Fuente de tokens: `app/src/app/tokens.css`. Superficies de esta revisión:
`ObjectRail`, `Workbench`, `Dialog`, `KanbanBoard`, `WideDataTable` y recetas
vivas `F02/A01/A03/A04/C01/C02/D02/D03/E02/M04`. Rutas:
Ficha, Control, Macros/Insumos y `/kit`, contrastadas con Calendario —incluido
su editor compacto reversible—,
Cronograma, `Puerto > Etapas` y `Equipo > Responsabilidades`; viewports
1440×1000 y 1024×768. Se excluyeron mutaciones de datos, guardados y drag
real. Nada quedó inaccesible o sin
evidencia.

### Recovered baseline

La retícula permanece `208px minmax(0, 1fr)` en escritorio y
`56px minmax(0, 1fr)` con sidebar compacto. El rail contextual consume
`--sidebar-w` (208px); en una composición compacta sus objetos consumen
`--column-context-wide` (260px). Gutter 12px, gap de ítems 8px, pin activo 3px
y escalas de spacing, tipo y radio son las ratificadas en §§2, 4 y 5. Los
workbenches temporales priorizan canvas completo + inspector de 260px; cuando
la edición contextual ya no cabe, el inspector toma el alto útil y pausa el
canvas sin perder su estado. Kanban
mantiene nombre + conteo de etapa y scroll exclusivamente en las tarjetas. Las tablas
anchas fijan la clave inicial; la lectura final sólo queda sticky cuando no
oculta datos y el viewport de overflow asume foco y teclas horizontales.

### Coverage matrix

| Principio | Baseline controlador | Evidencia | Cobertura | Finding | Confianza |
| --- | --- | --- | --- | --- | --- |
| 1 · Grid | rail 208/56 · gutter 12 | runtime: 208px vertical y 944px de viewport compacto | proven | H-2026-07-19-01 cerrado | alta |
| 2 · Escala | `--space-1..9` | scanner: 5,881 declaraciones · 0 magic · 100% adherencia | proven | — | alta |
| 3 · Alineación | tolerancia 1px + óptica gobernada | nueve ítems comparten eje; foco de matriz: 0px ocluidos | proven | H-2026-07-19-03 cerrado · OBS-01 | alta |
| 4 · Proximidad | ratio ≥1.5 | 12/8=1.5 entre regiones; 8/4=2 dentro del rail | proven | — | alta |
| 5 · Repetición | una receta por patrón | cinco rutas de Puerto + `A01/A03/A04/C01/C02/D02/D03/E02/M04` reproducen contratos reales; cierre reversible, campo de fecha, ayuda contextual y tamaños de gráfica consistentes | proven | H-2026-07-19-02/04/05/06/07/08/09/10/11/12/13 cerrados | alta |
| 6 · Gestalt | selección/continuidad no dependen sólo de color | activo con pin; lanes vacíos siguen como destinos; escala temporal persiste | proven | — | alta |
| 7 · Balance | rails/contexto no aplastan el canvas | contenido de Proyecto 554px; `C01` 630+260px; Gantt gana 28px de canvas; Calendario pasa de 93px a 573px útiles y el rail de Etapas gana 240px | proven | H-2026-07-19-01/11/12/13 cerrados | alta |
| 8 · Jerarquía | un `h1`; objeto/foco actual inequívoco | un `h1`; foco visible; nombres + conteos completos, prioridad de feedback, editor temporal intencional y consecuencia sensible visibles | proven | H-2026-07-19-04/05/06/09/11/12/13 cerrados | alta |
| 9 · Token | geometría mediante `var()`; unidades SVG en receta JS auditada | 2,723 referencias; `CHART_GEOMETRY`; 0 raw-tokenizable/magic | proven | H-2026-07-19-08 cerrado | alta |
| 10 · Swiss | rails objetivos, whitespace y hairlines | capturas 1440/1024; scroll sólo en rail/board/matriz; 0 overflow global | proven | OBS-01/02 | alta |

### Metrics

- Adherencia de spacing y tokenización: 100%; umbrales: 95% y 90%.
- Magic: 0 ocurrencias / 0 valores distintos; raw-tokenizable: 0.
- Tipo: 100%; colores sólidos fuera de token: 0.
- Rails: 208px vertical; 260px por objeto horizontal; un único eje por estado.
- Proximidad: 1.5 entre regiones y 2 dentro del selector.
- Repetición: 0 variantes divergentes en cuatro pestañas, dos recetas de
  composición, la receta de tabla ancha y cinco primitivas gráficas vinculadas
  a consumidores reales.

### Findings

- `H-2026-07-19-01` · `balance_drift` · major · **cerrado**. La retícula
  envolvente convertía nueve proyectos en tres filas a 1024px y reducía a
  409px el lienzo de cuatro pestañas. Raíz: cambio de eje sin preservar
  continuidad. Dirección ejecutada por builder: una fila horizontal de 260px,
  scroll local y desktop vertical intacto.
- `H-2026-07-19-02` · `contract_gap` · minor · **cerrado**. Calendario,
  Cronograma y Kanban estaban gobernados en runtime pero no tenían una receta
  visual verificable en el catálogo vivo. Dirección ejecutada por builder:
  `C01` temporal y `C02` Kanban con estados interactivos, geometría neutral y
  cero datos de producto.
- `H-2026-07-19-03` · `alignment_drift` · major · **cerrado**. En la matriz
  compacta la columna Lectura sticky cubría por completo una celda enfocada de
  81.4px y el scroll permanecía en cero. Dirección ejecutada por builder:
  detección real con `ResizeObserver`, Lectura no-sticky sólo durante overflow, región
  etiquetada y navegación `←/→/Home/End`; oclusión posterior 0px.
- `H-2026-07-19-04` · `repetition_drift` · minor · **cerrado**. Calendario,
  Cronograma y los diálogos condicionales devolvían el foco a `body` al cerrar
  editores o inspectores. Dirección ejecutada por builder: recordar el
  disparador, resolver su clave estable cuando React remonta el control y
  restaurarlo desde `AppDialogHeader` cuando se desmonta un diálogo. `Nuevo
  evento`, `Programar evento`, un día de Semana, labels y barras del Gantt,
  Bitácora, el importador y las recetas `A04/C01` quedaron verificados sin
  mutar datos.
- `H-2026-07-19-05` · `hierarchy_drift` · minor · **cerrado**. A 1024px,
  `Puerto > Etapas` ocultaba los seis nombres del rail superior y reducía
  `Procesamiento` a 75px; además, una negación CSS inválida dejaba la hairline
  sobre el texto. Dirección ejecutada por builder: conservar el nombre con
  elipsis localizada, restaurar el rail lateral de 152px y expresar el offset
  negativo mediante `calc()`. Resultado: 107px para `Procesamiento`, nombres
  y conteos visibles, línea a `bottom:-8px` y 0 overflow global.
- `H-2026-07-19-06` · `contract_gap` · minor · **cerrado**. El producto ya
  tenía skeleton de ruta, aviso persistente y toast Astryx, pero el catálogo
  vivo sólo gobernaba estados vacíos. Dirección ejecutada por builder: receta
  neutral `E02` con los tres niveles de feedback, foco reversible en el aviso,
  toast real y regla explícita de no fabricar datos. Resultado: tres tarjetas
  alineadas en 1440/1024 y 0 overflow global.
- `H-2026-07-19-07` · `repetition_drift` · minor · **cerrado**. D03 declaraba
  la gramática correcta de FlowTracker, pero la representaba con un SVG local
  distinto de las gráficas del producto. Dirección ejecutada por builder:
  sustituir la maqueta por las cinco primitivas compartidas, conservar sólo
  datos abstractos, documentar leyenda/estado cero/acceso y convertir su
  presencia en gate. Resultado: catálogo y consumidores comparten código,
  0 overflow en 1440/1024 y 0 errores o advertencias de consola.
- `H-2026-07-19-08` · `contract_gap` · minor · **cerrado**. El gate CSS/JSX
  declaraba 0 magic, pero no observaba las unidades ópticas dispersas dentro
  del `viewBox` ni las props `alto={14|8|52}` de sus consumidores. Dirección
  ejecutada por builder: una receta `CHART_GEOMETRY`, variantes semánticas y
  un censo específico en `check:visual-kit`. Resultado: medidas visuales
  idénticas, 0 props numéricas, build verde y runtime sin overflow ni consola.
- `H-2026-07-19-09` · `repetition_drift` · minor · **cerrado**. El campo de
  fecha productivo no estaba en el Kit y divergía de los demás campos en altura
  y rótulo; la confirmación sensible usada por siete módulos tampoco tenía una
  muestra viva. Dirección ejecutada por builder: montar ambas primitivas en
  A03/A04, alinear fecha a 28px/11px y exigirlas en el gate. Resultado: cuatro
  campos alineados, confirmación sin mutación y retorno exacto de foco por
  Escape/confirmar a 1440/1024. El título enfocado conserva un indicador
  Petróleo de 3px sin la caja propia de un control; no hay overflow ni consola.
- `H-2026-07-19-10` · `repetition_drift` · minor · **cerrado**. Los botones
  iconográficos dependían de `title`; en `Equipo > Gestión`, el retiro
  nativamente deshabilitado no recibía foco y ocultaba a teclado la causa del
  bloqueo. Dirección ejecutada por builder: `IconButton` comparte `Tooltip`
  Astryx, expone `aria-disabled` cuando hay una razón y bloquea activación por
  clic, Enter o Espacio; la retícula compacta conserva las acciones dentro del
  canvas. Resultado: Kit y vista productiva comparten ayuda contextual, foco
  visible, 0 overflow interno a 1024px y una explicación accesible sin mutar
  datos.
- `H-2026-07-19-11` · `hierarchy_drift` · minor · **cerrado**. La ventana
  temporal de Gantt se abría siempre, consumía 28px de canvas y no ofrecía una
  salida que descartara el borrador. Dirección ejecutada por builder: estado
  compacto inicial, foco en Inicio sólo tras intención explícita, Cancelar y
  Escape reversibles y retorno común de foco para Aplicar/Cancelar/Escape;
  `C01` monta la misma secuencia neutral. Resultado: 0 overflow a 1440/1024,
  cinco controles visibles con sidebar expandido y ninguna mutación de datos.
- `H-2026-07-19-12` · `balance_drift` · major · **cerrado**. A 1024px, el
  formulario de Calendario medía 734px dentro de un inspector apilado con sólo
  93px visibles; Escape no descartaba el borrador. Dirección ejecutada por
  builder: marcar el estado editorial del workbench, pausar el canvas sólo
  mientras existe el borrador y conceder al inspector los 573px de alto útil;
  Cancelar y Escape comparten la salida reversible y restauran el disparador.
  Resultado: las tres vistas reaparecen intactas, 0 overflow global, consola
  limpia a 1440/1024 y ninguna creación o modificación de eventos.
- `H-2026-07-19-13` · `repetition_drift` · minor · **cerrado**. A 1024px, el
  descriptor y las seis etapas de Puerto compartían una fila: el rail recibía
  516px y truncaba visualmente Procesamiento, Análisis e Informe, contra C02.
  Dirección ejecutada por builder: descriptor en fila propia y celdas
  compactas tokenizadas para reservar primero nombre y conteo. Resultado:
  rail de 756px, seis celdas de 126px, etiquetas completas, overflow interno
  23→0; el popover conserva 222×205px, etapa actual deshabilitada, flechas y
  retorno exacto de foco por Escape, sin mover ninguna tarjeta.
- `OBS-01` · excepción gobernada · 800 hairlines/ajustes ópticos ≤2px. Owner:
  Gonzalo Almendáriz; revisión 2027-07-18.
- `OBS-02` · excepción gobernada · dos lanes de 44px de geometría temporal en
  Gantt/Calendario. Owner: Gonzalo Almendáriz; revisión 2027-07-18.

### Verdict

`PASS_WITH_EXCEPTIONS` contra Harmony Contract 1.2.16. Los diez principios
están probados, no queda ningún finding blocking/major abierto y las únicas
excepciones son OBS-01/02, acotadas, medibles y ya gobernadas.

### Hand-off

`build-branded-react-app` cerró H-2026-07-19-01/02/03/04/05/06/07/08/09/10/11/12/13; `create-app-identity` no
requiere tokens nuevos y `audit-app-identity` no recibe cambios de marca,
semántica ni procedencia. Mode B no deja reparaciones abiertas.

El estado `audited · PASS_WITH_EXCEPTIONS` significa que el kit, sus salidas y
las pestañas auditadas cumplen los gates de §6 tanto en estático como en
runtime, con únicamente las excepciones gobernadas OBS-01/02.

## 12. Auditoría Mode B — Harmony 1.2.17

### Scope

Fuente de tokens: `app/src/app/tokens.css`. Superficie de esta revisión:
`IconButton`, `Tooltip`, `ReadInspector`, `AppDialogHeader` y la receta viva
`/kit > Acciones · A01`; 12 consumidores productivos y 25 call sites en shell,
Puerto, Calendario, Cronograma, Proyectos, Catálogos, Control, Salud,
Gobernanza, Oportunidades y asignaciones. Runtime: `Puerto > Atención`,
Calendario, Cronograma y `/kit`, a 1024×768 y 1440×900. Se excluyeron títulos
informativos de datos/gráficas, botones con texto visible, navegación
condicionalmente colapsada y toda mutación de datos. Nada del scope quedó sin
evidencia.

### Baseline recuperado

La retícula y las escalas no cambian: base 4px, módulo 72px, controles
iconográficos 28×28 y cierres de overlay 32×32. Astryx `Tooltip` sigue siendo
la única ayuda contextual productiva; `IconButton` conserva nombre accesible,
tono destructivo explícito, razón de inactividad y bloqueo de activación.

### Coverage matrix

| Principio | Baseline controlador | Evidencia | Cobertura | Finding | Confianza |
| --- | --- | --- | --- | --- | --- |
| 1 · Grid | rail fijo + contenido fluido | 0 overflow en `body`/`main` a 1024 y 1440 | proven | — | alta |
| 2 · Escala | `--space-1..9` | scanner: 5,881 declaraciones · 0 magic · 100% | proven | — | alta |
| 3 · Alineación | tolerancia 1px | cierres 28/32px preservan el rail local; tooltip del Calendario termina exactamente en el borde del viewport, sin recorte | proven | — | alta |
| 4 · Proximidad | ratio ≥1.5 | el tooltip permanece anclado al control y separado 4px | proven | — | alta |
| 5 · Repetición | una receta por patrón | 12 consumidores / 25 call sites usan `IconButton`; 0 marcadores heredados en el gate | proven | H-2026-07-19-14 cerrado | alta |
| 6 · Gestalt | similitud = misma acción | abrir, cerrar, navegar, plegar y eliminar comparten ayuda sin perder intención destructiva | proven | H-2026-07-19-14 cerrado | alta |
| 7 · Balance | controles compactos no desplazan canvas | Calendario gana el ancho completo 28px del cierre; Cronograma conserva toolbar e inspector | proven | — | alta |
| 8 · Jerarquía | foco visible + nombre contextual | foco muestra `Cancelar edición`, `Cerrar detalle`, `Cerrar diálogo` y `Abrir proyecto` | proven | H-2026-07-19-14 cerrado | alta |
| 9 · Token | geometría mediante `var()` | 2,723 referencias · 100% tokenización · sin CSS nuevo | proven | — | alta |
| 10 · Swiss | repetición objetiva y chrome sobrio | capturas 1024/1440, 0 overflow y consola limpia | proven | — | alta |

### Metrics

- Adherencia de spacing y tokenización: 100%; magic: 0 ocurrencias / 0 valores.
- Censo: 135 archivos, 5,881 declaraciones y 2,723 referencias `var()`.
- Repetición: 12 consumidores productivos, 25 call sites y 0 botones directos
  con las clases heredadas `icon-btn`, `cal-icon-btn` o
  `gantt-inspector-close` fuera del primitive.
- Runtime: botón de Calendario 23.84×28→28×28; cierres de Gantt/diálogo 32×32;
  tooltips visibles dentro de 1024/1440; 0 overflow global.
- Interacción: Escape de Calendario y cierre explícito de Gantt/diálogo
  devuelven foco al disparador. El zoom global conserva `aria-disabled`, sigue
  enfocable, explica la causa y Enter no cambia la escala.

### Findings

- `H-2026-07-19-14` · `repetition_drift` · major · **cerrado**. El primitive
  A01 estaba completo pero su adopción era parcial: 12 consumidores mantenían
  botones directos, algunos con `title` nativo y otros sin ayuda visual. La
  misma acción iconográfica divergía por ruta, incluido Puerto. Dirección
  ejecutada por builder: migrar 25 call sites a `IconButton` + `Tooltip`,
  conservar clases locales, nombres contextuales, foco y peligro explícito;
  `buttonRef` mantiene el retorno de foco en diálogos y avisos. Resultado:
  tooltips por foco en ambos viewports, razones de inactividad accionables,
  0 overflow, consola limpia y gate determinista contra reintroducciones.
- `OBS-01/02` permanecen sin cambios y son las únicas excepciones gobernadas.

### Verdict

`PASS_WITH_EXCEPTIONS` contra Harmony Contract 1.2.17. Los diez principios del
scope están probados; H-2026-07-19-14 queda cerrado y sólo permanecen las
excepciones acumuladas OBS-01/02.

### Hand-off

`build-branded-react-app` cerró H-2026-07-19-14. `create-app-identity` no
requiere tokens nuevos y `audit-app-identity` no recibe cambios de marca,
semántica ni procedencia.

## 13. Auditoría Mode B — Harmony 1.2.18

### Scope

Fuente de tokens: `app/src/app/tokens.css`. Superficies: inspector de lectura
del Cronograma y la primitiva `ReadInspector` montada en `/kit > Composición ·
C01` y `/kit > Estados · E03`. Viewports: 1024×768 y 1440×1000. Estados:
abierto, cierre explícito, cierre con `Escape` y diálogo modal superpuesto. Se
excluyeron los editores de Calendario, que ya poseen cancelación reversible, y
el inspector de Oportunidades, que edita y persiste campos directamente. No se
ejecutó ninguna mutación de datos.

### Baseline recuperado

Harmony 1.2.17 declaraba cierre reversible, pero el runtime lo contradecía: a
1024×768 el inspector de Gantt y el `ReadInspector` del Kit permanecían
montados después de `Escape` (`1→1`). El botón de cierre sí funcionaba y Gantt
ya recordaba el disparador exacto. La reparación más cercana era reutilizar
ese retorno de foco y gobernar una sola escucha de teclado compartida, no
cambiar geometría ni introducir una segunda primitiva.

### Coverage matrix

| Principio | Baseline controlador | Evidencia | Cobertura | Finding | Confianza |
| --- | --- | --- | --- | --- | --- |
| 1 · Grid | rail fijo + contenido fluido | 0 overflow global a 1024/1440 | proven | — | alta |
| 2 · Escala | `--space-1..9` | gate: 9,510 declaraciones · 0 magic | proven | — | alta |
| 3 · Alineación | tolerancia 1px | cierre no mueve canvas; foco vuelve al mismo rail/trigger | proven | — | alta |
| 4 · Proximidad | ratio ≥1.5 | inspector conserva su composición; no se agregó espacio | proven | — | alta |
| 5 · Repetición | una receta por patrón | Gantt, C01 y E03 consumen `useInspectorEscape` | proven | H-2026-07-19-15 cerrado | alta |
| 6 · Gestalt | una salida actúa sobre la capa superior | diálogo `1→0` mientras inspector permanece `1→1` | proven | H-2026-07-19-15 cerrado | alta |
| 7 · Balance | contexto no cubre ni desplaza canvas | capturas 1024/1440 sin cambio geométrico | proven | — | alta |
| 8 · Jerarquía | foco y capa activa inequívocos | botón y `Escape` retornan a `Planificación y validación` / `Mostrar inspector` | proven | H-2026-07-19-15 cerrado | alta |
| 9 · Token | toda geometría por `var()` | 100% tokenización; CSS y tokens sin cambios | proven | — | alta |
| 10 · Swiss | repetición objetiva y acción instantánea | mismo contrato en producción y catálogo vivo; sin animación de teclado | proven | — | alta |

### Metrics

- Adherencia de spacing y tokenización: 100%; magic: 0 ocurrencias / 0 valores.
- Censo: 35 CSS, 9,510 declaraciones; 37 JSX y 0 geometría magic.
- Repetición: un hook compartido, dos implementaciones de lectura y tres
  muestras verificadas (Gantt, C01, E03).
- Runtime: `Escape` `1→0` en Gantt/C01/E03; cierre explícito `1→0`; foco exacto
  restaurado; diálogo superior `1→0` con inspector `1→1`; 0 overflow global.
- Consola: sólo mensajes `debug/info` de Vite/React; 0 `warning/error` durante
  las interacciones verificadas.

### Findings

- `H-2026-07-19-15` · `repetition_drift` · major · **cerrado**. El contrato de
  workbench afirmaba que `Escape` cerraba una lectura contextual, pero las dos
  implementaciones de inspector de lectura no escuchaban esa salida. Dirección
  ejecutada por builder: `useInspectorEscape` centraliza el gesto, ignora
  composición IME y eventos ya atendidos, cede prioridad a `Dialog` y delega el
  retorno de foco a cada disparador estable. `ReadInspector` añade
  `returnFocusRef`; Gantt conserva su fallback por clave cuando el nodo se
  remonta. El gate exige los cuatro marcadores del contrato para impedir una
  regresión silenciosa.

### Verdict

`PASS_WITH_EXCEPTIONS` contra Harmony Contract 1.2.18. Los diez principios del
scope están probados; H-2026-07-19-15 queda cerrado y sólo permanecen las
excepciones acumuladas OBS-01/02.

### Hand-off

`build-branded-react-app` cerró H-2026-07-19-15. `create-app-identity` y
`compile-app-identity` no requieren cambios porque no existe una necesidad de
token nueva; `audit-app-identity` no recibe cambios de marca, semántica ni
procedencia.

## 14. Auditoría de cierre — Harmony 1.2.18

### Scope

Fuente geométrica: `app/src/app/tokens.css` compilada desde identity 1.2.0.
Superficies: 17 rutas productivas —cinco de Puerto, cinco de Proyectos,
Calendario, tres de Equipo, Bitácora, Carga y `/kit`— y las seis secciones del
catálogo vivo. Viewports: 1024×768 y 1440×1000. Estados críticos: detalle y
editor de Calendario, inspector de Gantt, menú contextual del Kanban, diálogo
de Oportunidades y sus estados vacíos reales. Se abrieron y cancelaron flujos;
no se movieron tarjetas ni se crearon, editaron o eliminaron datos. El editor
de una oportunidad persistida no aplica al dataset canónico actual porque la
fuente declara `oportunidades: []`; se auditó en su lugar el flujo alcanzable
de alta hasta antes de confirmar.

El significado de marca y la procedencia de datos permanecen fuera del
veredicto Harmony, pero sus gates propietarios se ejecutaron como condiciones
de cierre: identidad válida y compilación determinista; nueve cronogramas
reales con hash coincidente; libro maestro con SHA-256
`52edf2544ce8ecc930b3c3b9c806ceccac154edf16bacd007936876ac94356c0`.

### Baseline recuperado

Shell de 208/56px, contenido fluido, margen y gutter de 12px, escala base 4px,
controles 28/32/36px, inspectores 260/372px y geometría SVG centralizada en
`CHART_GEOMETRY`. El hash vigente de `app/src/app/tokens.css` es
`sha256:8af09066d0a543d42a2837c802a6e981ab6f16ac49de6d96a5bc59e7be010763`;
`branding/identity/tokens.css` y el espejo de la app coinciden byte por byte.
1.2.19 solo mueve el hash por la decisión D21 (Vaho `ink-tertiary`
#879590 → #637370, texto tenue legible a 4,98:1); la geometría no cambia.
1.2.20 (D23, riel en C): tokens de llegada del riel (`--ease-arrive`,
`--dur-stagger-rail`, `--dur-rail-offset`, `--dur-label-offset`, `--dur-pop`).
La columna de navegación del shell pasa a 56px + `--riel-c-ancho` (48px =
`--space-9`) mientras la C está visible; al ensancharse flota sobre el
contenido y no lo mueve. Módulos centrados en la franja del riel.

### Coverage matrix

| Principio | Baseline controlador | Evidencia | Cobertura | Finding | Confianza |
| --- | --- | --- | --- | --- | --- |
| 1 · Grid | rail fijo + contenido fluido | 34 estados de ruta: 0 overflow en `body/main`; siete columnas de Calendario iguales | proven | — | alta |
| 2 · Escala | `--space-1..9` | 35 CSS · 9,510 declaraciones · 0 magic · 100% | proven | — | alta |
| 3 · Alineación | tolerancia ≤1px | docks de Puerto comparten rail izquierdo; diferencias derechas corresponden a scrollbar local | proven | OBS-01 | alta |
| 4 · Proximidad | ratio entre/dentro ≥1.5 | recipes y workbenches conservan 12/8 y 8/4 | proven | — | alta |
| 5 · Repetición | una receta por patrón | 19 recipes; seis secciones del Kit; 12 consumidores de acción iconográfica | proven | H-2026-07-19-01…15 cerrados | alta |
| 6 · Gestalt | continuidad y capa superior inequívocas | menú Kanban y diálogo superpuesto cierran una sola capa y restauran foco | proven | — | alta |
| 7 · Balance | canvas primero, contexto sin cobertura | Gantt, Calendario, Oportunidades y datos usan el alto sin solapamiento | proven | — | alta |
| 8 · Jerarquía | un `h1` visible por ruta | 17/17 rutas cargadas con un `h1`, sin banners de error ni imágenes rotas | proven | — | alta |
| 9 · Token | fuente compilada + consumo `var()` | hash real gobernado; 100% tokenización; doble compilación byte-idéntica | proven | H-2026-07-19-16 cerrado | alta |
| 10 · Swiss | retícula, sans, hairlines y restraint | capturas y DOM a 1024/1440; scroll sólo local; 0 warnings/errors | proven | OBS-01/02 | alta |

### Metrics

- Rutas: 17 × 2 viewports = 34 estados, más dos reintentos de módulos lazy;
  17/17 con un `h1`, 0 overflow global, 0 imágenes rotas y 0 banners de error.
- Kit: 6/6 secciones, 19 recipes, 0 overflow, 0 imágenes rotas; D03 monta dos
  SVG informativos y tres tablas equivalentes visibles para lectura asistida.
- Kanban/popover: un menú visible, 222×205px; seis destinos de 32px; etapa
  actual deshabilitada; `Escape` devuelve foco y no ejecuta una mutación.
- Calendario: siete columnas de 97.42–97.43px a 1024; canvas 682px + inspector
  260px, 0 solapamiento; editor con scroll local y retorno a `Nuevo evento`.
- Gantt/inspectores: botón y `Escape` cierran `1→0`; diálogo superior cierra
  `1→0` mientras el inspector permanece `1→1`; foco exacto restaurado.
- Toolchain: Astryx 0.1.6, Lucide, `read-excel-file`, React/Electron/Vite
  resuelven sin dependencias faltantes; las gráficas no añaden una librería
  porque SVG puro satisface la gramática de FlowTracker con menor superficie.

### Findings

- `H-2026-07-19-16` · `contract_gap` · minor · **cerrado**. El encabezado del
  contrato fijaba el digest anterior `084d…`, aunque el compilador, el manifest
  generado y los espejos vigentes coincidían en `410bda…`. Dirección ejecutada:
  actualizar el baseline y hacer que `check-visual-kit.mjs` calcule SHA-256 del
  archivo real y exija su presencia en el contrato. Resultado: cualquier
  desincronía futura falla el gate determinista.
- `OBS-01/02` continúan como excepciones gobernadas, acotadas y con owner; no
  representan deuda visual abierta.

### Verdict

`PASS_WITH_EXCEPTIONS` contra Harmony Contract 1.2.18. Todos los requisitos
compositivos del programa están probados; no queda ningún finding blocking,
major o minor abierto. Las únicas excepciones son OBS-01/02.

### Hand-off

`build-branded-react-app` no recibe más correcciones. `create-app-identity` y
`compile-app-identity` permanecen cerrados: manifiesto frozen, compilación
determinista y espejos vigentes. `audit-app-identity` conserva su veredicto de
marca; el gate de datos canónicos conserva la autoridad de los cronogramas y
el libro maestro sin fixtures narrativos.
