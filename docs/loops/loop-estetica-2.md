# Loop de estética 2

Estado vivo del loop indefinido declarado el 2026-10-03 a pedido del dueño
(«crea un loop indefinido de mejora estética»). Vara, textual: **«Calma y
profesional con especial énfasis en los nuevos visuales de esta semana»**.
El loop anterior (`docs/loops/loop-estetica.md`, cerrado el 2026-09-26) queda como
historia; sus 26 destinos vuelven a recorrerse aquí después de lo nuevo.

## Reglas de cada vuelta

Una vuelta = una unidad del tablero.

1. Leer el encargo y `git status --short`; elegir la primera unidad pendiente.
   Si depende de una decisión del dueño, moverla a «Decisiones abiertas» y seguir.
2. Acotar con `scope-lock` breve: archivos, fuera de alcance, medida.
3. **Medir antes** en `http://localhost:5199/?demo`, tema claro, panel VISIBLE,
   1440×900, con el runner (ver «Medición») y una captura. Anotar las cifras y
   lo que se ve a ojo con número (cajas, ruido, jerarquía).
4. **Corregir** lo mínimo con tokens y componentes existentes; una receta
   compartida antes que un arreglo local.
5. **Mutante** si el arreglo trae regla de gate: revertir y ver el gate en rojo.
6. **Gates** (ver «Línea de base»): ninguna cifra puede empeorar.
7. **Medir después** en 1440×900 y 1180×720.
8. **Commit** atómico en español, sin push. El hash de la unidad se anota en el
   «Registro» dentro del commit de la unidad siguiente.

Parar solo si el dueño lo pide, si un gate falla por algo que exige una
decisión suya, o si el tablero queda vacío y una pasada completa del runner no
encuentra nada pendiente.

## Qué es «calma y profesional» (criterios del dueño ya dichos)

- Nada de frases de ayuda con «.» o «;» bajo los controles; rótulos cortos sin
  punto final; lo visual comunica («sigue agregando notas con puntos y comas», 3 oct).
- Foco sereno: sin anillo verde dentro de campos de texto («el resaltado verde
  es algo invasivo», 3 oct). La anulación va en `@layer arttracker` de
  `app/src/app/formularios.css`.
- Sin «·» como separador; sin franjas de color a la izquierda; sin «…» salvo las
  píldoras del calendario por mes.
- Filas de controles simétricas: misma caja y altura, etiqueta dentro.
- Sin repeticiones entre paneles (lo que dice el panel de revisión no se repite
  en el detalle).
- Interruptores, no casillas; menús que instruyen («Selecciona la macro…»).

## Límites que vienen del producto

- Macros y micros siguen siendo el vocabulario del cronograma.
- Seleccionar muestra detalle; editar requiere una acción explícita.
- Una sola navegación (riel + C); ninguna unidad agrega otra.
- Datos Pulso, trazabilidad, responsables históricos y bitácora intactos.
- Nunca datos reales; acciones destructivas se cancelan antes de confirmar.
- La identidad (`marca/identity.json`, congelada) solo cambia con decisión
  del dueño registrada.

## Medición

Capturador sin depender del panel del navegador: `app/scripts/estetica/captura.mjs`, `medir.sh` y `auditoria-estetica.js` (copiados al repo en el cierre) (Playwright con Chrome, `?demo`, tema claro; escenarios `panel`, `devolver`, `detalle`, `llegada`, `ciclo` con ESCALA, `leyenda`, `inspector` con BAJAR; `bash medir.sh <escenario>…` mide a 1440×900 y 1180×720 y guarda capturas). Escenarios hoy: `panel`, `devolver`, `detalle`.

Runner: `auditoria-estetica.js` en el scratchpad de la sesión (el encargo trae
la ruta; si la sesión cambió, se reescribe desde esta tabla). Se pega en
`javascript_tool` con la ruta abierta y el panel visible.

