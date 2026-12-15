# Loop de funcionalidad y estética: flujos reales completos

**Loop reabierto el 2026-09-27 (~20:00) a pedido del dueño** («sigue con el loop
indefinido»), en una sesión en la nube (Linux). Se había cerrado a las ~14:55;
ver «Cierre» al final. Al reabrir, el dueño cambió F5: «las reuniones ya no las
transcribo, ahora lo que voy a buscar es poder tipearlas en la app mientras
suceden y usando los códigos rápidos como $, # o / o @ … tener un editor tipo
Word no nos ayuda mucho en ese sentido porque es muy flimsy». Eligió el **modo
captura** (sin barra de formato; cada línea es un tema; Enter abre línea
limpia; `/` da el tipo; `@ $ #` se vuelven ficha al teclear espacio si hay una
sola coincidencia).

Estado vivo del loop indefinido declarado el 2026-09-27 a pedido del dueño
(`/preparar-loop-indefinido de funcionalidad y estética`). Vara elegida por él:
**flujos reales completos** — recorrer tareas de punta a punta en `?demo`
(crear proyecto, planificar macros y micros, registrar reunión y lo acordado,
reprogramar, cerrar…) y tratar cada fricción, error o detalle visual del camino
como un hallazgo. **Una unidad pasa cuando su flujo se completa sin hallazgos
abiertos y sin que suba ningún chequeo.** Cadencia del reloj: cada minuto (60 s).

Sucede a `loop-estetica.md` (pulido destino por destino, cerrado el 26 set):
aquél medía pantallas quietas; éste mide tareas en movimiento.

## Reglas de cada vuelta

1. **Leer** el encargo, este archivo y `git status --short`; preservar cambios
   ajenos.
2. **Elegir** la primera unidad `pendiente` del tablero. Si depende de una
   decisión del dueño, pasarla a «Decisiones abiertas» y seguir.
3. **Acotar** con `scope-lock` breve: el flujo, sus pasos y qué cuenta como
   hallazgo.
4. **Recorrer el flujo antes de tocar nada** en `http://localhost:5199/?demo`,
   panel visible, 1440×900, con el puntero y el teclado reales (no solo eventos
   simulados). Anotar por paso: clics, errores de consola, y los hallazgos por
   categoría (ver «Medición»). La cifra de la unidad es el total de hallazgos.
5. **Corregir** lo mínimo con tokens y componentes existentes (SelectorFecha,
   SelectorEsfuerzo, OpcionTarjeta, MenuDeSeleccion, recetas `--contenedor-*`).
   Una receta compartida antes que un arreglo local.
6. **Mutante** si el arreglo trae regla de gate: revertir y ver el gate en rojo.
7. **Gates** (ver «Línea de base»): ninguna cifra puede empeorar.
8. **Recorrer de nuevo** en 1440×900 y 1180×720: hallazgos en 0 (o la excepción
   justificada en la fila).
9. **Commit** atómico en español, sin push. El hash se anota en el «Registro»
   dentro del commit de la unidad siguiente.

Parar solo si el dueño lo pide, si un gate falla por algo que exige una
decisión suya, o si el tablero queda vacío y un recorrido completo no encuentra
nada pendiente.

## Límites que vienen del producto

- Macros y micros como vocabulario del cronograma; leer ≠ editar.
- Sin segunda navegación: el riel en C es la única (D23; clic en módulo muestra
  sus secciones, clic en sección navega; franja de título arriba).
- Datos Pulso, trazabilidad, responsables históricos y bitácora intactos.
- **Nunca datos reales** (`~/Library/Application Support/ArtTracker/`); solo
  `?demo`. Acciones destructivas: se cancelan antes de confirmar.
- `marca/identity.json` solo con decisión del dueño.
- Preferencias del dueño que valen en cada hallazgo: sin «·» ni «—» como
  separadores; nada cortado con «…» ni desbordado; textos de menú como
  instrucción corta; información en fichas, no en frases con comas; sin hover
  que muestre tarjetas; nada se aplica sin confirmar en los selectores; radios
  concéntricos; lenguaje llano (`qa:jerga`).

## Medición

Por flujo, en cada paso:

| Categoría | Qué cuenta |
|---|---|
| Error | Excepción en consola, acción que no hace lo que dice, dato que no se guarda o se guarda mal |
| Callejón | Paso sin salida visible, botón deshabilitado sin motivo, falta un camino obvio |
| Fricción | Clics o pasos de más frente a lo razonable; confirmación que sobra o que falta |
| Texto | Jerga, abreviatura ambigua, «·»/«—» como separador, mensaje que no dice qué hacer |
| Visual | Texto cortado o desbordado, radios que no cierran, alineación rota, estado vacío pobre, choque en tema oscuro |

La cifra de la unidad es la suma. Se anota también el total de clics del
recorrido feliz.

## Línea de base (2026-09-27, tras 994fa25)

