# Loop de movimiento, identidad e integraciones

Estado vivo del loop indefinido declarado el 2026-09-28 a pedido del dueño:
«la clave para que se vea bien es que el texto esté debidamente contenido en
elementos profesionales y no un montón de texto suelto sin formato»; «algo que
le falta a la app, de forma controlada, es más animación, profesionalismo,
minimalismo y dinamismo en animaciones fluidas»; «integraciones que
genuinamente aporten más a la app sin sobrecargarla».

Pedidos del dueño en ese mensaje: animación del logo, elementos elegantes,
mejor identidad de cada proyecto, mejor visualización del cronograma y sus
elementos, conexión del calendario con Google Calendar e integraciones del tipo
Notion o Trello solo si aportan de verdad. Las cuatro decisiones abiertas de
los loops anteriores quedaron a criterio del agente («dale el mejor criterio
que tú consideres»).

Google Calendar (elegido por el dueño): **primero sin cuenta**. ArtTracker
genera un `.ics` que Google importa o suscribe y lee el calendario de Google
por su dirección privada en formato iCal (solo lectura). OAuth queda para
después y exige un ID de cliente creado por el dueño.

## Reglas de cada vuelta

Una vuelta = una unidad del tablero: leer el encargo y `git status --short`
→ primera unidad pendiente → alcance breve → **medir antes con un número**
→ corregir lo mínimo con tokens y componentes existentes → mutante si la
unidad trae prueba o gate → gates → QA visual en `?demo` con el panel VISIBLE
→ commit atómico en español, sin push → línea en «Registro» (el hash de una
unidad se anota en el commit de la siguiente).

Reglas propias del movimiento:

- Toda animación usa los tokens de `app/src/app/tokens.css` (`--dur-*`,
  `--ease-*`); ninguna pasa de `--dur-slow` salvo el arranque del logo.
- Solo se animan `transform` y `opacity` (nada de `width`, `height`, `top`).
- Cada animación nueva respeta `prefers-reduced-motion: reduce` (se apaga o
  queda en un fundido corto) y no retrasa lo que la persona quiere hacer.
- Movimiento con sentido: entra lo nuevo, se desliza lo que cambia de lugar,
  confirma lo hecho. Nada decorativo en bucle salvo los estados de carga.
- Minimalismo: si un elemento nuevo no quita texto suelto o no aclara algo, no
  entra.

Integraciones: solo entran si ahorran un paso real al dueño; lo que exige
cuenta o clave de un servicio externo se deja preparado y se le pide al dueño.
Nunca se envían datos a un servicio sin que el dueño lo active.

Parar solo si el dueño lo pide, si un gate falla por algo que exige una
decisión suya, o si el tablero queda vacío y un diagnóstico completo no
encuentra nada pendiente.

## Límites que vienen del producto

- Macros y micros como vocabulario; lenguaje llano, sin jerga (`qa:jerga`).
- Leer ≠ editar; sin segunda navegación.
- Identidad y tokens existentes; `branding/identity.json` no se toca. Un color
  nuevo solo como token del tema (`tokens.css`, `dark-theme.css`).
- Color por proyecto sí; chrome monocromo teal y oliva.
- Sin «…» ni textos que se salgan de su contenedor.
- Datos Pulso, trazabilidad y bitácora intactos; nunca datos reales.

## Línea de base (2026-09-28, tras 6aa5e5b)

- build: PASS · bundle productivo sin Kit visual (84 assets).
- lib: 595 pasan, 0 fallan. electron: 20 pasan.
- tokens: 423 usados, todos definidos.
- visual-kit: 36 fallas preexistentes (ninguna unidad puede sumar).

## Tablero

