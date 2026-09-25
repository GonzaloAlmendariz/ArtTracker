# Guía general para una UI de escritorio limpia

## Alto útil completo · sidebar profesional · secciones · pestañas

| Campo | Valor |
| --- | --- |
| Versión | 1.2.0 |
| Fecha | 23 de julio de 2026 · §3.8–3.10 y §5.5–5.7 añadidos el 24 de septiembre de 2026 · §5.8 el 25 de septiembre de 2026 |
| Tipo | Guía general e independiente de producto |
| Aplicación | Electron, Tauri, React, Vue, Svelte y aplicaciones web de escritorio |
| Audiencia | Diseño de producto, UX, frontend, QA y arquitectura |
| Objetivo | Construir una interfaz estable, limpia, densa y profesional sin desperdiciar el alto disponible |

---

## 1. Propósito

Esta guía define cómo construir una aplicación de escritorio que:

- use todo el alto útil de la ventana;
- mantenga una navegación lateral estable;
- presente las secciones principales en mayúsculas y sin numeración
  ornamental;
- presente las pestañas secundarias con icono y label textual;
- distribuya correctamente el scroll;
- conserve claridad visual en ventanas altas, bajas, anchas y estrechas;
- sea operable con teclado, lector de pantalla, zoom y texto ampliado;
- pueda reutilizarse sin depender de una marca, framework o aplicación
  concreta.

La intención no es “llenar la pantalla” por decoración. El objetivo es que la
geometría comunique estructura, mantenga el contexto y reserve la mayor
superficie posible para el trabajo.

---

## 2. Resultado visual esperado

```text
┌──────────────────┬───────────────────────────────────────────────┐
│ Marca / proyecto │ Encabezado de la vista · contexto · acciones │
│                  ├───────────────────────────────────────────────┤
│ SECCIÓN ACTIVA   │ Toolbar o controles de vista                 │
│  ◫ Pestaña A     ├───────────────────────────────────────────────┤
│  ◇ Pestaña B     │                                               │
│  △ Pestaña C     │          Superficie de trabajo                │
│                  │                                               │
│ OTRA SECCIÓN     │     panel principal     panel contextual      │
│                  │                                               │
│                  │     cada región controla su propio scroll     │
│                  │                                               │
│──────────────────│                                               │
│ Buscar           │                                               │
│ Más / ajustes    │                                               │
└──────────────────┴───────────────────────────────────────────────┘
```

La composición tiene cinco cualidades:

1. El sidebar y el contenido llegan al borde inferior de la ventana.
2. La navegación no “salta” al cambiar de destino.
3. El encabezado y los controles permanecen visibles.
4. El contenido sobrante scrollea dentro de una región identificable.
5. Las categorías y los destinos se distinguen antes de leerlos.

---

## 3. Vocabulario obligatorio

Usar términos consistentes evita implementar controles equivocados.

### 3.1 Sección

Categoría de primer nivel de la aplicación.

Ejemplos:

- PROYECTOS
- EQUIPO
- CALENDARIO
- ADMINISTRACIÓN

Una sección agrupa destinos relacionados bajo una misma regla conceptual. No
debe ser un contenedor genérico de “otras cosas”.

### 3.2 Pestaña

Destino secundario dentro de una sección. En esta guía, “pestaña”, “subtab” y
“destino secundario” son sinónimos de producto.

Ejemplos:

- ◫ Vista general
- ◇ Plan de trabajo
- △ Riesgos

Una pestaña puede tener una ruta estable. Si cambia la URL, restaura un
contexto y participa del historial, técnicamente es navegación, aunque el
producto la llame pestaña.

### 3.3 Tab ARIA

Control local que alterna paneles asociados dentro de la misma vista.

Ejemplos:

- Mes / Semana / Día
- Tabla / Tarjetas
- Resumen / Detalle

Un tab ARIA no debe usarse para cualquier enlace con apariencia de pestaña.

### 3.4 Grupo

Rótulo no interactivo que organiza varias pestañas. No tiene ruta ni estado
activo.

### 3.5 Modo de vista

Controla cómo se representa una tarea sin cambiar su destino conceptual.

### 3.6 Workbench

Vista operativa delimitada por la ventana. Usa alto completo y distribuye el
scroll entre regiones internas.

### 3.7 Documento

Vista de lectura o edición larga. Usa un único scroll vertical principal.

### 3.8 Objeto

Instancia concreta sobre la que trabajan varias pestañas de una sección: un
proyecto, un cliente, un expediente. Se elige una sola vez con un **selector de
objeto** y todas las pestañas hablan de él. Una vista que mira todo el
conjunto no tiene objeto; si deja recortar por uno, eso es un filtro.

### 3.9 Encabezado de página

Franja superior de la superficie que responde «dónde estoy». Tiene un
antetítulo (la sección, o el objeto), un título (la pestaña) y, a la derecha,
una línea de estado y como máximo una acción principal. No contiene
indicadores ni controles de vista.

### 3.10 Filtro

Control que recorta lo que se ve sin cambiar de vista ni de destino:
proyecto, persona, tipo, prioridad. Se presenta como filtro (lista
desplegable o chips con marca), nunca como pestaña.

---

## 4. Principios rectores

### 4.1 La ventana es el marco, no el documento

En una aplicación de escritorio, la ventana define el área de trabajo. El
shell debe adaptarse a ella y no crecer indefinidamente como una página web.

### 4.2 La navegación es estable

El sidebar conserva:

- posición;
- ancho;
- orden;
- labels;
- estado activo;
- zona de utilidades.

Cambiar de pestaña modifica el contenido, no la geometría primaria.

### 4.3 Una jerarquía se reconoce antes de leerse

La sección usa una voz visual de categoría:

- mayúsculas;
- tamaño pequeño;
- peso medio o semibold;
- tracking moderado;
- mayor separación vertical.

La pestaña usa una voz de destino:

- sentence case;
- icono;
- label;
- altura clicable constante;
- estado activo claro.

### 4.4 El espacio vacío pertenece a una región