| Cifra | Qué cuenta |
|---|---|
| `cajasDobles` | Caja con borde completo y radio dentro de otra caja con borde (sin controles, chips ni nodos) |
| `focosRecortados` | Enfocable a menos de 4 px del borde de un ancestro que recorta (exime `.view-region-body` y el cronograma) |
| `cortadosSinCompleto` | Texto con «…» sin `title` ni `aria-label` |
| `botonesSinNombre` | Botón o enlace sin nombre accesible |
| `notasConPuntuacion` | `small`, `p` o ayuda con «;», dos oraciones o punto final (no cuenta «a. m.»/«p. m.» ni notas de la bitácora) |
| `textoDiminuto` | Texto bajo 11 px |
| `desbordes` | Elemento que se sale por la derecha de la ventana |

Más dos lecturas a ojo con número: **ruido** (elementos que repiten lo que ya
se ve) y **jerarquía** (¿lo principal es lo más visible?, sí/no).

## Línea de base (2026-10-03)

- `cd app && npm run build` → PASS · bundle productivo sin Kit visual.
- `node --test app/src/lib/*.test.js` → 820 pasan, 0 fallan.
- `node --test app/electron/*.test.cjs` → 28 pasan.
- `cd app && npm run check:tokens` → 436 usados, todos definidos (2 presiones con escala suelta).
- `cd app && npm run check:visual-kit` → **46 fallas** (39 tras U11) (38 al 26 sep; 6 son de
  los estilos del 3 oct y las corrige U0).
- `qa:jerga`, `qa:bordes`, `qa:suelto`, `qa:truncados` se caían en el paso de
  Cierre del día los fines de semana (sin tarjetas que marcar); desde U1 la
  página de prueba vive en el viernes anterior. Cifras tras U1:
  `qa:jerga` → 62 rutas, sin términos vetados (2 «lectura» en censo) ·
  `qa:bordes` → 8402 cajas, ningún texto toca su borde ·
  `qa:suelto -- --exigir` → 14550 textos, todos en una caja ·
  `qa:truncados -- --exigir` → 16 en 2 rutas, 0 sin completo, 0 fuera de lo permitido.
- Runner en `#/panorama/revisiones` a 1440: todo en 0 salvo
  `notasConPuntuacion` 3 (estados vacíos con punto final).

## Tablero

Primero lo nuevo de esta semana (28 sep – 3 oct); después, los destinos de siempre.

