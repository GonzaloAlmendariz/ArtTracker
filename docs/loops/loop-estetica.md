# Loop de estética y funcionalidad: pulido módulo por módulo

**Loop cerrado el 2026-09-26 (~23:10) a pedido del dueño** («vamos cerrando el
loop indefinido, pero cerremos todo lo pendiente»). Ver «Cierre» al final.

Estado del loop indefinido declarado el 2026-09-26 a pedido del dueño:
«sigue mejorando la estética y funcionalidad de la app». Vara elegida por él:
**pulido módulo por módulo** — recorrer los 26 destinos de los 5 módulos y, en
cada uno, medir con un número (cajas o bordes de más, controles del sistema,
anillos de foco cortados, texto cortado, estados vacíos pobres, fricción en la
tarea principal). **Una unidad pasa cuando su cifra baja a 0 sin que suba
ningún chequeo.** Cadencia del reloj: cada minuto (60 s).

No reemplaza a `loop-pulido.md` (geometría, jerga, contraste),
`loop-usabilidad.md` (patrones) ni `loop-fluidez.md` (macros y micros): este
recorre destino por destino con una medición repetible y deja cada uno en 0.
El encargo de cada tick lo arma el skill `preparar-loop-indefinido`.

## Reglas de cada vuelta

1. **Leer** el encargo, este archivo y `git status --short`; preservar cambios
   ajenos.
2. **Elegir** la primera unidad `pendiente` del tablero (en orden). Si depende
   de una decisión del dueño, moverla a «Decisiones abiertas» y seguir.
3. **Acotar** con `scope-lock` breve: archivos, fuera de alcance, medida.
4. **Medir antes** en `http://localhost:5199/?demo`, panel visible, 1440×900,
   con el runner (ver «Medición») y una captura. Anotar la cifra por
   categoría y lo que se ve a ojo (estado vacío pobre, fricción: clics hasta la
   tarea principal).
5. **Corregir** lo mínimo con tokens y componentes existentes (receta de
   contenedor `--contenedor-*`, `MenuDeSeleccion`, Astryx + identidad). Una
   receta compartida antes que un arreglo local.
6. **Mutante** si el arreglo trae regla de gate: revertir y ver el gate en rojo.
7. **Gates** (ver «Línea de base»): ninguna cifra puede empeorar.
8. **Medir después** en 1440×900 y 1180×720: la cifra de la unidad en 0 (o la
   excepción justificada en la fila).
9. **Commit** atómico en español, sin push. El hash de la unidad se anota en el
   «Registro» dentro del commit de la unidad siguiente.

Parar solo si el dueño lo pide, si un gate falla por algo que exige una
decisión suya, o si el tablero queda vacío y una pasada completa del runner
por los 26 destinos da 0 en todas las categorías.

## Límites que vienen del producto

- Macros y micros siguen siendo el vocabulario del cronograma.
- Seleccionar muestra detalle; editar requiere una acción explícita.
- Una sola navegación (riel + C); ninguna unidad agrega otra.
- Datos Pulso, trazabilidad, responsables históricos y bitácora intactos.
- Nunca datos reales; acciones destructivas se cancelan antes de confirmar.
- La identidad (`marca/identity.json`, congelada) solo cambia con decisión
  del dueño registrada.

## Medición

Runner: `<scratchpad>/auditoria-ruta.js` (el encargo trae la ruta). Se pega en
`javascript_tool` con la ruta abierta y el panel visible; devuelve cinco cifras
y ejemplos:

| Cifra | Qué cuenta |
|---|---|
| `cajasDobles` | Caja con borde visible completo y radio dentro de otro contenedor con borde (sin contar controles, grupos de controles ni bordes transparentes) |
| `focosRecortados` | Control enfocable a menos de 4 px del borde de un ancestro que recorta (hidden, auto, scroll o clip sin margen); dentro de `.view-region-body` el anillo va por dentro y no cuenta |
| `cortadosSinCompleto` | Texto con elipsis que no ofrece el completo (ni `title` ni `aria-label`) |
| `controlesDelSistema` | Fecha, hora, color o select con `data-menu-nativo` que abren UI de macOS |
| `botonesSinNombre` | Botón o enlace sin nombre accesible |
| `iconosDescentrados` | Glifo a más de 1 px del centro de su caja (chip de proyecto, icono de la C) |
| `regionesAplastadas` | Región cuyo cuerpo muestra < 48 px teniendo más contenido (medir también a 900×560, desde U4) |

Más dos lecturas a ojo que se anotan con número: **estado vacío** (¿dice qué
falta y qué hacer?, sí/no por región vacía) y **fricción** (clics hasta la
tarea principal del destino).

Un anillo que vaya por dentro se declara **dentro de `@layer arttracker`**: el
anillo global tiene `!important` en esa capa y un `!important` sin capa pierde
(el arreglo de las flechas del Calendario de 4dd32ba no se aplicaba por eso).
El runner exime `.view-region-body`, `.gantt-asa`, `.gantt-zoom`,
`.gantt-scroll`, `.cal-arrow-group` y `.coord-flujo-fila` (anillo por dentro)
y no cuenta grupos de controles como cajas.

Desde U1 el workbench recorta con margen (`overflow: clip` + 4 px) y el
runner lo respeta. El completo de un texto cortado sale al pasar el mouse
(U39), pero se busca que el dato no se corte cuando cabe en dos líneas.

## Línea de base (2026-09-26)

- `cd app && npm run build` → PASS · bundle productivo sin Kit visual.
- `node --test app/src/lib/*.test.js` → 501 pasan, 0 fallan.
- `node --test app/electron/*.test.cjs` → 20 pasan.
- `cd app && npm run check:tokens` → 408 usados, todos definidos.
- `cd app && npm run check:visual-kit` → 38 fallas preexistentes.
- `cd app && npm run qa:jerga` → sin términos vetados.