Cuando hay pocos datos, el panel conserva su tamaño. No debe quedar una tarjeta
pequeña flotando sobre un lienzo vacío sin estructura.

### 4.5 Un solo propietario de scroll por eje y región

No deben competir `body`, el frame, una columna y una tabla por el mismo scroll
vertical.

### 4.6 El icono ayuda a reconocer; el texto permite comprender

El icono nunca sustituye el label salvo en un estado colapsado que tenga nombre
accesible y mecanismo de descubrimiento.

### 4.7 La limpieza proviene de la disciplina

Una UI limpia no significa:

- eliminar información necesaria;
- usar poco contraste;
- ocultar acciones;
- reducir targets;
- convertir todo en iconos;
- dejar grandes zonas sin función.

Significa reducir voces, reglas y excepciones.

---

## 5. Reglas normativas

Las palabras **MUST**, **SHOULD** y **MAY** indican:

- **MUST:** requisito para adoptar el patrón;
- **SHOULD:** recomendación que solo se omite con una razón documentada;
- **MAY:** opción compatible.

### 5.1 Alto y geometría

**MUST**

- El shell ocupa todo el alto útil de la ventana.
- Sidebar y área principal comparten el mismo borde superior e inferior.
- Cada ancestro flex/grid que debe encoger usa `min-height: 0`.
- La zona de contenido usa `minmax(0, 1fr)`.
- Un workbench no produce scroll vertical en `body`.
- No existe scroll horizontal global.
- El layout responde al redimensionado sin perder controles.

**SHOULD**

- Header y toolbar permanecen visibles.
- El área de trabajo recibe todo el alto sobrante.
- Los paneles hermanos se estiran hasta el límite de su fila.
- Las regiones desplazables tienen límites visuales claros.

**MAY**

- Una vista Documento puede usar scroll de página.
- Tablas, cronogramas, mapas o lienzos pueden tener scroll bidimensional
  contenido.

### 5.2 Sidebar

**MUST**

- Tener una jerarquía máxima ordinaria de dos niveles.
- Mantener orden y labels estables.
- Separar navegación de acciones globales.
- Conservar el destino actual visible.
- Mantener nombres accesibles en estado colapsado.
- Scrollear internamente si la ventana es demasiado baja.

**SHOULD**

- Usar un ancho expandido entre 208 y 272 px.
- Usar un ancho colapsado entre 48 y 64 px.
- Anclar marca/contexto arriba y utilidades abajo.
- Mostrar únicamente las pestañas de la sección activa.
- Recordar el estado expandido o colapsado.

### 5.3 Secciones

**MUST**

- Tener labels breves y descriptivos.
- No llevar números decorativos.
- Conservar sentence case en la fuente de datos.
- Usar mayúsculas únicamente como transformación visual.
- No depender solo de las mayúsculas para comunicar jerarquía.

**SHOULD**

- Tener entre una y tres palabras.
- Usar un tamaño entre 11 y 13 px o su token relativo equivalente.
- Usar tracking entre `0.04em` y `0.08em`.
- Tener más espacio antes que después para indicar agrupación.
- Ocultar el icono de sección cuando el sidebar está expandido.

### 5.4 Pestañas

**MUST**

- Mostrar icono y label en el estado expandido.
- Mantener un label textual accesible.
- Tener un estado activo no dependiente solo del color.
- Responder a teclado.
- Mantener un target constante.
- Usar una semántica coherente con su comportamiento real.

**SHOULD**

- Usar sentence case.
- Tener iconos de 16 a 20 px.
- Tener una altura de ítem entre 32 y 44 px en escritorio.
- Truncar solo como último recurso.
- Reutilizar el mismo icono cuando el concepto sea el mismo.

### 5.5 Contrato de seis niveles

Cada nivel tiene un solo lugar y un solo componente. En ArtTracker, «sección» de
esta guía (§3.1) se llama **módulo** y «pestaña» (§3.2) se llama **sección**;
la tabla usa los nombres de ArtTracker.

ArtTracker usa la variante de **riel fijo**: el sidebar no se colapsa ni se
expande. El riel muestra solo los módulos, con icono; al pasar el puntero, con
la flecha derecha o con el foco, cada módulo abre un panel con sus secciones
en texto (sin iconos). En Proyectos el panel empieza con el selector de
proyecto y sus secciones llevan el color del proyecto. Escape cierra el panel
y devuelve el foco al módulo.

| Nivel | Dónde vive | Un solo componente | Regla |
| --- | --- | --- | --- |
| 1 · Módulo | Riel fijo, solo icono | `AppSidebar` | No cambia de lugar ni de orden. El activo se marca con fondo, color e indicador. |
| 2 · Objeto | Panel del módulo, encima de sus secciones (§8.1) | `SelectorDeObjeto` | Cambia la URL y se recuerda. Solo existe donde hay un objeto. |
| 3 · Sección | Panel del módulo, solo texto | `AppSidebar` | Ruta estable. Sin objeto elegido se ve desactivada, no desaparece. |
| 4 · Encabezado | Arriba de la superficie | `PageHeader` | Antetítulo = módulo u objeto; título = sección; estado y una acción a la derecha. |
| 5 · Barra de vista | Debajo del encabezado, una fila | `ViewToolbar` + `ViewSwitch` | Izquierda: modo de vista. Centro: filtros. Derecha: periodo y «Opciones». |
| 6 · Superficie | El resto del alto | `ViewGrid` + `ViewRegion` + `ReadInspector` | Una región, un título. Un solo inspector a la derecha; editar abre un diálogo. |

**MUST**

- El nombre del objeto aparece una vez: en el antetítulo. El título es la
  sección.
- Ninguna vista existe solo en la URL: todo modo alcanzable tiene un control
  visible en la barra.
- La barra ocupa una sola fila. Lo que no cabe (leyenda, escala, exportar) va
  en «Opciones», no en una segunda fila.
- Los indicadores no van en el encabezado; son la primera región de la
  superficie.
- Una sección no repite su título como `h2` dentro del contenido.
- Hay un solo `<main>` por ventana.