| # | Unidad | Prioridad | Medida antes | Estado |
|---|---|---|---|---|
| D1 | Decisión: la barra de modos de Panorama pasa a un control segmentado sobrio, igual en todas sus secciones | alta | 3 barras de 48 px con solo 2 pestañas | ☑ en la cabecera |
| B1 | Pedido del dueño: «mira cómo choca con los bordes de forma poco simétrica»: texto pegado al borde inferior de filas y tarjetas; gate `qa:bordes` | alta | Vista general 8 px arriba / 0 abajo; 4 vistas | ☑ 0 en 4557 cajas |
| D2 | Decisión: el Resumen operativo agrupa con rótulos (mes de cierre o etapa) cuando el orden lo permite | media | fecha solo dentro de la frase | ☑ rótulos con conteo |
| D3 | Decisión: la micro sugerida sobre una macro ya terminada se propone en el próximo día hábil y avisa que alarga la macro | media | proponía 20 jul (inicio de la macro) con hoy 27 set | ☑ 28 set + aviso |
| D4 | Decisión: Decisión en tema oscuro con color propio del tema (≥ 45° de tono frente a Observación) | baja | 15° de tono | ☑ 84°, 6,5:1 |
| M1 | Diagnóstico «texto suelto»: gate que cuenta párrafos y frases sin contenedor en las vistas de trabajo; lista de vistas a corregir | alta | no existe | ☑ `qa:suelto`: 32 en 8 vistas de 7525 |
| M2 | Sistema de movimiento: entrada de vista, aparición escalonada de listas y tarjetas, apertura de diálogos y paneles; `prefers-reduced-motion` | alta | 131 transiciones, 27 animaciones, 17 keyframes; regiones sin escalonado; cargador con destello en oscuro | ☑ regiones escalonadas; cargador en oscuro |
| M3 | Animación del logo: trazo o armado al arrancar y respuesta sutil al pasar el cursor | media | riel con imagen estática; solo la firma de arranque se movía | ☑ `IsotipoVivo` |
| M4 | Pestañas y controles: indicador que se desliza entre pestañas, interruptores y casillas que responden | media | la píldora activa saltaba; interruptores ya animados (160 ms) | ☑ píldora deslizante |
| M5 | Identidad de cada proyecto: cabecera con su color e ícono, monograma coherente en listas, cronograma y calendario | alta | 10 rutas: nombre sin ícono en ficha, Reuniones (3) y Calendario (1); listas nativas no admiten ícono | ☑ ficha con identidad; Reuniones con ícono |
| M6 | Cronograma: barras, hitos, línea de hoy, dependencias y hover más legibles; zoom y cambios de escala animados | alta | rótulos 22/23 ≥ 4,5:1; escala sin transición; finde a pleno tono en Meses | ☑ fundido de escala; finde suave en Meses |
| M7 | Google Calendar (1): exportar el calendario y los plazos como `.ics` para importar o suscribir | media | ya existía `.ics` del periodo visible, sin horizonte ni guía | ☑ próximos 3 meses + guía |
| M8 | Google Calendar (2): leer un calendario de Google por su dirección iCal privada como capa de solo lectura | media | no existe | ☑ capa de solo lectura (escritorio) |
| M9 | Integraciones: evaluar Notion y Trello (exportar un proyecto como Markdown, importar un tablero) y decidir con evidencia qué entra | baja | no había exportación de proyecto | ☑ Markdown sí; Trello no |
| P1 | Primera entrada a Panorama › Coordinación: 660 ms hasta el primer cuadro (el resto de Panorama < 15 ms) | media | 660 ms | ☑ falso: 56 ms primera, 25–33 después |
| P2 | Línea de tiempo en Meses: el rótulo de hoy choca con el del lunes cuando son días seguidos (3 px) | media | 2 hallazgos de qa:choques | ☑ sin choques |
| D5 | Ronda 2: prosa larga (> 180 letras seguidas) y textos repetidos dentro de paneles, en todas las rutas a 1440 | alta | 1 largo, 2 repetidos en 3 rutas | ☑ 0 largos; 1 repetido legítimo |
| M11 | Cronograma: hitos y dependencias (pendiente de M6) | media | rombos y flechas sin movimiento; la demo no tiene dependencias | ☑ rombos con escala; flechas que se trazan (sin ver en la demo) |
| D6 | Demo: sumar dos o tres dependencias entre macros para que la capa «Resaltar fechas críticas» se pueda revisar | baja | 0 dependencias en ?demo | ☑ 3 vínculos, 1 por revisar |
| D7 | Ronda 3: revisión a ojo a 1440 claro (Calendario, Carga actual, Bitácora, Panorama, Proyectos) | media | capturas | ☑ 2 hallazgos |
| D8 | Carga actual: la barra de distribución por estados con todo pendiente se lee como vacía (tramo pendiente sobre su fondo ≈ 1,2:1) | media | 1,3:1 en claro | ☑ 1,95:1 claro, 2,8:1 oscuro |
| M12 | Confirmar lo hecho con movimiento: marcar una actividad | media | cambio seco; con «Mostrar hechas» apagado la fila desaparecía de golpe | ☑ ícono llega, ✓ se traza, fila sale con fundido |
| M10 | Texto suelto: corregir las vistas que marque M1, una por vuelta | alta | 32: todos en Resumen operativo (frase guía, «Ordenar por», rótulos de grupo) | ☑ 0 de 7525; `--exigir` pasa a gate |