## Tablero

| # | Destino | Medida antes | Estado |
|---|---|---|---|
| U0 | Íconos de proyecto «más arriba de lo normal» (pedido del dueño) | glifo 2,5 px arriba y a la izquierda en «En qué van» (Coordinación); 1 de 26 destinos | hecho |
| U1 | Panorama · Vista general | focos 11 (filas y enlaces a 0 px del borde de su región con scroll, más 5 contra el workbench) · cortados 4 a 1180 («código · cliente») | hecho |
| U2 | Panorama · Línea de tiempo | focos 26 (23 asas de estirar dentro de barras que recortan, 2 botones de zoom en grupo pegado, el área del cronograma) | hecho |
| U3 | Panorama · Coordinación | 6 cifras en 0 a 1440 y 1180; a 900×560 las 6 regiones medían 59 px (cuerpo 0–20 px) y a 1100×560 unos 130 px | hecho |
| U4 | Panorama · Estado y alertas | cajas 3 (listas de alertas con caja propia en la región) · cortados 2 a 1180 y 1 a 900 (descripción de la alerta) | hecho |
| U5 | Panorama · Indicadores | 7 cifras en 0 a 1440, 1180 y 900; sin estados vacíos (una región, 26 filas) | hecho sin cambios (revisión a ojo pendiente: panel oculto) |
| U6 | Proyectos · Ficha del proyecto | 7 cifras en 0 a 1440, 1180 y 900 | hecho sin cambios |
| U6b | Ficha: las dos columnas terminan a distinta altura (pedido del dueño) | en una ventana alta la columna principal (760 px) terminaba antes que la lateral (1330 px, cortada) | hecho |
| U7 | Proyectos · Etapa del estudio | aplastadas 1 a 900×560 (historial 2 px) · cortados 1 a 1180 (nombre del proyecto en el marcador) | hecho |
| U8 | Proyectos · Funciones del proyecto | a 900: cajas 7 (tarjetas de función con borde dentro del panel) · focos 6 (campo de agregar recurso y bordes del scroll de la matriz) | hecho |
| U9 | Proyectos · Plan de trabajo | a 900: cajas 4 (tarjetas de macro con borde dentro del panel) | hecho |
| U10 | Proyectos · Cronograma | 0 a 1440, 1180 y 1440×1100 (el cronograma llega al pie); a 900: cortados 1 (antetítulo «SAT-2026 · Encuesta de satisfa…», común a las 9 secciones) | hecho |
| U11 | Proyectos · Insumos y entregables | 0 a 1440, 1180 y 1440×1100; a 900: cortados 1 = botón «próximo entregable» de Astryx que ya muestra el nombre en su tooltip (excepción) | hecho sin cambios |
| U12 | Proyectos · Presupuesto | a 900×560: aplastadas 3 (comparativo 71 px con cuerpo 20; tablas 38 px con cuerpo 0); fecha del sistema 1 (decisión abierta) | hecho |
| U13 | Proyectos · Controles y riesgos | 0 en los cuatro tamaños salvo 7 campos de fecha del sistema (decisión abierta) | hecho sin cambios |
| U14 | Proyectos · Cierre | 0 en los cuatro tamaños | hecho sin cambios |
| U15 | Equipo · Integrantes | cajas 1 (tarjeta de grupo con borde dentro de la región) | hecho |
| U16 | Equipo · Carga actual | a 1440: cajas 3 (leyenda de estados en cajas) · a 1180: nombre de tarea cortado · a 900: estado del encabezado cortado | hecho |
| U17 | Equipo · Funciones por proyecto | 0 salvo el estado del encabezado a 900 (mismo arreglo de U16) | hecho |
| U18 | Equipo · Disponibilidad | «Cargo por confirmar» cortado a 1180 y 900; 1 fecha del sistema (decisión abierta) | hecho |
| U19 | Equipo · Proyección de carga | a 1440: cajas 5 (tarjetas de nivel con borde) · focos 1 (mapa con scroll: su `outline: none` perdía contra el anillo global) | hecho |
| U20 | Calendario · Calendario | a 1440: cajas 2 (buscador = falso positivo; «Próximos eventos» con borde en el panel) · focos 4 (filas de próximos eventos en su scroll) · a 1180: nombre del evento cortado | hecho |
| U21 | Calendario · Cruces de agenda | mismo panel lateral que U20: cajas 1 · focos 4 | hecho |
| U22 | Gestión del área · Bitácora | a 1440: cajas 4 (entradas con borde y sombra dentro de la región) | hecho |
| U23 | Gestión del área · Reuniones | a 1440: focos 3 (chips; arreglado en U22) · a 900: título «Reuniones» en 17 px y región aplastada (2 px) | hecho |
| U24 | Gestión del área · Registro de decisiones | 0 en los cuatro tamaños | hecho sin cambios |
| U25 | Gestión del área · Actas de cierre del año | a 900: región «2026» aplastada (40 px, cuerpo 0) | hecho |
| U26 | Gestión del área · Datos de indicadores | a 900: región aplastada (40 px) · nombre del indicador cortado | hecho |
| U27 | Pasada completa (26 destinos × 4 tamaños) → Vista general a 900×560 | aplastadas 3 (regiones de 94–102 px, cuerpo 21–40); resto en 0 (excepciones: fechas, tooltip de Astryx); sin columnas desparejas a 1440×1100 | hecho |

## Ronda 2 (2026-09-26)

Mide las dos lecturas de la vara que la ronda 1 no contó: estados vacíos que
no dicen qué hacer, y el tema oscuro.

