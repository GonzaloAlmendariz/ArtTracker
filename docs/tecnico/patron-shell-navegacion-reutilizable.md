# Patrón reutilizable de shell de escritorio y navegación secundaria

| Campo | Valor |
| --- | --- |
| Versión | 1.0.0 |
| Fecha | 23 de julio de 2026 |
| Estado | Norma de producto para ArtTracker · guía de adopción para otras apps |
| Alcance | Alto útil completo, sidebar jerárquico y pestañas secundarias |
| Fuente ejecutable de ArtTracker | `app/src/app/navigation.js` |
| Complementa | `docs/tecnico/contrato-armonia-visual.md` |

## 1. Decisión resumida

El patrón combina tres decisiones que no tienen la misma autoridad:

| Decisión | Regla de adopción | Autoridad real |
| --- | --- | --- |
| El shell ocupa todo el alto útil | **MUST** en workbenches de escritorio; el contenido largo usa la excepción Documento | Convención sólida de app de escritorio, condicionada por reflow, teclado y un dueño claro del scroll |
| Los módulos del sidebar se ven en mayúsculas | **MAY**, solo para rótulos breves de categoría | Convención visual de ArtTracker; no es una exigencia de accesibilidad y varios design systems prefieren sentence case |
| Los módulos no llevan números ornamentales | **MUST**, salvo que el número exprese orden, progreso o identidad real | Semántica: una numeración comunica secuencia; no debe inventarse una |
| Las pestañas secundarias llevan icono y texto | Texto visible: **MUST**. Icono reconocible: **SHOULD** | Respaldo fuerte de Apple, Microsoft y principios de nombre accesible; el icono complementa, no sustituye |

La forma visual solo es correcta cuando conserva la semántica. En particular,
una “pestaña” que abre una ruta estable sigue siendo un enlace de navegación;
no se convierte en `role="tab"` por tener apariencia de subtab.

## 2. Vocabulario común

- **Módulo o sección:** categoría de primer nivel del sidebar. En ArtTracker:
  Panorama, Proyectos, Equipo, Calendario y Gestión del área.
- **Pestaña, subtab o destino secundario:** ruta estable dentro de un módulo.
  Tiene URL, título recuperable y estado actual.
- **Grupo:** rótulo no interactivo que organiza destinos. No tiene URL.
- **Modo de vista:** cambia cómo se representa la misma tarea —por ejemplo,
  Mes/Semana/Día— y no crea un destino nuevo.
- **Workbench:** superficie operativa que ocupa el alto restante y distribuye
  el scroll entre regiones de trabajo delimitadas.
- **Documento:** lectura o edición larga que usa un único scroll vertical de
  página.

“Pestaña” es vocabulario de producto en esta guía. El patrón ARIA Tabs se usa
solo cuando un `tablist` controla paneles asociados dentro de la misma vista.

## 3. Fundamentos profesionales y lo que realmente demuestran

### 3.1 Jerarquía estable y poco profunda

[Apple Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars)
define el sidebar como acceso simultáneo a áreas pares y recomienda no superar
dos niveles, con labels de grupo breves y descriptivos.
[Microsoft NavigationView](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview)
también recomienda una jerarquía poco profunda —dos niveles como ideal— y
separa encabezados, ítems y separadores.

Esto respalda la estructura módulo → destino de ArtTracker. No respalda por sí solo
las mayúsculas ni la ausencia de números.

### 3.2 Consistencia y orientación

[WCAG 2.2, Consistent Navigation](https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html)
exige que la navegación repetida conserve el mismo orden relativo. El sidebar
persistente, el orden estable y un estado actual perceptible reducen la
reorientación entre vistas.

[WAI-ARIA APG, Tree View](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/)
describe la semántica y el teclado esperables de un árbol jerárquico:
`tree/treeitem/group`, foco visible, flechas, Home, End y activación. APG es
guía informativa; WCAG es la referencia normativa de accesibilidad.

### 3.3 Alto completo, reflow y scroll

El alto completo aprovecha la superficie de una app de escritorio y mantiene
estable el chrome. [Apple, Designing for macOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos/)
recomienda aprovechar pantallas grandes, admitir redimensionamiento y reducir
niveles/modalidad. [Microsoft Scroll controls](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/scroll-controls)
distingue el viewport visible de la extensión desplazable y sitúa el scroll en
la región cuyo contenido supera su espacio.