| # | Unidad | Prioridad | Medida antes | Estado |
|---|---|---|---|---|
| U0 | Deuda del gate que dejó el rediseño del 3 oct: `editor-observaciones.css:44` 3px, `recorrido-entregable.css:87` 3px y `:128` 2.4s, `gantt.css` #000 ×2 de la máscara y `font-size` calc del envío | alta | visual-kit 46 | hecho (46 → 40) |
| U1 | Recorrido de `scripts/qa-rutas.mjs` en Cierre del día (botón «No va bien» ya no existe) para que vuelvan los `qa:*` | alta | 4 scripts caídos | hecho |
| U2 | Insumos y entregables › panel de revisión (rondas, llegada, «Devolver con observaciones») | alta | cajas 2 (tarjetas de ronda en el panel) a 1440 y 1180 · devolución: cajas 1 (tres niveles de borde) · hora partida «04:00 / p. m.» | hecho |
| U3 | Insumos y entregables › detalle: fichas y recorrido | alta | cajas 4 (fichas con borde en el detalle con borde) · notas 2 (bloqueo y bitácora vacía con punto final) · ruido 2 (Revisión y Plazo repetían el panel y «Ahora») · un «·» en las menciones | hecho |
| U4 | Diálogo de cambio de estado con «¿Cuándo te lo entregaron?» | alta | fila 28/28/32/28 px · ruido 3 (nombre del entregable ×3, «Cambio» repetía la frase) · notas 2 («Nada se guarda hasta confirmar.» y la de historial de relleno) · fichas 3+1 | hecho |
| U5 | Cronograma › carril del ciclo de revisión, rombo y leyenda (Semanas, Días, Meses) | alta | carril 0 a 1440 y 1180 en Semanas · en Meses (20 px por día) los círculos de 16 px tapaban los tramos · leyenda: textoDiminuto 6 (`em` a .92em), nota 1 (tres oraciones con punto), «Visto bueno» solo en un renglón | hecho |
| U6 | Cronograma › detalle del entregable (recorrido compacto) | alta | cajas 2 (observaciones con caja dentro del panel) · ruido 3 («En tu revisión» ×4: chip, Entrega, Revisión, Ahora) · «X. Tu revisión desde…» unido con punto | hecho |
| U7 | Panorama › Revisión de productos (bandeja y diálogo de devolver) | alta | notas 3 (estados vacíos) + 1 oculta por el runner (aviso de alargue «… 5 oct.») · rótulo «Observaciones» con otro estilo que «Nueva fecha de entrega» · reglas muertas del textarea y del alargue viejos | hecho |
| U8 | Panorama › Cierre del día | media | runner 0 · a ojo: anillo verde de 2 px en «¿Qué pasa?» · tarea en espera con botones 2+1 (a 1180 los tres en fila se partían a 44 px) · «. motivo» en el día anterior | hecho |
| U9 | Panorama › Resumen operativo (y `?demo=reunion`) | media | focos 4 (cabecera del proyecto contra el borde de su tarjeta) · notas 4 sin reunión y 9 con reunión (titular, subtítulo de tres oraciones, recomendaciones, vacíos) · cajas 1 = selector de período (control, falso positivo: el runner ya exime grupos de control) | hecho |
| U10 | Gestión del área › Reporte del día e ingreso de un reporte pegado | media | vacío 0 · pegado: cajas 3 (proyecto marcado con borde, nota por proyecto con borde, «Datos clave» con borde, todo dentro del panel) | hecho |
| U11 | Cronograma › modo Construir | media | runner 0 (2 «diminutos» eran los números de ronda ocultos con tamaño 0: falso positivo corregido en el runner) · a ojo: anillo verde de 2 px en la fila creadora (su regla pedía solo borde y perdía contra el global) · visual-kit `gantt-construir.css:202` 3 px | hecho |
| U12 | Plan de trabajo › fila con hora límite, «depende de» y espera | media | entregables con borde dentro de su macro (2) · edición en fila: recuadro verde de 2 px en el nombre y halo en «Espera a» · ayuda de piezas: un párrafo con «;» y siete puntos | hecho |
| U13 | Bitácora › notas en vivo con `/ @ $ #` | media | ayuda del editor como oración con dos puntos y punto final · indicación de los editores de reunión con punto y coma · (selector de pestañas y editor sin contorno: avisos falsos de la medición, corregidos) | hecho |
| U14 | Cronograma oficial e interno; series en una fila | media | fila de la serie en el cronograma: 0 · lista: 4 textos a 9,5 px junto a la fecha («Próximo», estado de la ronda, «Al cliente», «Revisión desde…») y «2 rondas de revisión» | hecho |
| U15 | Panorama › Línea de tiempo con ventana de revisión (y `?demo=reporte`: bandeja con productos, Cierre del día con reportes) | media | ayuda del cronograma como oración con punto y coma · bandeja y cierre con reportes en 0 (lo que cuenta cada persona es contenido, no ayuda) | hecho |
| U16 | Pasada completa de U2–U15 a 1440×900 y 1180×720 | media | 26 situaciones × 2 tamaños | hecho: todo en 0; piezas chicas revisadas ampliadas ×2 |
| U17 | Panorama › Estado y alertas | alta | 14 detalles de alerta con punto final | hecho |
| U18 | Equipo › Carga actual | alta | 25 textos a 9,5 px; «Pendiente» repetido en cada fila | hecho (excepción: «actividades» en el centro del anillo va a 9,5 px por diseño, para caber en el hueco) |
| U19 | Proyectos › Ficha del proyecto | alta | 7 notas en oración | hecho |
| U20 | Proyectos › Funciones del proyecto | alta | 10 textos chicos; 4 campos con el foco cortado (falso: el contorno ya rodea la caja entera) | hecho |
| U21 | Equipo › Proyección de carga | media | letras de días bajo 11 px; 2 notas largas; «·» en la barra; 4 actividades del día con el foco cortado (las 90 casillas del mapa eran aviso falso) | hecho |
| U22 | Calendario › Calendario y Cruces de agenda | media | lista del día con caja dentro del panel; franja de color por evento; foco cortado; notas con punto; a 1180, 32 textos bajo 11 px | hecho (excepción: píldoras compactas del mes a 9,5 px, estilo macOS) |
| U23 | Panorama › Indicadores | media | 1 nota; «%» chico (buscador: aviso falso) | hecho |
| U24 | Proyectos › Etapa del estudio | media | 2 notas (4 con las de solo lectura); marcador del proyecto con caja (es la ficha que se arrastra: se deja) | hecho |
| U25 | Proyectos › Presupuesto | media | 2 notas (3 con la de horas vinculadas) | hecho |
| U26 | Proyectos › Cierre | media | 1 nota de dos oraciones (el ícono con caja es un ícono, no una caja anidada) | hecho |
| U27 | Equipo › Integrantes | media | 5 textos chicos («abiertas») | hecho por U18 (misma regla) |
| U28 | Equipo › Disponibilidad | media | 2 notas + 1 en la barra; encabezados de tabla a 9,5 px | hecho |
| U29 | Gestión del área › Reuniones | media | 2 notas (una de dos oraciones); 1 texto chico (rótulo del anillo: excepción) | hecho |
| U30 | Gestión del área › Actas de cierre del año y Datos de indicadores | media | 1 nota y 1 texto chico (rótulo del anillo: excepción) en cada una | hecho |
| U31 | Proyectos › Controles y riesgos | alta | 10 notas; pasos 01–06 en círculo con borde (son nodos de una línea de tiempo con el color del estado: se dejan); tres columnas de formularios. **Cambio de edición: propuesta al dueño** | parte visual hecha; propuesta de edición esperando respuesta |
| U32 | Revisión ampliada de las que dieron 0: Vista general, Línea de tiempo, Coordinación, Esperas (nuevo de la semana), Funciones por proyecto, Registro de decisiones | baja | 0 en la medición | hecho sin cambios (0 a 1440 y 1180 con la medición ampliada; Esperas y Coordinación revisadas a ojo) |
| U33 | Pasada completa final de U17–U32 y cierre | baja | — | cerrado a pedido del dueño con los controles completos en verde |

