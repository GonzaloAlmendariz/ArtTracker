# Changelog de identidad — ArtTracker (antes Rumbo)

Registro legible de la evolución de la identidad. La fuente canónica es
`marca/identity.json` (array `decisions`); este documento es la constancia
humana que la acompaña. Owner: Gonzalo Almendáriz.

---

## D26 — 2026-12-15 · Identidad 1.4 «paleta»

El dueño no estaba conforme con los colores de los temas claro y oscuro (L15).
Se probaron dos direcciones sobre la demo, con capturas de antes y después en
claro y oscuro. Eligió la cálida, con una condición: «el fondo verdecito
característico es parte de la identidad de la app». Por eso las superficies y
tintas verdosas (Salitre) se quedan en los dos temas. Marca, Petróleo,
isotipo Cascada, riel en C, geometría y app icon no cambian.

- **Estados apagados:** musgo `#3D7A45`, ocre `#B27018`, ladrillo `#A83C2B`
  en claro; equivalentes apagados en oscuro en lugar de los neón.
- **Módulos** menos saturados; **Marea** pasa a azul acero `#2D5F86`.
- **Tinta 3** en claro `#5C6B68` (sigue verdosa; 4,7:1 sobre Marea Baja).
- **Oscuro** (`app/src/app/dark-theme.css`): Petróleo aclarado `#74BBAE` y
  tinta 3 `#8A9B97` (6:1).
- **Tipos de nota:** nuevos tokens `note-decision` (Violeta Acta) y
  `note-report` (Azul Bitácora), emitidos como `--tipo-decision` y
  `--tipo-reporte`. Observación (Petróleo), Decisión y Reporte del día ya no
  comparten color.
- **Contraste:** todo texto ≥ 4,5:1 en claro y oscuro (`qa:estetica`); el
  oscuro corrige además horas del calendario y códigos de proyecto que venían
  bajo el mínimo.
- **Hash:** desde 1.4, `manifest_hash` es el sha256 del JSON canónico (llaves
  ordenadas, sin espacios) sin los campos `manifest_hash`.

---

## D25 — 2026-12-12 · Identidad 1.3 «calma»

Refreeze aprobado por el dueño tras la investigación de estética del 12 dic
(cinco informes, dirección «Mesa de cartas en calma»). Marca, Petróleo,
isotipo Cascada y riel en C no cambian. Cambia la ejecución acumulada:

- **Una voz tipográfica:** pesos 400/500/600 (el wordmark conserva 800), sin
  rótulos en MAYÚSCULAS sobre los títulos; las MAYÚSCULAS quedan para las
  cabeceras de tabla y del Gantt. Tinta 2 pasa a `#4A5955` para separarse de
  la tinta 3 sin aclarar esta (D21).
- **Forma:** radios 6/8/12/16 y círculo solo para avatar, punto y conteo; dos
  sombras (`--shadow-e1`, `--shadow-e2`; los seis nombres viejos son alias);
  botón primario plano, sin degradado.
- **Color de proyecto al pintar:** el hex guardado no se migra; al pintar se
  usa su tono apagado (`lib/colorProyecto.js`) y solo en punto, icono o barra.
  Miga, sección activa de la C y enlaces siempre en Petróleo.
- **Oscuro tranquilo:** acento `#7FCFC0` y filetes por transparencia.
- **Movimiento:** rápido 120, medio 200 y lento 300 ms (`--mov-*`); las
  duraciones viejas son alias. La firma de la C se conserva.
- Incorpora el propósito y el posicionamiento de la propuesta 1.3 de julio.

---

## D24 — 2026-09-27 · Isotipo «Cascada»

Decisión del dueño tras revisar la maqueta
`marca/propuestas/linea-identidad-2026-09.html` (Cascada, Hoy y la ruta
vigente a 64/32/24/16 px, en claro y oscuro). La ruta con aguja venía de la
etapa «Rumbo» y se leía como un gráfico de acciones al alza. El isotipo pasa a
**tres barras de cronograma** —micro al 50 %, macro al 78 % y tramo en curso
pleno— y el **rombo del entregable**. No cambian paleta, squircle, wordmark,
gradiente del app icon ni clearspace. La firma de arranque hace crecer las
barras de izquierda a derecha y el hito llega al final; `verificar-marca`
compara ahora rectángulos. Se regeneraron la suite SVG, `app/public/brand` y
`app/build/icon.png`.