- `cd app && npm run build` → PASS · bundle productivo sin Kit visual.
- `node --test app/src/lib/*.test.js` → **529** pasan, 0 fallan.
- `node --test app/electron/*.test.cjs` → **20** pasan.
- `npm run check:visual-kit` → **36** fallas preexistentes (no puede subir).
- `npm run check:tokens` → 418 usados, todos definidos.
- `qa:jerga` sin términos vetados · `qa:dialogos` 0 fallos · `qa:estetica`
  reglas exigidas en orden · `qa:choques` **1** hallazgo aceptado
  (estado-alertas, 9 px) · `qa:truncados` 25 en 15 rutas, 0 sin forma de
  leerlos.

## Tablero

| # | Flujo | Prioridad | Medida antes | Estado |
|---|---|---|---|---|
| F1 | Crear un proyecto nuevo: Nuevo proyecto → ficha → fecha final → fases | P1 | 9 hallazgos, ~11 clics | hecha (ver Registro) |
| F2 | Planificar una macro con micros: Plan de trabajo → + Macro (fechas, esfuerzo, responsables) → + Micro → dependencia | P1 | 6 hallazgos, ~9 clics | hecha (ver Registro); la dependencia pasa a F3 |
| F3 | Reprogramar: editar en fila, mover en el cronograma, ventana de fechas visible | P1 | 8 hallazgos | hecha (ver Registro) |
| F4 | Reunión de estatus completa: notas con / @ $ # → Revisar lo acordado → registrar → ver lo creado en el plan y en Equipo | P1 | 5 hallazgos | hecha (ver Registro) |
| F5 | Tomar notas en vivo en la reunión de estatus con `/ @ $ #` (modo captura) → Revisar lo acordado | P1 | 11 hallazgos | hecha (ver Registro) |
| F5b | Reunión particular tipeada en vivo con el mismo modo captura (antes partía de pegar una transcripción) | P1 | 8 hallazgos | hecha (ver Registro) |
| F5c | Secciones en la nota en vivo: «/decisiones» junta varias decisiones sin repetir la etiqueta | P1 | pedido del dueño | hecha (ver Registro) |
| F6 | Bitácora: registrar entrada con @persona y fecha, seguimiento, marcar compromiso cumplido | P1 | 5 hallazgos | hecha (ver Registro) |
| F7 | Calendario: nuevo evento, repetición, reprogramar, revisar cruces | P2 | 11 hallazgos | hecha (ver Registro) |
| F8 | Equipo: agregar integrante, asignar funciones, disponibilidad, leer la carga | P2 | 10 hallazgos | hecha (ver Registro) |
| F9 | Insumos y entregables: registrar envío, confirmar entregable, fechas | P2 | 8 hallazgos | hecha (ver Registro) |
| F10 | Controles y riesgos: registrar riesgo y control con fecha límite | P2 | 6 hallazgos | hecha (ver Registro) |
| F11 | Presupuesto y oportunidad: nueva oportunidad → propuesta → proyecto | P3 | 9 hallazgos | hecha (ver Registro) |
| F12 | Etapa del estudio: avanzar y regresar etapa | P2 | 9 hallazgos | hecha (ver Registro) |
| F13 | Cierre del proyecto y actas de cierre del año | P3 | 7 hallazgos | hecha (ver Registro) |
| F14 | Panorama: de una alerta en Estado y alertas a resolverla | P2 | 5 hallazgos | hecha (ver Registro) |
| F15 | Búsqueda ⌘K y atajos: encontrar un proyecto, una persona y una sección | P3 | 6 hallazgos | hecha (ver Registro) |
| F16 | Tema oscuro sobre F1, F2, F4 y F6 | P3 | 7 hallazgos | hecha (ver Registro); 1 pasa a Decisiones abiertas |
| F17 | Separadores «·» y «→» que quedan en Proyectos: dependencias y hitos dichos, presupuesto, pausa y solo lectura, tooltips del cronograma, historial de actividad | P2 | ~20 textos (recuento en F16; al medir, 58) | hecha (ver Registro) |
| F18 | Diálogos de macro y micro: rótulos Inicio/Fin y Fecha/Duración a distinta altura cuando la ayuda ocupa dos líneas | P3 | visto en F16 | hecha (ver Registro) |
| F19 | Pedido del dueño: lo que es sí o no se elige con interruptor, no con casilla | P1 | 5 casillas de sí o no | hecha (ver Registro) |
| F20 | Pedido del dueño: no preguntar «Quién registra» (la app la usa una sola persona) | P1 | 3 diálogos | hecha (ver Registro) |

**Parada acordada (2026-09-27):** el dueño pidió detener el reloj cuando se
terminen las F del tablero. Cumplida: F17 y F18 cerradas; reloj detenido.

## Decisiones abiertas

> 15 dic 2026: las preguntas de este documento que pasaron a la lista única (L1 a L17, P1 a P6) se decidieron; ver «Decididas» en `docs/producto/decisiones.md`.

- **Micro sugerida en fecha pasada** (F5): si la nota cita una macro que ya
  terminó (`#Trabajo de campo`, vencida en agosto), «Revisar lo acordado»
  propone la micro en el último día de la macro (5 ago, con hoy 27 set).
  ¿Proponerla hoy y avisar que alarga la macro, o mantenerla dentro de la macro?
  `fechaParaNuevaMicro` en `app/src/lib/sugerencias-plan.js`.