## Decisiones abiertas

> 15 dic 2026: las preguntas de este documento que pasaron a la lista única (L1 a L17, P1 a P6) se decidieron; ver «Decididas» en `docs/producto/decisiones.md`.

- U31b (preguntado al dueño el 4 oct con captura): ¿Controles y riesgos con cada etapa en una línea y sus campos en «Editar», y «Nuevo riesgo» solo al pulsar «Registrar riesgo»?
- Las barritas de color a la izquierda de los eventos en la cuadrícula del mes (estilo macOS) siguen; el dueño pidió «sin franjas de color a la izquierda» en general. ¿Se cambian a punto también en el mes?

## Decisiones tomadas

- 2026-10-03 (U4): el contrato del ciclo del entregable en `check-visual-kit.mjs` ya no exige la frase «Nada se guarda hasta confirmar.»; exige el botón explícito `confirmLabel={`Cambiar a …`}`. Motivo: pedido del dueño del 3 oct contra las frases de ayuda con punto; la garantía de no guardar sin confirmar sigue en `onConfirm`/`onClose`/`confirmarCambioEstado`.

## Registro

| Fecha | Unidad | Commit | Evidencia |
|---|---|---|---|
| 2026-10-03 | Apertura | 9604ff9 | tablero y línea de base |
| 2026-10-03 | U0 | 11e22ed | visual-kit 46 → 40; envío a 11 px y máscara opaca medidos en el cronograma de ?demo; lib 820/820, build PASS |
| 2026-10-03 | U1 | cbffe4f | causa: hoy sábado, Cierre del día sin tarjetas; `diaHabilDePrueba` + `pagina.clock.install` en `prepararPagina`; los 4 scripts en verde (mutante: sin el reloj se caían igual que antes) |
| 2026-10-03 | U2 | 80f84bb | rondas como línea de tiempo sin cajas (punto con el tono del resultado, «a tiempo» en el mismo renglón), columna de 240 px, devolución sin caja propia; runner en 0 en panel y devolución a 1440 y 1180; capturas antes/después en el scratchpad |
| 2026-10-03 | U3 | 1ac2035 | fichas como banda sin cajas cerrada por un filete; «Bloquea el cierre de su micro»; bitácora vacía en dos piezas con «#» como tecla; Revisión dice si llegaron a tiempo; «Ahora» sin detalle cuando no corre plazo; «·» → coma en menciones; runner 0 a 1440 y 1180 |
| 2026-10-03 | U4 | 24371fb | fila de llegada a una sola altura (32 en diálogos); detalles solo Fecha de entrega y la macro o micro si se llama distinto; notas cortas sin punto o ninguna; contrato del kit: «Nada se guarda hasta confirmar.» → el confirmLabel explícito (mutante: gate 41 sin el cambio de contrato); qa:dialogos también con reloj de viernes en fin de semana; runner 0 a 1440 y 1180 |
| 2026-10-03 | U5 | d762a9b | `is-dias-angostos` (día < 28 px) deja el envío como punto; leyenda con `em` del mismo tamaño, pista en tres piezas sin punto, «Ronda entregada»; runner 0 en carril y leyenda a 1440 y 1180; captura en Meses revisada |
| 2026-10-03 | U6 | 4aac739 | Entrega calla si no corre plazo; Revisión dice «2 rondas, todas llegaron a tiempo» (`resumenPuntualidad` pasa a lib/recorrido-entregable.js); revisión prevista en su propio renglón; observaciones del recorrido compacto sin caja; runner 0 a 1440 y 1180 |
| 2026-10-03 | U7 | 2fd7dcd | vacíos sin punto; «Observaciones» como micro-label; textoDeAlargue sin punto final (y su test); fuera las reglas muertas; el runner dejaba pasar «oct.» final: corregido y repasadas U2–U7 en 0 |
| 2026-10-03 | U8 | ed3a388 | foco sereno en «¿Qué pasa?» (borde y capa arttracker); en espera «No va bien» a todo el ancho y tres en fila solo con tarjeta ≥ 460 px (container query); motivo del día anterior con coma; todas las opciones a 28 px en 1440 y 1180; runner 0 |
| 2026-10-03 | U9 | 3c7172a | `piezasDeFrase` (pantalla en piezas; `detalleDeFrase` y `fraseDeProyecto` siguen como frase para voz y lector); apertura y «desde» sin punto; decisiones sin punto solo en pantalla (el informe en PDF las conserva); vacíos y cabecera sin punto; anillo por dentro en la cabecera (@layer arttracker); runner 0 a 1440 y 1180 en ambos escenarios |
| 2026-10-03 | U10 | 872ab27 | proyecto marcado solo con fondo (vale también para el registro de reunión de estatus, misma clase); nota por proyecto como hoja de fondo suave; «Datos clave» como filas bajo un filete; runner 0 a 1440 y 1180 |
| 2026-10-03 | U11 | a1eb17b | `.gantt-creador-input:focus-visible` en la anulación de @layer arttracker (medido: outline none 0px, solo borde); 3 px → calc de token; visual-kit 40 → 39; runner 0 a 1440 y 1180 |
| 2026-10-03 | U12 | a9babb6 | entregables del plan sin borde; foco solo con borde en la edición en fila (medido: contorno 0 px); ayuda como lista de nueve conceptos sin puntos; qa:jerga sin términos vetados; 0 a 1440 y 1180 |
| 2026-10-03 | U13 | c7ab246 (corregido en bd863e0: las teclas salían como círculos; el dueño lo marcó) | ayuda del editor como cuatro teclas dibujadas; indicación de reuniones sin punto y coma; menú de @ revisado; 0 a 1440 y 1180 |
| 2026-10-03 | U14 | fa6fc70 | textos junto a la fecha del entregable y «N rondas de revisión» a 11 px; truncados 0 fuera de lo permitido a 1440 y 1180; 0 en la lista, el panel y el detalle |
| 2026-10-03 | U15 | 650842e | ayuda del cronograma en cuatro piezas de una negrita cada una (revisada ampliada ×1,5); 0 en línea de tiempo, bandeja y cierre con reportes a 1440 y 1180 |
| 2026-10-03 | U16 | (este commit) | pasada completa en 0; gates finales abajo |