### 5.6 Tres capas de control

| Capa | Dónde | Qué es | Cómo se ve |
| --- | --- | --- | --- |
| A · Secciones | Sidebar | Destinos con ruta propia | Ítems con icono y texto |
| B · Modos de vista | Barra, izquierda | Formas de mirar la misma sección (`Mes · Semana`, `Registro · Seguimiento`) | Pestañas (`role="tablist"`), guardadas en la URL |
| C · Filtros | Barra, centro | Recortes de lo visible (proyecto, persona, prioridad) | Lista desplegable o chips con marca, nunca pestañas |

### 5.7 Dos alcances

- **Por objeto.** Las secciones que miran un objeto van anidadas bajo el
  selector, con la marca del objeto (su color en la guía vertical y en el
  antetítulo). Cambiar de objeto conserva la sección.
- **Generales.** Las secciones que miran todo el conjunto no tienen objeto.
  Su antetítulo es el módulo, nunca el nombre de un objeto. Si dejan recortar
  por un objeto, es un filtro de la barra con el mismo aspecto en todas; ir al
  objeto es un enlace explícito («Abrir proyecto»), no el selector.

---

### 5.8 Escaleras de forma: radio, elevación y alto

La armonía se consigue con pocas medidas repetidas. Cada superficie usa el
peldaño de su nivel; un valor fuera de la escalera es un defecto, no una
variante.

**Radio** (del más interior al más exterior; un hijo nunca tiene más radio
que su contenedor):

| Peldaño | Valor | Token | Uso |
| --- | --- | --- | --- |
| Interior | 6 px | `--radius-inner` | chips rectangulares, etiquetas, casillas, celdas del mapa |
| Control | 10 px | `--radius-control` | botones, campos, filas seleccionables, ítems de menú |
| Tarjeta | 14 px | `--radius-card` | tarjetas y bloques dentro de una región (KPI, carriles, avisos) |
| Superficie | 16 px | `--radius-surface` | regiones, paneles, inspectores |
| Capa | 20 px | `--radius-overlay` | diálogos, popovers, paneles flotantes |
| Píldora | 999 px | `--radius-pill` | chips de estado, conmutadores, contadores |
| Círculo | 50 % | — | avatares, puntos de estado |

Quedan fuera de la escalera 2, 4, 8 y 12 px. Excepciones: los glifos de
menos de 16 px (rombos, muestras de leyenda), cuyo radio es óptico, y los
íconos cuadrados de identidad (isotipo, ícono de proyecto), que redondean en
porcentaje.

**Elevación** (una sola tinta para todas las sombras, la del tema):

| Nivel | Token | Uso |
| --- | --- | --- |
| 0 · plano | — | filas, listas, celdas, contenido dentro de una región |
| 1 · apoyado | `--shadow-low` | controles que se pueden pulsar sobre una superficie |
| 2 · región | `--shadow-raised` | regiones y paneles del workbench |
| 3 · flotante | `--shadow-popover` | popovers, menús, paneles del riel, inspector flotante |
| 4 · diálogo | `--shadow-high` | diálogos modales |

Un anillo interior de 1 px (`inset 0 0 0 1px`) dibuja un borde o una
selección y no cuenta como elevación. Una superficie anidada no suma borde y
sombra: usa uno u otro, salvo el hover de lo que se puede arrastrar o pulsar.
Las listas en filas no llevan sombra.

**Alto de control**:

| Peldaño | Valor | Token | Uso |
| --- | --- | --- | --- |
| Micro | 24 px | `--h-chip` | chips, botones de icono dentro de una fila |
| Compacto | 28 px | `--h-control` | filtros, segmentados, campos densos |
| Estándar | 32 px | `--h-control-standard` | campos y botones de formulario |
| Prominente | 36 px | `--h-cta` | acción principal de la página o del diálogo |
| Doble | 42 px | `--h-control-doble` | controles de dos líneas y módulos del riel |

**Presión** (`:active`; cuanto más grande el elemento, menos se hunde):

| Peldaño | Valor | Token | Uso |
| --- | --- | --- | --- |
| Control | 0,97 | `--press-control` | botones, íconos, celdas, segmentados |
| Tarjeta | 0,985 | `--press-tarjeta` | tarjetas y elementos de lista pulsables |
| Fila | 0,997 | `--press-fila` | filas de ancho completo |

Duraciones y curvas salen de `--dur-*` y `--ease-*`.

**MUST**

- Radios, sombras y altos de control salen de estas escaleras.
- Todas las sombras de elevación usan la tinta del tema, también las de los
  componentes de Astryx.
- El gate `qa:estetica` mide estas escaleras en todas las rutas.

## 6. Cómo usar el alto completo

### 6.1 Cadena de altura

`height: 100%` solo funciona cuando los ancestros tienen una altura resoluble.
La cadena mínima es:

```css
html,
body,
#app {
  height: 100%;
}
```

En una aplicación web independiente puede usarse:

```css
#app {
  min-height: 100dvh;
}
```

Preferir `100dvh` frente a `100vh` cuando el navegador móvil forma parte del
alcance. En Electron o Tauri, `height: 100%` sobre la raíz suele representar
mejor el área útil proporcionada por la ventana.

### 6.2 Shell

```css
.app-shell {
  height: 100%;
  min-height: 0;
  display: grid;
  grid-template-columns:
    var(--sidebar-width)
    minmax(0, 1fr);
  overflow: hidden;
}
```

`minmax(0, 1fr)` es importante. Sin el `0`, el contenido puede imponer un ancho
mínimo y crear desborde horizontal.

### 6.3 Área principal

```css
.app-main {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
```

### 6.4 Frame de vista

```css
.page-frame {
  height: 100%;
  min-height: 0;
  display: grid;
  grid-template-rows:
    auto
    auto
    minmax(0, 1fr);
  gap: var(--content-gap);
}
```

Las filas representan:

1. encabezado;
2. toolbar opcional;
3. cuerpo flexible.

Si no hay toolbar:

```css
.page-frame:not(.has-toolbar) {
  grid-template-rows:
    auto
    minmax(0, 1fr);
}
```

### 6.5 Workbench

```css
.page-body.is-workbench {
  min-height: 0;
  overflow: hidden;
  display: grid;
}

.view-grid {
  height: 100%;
  min-width: 0;
  min-height: 0;
  display: grid;
  gap: var(--content-gap);
  grid-template-rows: minmax(0, 1fr);
}
```

### 6.6 Panel con scroll propio

```css
.view-region {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-rows:
    auto
    minmax(0, 1fr);
  overflow: hidden;
}

.view-region__header {
  min-height: var(--region-header-height);
}

.view-region__body {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}
```

### 6.7 Documento largo

```css
.page-body.is-document {
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}

.document-frame {
  width: min(100%, var(--document-max-width));
  margin-inline: auto;
}
```

No convertir un formulario largo en workbench solo para evitar el scroll de
página. El contenido determina el arquetipo.

---

## 7. Propiedad del scroll

### 7.1 Matriz de decisión

| Contenido | Propietario recomendado | Scroll de página |
| --- | --- | --- |
| Dashboard operativo | Paneles o regiones | No |
| Tabla principal + inspector | Tabla e inspector | No |
| Calendario | Grilla/calendario e inspector | No |
| Cronograma | Lienzo temporal | No |
| Editor largo | Cuerpo del documento | Sí |
| Configuración extensa | Cuerpo del documento | Sí |
| Modal corto | Ninguno o cuerpo del modal | No |
| Modal largo | Cuerpo del modal | No en la página |

### 7.2 Regla práctica

Para cada eje, responder:

1. ¿Qué contenido puede crecer?
2. ¿Cuál es su viewport visible?
3. ¿Qué cabecera debe permanecer estable?
4. ¿Qué elemento muestra el scrollbar?
5. ¿Puede alcanzarse y operarse con teclado?

Si dos ancestros responden “yo” a la misma pregunta, probablemente existe
scroll anidado.

### 7.3 Scrolls permitidos en paralelo

Dos columnas hermanas pueden tener scroll vertical independiente si:

- representan regiones distintas;
- ambas tienen límites visibles;
- el puntero identifica naturalmente cuál controla;
- el foco entra en la región correcta;
- ninguna contiene otro scroll vertical innecesario.

### 7.4 Scrolls que deben evitarse

- `body` vertical + panel principal vertical;
- modal vertical + formulario interno vertical;
- sidebar vertical + sublista vertical sin límites;
- tabla horizontal + página horizontal;
- panel invisible que captura la rueda.

### 7.5 Ventanas bajas

Probar al menos 600 px de alto.

En una ventana baja:

- el sidebar central scrollea;
- la marca y las utilidades no se superponen;
- el header no consume una proporción excesiva;
- las acciones críticas permanecen visibles;
- el área de trabajo conserva al menos una región utilizable;
- un flyout no sale completamente del viewport.

---

## 8. Anatomía de un sidebar profesional

### 8.1 Zona superior

Puede contener:

- marca;
- nombre del espacio de trabajo;
- selector de contexto;
- control para colapsar;
- zona de arrastre de ventana, si corresponde.

Cuando el contexto pertenece a una sola sección (el objeto de §3.8), el
selector se ubica dentro de esa sección, encima de sus pestañas, y no en la
zona superior: así la jerarquía se lee en orden, sección → objeto → pestaña.
El selector abre un buscador agrupado (recientes arriba, histórico al final)
operable con teclado; escala a decenas de objetos porque se busca, no se
desplaza.

No debe contener una lista creciente de acciones.

### 8.2 Zona central

Contiene la navegación:

```text
SECCIÓN
  icono  Pestaña
  icono  Pestaña activa
  icono  Pestaña

OTRA SECCIÓN
```

La zona central usa `flex: 1`, `min-height: 0` y `overflow-y: auto`.

### 8.3 Zona inferior

Contiene utilidades globales:

- buscar;
- ayuda;
- configuración;
- perfil;
- importar/exportar;
- más opciones.

Una separación visual indica que no forman parte del árbol de destinos.

### 8.4 Ancho

Tokens sugeridos:

```css
:root {
  --sidebar-width: 224px;
  --sidebar-collapsed-width: 56px;
  --sidebar-padding: 8px;
  --sidebar-item-height: 36px;
  --sidebar-subitem-height: 34px;
  --sidebar-icon-size: 18px;
}
```

El ancho debe permitir leer los labels frecuentes sin convertir el sidebar en
una segunda columna de contenido.

### 8.5 Fondo y separación

Preferir:

- diferencia leve de superficie;
- un borde vertical discreto;
- poca o ninguna sombra;
- contraste suficiente;
- color de acento reservado para selección y foco.

Evitar:

- gradientes fuertes;
- múltiples cajas anidadas;
- sombras en cada ítem;
- divisores entre todas las filas;
- un color distinto por sección sin significado.

---

## 9. Secciones en mayúsculas y sin números

### 9.1 Razón visual

Las mayúsculas pueden funcionar como voz de metadato:

- compacta;
- estable;
- claramente distinta del destino;
- fácil de localizar por bloques.

No se usan porque “las mayúsculas sean más accesibles”. Se usan como una
convención tipográfica controlada.

### 9.2 Implementación correcta

Datos:

```js
{
  id: 'projects',
  label: 'Proyectos'
}
```

Presentación:

```css
.sidebar-section-label {
  color: var(--text-muted);
  font-size: var(--text-micro);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
```

El DOM conserva “Proyectos”. CSS muestra “PROYECTOS”.

### 9.3 Por qué no guardar el label en mayúsculas

Guardar `"PROYECTOS"`:

- mezcla contenido y presentación;
- empeora la localización;
- puede hacer que tecnologías de asistencia lo interpreten como sigla;
- obliga a duplicar labels para otros contextos;
- dificulta cambiar la dirección visual.

### 9.4 Ausencia de números

Correcto:

```text
PROYECTOS
EQUIPO
CALENDARIO
```