Afinado el mismo día: el rombo tocaba la barra superior y a 16–24 px se
fundían; la figura estaba cargada arriba a la derecha y sus medidas no caían
en píxeles enteros. Ahora las barras miden 8 de alto sobre la retícula de 4
(nítidas a 16 y 32 px), el rombo queda separado, la figura está centrada
ópticamente y los blancos suben a 55/80 % para que la micro se lea en el
favicon.

## D23 — 2026-09-26 · Riel en C

Decisión del dueño tras probar un prototipo interactivo. Los módulos se
centran en el riel y sus secciones dejan el panel flotante de texto: nacen
en un **riel en C** soldado al riel (esquinas cóncavas, una sola superficie),
centrado en el módulo activo, con un icono por sección (alias `IconSec*`).
Angosto (48 px) empuja el contenido; al pasar el puntero o con el foco se
ensancha sobre el contenido y muestra los nombres completos en hasta dos
líneas. Clic en el módulo activo lo oculta o muestra (se recuerda).
Motion nuevo: curva de llegada con resorte `cubic-bezier(.32,1.2,.5,1)` solo
para lo que llega en la navegación, stagger 28 ms, desfases de 40 y 80 ms y
salto del icono activo (82 % → 100 %, 380 ms). La forma se dibuja por cuadro
en SVG leyendo los tokens del CSS (excepción gobernada a «CSS puro»).
Harmony Contract 1.2.20.

## D22 — 2026-09-25 · Renombre del producto a ArtTracker

El producto pasa a llamarse **ArtTracker** (antes «Rumbo»), igual que el
repositorio. Cambian `identity.id`/`identity.name`, el wordmark y los lockups
(cajas ensanchadas para el nombre más largo), la clave `extensions.arttracker`,
el appId `pe.pulso.arttracker`, la carpeta de datos y los identificadores
internos (IPC, claves de almacenamiento, layer CSS). No cambian concepto,
paleta, isotipo, tokens ni geometría. Las entradas anteriores de este registro
y los registros históricos de `identity.json` conservan el nombre «Rumbo» por
trazabilidad. La cartera arranca desde cero: los datos de
`Application Support/Rumbo` no se migran.

## D21 — 2026-09-25 · Vaho legible

Decisión del dueño. Vaho (`ink-tertiary`) pasa de `#879590` a `#637370`,
mismo tono: el texto tenue daba 3,12:1 sobre blanco y ahora 4,98:1 (AA).
`data-neutral` conserva `#879590` porque es relleno de gráficos (≥ 3:1).
`validate-identity` exige ahora `ink-tertiary` ≥ 4,5:1 sobre blanco y
`qa:estetica` exige contraste de texto también en tema claro. Harmony
Contract 1.2.19 solo actualiza el hash de `tokens.css`.

## Compilador v1.2.1 — 2026-07-19 · Firmas de motion consumibles

No cambia el significado ni la versión de la identidad frozen 1.2.0. El
compilador ahora deriva de `systems.motion.rules` los tokens de PageFrame
150/160/190 ms y el stagger de 60 ms, los documenta y falla si esas firmas
canónicas desaparecen. Dos corridas limpias producen inventarios y bytes
idénticos.

## v1.2.0 — 2026-07-18 · Kit visual e identitario verificado

`manifest_hash`: `sha256:b90b0d7d…e0a3366`.

- D17 reconcilia el schema y dirige Harmony Contract 1.2.0.
- D18 conserva y congela la dirección T2 Rumbo.
- D19 cierra el ciclo: outputs `verified`, macOS `verified`, Windows
  `implemented` y QA exclusivamente sobre cronogramas/datos canónicos reales.
- Gate visual: 100% geometría, tokenización y tipografía; 0 magic y 0 colores
  sólidos fuera de tokens.
- Runtime: 17 rutas en 1710/1440/1366/1280/1024, sin overflow global ni
  errores de consola; las cinco pestañas de Puerto comparten receta.

---

## v1.1.0 — 2026-07-18 · Rebrand de navegación (command bar → sidebar)