## Reapertura (2026-10-04)

El dueño pidió seguir con lo pendiente en el loop («hazlo con loop»), con la
misma cadencia de 5 minutos. Diagnóstico previo de los 24 destinos con
`bash app/scripts/estetica/diagnostico.sh 1440 900 <rutas…>` (cifras en la
columna «Medida antes»). Avisos que no son defectos y no se tocan: buscadores,
flechas del calendario, tablas solo para lector de pantalla, casillas del mapa
de carga dentro de su desplazamiento.

## Cierre de la primera parte (2026-10-03)

Cerrado a pedido del dueño («cerramos pendientes y veamos cuánto falta para
ir cerrando»; aprobó el plan de pasada final y cierre). Se hizo la primera
parte del tablero: todo lo nuevo de la semana del 28 sep al 3 oct (U0–U16),
en 18 commits locales sin push, más una corrección que marcó el dueño (las
teclas dibujadas salían como círculos, bd863e0).

Cifras finales (2026-10-03, ~12:05):

- `npm run build` → PASS · bundle productivo sin Kit visual.
- `node --test app/src/lib/*.test.js` → 820 pasan, 0 fallan.
- `node --test app/electron/*.test.cjs` → 28 pasan.
- `npm run check:visual-kit` → 39 fallas (46 al abrir; las 39 son ajenas a este loop).
- `npm run check:tokens` → 437 usados, todos definidos.
- `qa:jerga` sin términos vetados · `qa:dialogos` correctos · `qa:bordes` 8400 cajas sin roce ·
  `qa:suelto --exigir` 14620 textos en caja · `qa:truncados --exigir` 0 fuera de lo permitido a 1440 y 1180.