Evitar:

```text
01 PROYECTOS
02 EQUIPO
03 CALENDARIO
```

La numeración ornamental comunica una secuencia inexistente y añade ruido.

### 9.5 Números permitidos

```text
PROYECTOS                    12
Notificaciones               3
Fase 2
Informe 2026
Paso 1 de 4
```

Son correctos porque expresan cantidad, identidad, periodo o progreso real.

### 9.6 Límites de las mayúsculas

No usar para:

- pestañas;
- botones;
- frases;
- mensajes;
- formularios;
- nombres de personas;
- títulos largos;
- texto de ayuda.

Si la sección supera tres palabras, reconsiderar el nombre antes de reducir el
tamaño o aumentar el truncamiento.

---

## 10. Pestañas con iconos

### 10.1 Estructura

```html
<a class="sidebar-tab" href="/projects/overview" aria-current="page">
  <svg aria-hidden="true">…</svg>
  <span>Vista general</span>
</a>
```

El label visible proporciona el nombre. El icono es decorativo para
tecnologías de asistencia porque no añade información distinta.

### 10.2 Selección del icono

Un buen icono:

- representa el objeto o tarea;
- pertenece a la misma familia;
- usa el mismo stroke o peso;
- mantiene el mismo bounding box;
- funciona a 16–20 px;
- no depende de color;
- se reconoce junto al label.

### 10.3 Repetición

Repetir un icono es correcto cuando el concepto se repite:

- calendario para destinos de calendario;
- reloj para tiempo;
- personas para equipo;
- documento para informes.

No inventar diferencias gráficas sin diferencias conceptuales.

### 10.4 Estado activo

Combinar al menos dos señales:

- superficie o fondo;
- peso del texto;
- barra/rail;
- color de texto o icono;
- `aria-current="page"`.

Ejemplo:

```css
.sidebar-tab[aria-current="page"] {
  color: var(--accent);
  background: var(--accent-soft);
  font-weight: 650;
}

.sidebar-tab[aria-current="page"]::before {
  content: "";
  position: absolute;
  inset-block: 6px;
  inset-inline-start: -1px;
  width: 3px;
  border-radius: 999px;
  background: currentColor;
}
```

### 10.5 Estados

| Estado | Tratamiento |
| --- | --- |
| Reposo | Texto secundario, fondo transparente |
| Hover | Fondo suave, sin desplazar geometría |
| Foco | Outline visible e independiente |
| Activo | Fondo + texto/rail + estado programático |
| Deshabilitado | Menor énfasis, razón disponible |
| Cargando | Geometría estable, indicador discreto |
| Badge | Dato real, no decoración |

### 10.6 Icon-only

Solo en sidebar colapsado:

- cada control tiene `aria-label`;
- el tooltip aparece con hover y foco;
- el módulo activo sigue siendo identificable;
- las pestañas se muestran en un flyout accesible;
- el flyout no depende exclusivamente del hover;
- Escape cierra;
- el foco vuelve al disparador;
- flechas recorren los ítems si se usa semántica de menú.

---

## 11. Navegación versus tabs

### 11.1 Usar links cuando

- cambia la URL;
- el destino es recuperable;
- participa de atrás/adelante;
- puede abrirse desde búsqueda;
- debe restaurarse al reiniciar;
- contiene una tarea distinta.

Semántica recomendada:

```html
<nav aria-label="Navegación principal">
  <ul>
    <li><a href="/projects">Proyectos</a></li>
  </ul>
</nav>
```

Para una jerarquía rica de escritorio puede usarse `tree/treeitem/group`, pero
solo si se implementa el teclado completo.

### 11.2 Usar tabs cuando

- alternan paneles del mismo contexto;
- el conjunto es pequeño;
- la selección no representa una página distinta;
- el panel asociado está disponible sin navegación compleja.

Semántica requerida:

```html
<div role="tablist" aria-label="Vista del calendario">
  <button
    id="tab-month"
    role="tab"
    aria-selected="true"
    aria-controls="panel-month"
  >
    Mes
  </button>
</div>

<section
  id="panel-month"
  role="tabpanel"
  aria-labelledby="tab-month"
>
  …
</section>
```

### 11.3 Usar selector segmentado cuando

- cambia densidad, orden, horizonte o representación;
- no existe una relación tab → panel;
- cada opción ajusta el mismo contenido.

No aplicar roles ARIA por semejanza visual.

---

## 12. Semántica del sidebar

### 12.1 Variante simple

Preferir HTML nativo cuando no se necesita interacción de árbol:

```html
<aside aria-label="Barra lateral">
  <nav aria-label="Navegación principal">
    <section aria-labelledby="section-projects">
      <h2 id="section-projects">Proyectos</h2>
      <ul>
        <li><a href="/projects/overview">Vista general</a></li>
        <li><a href="/projects/plan">Plan de trabajo</a></li>
      </ul>
    </section>
  </nav>
</aside>
```

### 12.2 Variante árbol

Usar solo cuando se necesita:

- expandir/contraer;
- roving tabindex;
- navegación con flechas;
- jerarquía percibida como un widget único.

Requisitos:

- contenedor `role="tree"`;
- cada nodo `role="treeitem"`;
- hijos dentro de `role="group"`;
- `aria-expanded` solo en nodos con hijos;
- un tabstop principal;
- flechas arriba/abajo;
- flechas izquierda/derecha;
- Home y End;
- Enter/Espacio;
- foco y selección diferenciados.

### 12.3 No mezclar patrones

Evitar un árbol que abre un `role="menu"` sin implementar el teclado del menú.

Opciones válidas:

1. conservar la semántica de árbol dentro del flyout;
2. implementar un menú completo con foco inicial, flechas y Escape;
3. usar una lista de links sin roles de widget.

---

## 13. Teclado y foco

### 13.1 Sidebar expandido

El usuario debe poder:

- entrar una vez al bloque de navegación;
- moverse con flechas si es árbol;
- activar con Enter/Espacio;
- volver al padre con flecha izquierda;
- reconocer siempre el foco.