Reapertura del freeze v1.0.9 por cambio de **contratos de componente e
invariantes de plataforma** (regla de gobernanza `review_conditions`). Decisión
consciente del owner. Los valores de tokens (color, espaciado, motion) **no
cambian**; cambian arquitectura de navegación, decisiones y procedencia.

`manifest_hash`: `sha256:33cae6ff…aa15bc` (antes `68cded1e…f48b2b8`).

### D14 · Chrome monocromo
Todo el chrome va monocromo en el primario Petróleo (#134E4A). El color vive en
los **datos** (color por-proyecto, D10), no en el chrome. Supersede el "ambiente
por módulo al 4%" de D13 (queda en reserva); los tokens `--module-*` del
`module_spectrum` permanecen sin consumir. *(Formaliza lo que ya vivía solo en un
comentario de `theme.css` y en la memoria del proyecto.)*

### D15 · Navegación en sidebar + router
Migración del command bar superior + pillbar centrado al patrón de apps de
productividad maduras (Linear/Notion/GitHub):

- **Nav primaria = sidebar vertical de altura completa** (208px; colapsable a
  56px con estado **persistido en localStorage**). Marca arriba, módulos al
  centro (activo = tinte suave + barra de acento izquierda), utilidades globales
  abajo (Buscar ⌘K, Más opciones).
- **Secciones (capa 2) jerarquizadas anidadas** bajo el módulo activo, con
  despliegue animado; colapsado, **flyout de secciones al hover**. Se elimina la
  barra de pestañas superior. Solo Puerto y Proyectos tienen secciones.
- **Router:** `react-router-dom` 6 (HashRouter) con rutas anidadas
  (`/puerto/:seccion`, `/proyectos/:proyectoId/:seccion`, …). Los saltos
  cruzados navegan por rutas (linkable, atrás/adelante); reemplazan el `useState`
  + prop-drilling.
- **Accesibilidad:** semántica de árbol (`role=tree/treeitem/group`) + teclado
  (flechas, Home/End, Enter/Espacio, izq/der; roving tabindex).
- Componentes: `app/src/components/AppSidebar.jsx`, `app/src/components/Pillbar.jsx`,
  `app/src/app/App.jsx` (HashRouter + wrappers de ruta).

### D16 · Motion, primitivas de chrome y momentos de marca (no cromático)
Enriquecimiento dentro del contrato de motion (≤420ms), CSS puro tokenizado:

- **Firma de motion completa:** capa `toolbar 160ms` (`.page-frame-toolbar`),
  offsets de ruta `forward x+12 / back x−12` con tracking de dirección, shimmer
  tokenizado del skeleton.
- **Indicador deslizante** único del pillbar/tabs (el activo se desliza; ya no se
  pinta sobre el botón). Variante tabs = subrayado 2px.
- **Primitivas compartidas:** `seg-switch` (segmentado único; unificó
  cal-view-switch y carga-horizonte), `inspector` + `meta-row` (icono→etiqueta→valor).
- **Momentos de marca:** empty states como momento de marca (isotipo 56px +
  display 28px) en Puerto/Carga/Equipo; trazo de iconos lucide **1.5** global.

### Actualizado en el manifiesto
- `architecture.navigation` reescrita al modelo sidebar (principio + reglas).
- `architecture.layouts`: regla de chrome monocromo (D14) que reemplaza el
  ambiente 4% de D13.
- `architecture.surfaces`: el material va en el sidebar y capas de comando/popover.
- `architecture.component_recipes`: recetas de sidebar, indicador deslizante,
  seg-switch e inspector/meta-row.

### Follow-ups abiertos
1. Header de objeto más rico en Proyectos (nombre/acciones del proyecto).
2. Migrar Calendario de `cal-page` a `page-frame` (firma de ruta).
3. Limpiar CSS del command bar viejo y variantes del Pillbar sin consumidores.
4. Nota de arquitectura: `calendario` y la suite de cartera/comité viven fuera de
   los 5 módulos originales congelados (evolución posterior al freeze).

### Verificación
`node marca/validate-identity.mjs marca/identity.json` → VÁLIDO (16
decisiones, contrastes AA/AAA OK). `node marca/compile-identity.mjs` regeneró
los outputs. Rebrand verificado en el navegador (sidebar, secciones anidadas,
router, flyout, colapso persistente, teclado).