| # | Unidad | Medida antes | Estado |
|---|---|---|---|
| U28 | Estados vacíos en los 26 destinos | 18 textos «Sin…/Aún no…» sin guía en su zona; revisados a mano: 15 son valores de campo o ya tienen acción en su región; 3 vacíos sin guía (horas en Presupuesto, actividades de una persona en Carga actual, actas en Cierre) | hecho |
| U29 | Tema oscuro: 7 cifras y contraste de texto en los 26 destinos | 7 cifras en 0 salvo fechas; textos bajo 4,5:1: 21 reales (texto de barras pendientes del cronograma, 3,0–4,4:1); qa:estetica sombra 114; qa:choques 5 | hecho |
| U30 | Teclado: clicables que no se alcanzan con Tab en los 26 destinos | clicSinTeclado 0 en 26 (medidor probado con un caso puesto a propósito); barras del cronograma role=button tabindex 0 (11 de 11); cursor de arrastre falso: barra de herramientas del cronograma (25 piezas) | hecho |
| U31 | Botones solo ícono sin pista visible (sin texto ni tooltip) en los 26 destinos | iconoSinPista 0 en las 26 páginas (medidor probado con un caso sembrado; p. ej. 17 botones de ícono en Línea de tiempo, todos con tooltip); riel: 1 («Más opciones») | hecho |
| U32 | Esc y regreso del foco: menús, selectores y paneles que se abren desde un botón (aria-expanded) en los 26 destinos | escFalla 0 de 8 tipos (Más filtros, fechas visibles y Opciones del cronograma, Aplicar etapa, Confirmar realizado, Nuevo entregable, selector de proyecto y Más opciones del riel) | hecho |
| U33 | Esc con lo escrito: en los diálogos de formulario, ¿Esc descarta lo tecleado sin avisar? | escPierde 6 de 7 (Nuevo proyecto, Nueva macro, Agregar integrante, Nuevo evento, Nueva oportunidad, Reunión particular); Registrar entrada retiene el primer Esc (editor de texto largo) | medida; espera decisión |
| U34 | Campos sin rótulo visible (solo placeholder o aria-label) en los 26 destinos | campoSinRotulo real 2 (Nuevo riesgo y su mitigación, en Controles y riesgos); aceptados: listas con valor siempre visible (filtros, «Asignar persona…»), fecha de «Semana» entre Anterior/Siguiente, buscador con lupa; 7 diálogos en 0 | hecho |
| U35 | Botones deshabilitados que no dicen por qué (sin title, descripción ni texto cercano) en los 26 destinos y los 7 diálogos | deshabilitadoMudo 0 (medidor probado con un caso sembrado); aceptado: paso actual del entregable (aria-current=step, nombre «estado actual de…»); «Crear evento» apagado dice «Falta: título» | hecho |
| U36 | Radios fuera de la escalera (10 · 14 · 16 · 20 · pill · compacto 6) en contenedores y controles de los 26 destinos | radioSuelto 0 en piezas ≥ 24 px (medidor probado con un caso sembrado); en piezas chicas, 5 muestras de la leyenda del mapa de carga con 4 px (un token de espacio usado como radio) | hecho |
| U37 | Tamaños de letra fuera de la escala tipográfica en los 26 destinos | letraSuelta 0 en texto HTML y en texto de gráficos (medidor probado con un caso sembrado) | hecho |
| U38 | Íconos fuera de la escala (12 · 14 · 16 · 20 · 24 px) en botones, filas y encabezados de los 26 destinos | iconoSuelto real 1 (leyenda de Funciones por proyecto, 10 px); aceptados: marcas ilustrativas con token propio (28–48 px) y glifo de 13 px del chip compacto | hecho |
| U39 | Texto recortado por un contenedor sin elipsis (el panel lo corta y no se ve entero) en los 26 destinos a 900, 1180 y 1440 | recortadoPorPadre: 1440 y 1180 → 0; 900×560 → 5 destinos (Opciones del cronograma 127 px fuera, Más filtros 209 px, radar de oportunidades 688 px en 355, resumen del Calendario y Cruces en 32 px, leyenda de Bitácora 12 px) | hecho |
| U40 | Áreas de toque menores de 24×24 px sin separación suficiente en los 26 destinos | toqueChico 0 salvo eventos del mes en Calendario (aceptados: el día abre los mismos eventos en el resumen); hallazgo lateral: «Asignar persona…» abría solo en 13 px de sus 28 | hecho |
| U41 | Estados de espera: acciones que tardan (importar, exportar, informe PDF, respaldo) sin indicación de progreso ni botón bloqueado mientras corren | esperaMuda 7 (Importar, Exportar e Informe PDF del riel; Exportar PDF y Publicar cronograma; dossier PDF y .ics del Calendario) + importador de cronograma sin freno al soltar otro archivo; ya bien: restaurar respaldo, leer Excel, publicar web | hecho |
| U42 | Mensajes de error sin siguiente paso (dicen qué falló pero no qué hacer) | errorSinPaso 17 de 19 (el aviso general solo decía «Algo salió mal. Vuelve a intentarlo» y mostraba la frase útil como detalle técnico); 3 del importador de cronograma sin paso | hecho |
| U43 | Resultados vacíos por filtro o búsqueda sin salida (no dicen qué filtro deja la lista vacía ni ofrecen quitarlo) en los 26 destinos | vacioSinSalida 4 (Estado y alertas, Indicadores, Bitácora, Calendario día/agenda); ya bien: Decisiones, Línea de tiempo, Coordinación (indica «Elige Todo»); 2 vacíos decían «con estos filtros» sin filtros | hecho |
| U44 | Seleccionar no edita: al elegir una fila o tarjeta, ¿se abre un formulario editable sin una acción explícita? (regla del producto) | seleccionEdita 0 en 7 destinos con selección (alertas, Línea de tiempo, Cronograma, Plan de trabajo, Coordinación, Calendario, Bitácora); los demás no seleccionan filas (acciones con botón propio) | hecho |
| U45 | Atajos anunciados que no funcionan: cada atajo de «Atajos de teclado» y de los títulos (⌘K, ?, flechas, Alt+flechas…) probado con tecla real | atajoRoto 0 de 17 (⌘K, ?, Esc; F2, Enter, Esc, ↑↓ en ⠿, ⌘Z, Mayús+clic, Esc de lote; Enter, Alt+←→, Alt+Mayús+←→ en barras; @ $ / # en notas; ↑↓ y Enter del selector) | hecho |
| U46 | Mismo gesto, distinto nombre: botones de cancelar/cerrar/guardar/crear con palabras distintas para la misma acción en los diálogos | nombreDistinto 0 a corregir: «Cancelar» ×27 en formularios; «Cerrar» solo en la ventana de consulta del Historial; verbos principales con patrón (Crear estructura · Registrar registros · Agregar a una lista). Par contratado en check-visual-kit: «Descartar» (✕ del encabezado) y «Cancelar» (dentro del formulario) de Insumos/Entregables llaman a la misma función | hecho |
| U47 | Pasada de control tras U29–U46: 7 cifras + recortadoPorPadre en los 26 destinos a 1440×900, 1180×720 y 900×560 | 1440 y 1180: 0 en los 26. 900×560: 4 destinos (Controles y riesgos aplastadas 3, Bitácora 1 —causada por U39—, Indicadores 1 + nota recortada, Insumos tooltip conocido). qa:choques 1 (aceptado), qa:dialogos y qa:estetica claro/oscuro en orden | hecho |
| U48 | Primer uso con datos vacíos: los 26 destinos sin proyectos ni equipo (sin errores de consola, sin «NaN»/«undefined»/«Invalid Date», cada vacío dice qué hacer) | 0 errores en 18 destinos + 2 enlaces a proyecto inexistente; 0 textos raros; vacíos con guía o acción (Cruces: buena noticia, no necesita paso); secciones de proyecto del riel desactivadas con «Elige un proyecto» | hecho |
| U49 | Formatos de fecha y número: fechas crudas (2026-09-21), meses en inglés o formatos mezclados visibles en los 26 destinos | formatoSuelto 0 en texto visible y en title/aria-label (medidor probado con 3 casos sembrados) | hecho |
| U50 | Abreviaturas ambiguas en la interfaz («Resp.», «Cant.», «aprox.», «N°»…): regla del producto | abreviatura 3 («vs.» en 2 indicadores y en el informe de cartera; «pts» ×3 en el informe; «set.» con punto en Cierre) + 3 formatos de fecha con hora distintos («26-set.», «26 set.», «26 set. 2026»); aceptado «N.º» (norma del español, columna de identificador) | hecho |
| U51 | Revisión a ojo del tema oscuro y de Indicadores con el panel visible (pendiente desde U5 y U29) | Indicadores (claro) y 6 destinos en oscuro revisados con capturas verificadas: sin rellenos, bordes ni textos que se pierdan | hecho |
| U52 | Listas desplegables de las barras con su valor cortado («Todo el …», «Todos los pro…») en los 26 destinos a 1440, 1340 y 1180 | listaCortada: 1343 → 2 (Calendario), 1180 → 1 (Línea de tiempo, causada por U39) | hecho |
| U53 | Pistas duplicadas: elementos con `title` del navegador y además tooltip de Astryx (dos globos a la vez) en los 26 destinos | pistaDoble 0 en las páginas (medidor probado con un caso sembrado); riel: los 4 módulos inactivos tenían `title` además de la tarjeta de vista previa con el mismo nombre | hecho |

## Decisiones abiertas

> 15 dic 2026: las preguntas de este documento que pasaron a la lista única (L1 a L17, P1 a P6) se decidieron; ver «Decididas» en `docs/producto/decisiones.md`.

- Esc con lo escrito (U33): en 6 de 7 formularios cortos, Esc cierra y
  descarta lo tecleado sin avisar; el editor de texto largo ya retiene el
  primer Esc para no perder un acta. ¿Esc con cambios debe preguntar antes de
  descartar (o conservar el borrador al reabrir)? Hasta que el dueño decida,
  no se cambia.

- Campos de fecha y hora: hoy abren el calendario de macOS (cuentan en
  `controlesDelSistema`). ¿Selector de fecha propio? Hasta que el dueño
  decida, se anotan pero no bloquean la unidad.

## Registro

| Fecha | Unidad | Commit | Evidencia |
|---|---|---|---|
| 2026-09-26 | U0 · chip de proyecto descentrado | 47ec13f | `.coord-flujo-nombre > span` atrapaba al chip (también un span) y le cambiaba el display: glifo dy −2,5 / dx −2,5. Ahora excluye `.icono-proyecto`; revisión de los 26 destinos: 0 descentrados. Build PASS, lib 501, tokens ok, visual-kit 38 |
| 2026-09-26 | U1 · Vista general | 17ad0b4 | Anillo de foco: el workbench pasa a `overflow: clip` + 4 px y dentro de `.view-region-body` el anillo va por dentro (−2 px); focos 11 → 0 a 1440 y 1180 (comprobado con Tab real: offset −2 px). «Código · cliente» hasta dos líneas: cortados 4 → 0 a 1180, filas siguen en 72 px. Build PASS, lib 501, tokens ok, visual-kit 38 |
| 2026-09-26 | U2 · Línea de tiempo | d4051ad | Asas, zoom y área del cronograma con anillo por dentro en `@layer arttracker` (comprobado con Tab real: −2 px); también corrige las flechas del Calendario, cuyo arreglo no aplicaba. focos 26 → 0 a 1440 y 1180. Build PASS, lib 501, tokens ok, visual-kit 38 |
| 2026-09-26 | U3 · Coordinación | 467e27e | En dos columnas o una, cada región ocupa al menos 192 px y la grilla se desplaza: a 900×560 cuerpos de 0–20 → 119–130 px, a 1100×560 de ~70 → 119–130 px; 1440 y 1180 sin cambio. Runner 0 en las 6 cifras. Build PASS, lib 501, tokens ok, visual-kit 38 |
| 2026-09-26 | U4 · Estado y alertas | 0bc0f23 | Listas de alertas sin caja propia (filas con divisor y franja de prioridad): cajas 3 → 0. Descripción hasta dos líneas: cortados 2 (1180) y 1 (900) → 0; filas 76–77 px. 7 cifras en 0 a 1440, 1180 y 900. Build PASS, lib 501, tokens ok, visual-kit 38 |
| 2026-09-26 | U5 · Indicadores | (este commit) | Runner en 0 en los tres tamaños, sin cambios de código. Con el panel oculto la captura queda vieja: queda pendiente mirarlo a ojo cuando el panel esté visible |
| 2026-09-26 | U6 · Ficha + U7 · Etapa del estudio | 03d57b2 | U6: runner en 0 sin cambios. U7: en una columna el historial toma al menos 192 px y el conjunto se desplaza (2 → 192 px a 900×560); nombre del proyecto en el marcador hasta 3 líneas (cortado → 0 a 1180). El runner trata `[draggable]` como control. 7 cifras en 0 en los tres tamaños. Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U8 · Funciones del proyecto | 271925e | Tarjetas de función con relleno teñido y sin borde (cajas 7 → 0); matriz con 4 px de aire y scroll-padding; campo de recurso: anillo alrededor del campo al escribir y por dentro en el «+» (@layer arttracker) — focos 6 → 0. 7 cifras en 0 a 1440, 1180 y 900. Build PASS, lib 501, tokens ok, visual-kit 38 |
| 2026-09-26 | U9 · Plan de trabajo | 4ae2ec1 | Macros con relleno suave sin borde (el arrastre sigue con contorno y fondo propios): cajas 4 → 0. 7 cifras en 0 a 1440, 1180 y 900. Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U6b · Ficha, columnas parejas | e08a7e1 | La última fila de la columna principal es `minmax(max-content, 1fr)`: «Datos del proyecto» se estira hasta el pie. A 1440×1100 las dos columnas terminan en 1080 px (antes la principal terminaba unos 100 px antes); a 1440×900 ambas se desplazan como antes. Runner en 0. Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U10 · Cronograma | c0a7406 | En anchos ≤ 960 px del marco, el estado del encabezado usa hasta dos líneas (tope 176 px): el antetítulo del proyecto pasa de 222/304 px a 304/304; encabezado sigue en 38 px. Vale para las 9 secciones de Proyectos. Runner en 0 en los cuatro tamaños. Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U11–U13 · Insumos, Presupuesto, Controles | ec3ce23 | Presupuesto en una columna: comparativo mín. 240 px, cada tabla mín. 192 px y el cuerpo se desplaza (aplastadas 3 → 0 a 900×560). Insumos y Controles sin cambios (excepción: tooltip de Astryx; fechas: decisión abierta). Columnas parejas a 1440×1100. Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U14 · Cierre + U15 · Integrantes | fb51c2d | Cierre en 0 sin cambios. Tarjeta de grupo con relleno sin borde: cajas 1 → 0. Ambas en 0 a 1440, 1180, 900 y 1440×1100 (columnas de Integrantes parejas, hueco 0). Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U16–U18 · Carga actual, Funciones, Disponibilidad | 063c50a | Leyenda de estados como filas con divisor (cajas 3 → 0); nombre de tarea y cargo hasta dos líneas; estado del encabezado compacto hasta tres líneas (antes dos, no alcanzaba en Equipo). 0 a 1440, 1180, 900 y columnas parejas a 1440×1100, salvo la fecha. Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U19 · Proyección de carga | 053a88c | Tarjetas de nivel con relleno y su raya de color, sin borde (cajas 5 → 0); anillo del mapa por dentro en @layer arttracker (focos 1 → 0). 0 a 1440, 1180, 900 y columnas parejas a 1440×1100. Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U20–U21 · Calendario | 4673e47 | «Próximos eventos» con relleno sin borde y filas con anillo por dentro; nombre del evento hasta dos líneas. Flechas anterior/siguiente comprobadas con Tab real: −2 px (el arreglo de U2 aplica). El runner trata los campos de búsqueda como controles. 0 a 1440, 1180, 900 y columnas parejas a 1440×1100. Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U22 · Bitácora (+ lista de pendientes de U23, U24 sin cambios) | 565f59d | Entradas con relleno sin borde ni sombra; borde transparente para que la entrada señalada se marque sin moverse (cajas 4 → 0). Lista de pendientes de Reuniones con 4 px de aire: focos 3 → 0. Bitácora y Decisiones en 0 a 1440, 1180, 900 y 1440×1100. Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U23, U25, U26 · Reuniones, Actas, Datos | 4e95b6d | `.gestion-grid`: región principal mín. 288 px y la grilla se desplaza (aplastadas 3 → 0 a 900×560). Encabezado común: el título toma su ancho natural (`minmax(max-content, 1fr)`) y las acciones pasan a otra fila si no caben (Reuniones: h1 17 → 120 px). Nombre del indicador hasta dos líneas. Gestión del área en 0 a 900, 1180 y 1440. Build PASS, lib 501, tokens ok, visual-kit 38 |
| 2026-09-26 | U27 · Pasada completa + Vista general compacta | 70eb931 | Pasada completa: 26 destinos en 0 a 1440×900 y 1180×720; a 900×560 solo Vista general (aplastadas 3) y la excepción de Insumos; 1440×1100 sin columnas desparejas. Resumen de Panorama en ≤ 860 px: regiones mín. 240 px y desplazamiento (94 → 240 px). Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U28 · Estados vacíos | f3a1736 | Tres vacíos dicen ahora qué hacer: horas de Presupuesto («Agrega las de cada persona…», como la tabla vecina), actividades de una persona («Se le asignan desde el Plan de trabajo…») y actas de Cierre («queda guardada al finalizar el proyecto»). qa:jerga limpio. Build PASS, lib 501, visual-kit 38 |
| 2026-09-26 | U29 · Tema oscuro + choques | c238410 | Oscuro: 7 cifras en 0 en los 26 destinos (salvo fechas); texto de barras pendientes y micros del cronograma mezclado con la tinta clara (bajo 4,5:1: 21 → 0); esquina de scroll transparente (cuadro blanco al pie del mapa de carga). Sombra de contenedor desde `--shadow-low` (qa:estetica sombra 114 → 0). qa:choques 5 → 1: tarjeta de la etapa actual en su propia fila (nombre en 1 línea, antes 3), enlaces de la Ficha lado a lado (columnas parejas, sin scroll de 24 px), barra de Línea de tiempo angosta desde 1080 px («Opciones» dentro), pesos de la tabla de Disponibilidad (812 → 768 px, campos enteros). Queda 1: Estado y alertas «solo yo» a 1180 tiene 9 px de margen inferior con scroll, sin texto cortado. Falsos positivos del medidor de contraste: botones con degradado y «·» decorativos. Revisión a ojo del oscuro pendiente (panel oculto). qa:dialogos correcto. Build PASS, lib 501, electron 20, tokens 408, visual-kit 38 |
| 2026-09-26 | U30 · Teclado | adeb60f | Clicables sin teclado: 0 en los 26 destinos a 1440×900 (medidor: cursor de puntero sin control enfocable ni ancestro enfocable; detecta un caso sembrado). Barras del cronograma alcanzables con Tab (11 de 11). Hallazgo lateral: la barra de herramientas del cronograma heredaba la mano de arrastrar de `.gantt-barra` (mismo nombre que las barras de actividad): cursor normal (piezas con mano fuera de lo arrastrable 25 → 0 en los 26 destinos). Build PASS, lib 501, tokens 408, visual-kit 38 |
| 2026-09-26 | U31 · Íconos sin pista | 2f22408 | Botones solo ícono sin texto, `title` ni tooltip: 0 en las 26 páginas a 1440×900 (el medidor marca un botón sembrado). En el riel, «Más opciones» (tres puntos) no tenía pista: tooltip de Astryx con el mismo nombre (como su MoreMenu); el menú sigue abriendo y cerrando. Build PASS, visual-kit 38, qa:jerga limpio |
| 2026-09-26 | U32 · Esc y foco | 8451a2b | Sin cambios de código. Inventario de disparadores en los 26 destinos: 8 tipos que abren algo (los de contraer/expandir no cuentan). Cada uno abierto y cerrado con la tecla Esc real: los 8 cierran, el foco vuelve a su botón y nada cambia (Aplicar deja el proyecto en «Iniciado»; Confirmar realizado deja la actividad pendiente). Falso hallazgo descartado: con el panel oculto, la devolución del foco de `AppDialogHeader` (en un requestAnimationFrame) llega tarde; medida otra vez tras un cuadro, vuelve bien |
| 2026-09-26 | U33 · Esc con lo escrito | c4485aa | Sin cambios de código. 7 diálogos de formulario: «prueba» en el primer campo (setter nativo + evento input; el tecleo del tool no llega con el panel oculto) y Esc real. 6 se cierran y pierden lo escrito sin aviso; al reabrir Nuevo proyecto, el campo está vacío. Registrar entrada retiene el primer Esc dentro del editor (EditorRico.jsx ~486, decisión previa para no perder actas). Nada se guardó. Pregunta al dueño en «Decisiones abiertas» |
| 2026-09-26 | U34 · Campos sin rótulo | 2eea1d4 | Nuevo riesgo: el título «Nuevo riesgo» pasa a ser el rótulo del campo (label for) y la mitigación lleva rótulo visible «Mitigación», como Probabilidad, Impacto y Responsable (campos sin rótulo 2 → 0). De paso, los valores de esas listas dejaban de verse en negrita heredada del rótulo (750 → 400). Casos aceptados documentados arriba; falso positivo del medidor: el rótulo flotante de Astryx («Buscar icono») existe y se ve. Build PASS, lib 501, tokens 408, visual-kit 38, qa:jerga limpio |
| 2026-09-26 | U35 · Deshabilitados mudos | 79f48e4 | Sin cambios de código. Botones apagados sin title, descripción ni ayuda: 0 en los 26 destinos y en los 7 diálogos (el medidor marca un botón sembrado). Único apagado sin title: el paso actual del entregable, que se nombra «estado actual de…» y lleva aria-current=step |
| 2026-09-26 | U36 · Radios sueltos | 0c893ab | Piezas de 24 px o más: 0 radios fuera de la escalera en los 26 destinos (los % son los chips de proyecto). Piezas chicas: las muestras de la leyenda del mapa de carga usaban `var(--space-1)` como radio (4 px) → `--radius-compact` (6 px, en proporción con la celda de 22 px y radio 10). Las muestras de 8 px de los gráficos quedan con su radio (con 6 px serían casi círculos). Build PASS, tokens 408, visual-kit 38 |
| 2026-09-26 | U37 · Letra suelta | b79e831 | Sin cambios de código. Tamaño de letra computado de cada texto visible en los 26 destinos, también dentro de los gráficos: todos en la escala (28 · 22 · 21 · 17 · 15 · 13 · 12 · 11 · 9,5). El medidor marca un texto sembrado de 14 px |
| 2026-09-26 | U38 · Íconos sueltos | ee8da78 | Matriz de Funciones por proyecto: ícono de la celda y la leyenda histórica de 10 px → `--icon-micro` (12 px); «Hist.» (abreviatura) → «Histórico». De paso: a 900 px la leyenda medía 1025 px en un panel de 760 que la recortaba (Histórico y la ayuda quedaban ocultos); ahora baja de línea (3 líneas a 900, 1 a 1440). 26 destinos sin otros íconos fuera de escala. Build PASS, tokens 408, visual-kit 38, qa:jerga limpio |
| 2026-09-26 | U39 · Recortado por padre | e619ca2 | Medidor nuevo (hoja de texto sin elipsis que sale de su primer ancestro que recorta; ignora rótulos ocultos de 1–2 px). A 900×560: Línea de tiempo pasa el responsable a «Opciones › Filtrar» y junta la barra (Opciones con 29 px de aire); Estado y alertas lleva el enfoque a «Más filtros» bajo 1000 px de barra; Calendario y Cruces apilados se desplazan (resumen 32 → 278 px); leyenda de Bitácora en una columna en raíl angosto; panel vacío de oportunidades se desplaza (688 px en 355). 0 en los 26 a 900, 1180 y 1440; 7 cifras de las páginas tocadas en 0 a 1180 y 1440 (salvo anillos del radar, falso positivo de cajas: son círculos de una ilustración). Build PASS, lib 501, tokens 408, visual-kit 38, qa:jerga limpio, qa:choques 1 (el aceptado), qa:dialogos correcto |
| 2026-09-26 | U40 · Toque chico | 8ea93de | Controles < 24 px sin 24 px de aire alrededor: 0 en los 26 destinos salvo los eventos del mes (Calendario), aceptados por vía equivalente (el día muestra sus eventos en el resumen). Funciones del proyecto: la lista «Asignar persona…» medía 13 px dentro de su caja punteada de 28 y el resto de la caja (incluido el ícono) no abría nada; ahora la cubre entera (26 px) y el menú propio abre desde el ícono. Build PASS, tokens 408, visual-kit 38 |
| 2026-09-26 | U41 · Estados de espera | 4f4a9b1 | Hook compartido `useAccionEnCurso` (ui.jsx): una acción lenta a la vez, freno por ref antes del próximo render y reinicio en finally. Línea de tiempo: Exportar PDF y Publicar cronograma se bloquean y dicen «Exportando…» / «Publicando…» (aria-busy). Calendario: dossier y .ics bloqueados mientras corren, con motivo. Riel: exportar, importar e informe PDF ignoran el segundo clic. Importar cronograma: soltar otro archivo mientras interpreta no arranca otra lectura. Prueba sin escribir archivos: exportación simulada de 1,5 s, tres clics → 1 llamada, botón bloqueado con «Exportando…» y luego libre. Build PASS, lib 501, electron 20, tokens 408, visual-kit 38, qa:jerga limpio |
| 2026-09-26 | U42 · Errores sin paso | 9bd1ea0 | `lib/mensaje-error.js` (+3 pruebas): el aviso general muestra en negrita qué pasó, luego qué hacer y el detalle técnico aparte; un texto suelto conserva el aviso de siempre. 17 mensajes con paso concreto: guardar (siguen en pantalla, el próximo cambio reintenta, exportar para no perderlos), exportar/importar (tus datos no cambiaron; elegir el archivo de Exportar datos), historial, restaurar, recordatorios, PDF y .ics (cerrar el archivo abierto u otra carpeta), web (revisar conexión). Importador de cronograma: 3 mensajes con paso. Probado con una exportación simulada que falla (sin escribir archivos). Queda aparte (tarea propuesta): si la carga falla del todo, la app muestra datos de ejemplo y el guardado automático podría escribirlos sobre el archivo dañado. Build PASS, lib 504, electron 20, tokens 408, visual-kit 38, qa:jerga limpio |
| 2026-09-26 | U43 · Vacíos sin salida | 797e928 | «Quitar filtros» en los vacíos por filtro de Estado y alertas (prioridad, fuente, búsqueda, proyecto y enfoque), Indicadores (grupo, búsqueda, solo con datos), Bitácora (tipo y proyecto) y Calendario día/agenda (búsqueda, proyecto, persona, tipo). Sin filtros, el vacío ya no dice «con estos filtros» (alertas, Bitácora). `useEnfoqueEnUrl` suma `limpiar()`: dos cambios seguidos a la URL se pisaban y el enfoque «yo» quedaba puesto. Probado en las 4 pantallas: vacío con botón → lista de vuelta. Build PASS, lib 504, tokens 408, visual-kit 38, qa:jerga limpio |
| 2026-09-26 | U44 · Seleccionar no edita | 6418e99 | Sin cambios de código. Campos editables nuevos tras hacer clic en el primer elemento seleccionable: 0 en 7 destinos. Comprobado que el clic sí abre algo: la barra del cronograma abre un panel de solo lectura (`read-inspector`) y editar pide «Editar programación». Controles y riesgos edita en línea con campos siempre visibles (diseño existente, no es selección) |
| 2026-09-26 | U45 · Atajos | 0030c2b | Sin cambios de código. Los 17 atajos de la hoja probados con tecla real: todos hacen lo anunciado. Movimientos de prueba deshechos (fase con ⌘Z; barra con «Deshacer», un día y una semana); entrada de Bitácora cerrada sin guardar (4 → 4). Nota del medidor: la tecla «?» debe enviarse como «?», no como Mayús+/ |
| 2026-09-26 | U46 · Mismo gesto, distinto nombre | 8474ec6 | Sin cambios de código. Salir sin guardar se llama «Cancelar» en los 27 formularios y en ConfirmActionDialog; «Cerrar» solo en el Historial (consulta, sin formulario). Insumos y Entregables tienen «Descartar» en el ✕ del encabezado y «Cancelar» dentro del formulario para la misma acción: ambos textos están fijados como contrato en check-visual-kit (líneas ~711, ~760, ~1024), así que se deja como decisión existente |
| 2026-09-26 | U47 · Pasada de control | 8c644ed | 26 destinos × 3 tamaños con las 7 cifras y el medidor de recortes. A 900×560: Controles y riesgos apilado con mínimos de fila y desplazamiento (cuerpos 34 → 130–178 px); Bitácora: la leyenda angosta pasa de una columna (U39, hacía crecer la banda a 243 px) a ítems repartidos en líneas, y la lista conserva 192 px con la grilla desplazable; Indicadores: la matriz conserva 240 px bajo la banda (cuerpo 35 → 148 px, la nota del pie ya no se recorta). Sin desplazamiento de más a 1180 y 1440. Queda solo la excepción conocida del tooltip de Insumos. Build PASS, tokens 408, visual-kit 38 |
| 2026-09-26 | U48 · Primer uso vacío | c10f244 | Sin cambios de código. En el navegador de pruebas, sin datos (copia de ejemplo respaldada y restaurada): 18 destinos + 2 enlaces a un proyecto inexistente sin errores (registro propio de error, promesas y console.error), sin «NaN/undefined/null/Invalid Date», y cada vacío con guía o acción («Registra tu primer proyecto», «Agregar integrante», «Nuevo evento»…). Los `aviso is not defined` de la consola eran restos de la edición de U42 (no se repiten) |
| 2026-09-26 | U49 · Formatos | d52eb33 | Sin cambios de código. En los 26 destinos (?demo): 0 fechas crudas, 0 meses o días en inglés, 0 decimales con punto, 0 fechas con barras; lo mismo en title y aria-label. Medidor probado con «2026-09-21», «Sep» y «3.5 h» sembrados. Los campos de fecha del sistema quedan fuera (decisión abierta) |
| 2026-09-26 | U50 · Abreviaturas | 1691cae | «vs.» → «frente a» (indicadores 14 y 25, informe de cartera); «pts» → «puntos» en el informe PDF (prueba ajustada). Cierre usaba Intl y mostraba «30 set.»: ahora fmtCorto («30 set»). Nuevo `fmtFechaHora` en domain.js (+2 pruebas): Controles, Historial de actividad y el historial de entregables dicen «26 set, 02:30 p. m.» / «26 set 2026, …» en vez de tres variantes de Intl. Respaldos conserva su formato con día de la semana y zona de Lima. Build PASS, lib 511, tokens 408, visual-kit 38, qa:jerga limpio |
| 2026-09-26 | U51 · Revisión a ojo | eead28f | Sin cambios de código. Con el panel oculto la captura fuerza el repintado pero puede salir a medio pintar (animación de entrada o transición del riel): esperar 2–3 s y verificar el h1 antes de mirar. Indicadores en claro y Vista general, Línea de tiempo, Ficha, Carga actual, Calendario y Bitácora en oscuro: legibles, sin rellenos ni bordes perdidos; las barras pendientes del cronograma conservan el contraste de U29. Visto de paso: a 1343 px las listas del Calendario se cortan («Todo el …») → U52 |
| 2026-09-26 | U52 · Listas cortadas | cc20f53 | Las listas de las barras miden lo que dice su opción elegida (`field-sizing: content`, Chromium 130): «Agenda» dejaba de ocupar el ancho de su opción más larga y «Todos los proyectos» del Calendario entra entera a 1343. Línea de tiempo de cartera: en barra ≤ 1080 el responsable pasa a «Opciones › Filtrar» y la lista de proyecto recupera su ancho (U39 las angostaba y cortaba el texto a 1180). 26 destinos a 1440, 1343 y 1180: 0 listas cortadas y 0 barras desbordadas. Build PASS, tokens 408, visual-kit 38, qa:choques 1 (aceptado) |
| 2026-09-26 | U53 · Pistas duplicadas | (commit de cierre) | Páginas: 0 elementos con title + tooltip de Astryx (15 botones con tooltip en Línea de tiempo, ninguno con title). Riel: los módulos inactivos ya no llevan `title` (la vista previa muestra nombre y secciones); el activo conserva «… · ocultar/mostrar secciones». Nombre accesible intacto. La vista previa no se pudo volver a abrir con el panel oculto (el mouse simulado no la dispara); el cambio no toca su lógica. Build PASS, visual-kit 38 |

## Cierre (2026-09-26)

Loop cerrado a pedido del dueño tras 54 unidades (U0–U53), todas en «hecho»
salvo U33, que espera decisión. Estado al cerrar:

- **Mediciones:** 7 cifras del runner + recortes por contenedor en 0 en los
  26 destinos a 1440×900, 1180×720 y 900×560 (U47), salvo excepciones
  conocidas: campos de fecha del sistema (decisión abierta), tooltip de
  Astryx del próximo entregable (Insumos) y anillos del radar (falso
  positivo). qa:choques 1 aceptado (margen de 9 px en Estado y alertas, sin
  texto cortado); qa:dialogos y qa:estetica claro/oscuro en orden.
- **Gates al cerrar:** build PASS · lib 511 · electron 20 · tokens 408 ·
  visual-kit 38 preexistentes · qa:jerga limpio.
- **Fuera del loop, cerrado junto:** la app ya no guarda sobre el archivo
  dañado si la carga falla (`lib/carga-datos.js`, +5 pruebas).
- **Decisiones que siguen abiertas (del dueño):** Esc con lo escrito (U33) y
  selector de fecha propio. Si se retoma el trabajo, empezar por ellas.
- **Herramientas para retomar:** runner en el scratchpad de la sesión (no
  versionado); las medidas están descritas en «Medición» y en el Registro.