### 13.2 Sidebar colapsado

El usuario debe poder:

- enfocar cada icono de sección;
- descubrir su nombre;
- abrir las pestañas;
- mover foco al flyout;
- recorrer pestañas;
- cerrar con Escape;
- recuperar el foco en el icono original.

### 13.3 Después de navegar

Elegir una política y aplicarla siempre:

- mantener foco en el ítem activado para comparar varios destinos; o
- mover foco al `h1` de la vista para comenzar a trabajar.

En una SPA, anunciar el nuevo contexto mediante:

- `h1` coherente con el label;
- `aria-current`;
- título de documento/ventana;
- gestión de foco predecible.

### 13.4 Scroll y foco

Cuando el foco entra en una región:

- el elemento enfocado se revela;
- no queda oculto por headers sticky;
- Page Up/Down o flechas operan cuando corresponde;
- no existe un teclado atrapado;
- el outline no se recorta por `overflow: hidden`.

---

## 14. Tipografía

### 14.1 Escala sugerida

| Rol | Tamaño orientativo | Peso | Capitalización |
| --- | ---: | ---: | --- |
| Título de vista | 20–28 px | 650–720 | Sentence case |
| Título de panel | 15–18 px | 620–700 | Sentence case |
| Pestaña | 13–15 px | 450–650 | Sentence case |
| Sección | 11–13 px | 650–750 | Mayúsculas por CSS |
| Metadato | 11–13 px | 450–600 | Sentence case |

Usar tokens relativos cuando la plataforma permita escalar el texto.

### 14.2 Jerarquía

No depender de una única propiedad. Combinar:

- tamaño;
- peso;
- separación;
- posición;
- color;
- semántica HTML.

### 14.3 Truncamiento

Antes de truncar:

1. mejorar el label;
2. aumentar razonablemente el ancho;
3. permitir dos líneas en contextos adecuados;
4. ofrecer tooltip o nombre completo;
5. comprobar localización.

Nunca truncar silenciosamente un destino crítico.

---

## 15. Espaciado y densidad

### 15.1 Escala

Usar una escala única:

```css
:root {
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
}
```

### 15.2 Relaciones

- Icono ↔ label: 8–10 px.
- Pestaña ↔ pestaña: 2–4 px visuales.
- Sección ↔ primera pestaña: 4–8 px.
- Última pestaña ↔ siguiente sección: 12–20 px.
- Borde del sidebar ↔ contenido: 8–12 px.
- Panel ↔ panel: 12–20 px.

La distancia dentro del grupo debe ser menor que la distancia entre grupos.

### 15.3 Densidad

Una UI de escritorio profesional suele usar densidad media:

- no imita targets gigantes de móvil;
- no baja de un área operable razonable;
- conserva ritmo vertical;
- permite ver suficientes destinos sin comprimir la tipografía.

---

## 16. Color y superficies

### 16.1 Chrome

El chrome incluye:

- sidebar;
- header;
- toolbar;
- bordes;
- controles globales.

Mantenerlo relativamente neutro. Reservar colores fuertes para:

- estado;
- datos;
- alertas;
- selección;
- foco.

### 16.2 Estado activo

No usar únicamente:

- color de texto;
- una diferencia de gris mínima;
- icono coloreado.

Combinar fondo, rail, peso o forma.

### 16.3 Contraste

Como referencia WCAG:

- texto normal: 4.5:1;
- texto grande: 3:1;
- componentes, iconos esenciales y foco: 3:1 frente a colores adyacentes.

No sacrificar contraste para parecer “minimalista”.

---

## 17. Movimiento

### 17.1 Qué animar

- expansión/colapso del sidebar;
- aparición del flyout;
- transición leve de hover/activo;
- entrada breve del contenido.

### 17.2 Qué no animar

- navegación por teclado entre ítems;
- cambios que retrasan el foco;
- scroll automático largo;
- altura de listas extensas;
- cada panel con una dirección diferente.

### 17.3 Duraciones orientativas

| Interacción | Duración |
| --- | ---: |
| Hover/foco visual | 80–140 ms |
| Sidebar expandir/colapsar | 160–240 ms |
| Flyout | 120–200 ms |
| Cambio de contenido | 120–220 ms |

Respetar `prefers-reduced-motion`.

---

## 18. Responsive y adaptación

### 18.1 Adaptar por espacio, no por dispositivo

Estados posibles:

| Espacio | Sidebar |
| --- | --- |
| Amplio | Expandido |
| Medio | Colapsado a iconos |
| Estrecho | Overlay o drawer |
| Muy bajo | Navegación central con scroll |

### 18.2 Prioridades

Al reducir el ancho:

1. reducir gutters dentro de límites;
2. colapsar paneles secundarios;
3. convertir columnas en filas;
4. colapsar el sidebar;
5. usar overlay;
6. evitar ocultar destinos sin alternativa.

### 18.3 Zoom y reflow

Probar:

- 200 % de zoom;
- texto ampliado;
- ancho equivalente a 320 CSS px cuando aplica WCAG web;
- temas claro y oscuro;
- labels traducidos más largos.

El scroll bidimensional solo se justifica en regiones que realmente lo
necesitan.

---

## 19. Modelo de datos para navegación

Mantener labels, orden y rutas en un único manifiesto.

```js
export const navigation = [
  {
    id: 'projects',
    label: 'Proyectos',
    icon: 'folder',
    defaultDestination: 'overview',
    destinations: [
      {
        id: 'overview',
        label: 'Vista general',
        icon: 'layout-dashboard',
        path: '/projects/overview',
      },
      {
        id: 'plan',
        label: 'Plan de trabajo',
        icon: 'list-checks',
        path: '/projects/plan',
      },
    ],
  },
];
```

El manifiesto debe gobernar:

- IDs;
- labels;
- orden;
- rutas;
- iconos;
- aliases de búsqueda;
- destino inicial;
- agrupación;
- permisos o disponibilidad.

No duplicar labels en router, sidebar, breadcrumbs y buscador.