## Decisiones abiertas

- **Calendario por mes y la regla «sin «…»»** (D7): las píldoras de un día se cortan («Capacitación de …»). El mes reparte los eventos en carriles de alto fijo; con dos líneas por píldora cabrían la mitad y el resto se escondería tras «+N». Por ahora se mantiene el corte solo en esta vista (el título completo está al pasar el cursor, en la agenda del día y en el detalle). Si el dueño prefiere dos líneas aunque quepan menos eventos, se cambia.

## Decisiones tomadas

- **Integraciones (M9, 2026-09-29).** Entra exportar un proyecto como Markdown: Notion importa `.md` y las actas de PULSO viven en Obsidian, que es Markdown; no exige cuenta ni clave y no manda nada a ningún servicio. No entra importar tableros de Trello: el plan vive en macros y micros, y un tablero importado duplicaría el plan con otro vocabulario. Tampoco entran las API de Notion o Trello: exigen claves y dejan el dato en dos lugares, sin un paso que el dueño se ahorre.

## Registro

| Fecha | Unidad | Commit | Evidencia |
|---|---|---|---|
| 2026-09-28 | Tablero | 781546c | Loop abierto, cadencia 60 s; línea de base medida. |
| 2026-09-28 | D1 | 51b8baa | Vista general, Estado y alertas e Indicadores: la barra de 48 px con dos pestañas pasa a la cabecera (control segmentado con línea fina antes de las cifras). Estado y alertas: la barra queda solo con filtros. Efecto lateral: la columna de Vista general «casi cabía» 11 px en 1180×720; filas de cifras más juntas en pantallas bajas → sin choques. |
| 2026-09-28 | B1 | f2bef5e | Causa: filas de cuadrícula en `auto` que Chrome medía con el nombre en una línea (fila 72 px, contenido 80). `grid-auto-rows: min-content` en `.puerto-tabla` y `.coord-flujo-lista`. Coordinación: nombre sin corte a dos líneas (la tercera quedaba escondida) y columnas 1,6fr / 0,8fr para que no quede en tres líneas. «Sin actividad» sin «…». Nuevo `qa:bordes` (mide si alguna línea de texto invade el relleno inferior de su caja): antes 6 vistas, ahora 0 en 4557 cajas; mutante (quitar min-content) → rojo. Gates: build PASS, visual-kit 36, choques 0, recorte ok, estética ok. |
| 2026-09-28 | D2 | fc1bc21 | `gruposDelResumen(proyectos, orden, hoy)` en lib: «Fecha final» → «Fecha final vencida», «Cierran en noviembre», «Cierran en enero de 2027», «Sin fecha final»; «Etapa del estudio» → etapa. Con «atención» o «Mi orden», sin grupos (el orden es la jerarquía; el arrastre no cambia). Rótulo con conteo y línea fina, `section` + `h3` para el lector. Demo: 3 grupos por fecha y 4 por etapa, 1440 claro. Prueba nueva; mutante (sin grupos por fecha) → 1 falla. Gates: lib 596, build PASS, visual-kit 36, bordes/choques/recorte/jerga en verde. |
| 2026-09-28 | D3 | 0bdd62a | `fechaParaNuevaMicro(macro, micros, hoy)`: con `hoy`, nunca un día pasado; con la macro terminada, el próximo día hábil desde hoy. Medido: macro 20 jul–5 ago, hoy 27 set (domingo): antes 2026-07-20, ahora 2026-09-28. La tarjeta de «Revisar lo acordado» dice «Alarga la macro, que terminaba el 5 ago» en lugar de «Fuera de la macro». Macro en curso y llena: sigue su último día. Pruebas: 1 de la función y 1 de `propuestasDeLaReunion`; mutante (sin el tope de hoy) → rojo. En la interfaz no se llegó a la tarjeta (el panel estaba oculto; la línea sin «/pend» se registró como nota, en la demo). Gates: lib 598, build PASS, visual-kit 36, diálogos y jerga en verde. |
| 2026-09-28 | D4 | 2b625b4 | `--tipo-decision: #A78BFA` solo en `dark-theme.css`; los usos llevan `var(--tipo-decision, var(--signal))`, así el claro no cambia. Medido: tono 171° (Observación) frente a 187° antes y 255° ahora; contraste 6,5:1 sobre surface-paper. Cubre la etiqueta (`chip--decision`), el borde de la entrada, las barras del pulso, la leyenda, el tipo activo al registrar y la reunión particular. Trampa: tocar `app/src/app/tokens.css` rompe el hash que fija el Harmony Contract (visual-kit 36 → 37); por eso el token no vive ahí. Revisado en oscuro a 1440 (Entradas y Seguimiento). Gates: build PASS, visual-kit 36, tokens 424, estética y bordes en verde. |
| 2026-09-28 | M1 | 161ced7 | `qa:suelto` (censo; `--exigir` para fallar): cada hoja de texto visible del cuerpo sube hasta una caja visible (fondo, borde o sombra); si llega al cuerpo, está suelta. Línea de base: 7525 textos medidos, 32 sueltos en 8 vistas, todos en Panorama › Resumen operativo: la frase guía, «Ordenar por» y los rótulos de grupo de D2. El resto de la app ya tiene su texto en paneles. Limitación: un panel grande con prosa dentro cuenta como contenido; la calidad de la prosa dentro de un panel se revisa a ojo. |
| 2026-09-28 | M10 | 52f284a | Resumen operativo: la frase guía, «Ordenar por» y «Abrir todos» viven en una barra con borde y fondo; cada rótulo de grupo es una etiqueta con borde y su conteo. `qa:suelto`: 32 → 0 de 7525; desde ahora `qa:suelto -- --exigir` va con los gates de `CLAUDE.md`. Gates: build PASS, visual-kit 36, bordes, choques y recorte en verde. |
| 2026-09-28 | M2 | 122f5ec | Inventario: 131 `transition`, 27 `animation`, 17 `@keyframes`; ya había entrada de ruta (cabecera 150, cuerpo 190 ms, lateral según dirección) y de diálogo. Faltaba: (1) las regiones de cada vista aparecían todas a la vez → ahora `.view-grid > *` entra con `route-enter` 220 ms y retrasos de 0/60/120/180 ms (tope en el cuarto), `backwards` para no dejar transform residual; (2) el cargador en oscuro barría blanco al 50–70 % → `--carga-brillo` del tema oscuro (primario al 7 %); (3) con movimiento reducido ahora también se anula el retraso. Verificado por estilos calculados (0,06 s en la segunda región); el muestreo por cuadros no es fiable aquí (el entorno estrangula temporizadores: la primera muestra llegaba a 1–3 s). Hallazgo: la primera entrada a Coordinación pinta a 660 ms (el resto < 15 ms) → unidad P1. Gates: build PASS, visual-kit 36, choques, recorte, estética, bordes y diálogos en verde. |
| 2026-09-28 | M3 | 717150b | El riel mostraba `brand/isotipo.svg` como imagen fija. Ahora `IsotipoVivo` (misma geometría D24, en línea, colores del tema): al abrir la app retoma la firma de arranque (barras que crecen, hito al final; 280 ms de espera + 3 × 60 + 420 ≈ 880 ms, una vez) y al pasar el cursor las barras retroceden 0/1/2 unidades en escalera y el hito gira 90° con `--ease-arrive`. Primer intento: avanzar 2/4/6 hacía tocar la tercera barra con el hito (x≈44) → se invirtió. Medido por estilos calculados con el cursor encima. En oscuro se invierte con `--brand-primary`/`--on-primary`, igual que la firma de arranque. Movimiento reducido: la regla global lo deja estático. Gates: build PASS, visual-kit 36, electron 20, choques y estética en verde. |
| 2026-09-28 | M4 | 926acf3 | `ViewSwitch` dibuja una sola píldora (`.seg-switch-pildora`) medida del botón activo (offset + ResizeObserver) que se desliza con transform en 220 ms; la transición se enciende tras la primera medida. Medido en 6 selectores (Panorama, Estado y alertas, Indicadores, Calendario, Carga): píldora sobre la opción activa con 0 px de diferencia en x, y, ancho y alto; al cambiar, `transform` y `width` en curso. Error hallado y corregido: la primera medida salía 659 px corrida porque `.seg-switch` solo era `relative` después de medir → ahora siempre. Excepción a «solo transform/opacity»: el ancho de la píldora también transita (opciones de distinto ancho; elemento absoluto, no mueve a nadie). Interruptores de Astryx ya deslizaban el pulgar en 160 ms: sin cambios. Los 2 segmentados armados a mano (Indicadores, Carga) quedan con el estilo anterior. Gates: lib 598, build PASS, visual-kit 36, choques, estética, llegada y recorte en verde. |
| 2026-09-28 | M5 | d801e3e | Censo en 10 rutas del nombre de proyecto con su ícono a ≤ 4 niveles: Vista general 4/4, Resumen 4/4, Coordinación 8/8, Bitácora 28/28, Carga 4/4; faltaban la ficha (el nombre solo en el antetítulo con ícono diminuto), Reuniones «Sin nota en la última reunión» (3 chips solo con código) y un dato secundario del Calendario (se deja). Las `<option>` nativas no admiten ícono. Ficha: ícono `hero`, código en el color del proyecto sobre el cliente, veladura del color del proyecto desde la izquierda (9 % → superficie al 42 %) y respuesta del ícono al cursor (escala 1,06 y −3°, `--ease-arrive`). Reuniones: chip con ícono y el nombre ya sin «…». Gates: build PASS, visual-kit 36, choques, bordes, suelto (7527), estética y jerga en verde. |
| 2026-09-28 | M6 | d230ec5 | Medido en Panorama › Línea de tiempo (1440 claro): rótulos sobre barras 22 de 23 con ≥ 4,5:1 (el restante es un avatar mal medido: fondo semitransparente); línea de hoy ya marcada en la cabecera; al cambiar Meses/Semanas/Días las barras saltaban y la vista vuelve a hoy. Cambios: (1) al cambiar de escala las 31 filas (`.gantt-track`) reaparecen con un fundido de opacidad `--dur-base` (verificado: 31 llamadas a `animate`, 220 ms; sin animación con movimiento reducido); (2) en Meses el sombreado de fin de semana baja al 45 % (`--gantt-finde`) y deja de formar franjas que compiten con las barras. Queda para otra vuelta: dependencias y hitos. Gates: lib 598, build PASS, visual-kit 36, choques, bordes, recorte y estética en verde. |
| 2026-09-29 | M7 | 2c577ea | Ya existía `generarCalendarioICS` (RFC 5545, plegado a 75 octetos, TZID America/Lima, UID estables `<id>@arttracker.pulso.pe`, avisos) con un botón que exportaba solo el periodo visible. Ahora «Exportar» abre un panel con dos opciones en tarjetas («Los próximos 3 meses»: 8 eventos en la demo, desde hoy con los filtros activos; «Lo que ves ahora»: 3) y la guía para importarlo en Google Calendar (Configuración › Importar y exportar). Sin enviar nada a ningún servicio. No se probó la descarga en el navegador integrado (descargar requiere permiso); el generador ya tiene pruebas. `qa:choques` da 2 hallazgos ajenos: «28» y «29» a 3 px en la cabecera de la Línea de tiempo en Meses, los días en que hoy es martes (anotado en el loop anterior) → unidad P2. Gates: build PASS, visual-kit 36, diálogos, jerga, suelto y bordes en verde. |
| 2026-09-29 | P2 | c9dd248 | En Meses solo se rotulan los lunes y hoy; con hoy martes 29 (o domingo), «28» y «29» quedaban a 3 px. Ahora el lunes vecino de hoy se calla (`:has(+ .is-hoy)` y `.is-hoy + .is-lunes`). `qa:choques`: 2 → sin choques hoy (el caso depende del día; con hoy miércoles no se da). Gates: build PASS, visual-kit 36. |
| 2026-09-29 | M8a | f15c37c | `lib/ics-lectura.js`: `leerIcs(texto, {desde, hasta})` despliega líneas plegadas, lee DTSTART/DTEND con fecha, TZID, flotante o UTC (UTC → Lima, −5 h fijo), fin exclusivo en todo el día, RRULE DAILY/WEEKLY con INTERVAL, BYDAY, UNTIL y COUNT (tope 400), EXDATE, RECURRENCE-ID y STATUS:CANCELLED. `esDireccionGoogleCalendar` solo acepta https://calendar.google.com/calendar/ical/…ics (rechaza http, otros dominios y `calendar.google.com.evil.com`); `direccionOculta` nunca muestra la parte secreta. 7 pruebas con un calendario armado a mano; mutante (sin EXDATE) → 1 falla. lib 598 → 605. |
| 2026-09-29 | M8b | caaec08 | Electron: `leer-calendario-externo` en main valida con `safeGoogleIcalUrl` (https, `calendar.google.com`, `/calendar/ical/…ics`, sin credenciales ni puerto), descarga con tope de 10 s y 5 MB, `redirect: 'error'`, y nunca lanza; 2 pruebas (electron 20 → 22; con dirección inválida no se hace ninguna petición). Ajuste `calendarioExternoUrl` con `guardarCalendarioExterno` (solo guarda direcciones de Google; vacía la quita; prueba). La publicación web no incluye ajustes; sí queda en «Exportar datos» (respaldo propio). Calendario: el panel (botón «Exportar») suma «Tu Google Calendar en ArtTracker»: en web explica que es de escritorio; en escritorio, campo tipo contraseña, ayuda de dónde sacar la dirección, «Mostrar mi calendario» y luego «Google Calendar de <correo>», conteo y «Quitar». Capa: eventos de `leerIcs` de hoy−30 a hoy+120 en gris neutro, `sourceKind: 'externo'`, sin editar, fuera de las exportaciones; entra en los filtros «Operativo» y «Reuniones». Probado con la función de lectura simulada y un calendario de ejemplo (nunca una dirección real): 1 lectura, 2 eventos en el mes, inspector sin «Estado» y con la nota «Viene de tu Google Calendar». Rótulo del botón: «Google Calendar» apretaba la barra → vuelve a «Exportar». Gates: lib 606, electron 22, build PASS, visual-kit 36, choques, diálogos, jerga, suelto, bordes y recorte en verde. |
| 2026-09-29 | M9 | 581308f | Decisión en «Decisiones tomadas». `lib/proyecto-markdown.js`: `proyectoComoMarkdown` arma ficha (código, cliente, etapa, fecha final, avance), plan por fase con macros y micros como casillas `- [ ]`/`- [x]` y responsables, micros sin macro, entregables por fecha y las 10 entradas recientes de bitácora (piezas `@[x](…)` como texto, renglones siguientes anidados); `nombreArchivoMarkdown` sin tildes. 3 pruebas (lib 606 → 609); revisado con SAT-2026 de la demo. Electron: IPC `export-markdown` (solo texto ≤ 2 MB, `.md` fijo). Ficha del proyecto: botón «Markdown» junto a «Fijar» (cabe a 1180). La descarga no se probó en el navegador integrado. Gates: build PASS, visual-kit 36, electron 22, choques, jerga, suelto y bordes en verde. |
| 2026-09-29 | P1 | 956df6d | Sin cambios de código. Cálculo de Coordinación con la demo en node: las seis lecturas suman < 1,5 ms. Con Playwright sin ventana (dos cuadros tras cambiar la ruta): Coordinación 56 ms la primera vez y 25–33 ms después; Vista general 26–33, Resumen operativo 28–33. Los 660 ms venían del navegador integrado con el panel oculto, donde los cuadros llegan cada 1–5 s. Lección: medir tiempos con `medir-rutas` (Playwright) y no en el panel. |
| 2026-09-29 | D5 | df54034 | Censo `scratchpad/censo-prosa.mjs` (Playwright, todas las rutas de qa-rutas a 1440; texto propio de cada bloque, sin notas del editor): 1 texto de 224 letras (Reuniones, paso 2 de «Así funciona»: frase con los atajos `@ $ / #`) y 2 repetidos (ficha: la descripción de la etapa bajo el título y otra vez en la tarjeta activa; Carga actual: el mismo vacío en dos personas, legítimo). Ahora: el paso 2 dice una frase y los atajos van como leyenda de teclas (`kbd` + palabra); la ficha ya no repite la descripción bajo «Iniciado». Censo: 0 largos, 1 repetido (el legítimo). La app ya tenía el texto contenido: la ronda confirma la vara. Gates: build PASS, visual-kit 36, choques, jerga, suelto, bordes y estética en verde. |
| 2026-09-29 | M11 | ca290ea | Medido: rombos de entregable y fecha final de 14 px sin animación; flechas de dependencia (capa «Resaltar fechas críticas») sin animación. Ahora el rombo llega con `scale` 0 → 1 (`--dur-base`, `--ease-arrive`; `scale` y no `transform` para no pisar la rotación de 45°; verificado `animationName: gantt-rombo-llega`); cada flecha se traza con `pathLength=1` y `stroke-dashoffset` 1 → 0 en `--dur-slow`, y la de conflicto (punteada) solo aparece con fundido. La demo no tiene dependencias (el interruptor dice «(0)»): el trazado no se pudo observar → D6. Gates: build PASS, visual-kit 36, choques, estética, bordes y recorte en verde. |
| 2026-09-29 | D6 | 7d471f0 | `demo-dataset.js`: en SAT-2026, Trabajo de campo ← Revisión del instrumento, Supervisión de campo ← Trabajo de campo (por revisar: empieza antes de que termine el campo) y la micro Piloto en Lima Norte ← Capacitación de encuestadores, puestos directo en los datos para no generar historial. El panel Filtros dice «3 vínculos, 1 por revisar»; con «Resaltar fechas críticas» hay 3 flechas: 2 con `pathLength=1` y `gantt-dependencia-traza`, 1 punteada con `gantt-dependencia-aparece` (M11 verificado a ojo con captura). Sin cambios en las pruebas: lib 609. Batería completa en verde: build, choques, estética, recorte, bordes (4607), suelto (7529), llegada (10), diálogos y jerga. |
| 2026-09-29 | D7 | e09164b | Capturas a 1440 claro de Calendario (mes), Carga actual y Bitácora (Panorama y Proyectos ya revisados en esta sesión). Hallazgos: (1) píldoras del mes cortadas con «…» → decisión abierta con motivo (carriles de alto fijo); (2) Carga actual: la barra por estados (`pill-apilada`) con todo pendiente pinta el tramo `rgb(195,212,209)` sobre el fondo `rgb(228,238,236)`, ≈ 1,2:1, y parece vacía → D8. Bitácora sin hallazgos. |
| 2026-09-29 | D8 | d694368 | El tramo «resto» de las distribuciones (pendientes, sin asignar, por entregar, no revisados, sin datos) usaba `--border-strong` en 17 lugares: sobre la pista `--surface-deep`, 1,3:1 en claro, y una barra toda pendiente parecía vacía. Nuevo alias `--dato-resto` en `theme.css` (mezcla 60 % `--data-neutral` + `--border-strong`; no en tokens.css por el hash): 1,95:1 en claro (#9FAEAA) y 2,8:1 en oscuro (#59706A), aún más suave que los estados con color. Los 17 usos cambiaron juntos, así barras, anillos y leyendas siguen iguales entre sí. Revisado en Carga actual a 1440 claro. Gates: lib 609, build PASS, visual-kit 36, tokens 430, choques, estética y suelto en verde. |
| 2026-09-29 | M12 | (este commit) | Equipo › Carga actual: el botón de estado (pendiente → en curso → hecha) cambiaba el ícono en seco, y al marcar hecha con «Mostrar hechas» apagado la fila se iba de golpe. Ahora el botón pulsado lleva `data-cambio` y solo su ícono nuevo llega con escala (`estado-llega`, `--ease-arrive`); en hecha, además, la marca ✓ se traza (`stroke-dasharray` 9). La fila recién hecha queda a la vista 3 × `--dur-slow` y sale con fundido (`is-saliendo`). Medido en la demo: 0 íconos animados al cargar, 1 tras el clic; «Procesamiento de datos» pasa a hecha, se ve `estado-traza` y la fila sale. Primer intento con `:focus`: no coincide si la ventana no tiene el foco → marca por clic. Gates: build PASS, visual-kit 36, choques, estética y bordes en verde. |