- Medición propia: 26 situaciones × 2 tamaños en 0.

Queda para otra sesión: **U17+**, los 26 destinos del loop anterior (Vista
general, Línea de tiempo general, Coordinación, Estado y alertas,
Indicadores, Ficha, Etapa, Funciones, Presupuesto, Controles, Cierre del
proyecto, Equipo ×5, Calendario ×2, Reuniones, Registro de decisiones, Actas,
Datos de indicadores). Para retomarlo: reabrir con `preparar-loop-indefinido`
apuntando a este archivo; las herramientas están en `app/scripts/estetica/`
(agregar un escenario por destino en `captura.mjs`).

Lecciones que valen para el próximo:

- Las piezas chicas (teclas, chips, puntos) se revisan con la captura
  ampliada y midiendo su tamaño, no a simple vista.
- Un campo de texto nuevo con foco va a la anulación de `@layer arttracker`
  en `app/src/app/formularios.css`; el anillo global gana a cualquier regla
  propia.
- Lo que se dice en voz alta o va al informe en PDF conserva su puntuación;
  en pantalla, piezas cortas sin punto final.
- Los controles automáticos corren un fin de semana con el reloj de la
  página en el viernes anterior (`diaHabilDePrueba` en `qa-rutas.mjs`).
| 2026-10-04 | (fuera de tablero) | 9f5fe3e | captura del dueño: el rombo y su rótulo se veían a través de la columna de nombres al desplazar; el tinte quedaba al 56 % de opacidad; ahora opaco (medido) |
| 2026-10-04 | U17 | f483e8d | `piezasDeNota` (lib/texto-corto.js, con prueba): la nota de cada alerta en piezas sin punto, en la fila y en el detalle; el texto de origen no cambia; vacío del detalle sin punto; 0 a 1440 y 1180; revisado ampliado (las piezas salían pegadas por una regla previa: corregido) |
| 2026-10-04 | U18 | 0a99521 | «Pendiente» a tiempo ya no se marca en cada fila (sí «Pendiente, vencida», «En curso», «Hecha»; el lector de pantalla oye el estado); estado y carga semanal a 11 px; nota de la distribución en dos piezas; textos chicos 25 → 1 (el del anillo, excepción) |
| 2026-10-04 | U19 | 4377b04 | descripción de la etapa sin punto (el texto de origen sigue igual para el diálogo y el título); «Según las fechas y el avance del plan»; nota de Finalizar reducida a «Finalizar abre el acta de cierre» (lo demás ya está en la tarjeta Finalizado); vacíos y «Funciones sin responsable» sin punto; 0 a 1440 y 1180 |
| 2026-10-04 | U20 | 95a4a32 | siete tamaños de 9,5 a 11 px (nombres, «Sin responsable», campos, resumen, pie); ayuda en dos piezas; mensajes del pie sin punto y sin «·»; 0 a 1440 y 1180 |
| 2026-10-04 | U21 | 6ee1b9f | días y rótulos del resumen del día a 11 px; dos notas en piezas; «5 integrantes · Equipo cuantitativo» en dos piezas; foco por dentro en las actividades del día; de paso, las alertas de Gobernanza de cartera se unían con «·» (ahora coma); 0 a 1440 y 1180 |
| 2026-10-04 | U22 | 5ed8443 | lista del día sin caja (filas bajo filete), color del evento en un punto, foco por dentro; nombres de días, «+N más» y notas de los diálogos de reprogramar y cancelar a 11 px; notas de Cruces en piezas sin punto; 0 a 1440; a 1180 solo las píldoras del mes (excepción); qa:truncados 0 fuera de lo permitido |
| 2026-10-04 | U23 | 662f3b3 | nota en dos piezas sin punto y coma; «%» del anillo a 11 px; 0 a 1440 y 1180 |
| 2026-10-04 | U24 | cfc7691 | cuatro notas sin punto final ni punto y coma; 0 a 1440 y 1180 |
| 2026-10-04 | U25 | 6de59e5 | notas sin punto final ni punto y coma; 0 a 1440 y 1180 |
| 2026-10-04 | U26 | c1117d4 | nota de intro del acta en dos piezas sin punto; 0 a 1440 y 1180 |
| 2026-10-04 | U27–U28 | fd60c7c | Integrantes ya en 0 (la regla de U18); Disponibilidad: notas y nota de la barra sin punto, encabezados de tabla a 11 px; la medición ahora también revisa clases «-note»; 0 a 1440 y 1180 |
| 2026-10-04 | U29 | 3027ab2 | resumen de reuniones sin punto, con «, N sin aprobar no cuentan» en la misma pieza; pie de la guía en dos piezas; 0 a 1440 y 1180 |
| 2026-10-04 | U30 | dc68411 | las dos notas de resumen sin punto; 0 a 1440 y 1180 |
| 2026-10-04 | U31 (visual) | 3176fee | notas sin punto (descripciones de etapa con `piezasDeNota`), ayuda del riesgo en dos piezas, «·» del historial → comas, nota de datos de cierre a 11 px y sin punto y coma; 0 a 1440 y 1180 |
| 2026-10-04 | U32 | 987a905 | sin cambios: 0 en las seis pantallas a 1440 y 1180 |