---

## 20. Esqueleto de componentes

```jsx
function AppShell({ navigation, activeSectionId, activeDestinationId }) {
  return (
    <div className="app-shell">
      <Sidebar
        navigation={navigation}
        activeSectionId={activeSectionId}
        activeDestinationId={activeDestinationId}
      />

      <main className="app-main">
        <PageFrame />
      </main>
    </div>
  );
}
```

```jsx
function SidebarSection({ section, activeDestinationId }) {
  const active = section.destinations.some(
    (destination) => destination.id === activeDestinationId,
  );

  return (
    <li className="sidebar-section">
      <a
        className="sidebar-section__label"
        href={section.defaultPath}
        aria-current={active ? 'page' : undefined}
      >
        {section.label}
      </a>

      {active && (
        <ul className="sidebar-tabs">
          {section.destinations.map((destination) => (
            <li key={destination.id}>
              <a
                className="sidebar-tab"
                href={destination.path}
                aria-current={
                  destination.id === activeDestinationId
                    ? 'page'
                    : undefined
                }
              >
                <destination.Icon aria-hidden="true" />
                <span>{destination.label}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
```

Si el encabezado de sección no es un destino, usar texto no interactivo y
evitar `aria-current` en él.

---

## 21. Tokens mínimos

```css
:root {
  /* Geometría */
  --sidebar-width: 224px;
  --sidebar-collapsed-width: 56px;
  --content-margin: 12px;
  --content-gap: 12px;
  --region-header-height: 44px;

  /* Controles */
  --nav-item-height: 36px;
  --subnav-item-height: 34px;
  --icon-size: 18px;
  --active-rail-width: 3px;

  /* Tipografía */
  --text-section: 12px;
  --text-tab: 14px;
  --section-tracking: 0.06em;

  /* Forma */
  --radius-control: 7px;
  --radius-panel: 12px;

  /* Movimiento */
  --duration-fast: 100ms;
  --duration-panel: 190ms;
}
```

La marca puede reemplazar valores, pero no eliminar roles.

---

## 22. Estados vacíos, carga y error

### 22.1 Vacío

Un estado vacío:

- ocupa la región que ocuparían los datos;
- explica qué falta;
- ofrece una acción cuando corresponde;
- no colapsa el panel;
- no agrega una tarjeta decorativa innecesaria.

### 22.2 Carga

La carga:

- conserva la geometría final;
- evita mover el sidebar;
- usa skeletons con la misma estructura;
- anuncia el estado con `role="status"` cuando sea necesario.

### 22.3 Error

El error:

- aparece cerca de la región afectada;
- no sustituye toda la app si el resto funciona;
- conserva navegación y contexto;
- ofrece recuperación;
- evita mensajes técnicos como única explicación.

---

## 23. Antipatrones

### 23.1 Alto

- `height: 100vh` dentro de una ventana con titlebar no descontada.
- Alturas fijas para paneles hermanos.
- `overflow: auto` aplicado por defecto a todos los contenedores.
- Página y tabla scrolleando verticalmente a la vez.
- Contenido recortado para mantener una captura “limpia”.

### 23.2 Sidebar

- Tres o más niveles abiertos simultáneamente.
- Todas las secciones mostrando todas sus pestañas.
- Secciones con prefijos 01, 02, 03 sin secuencia.
- Mayúsculas guardadas en los datos.
- Iconos diferentes por decoración, no por significado.
- Utilidades mezcladas con destinos.
- Sidebar colapsado sin nombres accesibles.

### 23.3 Pestañas

- Icon-only en estado expandido.
- Labels ambiguos: “General”, “Otros”, “Más”.
- Estado activo solo por color.
- `role="tab"` sobre enlaces de rutas sin tabpanel.
- Iconos informativos marcados como decorativos.
- Iconos decorativos leídos antes del label.
- Flyout solo por hover.

### 23.4 Limpieza falsa

- Texto gris con contraste insuficiente.
- Targets demasiado pequeños.
- Acciones críticas escondidas en menús.
- Truncamiento masivo.
- Ausencia de bordes y fondos que impide reconocer regiones.
- Espacio vacío sin función ni estructura.

---

## 24. QA visual

### 24.1 Viewports mínimos

| Escenario | Viewport sugerido |
| --- | --- |
| Escritorio compacto | 1280×800 |
| Escritorio amplio | 1440×1000 |
| Ventana baja | 1100×600 |
| Ventana estrecha | 900×800 |
| Zoom/reflow web | 320 CSS px equivalentes |

### 24.2 Verificaciones geométricas

- Shell = alto del viewport.
- Sidebar = alto del viewport.
- Main = alto del viewport.
- `body` no desborda en workbench.
- El frame consume el espacio restante.
- Header y toolbar no se recortan.
- Cada panel tiene un propietario de scroll.
- No existe scroll horizontal de página.
- El sidebar central scrollea en ventana baja.

### 24.3 Verificaciones visuales

- Las secciones se reconocen como categorías.
- Las pestañas se reconocen como destinos.
- Todas las pestañas tienen icono y texto.
- Ninguna sección lleva numeración decorativa.
- La selección es clara en claro y oscuro.
- Foco y activo son estados distintos.
- Los labels largos no rompen la geometría.
- Los paneles vacíos conservan el layout.

### 24.4 Verificaciones de interacción

- Mouse.
- Trackpad.
- Teclado.
- Atrás/adelante.
- Recarga/restauración.
- Colapsar/expandir.
- Flyout con hover y foco.
- Escape.
- Cambio de tamaño.
- Zoom.

### 24.5 Consola

Revisar:

- errores React;
- warnings ARIA;
- claves duplicadas;
- fallos de rutas;
- mediciones infinitas por ResizeObserver;
- focus traps;
- recursos de iconos ausentes.

---

## 25. Pruebas automatizables

### 25.1 Geometría

Pseudocódigo:

```js
expect(shell.clientHeight).toBe(window.innerHeight);
expect(sidebar.clientHeight).toBe(window.innerHeight);
expect(document.body.scrollHeight).toBe(document.body.clientHeight);
expect(pageBody.scrollWidth).toBe(pageBody.clientWidth);
```