Esto no autoriza a recortar contenido. [WCAG 2.2, Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
exige conservar información y funcionalidad al estrechar o ampliar, sin scroll
bidimensional salvo excepciones esenciales como tablas, diagramas o
interfaces que necesitan mantener toolbars visibles. Todo lo operable debe
tener equivalente de teclado según
[WCAG 2.2, Keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html).

Por tanto:

- “alto completo” significa **alto útil de la ventana**, no pantalla física ni
  un valor fijo;
- el shell se adapta al redimensionado, zoom y aumento de texto;
- pueden existir paneles hermanos con scroll propio, pero no deben competir
  `body` y un descendiente por el mismo desplazamiento;
- una región desplazable debe ser alcanzable y operable por teclado, revelar
  el foco y mostrar límites perceptibles;
- un formulario o texto largo usa el arquetipo Documento.

### 3.4 Mayúsculas como voz, no como accesibilidad

No hay una norma profesional que haga mejores las mayúsculas en todo contexto.
De hecho, [Atlassian Typography](https://atlassian.design/foundations/typography/applying-typography)
recomienda evitar all caps por legibilidad, accesibilidad y localización.

ArtTracker adopta una excepción controlada: las versales funcionan como un
“overline” para categorías cortas, separadas visualmente de sus destinos,
mientras estos mantienen sentence case. La excepción es defendible solo si:

- el rótulo tiene entre una y tres palabras;
- `text-transform: uppercase` se aplica en CSS y el texto fuente conserva su
  capitalización natural;
- peso, espacio, sangría y semántica también expresan la jerarquía;
- el contraste y la legibilidad se conservan con zoom;
- no se usa en frases, nombres de destinos, formularios o texto largo.

Las mayúsculas nunca son la única señal de nivel.

### 3.5 Sin numeración cuando no existe secuencia

[W3C, Content Structure](https://www.w3.org/WAI/tutorials/page-structure/content/)
distingue listas ordenadas —información secuencial— de listas no ordenadas
—orden irrelevante—. De ahí se deriva la regla de producto: un prefijo “01,
02, 03” en destinos pares inventa una secuencia, prioridad o progreso que el
modelo no tiene.

La regla no prohíbe los números con significado. Son correctos:

- un contador como “9 proyectos activos”;
- pasos de un flujo realmente secuencial;
- un badge de notificación;
- códigos o nombres propios que contienen números.

### 3.6 Icono más label

[Apple Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
pide símbolo y label textual por tab.
[Microsoft NavigationView](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview)
muestra icono + contenido y advierte que una navegación compacta de solo
iconos funciona únicamente cuando las categorías se representan con claridad.

La regla reutilizable es:

- el label visible determina el nombre accesible;
- el icono refuerza reconocimiento y velocidad de escaneo;
- el SVG decorativo usa `aria-hidden="true"` para evitar lectura duplicada;
- no se fuerza una metáfora ambigua solo para completar la serie;
- un mismo icono puede repetirse cuando conserva el mismo significado;
- el estado activo combina más de una señal perceptible y no depende solo del
  color;
- el modo icon-only exige nombre accesible, tooltip/flyout y teclado completo.

La unicidad absoluta de glifos no es un objetivo profesional. La consistencia
semántica sí lo es.

## 4. Contrato reutilizable

### 4.1 Shell y alto

**MUST**

- La cadena raíz tiene un alto resoluble y el shell ocupa el 100 % del alto
  disponible.
- Todo ancestro flex/grid que deba encoger declara `min-height: 0`.
- La última fila del frame usa `minmax(0, 1fr)`.
- El workbench bloquea el scroll de página y cada región declara su scroll.
- No existe scroll horizontal de página.
- El arquetipo Documento mantiene un único scroll vertical principal.

**SHOULD**

- Las cabeceras y toolbars permanecen estables mientras scrollea el contenido.
- Los paneles hermanos llenan su celda aunque estén vacíos.
- Los scrollbars no cubren controles ni cambian bruscamente el ancho útil.

**MAY**

- Una tabla, timeline o lienzo puede desplazarse en dos dimensiones cuando su
  estructura lo exige, siempre dentro de una región contenida.

Receta CSS mínima:

```css
html,
body,
#app {
  height: 100%;
}

body {
  overflow: hidden;
}

.app-shell {
  height: 100%;
  min-height: 0;
  display: grid;
  grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
}

.app-main,
.page-frame,
.page-body,
.view-grid,
.view-region,
.view-region__body {
  min-height: 0;
}

.page-frame {
  height: 100%;
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
}

.page-body.workbench {
  overflow: hidden;
}

.view-grid {
  height: 100%;
  display: grid;
  grid-template-rows: minmax(0, 1fr);
}

.view-region {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
}

.view-region__body {
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}
```

En una web que no hereda el alto desde un contenedor de escritorio puede
usarse `min-height: 100dvh` en el shell. No debe mezclarse `100vh` con alturas
fijas de titlebar sin descontarlas de forma demostrable.

### 4.2 Sidebar

**MUST**

- Mantener exactamente dos niveles visibles: módulo → destino.
- Mantener el mismo orden en todas las rutas.
- Exponer un nombre textual descriptivo y un estado actual programático.
- Omitir prefijos numéricos si los destinos no son pasos.
- Conservar el texto fuente en capitalización natural.

**SHOULD**

- Mostrar el módulo como rótulo breve en mayúsculas solo en el estado expandido.
- Mostrar solo los destinos del módulo activo.
- Reservar el icono de módulo para el estado colapsado.
- Separar acciones globales —buscar, ajustes, importar— del árbol de destinos.

### 4.3 Pestañas secundarias

**MUST**

- Tener label visible y estable.
- Tener ruta si representan un contexto recuperable.
- Renderizar el icono como complemento decorativo del label.
- Conservar foco visible, activación por teclado y estado actual.
- Implementarse como links/treeitems si navegan; como tabs solo si controlan
  paneles asociados en la misma vista.

**SHOULD**

- Usar un icono familiar y consistente por concepto.
- Mantener labels breves sin truncar información crítica.
- Adaptar overflow o cambiar de selector cuando el conjunto no cabe.

Para tabs reales, aplicar
[WAI-ARIA APG, Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/):
`tablist/tab/tabpanel`, `aria-selected`, `aria-controls`, `aria-labelledby`,
roving tabindex y teclas de flecha.

## 5. Auditoría del estado actual de ArtTracker

### 5.1 Evidencia de código

| Aspecto | Evidencia actual | Veredicto |
| --- | --- | --- |
| Cadena de alto | `theme.css`: `html, body, #root`, `.app-shell` y `.app-sidebar` usan `height: 100%`; `.app-main` corta overflow | Cumple |
| Frame flexible | `.page-frame` usa filas `auto minmax(0, 1fr)` y `height: 100%` | Cumple |
| Scroll contenido | `.page-frame-body.es-workbench` bloquea scroll; `.view-region-body` usa `overflow-y: auto` | Cumple con excepción por revisar en `.proy-contenido` |
| Módulos en mayúsculas | CSS aplica `text-transform: uppercase` solo al label visual expandido; el DOM conserva sentence case | Cumple |
| Sin numeración ornamental | Los cinco módulos y veinticinco destinos del manifiesto no tienen prefijos numéricos | Cumple |
| Métrica en sidebar | “N proyectos activos” permanece visible | Correcto: es dato, no numeración |
| Iconos de destinos | `ICONO_SECCION` cubre los 25 destinos; `AppSidebar` renderiza SVG decorativo + texto | Cumple |
| Semántica expandida | `nav`, `tree`, `treeitem`, `group`, roving tabindex y flechas/Home/End | Cumple parcialmente |
| Flyout colapsado | Declara `menu/menuitem`, pero no mueve foco al primer ítem ni implementa flechas de menú | Brecha |
| Proyecto no seleccionado | Expandido omite destinos sin ruta; el flyout los muestra y los hace caer a `/proyectos` | Inconsistente |

La afirmación histórica “un glifo único, sin repeticiones” no describe el
contrato actual: Cronograma, Equipo, Calendario y Bitácora reutilizan iconos
cuando comparten concepto. Eso es aceptable; el comentario debe entenderse
como “mapeo explícito por destino”, no como unicidad global.

### 5.2 Evidencia visual y geométrica

Se comprobó `#/panorama/vista-general` en el navegador integrado, con datos
reales sin mutarlos:

| Viewport | Shell/sidebar | Frame | Body útil | Scroll de página | Scroll interno |
| --- | ---: | ---: | ---: | ---: | --- |
| 1280×800 | 800 px | 776 px | 723 px | 0 px | Tres regiones `overflow:auto`; la tabla principal desborda internamente |
| 1440×1000 | 1000 px | 976 px | 923 px | 0 px | Las regiones absorben el alto adicional; la tabla principal deja de desbordar |

En 1280×800 se observaron cinco módulos en versales, cero prefijos numéricos y
cinco destinos de Panorama con un icono decorativo y un label visible cada uno.
La consola no registró errores ni advertencias durante el recorrido. El estado
expandido se restauró después del QA.

### 5.3 Brechas que no deben copiar otras apps

1. El flyout colapsado mezcla semántica de `menu` con un manejador que solo
   recorre `treeitem`. Debe conservar el árbol o completar foco inicial,
   flechas, Escape y retorno de foco del patrón menu.
2. El primer tabstop del árbol puede quedarse en el módulo activo porque tanto
   módulo como destino reciben `aria-current`. El destino actual debería ser
   la referencia más precisa.
3. `.proy-contenido` conserva un overflow adicional al de las regiones. Debe
   comprobarse si crea scroll vertical anidado antes de declararlo excepción.
4. No hay tests de AppSidebar que impidan perder iconos, reintroducir
   numeración ornamental o romper el teclado.
5. Documentos históricos todavía registran 23 destinos; el contrato ejecutable
   actual prueba cinco módulos y 25 destinos. El manifiesto y sus tests son la
   fuente de verdad.

## 6. Checklist de adopción para otras apps

### Geometría

- [ ] Shell y sidebar igualan el alto útil en una ventana baja y una alta.
- [ ] `body` no scrollea en un workbench.
- [ ] Cada eje de cada región tiene un propietario de scroll identificable.
- [ ] Header, toolbar y acciones críticas no quedan ocultos.
- [ ] El layout conserva contenido con resize, zoom y texto ampliado.
- [ ] No hay scroll horizontal global; las excepciones están contenidas.
- [ ] Los documentos largos usan scroll de página, no una falsa grilla rígida.

### Navegación

- [ ] Hay como máximo dos niveles en el sidebar.
- [ ] Los módulos son categorías breves; los destinos son tareas o contextos.
- [ ] El orden es estable entre rutas y sesiones.
- [ ] Las mayúsculas se aplican por CSS solo a rótulos de una a tres palabras.
- [ ] Ningún número visible sugiere una secuencia inexistente.
- [ ] Contadores, badges y códigos reales conservan sus números.
- [ ] Cada destino tiene label visible; ningún icono esencial queda sin texto.
- [ ] El icono refuerza el concepto y puede repetirse si conserva significado.

### Accesibilidad e interacción

- [ ] Ruta estable ⇒ link/treeitem; panel local ⇒ tab/tabpanel.
- [ ] Iconos junto a texto usan `aria-hidden="true"`.
- [ ] Icon-only tiene nombre accesible y mecanismo de descubrimiento.
- [ ] Foco y selección se distinguen visualmente.
- [ ] Flechas, Home, End, Enter/Espacio y Escape siguen el patrón elegido.
- [ ] El flyout es hoverable, persistente y descartable según
      [WCAG 1.4.13](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html).
- [ ] Las regiones con scroll pueden operarse por teclado y revelan el foco.
- [ ] Estado activo y jerarquía no dependen solo de color o mayúsculas.

### Prueba mínima automatizable

- [ ] Dos viewports de escritorio, por ejemplo 1280×800 y 1440×1000.
- [ ] Alto de shell/sidebar = alto del viewport.
- [ ] Scroll de `body/#root` = 0 en workbench.
- [ ] Cobertura de iconos = cobertura de destinos.
- [ ] Cero labels de módulo/destino con prefijo numérico ornamental.
- [ ] Nombre accesible de cada destino contiene su label visible.
- [ ] Navegación completa por teclado en expandido y colapsado.
- [ ] Consola sin errores ni advertencias nuevas.

## 7. Bloque normativo para copiar

> La aplicación ocupa el alto útil completo de la ventana. Cada panel define
> un único propietario del scroll por eje, con límites perceptibles y operación
> por teclado, rueda y trackpad. El layout conserva contenido y foco al
> redimensionar, ampliar texto o usar zoom. El sidebar agrupa destinos en dos
> niveles mediante rótulos breves; las mayúsculas son un tratamiento visual
> opcional y nunca la única señal de jerarquía. No se usan números salvo que
> expresen orden, progreso, identidad o una métrica real. Cada destino
> secundario muestra un label textual y, cuando existe una metáfora reconocible,
> un icono complementario. Las rutas se implementan como navegación; solo los
> paneles locales asociados usan semántica de tabs.

## 8. Seguimiento recomendado en ArtTracker

Sin convertir estos hallazgos en cambios silenciosos:

- añadir pruebas de contrato y teclado para `AppSidebar`;
- resolver la semántica/foco del flyout colapsado;
- comprobar y eliminar, si es redundante, el scroll de `.proy-contenido`;
- alinear los inventarios históricos de UI con los 25 destinos actuales;
- corregir el comentario de “glifo único” para que describa mapeo explícito,
  no unicidad absoluta.