- ~~¿Bitácora también en modo captura?~~ Resuelta (2026-09-28): no; la
  Bitácora es libre («a veces un problema, a veces algo positivo»). Lo que
  faltaba era una sección de lecciones aprendidas por etapa del proceso: hecha.

- ~~Aviso que tapa acciones~~ Resuelta (2026-09-28): «como las apps
  profesionales, avisos que se difuminan con los segundos». Hecho: 6 s, se
  apagan pasada la mitad, el mouse los detiene; abajo a la izquierda.

- ~~¿Interruptores en el cronograma?~~ Resuelta (2026-09-28): sí, y «todos los
  botones y selectores del cronograma más realistas y con mejor estructura».
  Hecho: barra rediseñada.

- **Observación y Decisión casi del mismo color en oscuro** (F16): en la
  Bitácora (leyenda, barras del pulso y borde de cada entrada) Observación usa
  `--primary` (#5EEAD4) y Decisión `--signal` (#67E8F9); en oscuro solo las
  separan 15° de tono. En claro sí se distinguen (#134E4A y #0E7490). `signal`
  es de la paleta fija de la identidad (`marca/identity.json`): ¿otro color
  para Decisión en oscuro, o dejarlo y confiar en la etiqueta?

## Línea de base en la nube (2026-09-27, Linux, tras ba436f4)

Mismo código, otras cifras por el entorno: lib **532 + 1 falla** (falta
`referencias/Drive_Proyectos_2026/…xlsx`, no versionado), electron **19 + 1
omitida** (solo macOS), `qa:choques` **11** (fuentes de Linux; en el Mac, 1); tras F7, **5**.
Visual-kit 36, tokens 417, jerga, diálogos y estética igual que en el Mac.
Chromium de Playwright: `ARTTRACKER_QA_CHROME=/opt/pw-browsers/chromium-1194/chrome-linux/chrome`.

## Registro

| Fecha | Unidad | Commit | Evidencia |
|---|---|---|---|
| 2026-09-27 | Apertura | 1eb5049 | Vara «flujos reales completos», cadencia 60 s; línea de base medida tras 994fa25 |
| 2026-09-27 | F1 | d177f3d | 9 → 0 hallazgos. Texto: «·» en el chip de fecha final, el subtítulo de fase y macro, la fase vacía y «Vencida»; placeholder de macro con «—»; íconos anunciados en inglés («ClipboardList» → «Encuesta») y mensaje sin resultados con «—» y «lucide». Visual: errores de nombre y código visibles al abrir el diálogo (ahora tras escribir). Fricción: atajos repetidos un domingo («Mañana» = «Lunes que viene») y «En dos semanas» en fin de semana; fase nueva de un día hoy (ahora del próximo hábil a la fecha final); la ficha no decía el siguiente paso (aviso «Definir fases»); calendarios de fase, macro y micro sin la fecha final del proyecto. Bug propio hallado al volver a recorrer: el aviso llevaba al plan de otro proyecto (id reescrito por la segunda pasada del modo estricto); corregido. Recorrido otra vez a 1440×900 por DOM: 0 hallazgos. Pendiente: QA visual a ojo y 1180×720 (panel del navegador oculto en esta vuelta). Gates: lib 532, electron 20, visual-kit 36, tokens 417, dialogos 0, choques 1, estética ok, jerga ok. |
| 2026-09-27 | F2 | c9a1452 | 6 → 0 hallazgos. Fricción: los calendarios de macro y micro no mostraban ni respetaban su fase o macro (ahora con banda, micros existentes, «Último día» y límite; `intersectarLimites` combina el contexto con el mín/máx del «Fin»). Visual: la fase se veía dos veces en la macro y la macro dos veces en la micro (queda el selector y la ayuda con su rango). Texto: la nota de dependencias repetida en subtítulo y pie; la explicación larga del esfuerzo (la regleta ya dice el factor); rangos con «→» en ayudas y avisos (ahora «del … al …»); «·» en «Macro · N micros», «Macro · sin fase», los rótulos del detalle, «Realizado · Pulso/Cliente», el título de la ventana del cronograma, el subtítulo del control de realizado y el tipo de actividad en Calendario. Recorrido otra vez por DOM a 1440×900: 0 hallazgos. Sin QA a ojo ni 1180×720 (panel oculto). La dependencia (Depende de) se recorre en F3. Gates: lib 533, electron 20, visual-kit 36, tokens 417, dialogos 0, choques 1, estética ok, jerga ok. Queda un «·» fuera del flujo: `lib/schedule-publish.js` (cronograma publicado), para F3. |
| 2026-09-27 | F3 | 792c809 | 8 → 0 hallazgos. Error: Escape dentro del calendario (o del globo de esfuerzo) cancelaba toda la edición en fila; ahora el globo detiene el Escape y la fila ignora lo tecleado dentro de él (probado también en un diálogo y en el calendario anidado de la ventana del cronograma: cierra solo el calendario). Fricción: la edición en fila no mostraba ni respetaba la fase/macro (ahora con contexto y fecha final). Texto: «—» en la ventana visible («6 jul al 31 dic») y en las fechas del detalle; «·» en subtítulos «Proyecto · CÓDIGO» (ahora «Proyecto (CÓDIGO)»), títulos «Editar fechas · X», resumen de proyecto y fase, filas de entregables, avisos de línea base, dependencias y ayuda de teclado; tooltips y etiquetas accesibles con punto seguido; cronograma publicado sin «·» ni «→» (piezas con espacio, «del … al …», «1 micro» en singular) y sin «…» en sus rótulos. Texto visible del cronograma: 0 separadores. «Depende de» revisado en «Editar programación»: funciona. Sin QA a ojo ni 1180×720 (panel oculto). Gates: lib 533, electron 20, visual-kit 36, tokens 417, dialogos 0, choques 1, estética ok, jerga ok. |
| 2026-09-27 | Reapertura | ba436f4 | Hash de F4 anotado en el cierre. Reabierto en la nube; F5 cambiada por el dueño a notas en vivo (modo captura). |
| 2026-09-27 | F4 | 2d1ff0b | 5 → 0 hallazgos. Recorrido: marcar SAT, nota con tokens, Revisar lo acordado (2 tarjetas sin separadores, persona con etiqueta oculta), registrar («1 actividad nueva en el plan»), Reuniones, Equipo y Bitácora. Texto: «·» en las fechas clave de la nota («18 ago · venció hace 40 días»), en los temas sugeridos (vienen de los títulos de alertas: los 14 títulos de `attention.js` pasan a «Tipo: nombre», lo que también arregla Estado y alertas), en el nombre de la reunión particular («Reunión particular: X»), en el origen de las decisiones («Reunión de estatus del 28 set») y en la cabecera del pulso de Bitácora. Bug propio (también de F3): las piezas separadas por margen quedaban pegadas para el lector de pantalla («18 agovenció»); ahora llevan un espacio real. Pendiente para F8: textos de asignación de funciones en `mutators.js` (~300, ~345) y los «detalle» de `attention.js` para F14. Sin QA a ojo (panel oculto). Gates: lib 533, electron 20, visual-kit 36, tokens 417, dialogos 0, choques 1, estética ok, jerga ok. |

## Cierre (2026-09-27)

Hechas F1 a F4 (28 hallazgos → 0; commits d177f3d, c9a1452, 792c809, 2d1ff0b).
Pendientes, en orden: F5 a F16 del tablero. Deudas anotadas para retomar:
- QA a ojo y 1180×720 de F1–F4 (el panel del navegador estuvo oculto toda la
  sesión; todo se midió por DOM).
- «·» en textos de asignación de funciones (`mutators.js` ~300 y ~345, F8) y en
  los «detalle» de alertas con «+N d» (`attention.js`, F14); otros tooltips con
  «·» fuera de los flujos recorridos.
- Línea de base al cierre: lib 533, electron 20, visual-kit 36, tokens 417,
  dialogos 0, choques 1 aceptado, estética ok, jerga ok.
| 2026-09-27 | F5 | 06d3285 | 11 → 0 hallazgos, recorrido tipeado con teclado real a 3–8 ms por tecla. Error: «@Diana revisa» de corrido no dejaba la persona (texto suelto, compromiso sin dueño); «@Kamila⏎» al final ponía la ficha sin bajar de línea; tras un Pendiente, Enter creaba otra casilla y «# » o «- » quedaban literales dentro; una viñeta vacía se guardaba como «-» suelto. Fricción: barra de formato tipo Word; plantilla Estado/Acuerdos/casilla de ejemplo que obligaba a navegar antes de escribir. Visual: «# tema» como título gigante; la nota sin viñetas ni estilos al entrar directo a Reuniones (`.bitacora-contenido` vivía en bitacora.css, que es perezosa; ahora `app/nota-contenido.css`, siempre cargada, y `list-style` repuesto); anillo de foco recortado en las esquinas (el `:focus-visible !important` de Astryx está en capa y ganaba); puntos de micros tapando el nombre de la macro en «Revisar lo acordado». Texto: «·» en el resumen de compromisos sueltos (ahora fichas) y en el detalle de fechas del menú; fechas con año del año en curso («2 oct 2026» → «2 oct»). Nuevo: `EditorRico captura`; `lib/piezas-de-corrido.js` (ficha al espacio solo con coincidencia entera y única; absorbe el resto del nombre si se sigue tecleando); `fechaCompleta` en `fechas-naturales.js`. Mutantes: unicidad de `piezaPorNombre` y viñeta vacía, en rojo. 1440×900 y 1180×720 por captura. Gates: lib 539 (+7) con la falla de entorno, electron 19, visual-kit 36, tokens 417, dialogos 0, choques 11 (base de la nube), estética ok, jerga ok. Pendiente: F5b y la decisión de la micro en fecha pasada. |
| 2026-09-27 | F5b | 8038d03 | 8 → 0 hallazgos. Antes: la nota era un área de texto simple y `/ @ $ #` no hacían nada al tipear (Error); lo escrito no era la nota: había que pulsar «Buscar datos clave» y aceptar línea por línea (Fricción, Callejón: Registrar deshabilitado); esa búsqueda perdió la decisión y leyó el pendiente como «Hito» (Error); «·» en la leyenda de proyectos, en «N líneas propuestas · N añadidas» y en los motivos (Texto); subtítulo y rótulos centrados en transcribir (Texto); nombre del proyecto marcado cortado con «…» (Visual). Ahora: una nota en vivo por proyecto marcado (`EditorRico captura`, con su largo), la transcripción plegada en «¿Tienes una transcripción?»; «Añadir» suma la línea a la nota de su proyecto y «Quitar» la saca; la nota guardada lleva el título como encabezado y la transcripción, si la hubo, como fuente. Recorrido completo en `?demo` (tipeo, transcripción, añadir, quitar, registrar, leer en Reuniones) a 1440×900 y 1180×720. Gates: lib 539 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 11 (base de la nube), estética ok, jerga ok. |
| 2026-09-27 | F5c | b4557d9 | Pedido del dueño: «¿por qué me fuerzas a poner estado o decisión?»; «una plantilla debe ser funcional y debe servir para tomar varias decisiones, no obligarte a un formato». Eligió «/ abre una sección». Ahora, en modo captura, «/» ofrece primero Estado, Decisiones, Acuerdos y Pendientes: escribe `### Decisiones` y una lista; Enter agrega otro ítem, Enter en un ítem vacío cierra la sección; escribir sin «/» es nota libre. Dentro de Pendientes, Enter sí sigue en casillas. `expandirSecciones` (bitacora-format.js) traduce cada ítem a su línea tipada para quien lee línea por línea: el registro de decisiones y «Revisar lo acordado» (las decisiones no se vuelven tareas; los pendientes sí). Bitácora conserva el menú de tipos de línea. Recorrido: nota libre, /deci con 2 decisiones, libre, /pend con 2 pendientes, registrar y verlas en el Registro de decisiones. Mutante: sin expandir, 2 pruebas en rojo. Gates: lib 542 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 11, estética ok, jerga ok. |
| 2026-09-27 | F6 | 59c3571 | 5 → 0 hallazgos (queda una decisión abierta). Recorrido: Registrar entrada tipeando «/pend» + «@Kamila envía la base corregida $viernes», registrar, Seguimiento, marcar cumplido; y marcar desde la tarjeta en Entradas. Callejón: el compromiso escrito no aparecía en Seguimiento (solo sigue entradas enteras) y en la tarjeta de Bitácora la casilla no se podía marcar (solo desde Reuniones o Calendario). Ahora Seguimiento abre con «Compromisos» (abiertos de las entradas del enfoque, vencidos primero, casilla para cumplirlos) y la tarjeta marca la casilla con aviso. Visual: la casilla marcable ponía cada palabra en su propia línea fuera de Reuniones (su CSS estaba acotado a `.reuniones-nota`; ahora en nota-contenido.css). Texto: la guía del editor no nombraba `@ $ # /`; «N bloques · N palabras» en la tarjeta larga. 1440×900 y 1180×720. Gates: lib 542 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 11, estética ok, jerga ok. |
| 2026-09-27 | F7 | fccf57e | 11 → 0 hallazgos. Recorrido: Nuevo evento semanal con dos participantes, otro a la misma hora (cruce en el formulario y en el inspector), abrir una fecha de la serie y Editar. Fricción: el evento nuevo proponía el domingo (hoy) y la serie quedaba en domingos (ahora el próximo hábil si no se eligió el día); editar una fecha de la serie cambiaba la serie entera sin decirlo (ahora el subtítulo lo avisa con la fecha de inicio). Visual: la cabecera se partía con un «·» colgando y el aviso abajo (ahora `Cifras`, que además lleva espacio real entre cifras para el lector); en «Próximos eventos» a 1180 px un nombre de dos líneas se montaba sobre la fila siguiente (`grid-auto-rows: max-content`). Texto: «·» y «—» en «Cuándo», «Serie», la lista del día, la agenda, los cruces, el aviso de cruce del formulario (ahora «Kamila ya está en «…»», en lista), el comité (reprogramada, lugar, conduce), la cancelación y los tooltips (una línea por dato); título de semana «21 set al 27 set 2026» y «Agenda desde el …». Nuevo `Piezas` en Calendario.jsx. Gates: lib 542 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, **choques 11 → 5**, estética ok, jerga ok. |
| 2026-09-27 | F8 | f54cd52 | 10 → 0 hallazgos. Recorrido: Agregar integrante, Funciones por proyecto → Asignar funciones → Coordina, Kamila → Revisar y guardar → Confirmar; Disponibilidad; Carga actual. Callejón: la matriz vacía decía dónde se asignan las funciones sin llevar ahí (ahora «Asignar funciones» en cada proyecto). Fricción: la persona nueva entraba «Sin grupo» y quedaba fuera de la carga medida (con un solo grupo, se propone ese). Visual: doble anillo en los campos de texto de Astryx (el `:focus-visible` global dibujaba un rectángulo dentro del borde redondeado; anulado en capa `arttracker` en formularios.css, vale para toda la app); «—» suelto en Funciones del proyecto sin nadie asignado. Texto: «0 sin función» contradecía «nadie tiene función» (ahora «participaron sin función»); la bitácora de asignación decía «Responsabilidades… · asignadas coordina: Kamila» (ahora una lista «- Asignada: Coordina, Kamila»; también la formalización asistida); «·» en la matriz, el subtítulo del diálogo y la Carga actual («Macro del 20 jul al 14 ago 18 días de carga» en piezas; «Pendiente, vencida»). Gates: lib 542 + 1 de entorno (3 pruebas de texto actualizadas), electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5 (subió a 8 con las piezas partidas entre líneas; corregido con `inline-block`), estética ok, jerga ok. |
| 2026-09-27 | F9 | 695c265 | 8 → 0 hallazgos. Recorrido: Registrar primer insumo, marcarlo recibido, cambiar el entregable a Entregado (confirmación) y leer la cabecera. Error: un entregable con 40 días de atraso se rotulaba «Próximo» (fila y cabecera; ahora «Entregable atrasado» y «Próximo» solo si no venció). Callejón: el chip «Pendiente» del insumo era el control para marcarlo recibido sin nada que lo dijera fuera del tooltip (ahora con círculo vacío o marcado). Texto: «·» en la cabecera («18 ago 2026 · 40 días de atraso»), en la fila («Sin actividad · Próximo · …», ahora piezas y «Sin actividad vinculada»), en subtítulos, opciones de vínculo y etiquetas de fecha; «→» en la confirmación y el historial de estados («De en revisión a entregado»); «Modo creación» en los formularios (ahora «Nuevo»). El contrato de check:visual-kit que fijaba «Próximo · …» se actualizó al texto nuevo (mutante: «Próximo» con atraso, 36 → 37). Gates: lib 542 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5, estética ok, jerga ok. |
| 2026-09-27 | F10 | 896bea6 | 6 → 0 hallazgos. Recorrido: Registrar el primer riesgo con fecha de revisión (selector con «Usar esta fecha»), verlo en la matriz y en su tarjeta, y fijar fecha límite de un control. Callejón: las alertas avisan cuando un riesgo pasa su `fechaRevision` (attention.js) pero ningún lugar permitía escribirla; ahora «Próxima revisión» en el formulario y en cada tarjeta. Visual: «Elegir fecha» de la fecha límite del control partido en dos líneas (el `<b>` del disparador fuerza `white-space: normal` y usaba una letra mayor que los selects vecinos; en `.compuerta-campos` va a tamaño caption y en una línea). Texto: «0 de nivel de riesgo · 0 riesgos abiertos» (ahora dos cifras: «N riesgos abiertos», «N puntos de riesgo»); la evidencia esperada de Pulso con «·» (se muestra con comas; el dato Pulso queda intacto); «Probabilidad ↑ · Impacto →» y «Bajo · 4» en la tarjeta. Gates: lib 542 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5, estética ok, jerga ok. |
| 2026-09-27 | F12 | 3faf974 | 9 → 0 hallazgos. Recorrido: Avanzar aquí (dos veces, con Deshacer), Regresar aquí (de Campo a Inicio en un clic, con Deshacer; el historial se conserva, así que no se agregó confirmación). Error: todas las etapas posteriores decían «Siguiente» (ahora solo la inmediata; las demás «Más adelante»); el historial ponía la etapa anterior sobre la actual cuando cambiaban el mismo día (desempate por orden de registro; `historial[0]` también da el tiempo en la etapa). Visual: número duplicado en las etapas pendientes (círculo «5» y «05»); el nombre de la etapa actual cortado («Supervisi…»; la columna del título ya no baja de su palabra más larga y la tarjeta del proyecto cede); un tramo de 0 días en la barra del historial apilaba las letras («S 0 d»; ancho mínimo y el nombre se oculta por consulta de contenedor). Texto: «1 jul → hoy» (ahora «Desde el 1 jul»), «Máximo previsto · …», «Supera lo previsto · …», «Siguiente · recomendada», «· en curso», tooltips con «·»/«→» y «88 d» (ahora «88 días»). Contrato de check:visual-kit actualizado a «Supera lo previsto: más de». Gates: lib 542 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5, estética ok, jerga ok. |
| 2026-09-27 | F14 | c76ad03 | 5 → 0 hallazgos. Recorrido: Estado y alertas, seleccionar «Entregable vencido: Informe de trabajo de campo», abrir su destino (ya llevaba al entregable exacto) y resolverlo allí (flujo de F9). Fricción: el botón decía «Abrir proyecto» aunque lleva al lugar exacto; ahora nombra el destino según `sourceRef.kind` («Abrir el entregable», «Abrir el plan de trabajo», «Asignar funciones»…), también en el tooltip de cada fila. Texto: los «detalle» de `lib/attention.js` repetían el nombre del proyecto que la tarjeta ya muestra y usaban «·» y «+N d» (entregables, línea base, riesgos, bitácora, dependencias, compromisos, oportunidades, agenda, capacidad futura; ahora frases: «40 días de atraso.», «Exposición 12 de 25, sin mitigación registrada.», «Semana del …: 7 de 5 días de carga, 2 días sobre la capacidad. …»); «Compartido · 2» (ahora «2 responsables»); «Nombre · CÓDIGO» (ahora «Nombre (CÓDIGO)»). Dos pruebas de attention y un contrato de check:visual-kit actualizados al texto nuevo. Gates: lib 542 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5, estética ok, jerga ok. |
| 2026-09-27 | F11 | 9eb1d2a | 9 → 0 hallazgos (queda una decisión abierta: el aviso tapa el pie del panel). Recorrido: Nueva oportunidad → registrar → pasar por evaluación, propuesta en preparación, presentada y ganada → Editar la entrega estimada → Convertir en proyecto (abre la ficha nueva). Fricción: avanzar de estado exigía abrir Editar o arrastrar la tarjeta (ahora «Pasar a …» en el detalle, con Deshacer). Callejón: con «Ganada» y sin entrega estimada, «Convertir en proyecto» quedaba deshabilitado con el motivo solo en el tooltip (ahora aviso visible). Texto: el estado «Expediente» (jerga vetada en qa:jerga, que no la veía dentro del select; ahora «Propuesta en preparación», solo la etiqueta: el valor guardado no cambia); «1 oportunidades registradas»; «—» en «Próxima propuesta» y en todos los datos vacíos del detalle (`MetadataList` dice «Sin registrar», atenuado; también en Estado y alertas); segmentos «Externo · sector público» (ahora «Sector público»); «16 oct · estimada» en la ficha del proyecto (ahora «16 oct (estimada)»). Visual: las dos fechas del formulario nuevo quedaban desalineadas (la etiqueta sin ayuda se estiraba; `align-content: start`). Gates: lib 542 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5, estética ok, jerga ok. |
| 2026-09-27 | F13 | 9d430ff | 7 → 0 hallazgos. Recorrido: Cierre vacío (valida bien), completar resultado y aprendizajes, Registrar cierre, confirmar, ver el acta; Actas de cierre del año. Error: el proyecto pasaba a Finalizado con un clic aunque tenía un entregable atrasado y 8 actividades sin terminar (ahora «Finalizar con pendientes» los muestra y pide confirmar; sin pendientes, cierra directo). Visual: doble anillo en las áreas de texto de Astryx (el contenedor no marcaba el foco; ahora borde y anillo redondeados en el contenedor, en formularios.css, capa `arttracker`, para toda la app). Texto: «Formato v1» en el acta (versión interna; ya no se muestra), «Requisitos para cerrar» con el proyecto ya cerrado (ahora «Cierre»), «·» en la cabecera del cierre, el subtítulo de reapertura y la lista de actas del año; «Sin coordinación» (ahora «Sin coordinador»). Gates: lib 542 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5, estética ok, jerga ok. |
| 2026-09-27 | F15 | 5388496 | 6 → 0 hallazgos. Recorrido con Ctrl+K desde Panorama: «encuesta», «SAT», «dig-2026», «clima», «kamila», «diana», «bitacora», «reunion de estatus», «decisiones», «carga», «disponibilidad», y Enter en cada una. Callejón: las personas no se podían buscar («Nada con ese nombre»); ahora grupo «Personas» que lleva a su fila en Carga actual (`?persona=`, con foco). Error: sin tildes no se encontraba («bitacora», «reunion de estatus» → nada; la búsqueda de Astryx compara letra por letra; ahora cada palabra clave va también sin tildes). Fricción: los módulos salían antes que las secciones exactas («decisiones» abría Gestión del área; ahora Destinos primero) y «reunión de estatus» era alias de Decisiones y no de Reuniones (alias agregado a Reuniones). Texto: mensaje vacío con «—», pie «↑↓ navegar · ⏎ abrir · esc cerrar» y rótulos de búsqueda con «·», «—», «→». Gates: lib 542 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5, estética ok, jerga ok. |
| 2026-09-27 | F16 | fd88678 | 7 → 0 hallazgos (1 pasa a Decisiones abiertas). Recorrido en tema oscuro con Playwright (el runner fija `arttracker:tema` con `addInitScript`: un `goto` que solo cambia el hash no recarga y el tema quedaba en claro) y una medición de contraste texto contra fondo efectivo en cada vista: 0 textos bajo 4,5:1 en Nuevo proyecto, Plan de trabajo, Nueva macro, Nueva micro, Reunión de estatus con / @ $ #, Bitácora y Seguimiento. Error: en Seguimiento y en Controles y riesgos las listas desplegables mostraban la flecha repetida en mosaico sobre el texto en oscuro, y sin flecha en claro (un `background:` abreviado del módulo borraba la flecha propia; ahora `background-color`, margen para la flecha y la regla oscura fija repetición, posición y tamaño). Barrido de todas las listas en 15 rutas y ambos temas: 0 sin flecha, 0 en mosaico. Callejón: Nuevo proyecto abría sin color ni icono marcados (primera casilla vacía; el icono por defecto no estaba entre los mostrados); ahora marca el color que se asignará (`colorSugeridoProyecto`) y el icono inicial va primero. Fricción: el anillo del color elegido casi no se veía en oscuro (ahora `--primary`). Texto: el menú # cortaba «Capacitación de encuestad…» (ahora el nombre entero en dos líneas); «Micro · 8 jul · vencido hace 81 días» en la ficha → «Micro del 8 jul, venció hace 81 días»; en el plan «20 jul → 14 ago» → «20 jul a 14 ago», «20 jul · 1 día» → «20 jul, 1 día» y la ayuda «Fase → macro → micro» en frase. Gates: lib 542 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5, estética ok en claro y oscuro, jerga ok. |
| 2026-09-27 | F19 + F20 | 36a0a80 | Pedidos del dueño: «las cosas dicotómicas de sí o no que son checks deberían ser switchers» y «no entiendo por qué pregunta quién registra si quien entra a esta app solo soy yo». F19: inventario de las 16 casillas de la app; 5 eran de sí o no y pasan a interruptor (`Switch` de Astryx): «Mostrar hechas» en Carga actual, «Solo aprobados» en Estado y alertas y Coordinación, y las tres opciones de importar cronograma. Siguen como casilla las que eligen elementos de una lista (personas, proyectos, grupos, filas a importar), las tareas y «Confirmo que revisé…». El interruptor apagado en oscuro se perdía (perilla del color del fondo): ahora perilla en tinta secundaria y riel con borde. Rótulo en texto normal (heredaba versalitas). F20: `autorDeRegistro` (enfoque.js) usa a quien marcó «Soy yo» en Equipo; con eso, «Quién registra» desaparece de la reunión de estatus y la particular, y «Autor» de la entrada de Bitácora (una entrada editada conserva a quien la escribió). Sin perfil elegido, la lista sigue y explica cómo no volver a verla. Prueba nueva con mutante en rojo. De paso, visto en Panorama: los datos de cada proyecto (código, estado, actividades) se encimaban sobre su nombre porque usaban la clase de las barras (`gantt-pieza`, posición absoluta); ahora `gantt-dato`. Gates: lib 543 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5, estética ok en claro y oscuro, jerga ok. |
| 2026-09-27 | F17 | fc003de | 58 → 0 textos con «·», «→» o «—» como separador en Proyectos, cronograma, importar cronograma y Coordinación, más los nombres cortados con «…» en la columna del cronograma. Recorrido: ficha, plan, cronograma del proyecto, Panorama, Coordinación y el historial de una actividad. Ejemplos: «Dicho 30 set · 3 d después del inicio» → «Dicho para el 30 set, 3 días después del inicio»; «S/ 1 200 · plan S/ 3 000» → «S/ 1 200 de S/ 3 000 previstos»; «En pausa · reanudar» → «Reanudar proyecto»; «SAT-2026 · plan de trabajo» → «Plan de trabajo de SAT-2026»; historial «Estado: pendiente → hecha · Responsable: Gonzalo → Kamila» → «Estado: antes pendiente, ahora hecha. Responsable: antes Gonzalo, ahora Kamila»; Coordinación «Qué se viene · de quién» → «Qué se viene y de quién», «—» sin actividades → 0 y «—» sin mediana → «Sin datos». Cronograma: nombres de proyecto, macro y micro pasan a una segunda línea (la fila de proyecto crece) en lugar de «Encuesta de satisfacción ci…». Quedan como están las flechas decorativas ocultas al lector (`aria-hidden`) de Insumos y de la edición en fila, y el «—» de numeración de los grupos sin macro. Gates: lib 543 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5, estética ok en claro y oscuro, jerga ok. |
| 2026-09-27 | F18 | b7ece9d | 2 → 0. Nueva macro: «Inicio» quedaba más abajo que «Fin»; Nueva micro: «Fecha» más abajo que «Duración». `.form-inline` alinea por abajo y la ayuda más larga subía su rótulo; estas filas pasan a `.form-inline.is-arriba` (alineadas por arriba) y en la micro «Responsables» baja a su propia línea. Visto en claro y oscuro. Gates: lib 543 + 1 de entorno, electron 19, visual-kit 36, tokens 417, dialogos ok, choques 5, estética ok en claro y oscuro, jerga ok. **Con F18 se cierran las F del tablero y se detiene el reloj, como pidió el dueño.** |
| 2026-09-28 | Pedidos del dueño | 06c11ae, af3b458, (este commit) | Avisos: duran 6 s (antes 8 a 10), se apagan pasada la mitad y vuelven enteros con el mouse; los de error no se apagan; abajo a la izquierda, lejos de Guardar y Cancelar. Lecciones aprendidas: tercera vista de la Bitácora con las 10 etapas del proceso (conteo y filtro), tipo «Funcionó bien / Por mejorar», «Qué pasó» y «Qué repetir / Qué haremos distinto», tarjetas agrupadas por etapa, edición con el lápiz y acceso desde la paleta; colección `lecciones` con pruebas. Cronograma: barra rediseñada. Proyecto y Responsable como listas iguales y enteras; «Filtros» con interruptores (Solo aprobados, Solo fuera de fecha, Actividades hechas, Resaltar fechas críticas, Plan inicial) y la leyenda; «Hoy» lleva a la fecha actual; escala con nombre (Meses, Semanas, Días) en lugar de lupas y «Alejada»; «Acciones» junta plan inicial, importar, exportar y publicar. En 1024 a 1080 px «Hoy» y «Acciones» quedan como icono y, si no cabe, la barra pasa a dos filas sin cortar controles. Gates: lib 547 + 1 de entorno, electron 19, visual-kit 36 (contrato de IconButton del cronograma actualizado; mutante en rojo), tokens 419, dialogos ok, choques 5, estética ok en claro y oscuro, jerga ok. |