### 25.2 Contrato de navegación

```js
expect(new Set(allPaths).size).toBe(allPaths.length);
expect(allDestinations.every((item) => item.label.trim())).toBe(true);
expect(allDestinations.every((item) => item.icon)).toBe(true);
expect(allLabels.some((label) => /^\d+[.)-]?\s/.test(label))).toBe(false);
```

### 25.3 Accesibilidad

Comprobar:

- nombre accesible;
- `aria-current`;
- iconos decorativos;
- foco visible;
- orden de tabulación;
- teclado del patrón elegido;
- contraste;
- ausencia de elementos focusables ocultos.

### 25.4 Scroll

Para cada región:

```js
{
  clientHeight,
  scrollHeight,
  overflowY,
  ownerName,
}
```

La prueba debe detectar:

- scroll de página inesperado;
- scroll anidado;
- regiones recortadas;
- paneles que crecen fuera del frame;
- cambios de ancho al aparecer el scrollbar.

---

## 26. Checklist de implementación

### Arquitectura

- [ ] Existe un único manifiesto de navegación.
- [ ] Sección, pestaña, grupo y modo están diferenciados.
- [ ] La jerarquía ordinaria no supera dos niveles.
- [ ] Cada destino tiene un hogar conceptual claro.

### Alto

- [ ] La cadena raíz resuelve `height: 100%`.
- [ ] Flex/grid descendientes usan `min-height: 0`.
- [ ] El frame termina en `minmax(0, 1fr)`.
- [ ] El workbench no scrollea en `body`.
- [ ] Documento y workbench son arquetipos explícitos.

### Sidebar

- [ ] Ocupa todo el alto.
- [ ] Centro flexible con scroll.
- [ ] Utilidades separadas al pie.
- [ ] Expandido y colapsado preservan contexto.
- [ ] La ventana baja no oculta destinos.

### Secciones

- [ ] Labels breves.
- [ ] Mayúsculas aplicadas por CSS.
- [ ] Texto fuente en sentence case.
- [ ] Cero numeración ornamental.
- [ ] Jerarquía apoyada también por espacio, peso y semántica.

### Pestañas

- [ ] Icono + label.
- [ ] Icono semánticamente consistente.
- [ ] Icono decorativo oculto para AT.
- [ ] Label visible y accesible.
- [ ] Activo no depende solo del color.
- [ ] Links y tabs usan semánticas distintas.

### Accesibilidad

- [ ] Navegación por teclado completa.
- [ ] Foco visible.
- [ ] Flyouts descartables, hoverables y persistentes.
- [ ] Contraste conforme.
- [ ] Zoom y texto ampliado no pierden contenido.
- [ ] Regiones con scroll operables.

### QA

- [ ] Ventana compacta.
- [ ] Ventana amplia.
- [ ] Ventana baja.
- [ ] Sidebar colapsado.
- [ ] Tema claro y oscuro.
- [ ] Consola limpia.

---

## 27. Definición de terminado

La UI está lista cuando:

1. el shell y el sidebar ocupan exactamente el alto útil;
2. no existe scroll global en workbenches;
3. cada región desplazable tiene un propietario claro;
4. las secciones se muestran en mayúsculas sin números decorativos;
5. las pestañas muestran icono y label;
6. expandido y colapsado son operables por teclado;
7. el destino activo es visual y programáticamente identificable;
8. la jerarquía no cambia entre vistas;
9. el layout sobrevive a resize, zoom, texto largo y estado vacío;
10. no hay errores ni warnings nuevos en consola.

---

## 28. Contrato breve para copiar a otro proyecto

> La aplicación utiliza un shell de escritorio que ocupa el alto útil completo
> de la ventana. El sidebar y el área principal comparten los límites superior
> e inferior; el contenido operativo no aumenta el alto del documento. Cada
> workbench distribuye el alto sobrante mediante filas flexibles y asigna el
> scroll a regiones internas claramente delimitadas. Las vistas largas de
> lectura o edición usan un arquetipo Documento con un único scroll principal.
>
> El sidebar organiza la aplicación en un máximo ordinario de dos niveles. Las
> secciones son categorías breves, se muestran en mayúsculas mediante CSS y no
> llevan numeración salvo que exista una secuencia, progreso, cantidad o
> identidad real. Las pestañas secundarias se muestran en sentence case con
> icono y label textual. El icono complementa el reconocimiento y no sustituye
> el nombre accesible.
>
> Los destinos con ruta se implementan como navegación; los tabs ARIA se
> reservan para paneles locales asociados. El sidebar mantiene orden, contexto,
> foco visible y operación completa por teclado tanto expandido como colapsado.
> Ningún estado depende exclusivamente del color, las mayúsculas o el icono.

---

## 29. Fuentes profesionales

### Accesibilidad y semántica

- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [WCAG: Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
- [WCAG: Keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html)
- [WCAG: Consistent Navigation](https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html)
- [WCAG: Content on Hover or Focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html)
- [WAI-ARIA APG: Tree View](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)
- [WAI-ARIA APG: Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)
- [W3C: Content Structure](https://www.w3.org/WAI/tutorials/page-structure/content/)

### Plataformas y design systems

- [Apple Human Interface Guidelines: Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars)
- [Apple Human Interface Guidelines: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- [Apple Human Interface Guidelines: Designing for macOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos/)
- [Microsoft: NavigationView](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview)
- [Microsoft: Scroll controls](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/scroll-controls)
- [Atlassian Design: Applying typography](https://atlassian.design/foundations/typography/applying-typography)

Estas fuentes no convierten toda decisión estética en una norma. WCAG define
requisitos de accesibilidad; APG describe patrones; Apple y Microsoft aportan
convenciones de plataforma; los design systems aportan experiencia de
producto. Las mayúsculas de sección y la ausencia de numeración ornamental son
una convención visual defendible cuando se aplica dentro de los límites
descritos en esta guía.