## Cierre de la segunda parte (2026-10-04)

Cerrado a pedido del dueño («cerramos reloj, commiteamos y publicamos»).
Hecho U17–U32 (todos los destinos pendientes de la primera parte, más
Esperas) y una corrección fuera de tablero que él marcó con captura (la
columna de nombres del cronograma dejaba ver el rombo al desplazar, 9f5fe3e).

Cifras finales (2026-10-04, ~09:55): build PASS; lib 821/821; electron 28/28;
visual-kit 39 (sin cambio, todas ajenas al loop); tokens 437 definidos;
qa:jerga sin vetados; qa:dialogos correctos; qa:bordes 8370 cajas sin roce;
qa:suelto 14622 textos en caja; qa:truncados 0 fuera de lo permitido a 1440
y 1180.

Excepciones que quedan a propósito: rótulos dentro de un anillo
(`.anillo-centro`), píldoras compactas del mes en el calendario, nodos
numerados de las etapas en Controles y riesgos, ficha que se arrastra en
Etapa del estudio.

Preguntas abiertas al dueño (ver «Decisiones abiertas»): barritas de color
de los eventos del mes y la edición en línea de Controles y riesgos (U31b).
Herramientas para retomar: `app/scripts/estetica/` (diagnostico.sh por rutas,
medir.sh por escenarios).
