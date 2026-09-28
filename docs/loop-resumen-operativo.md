# Loop del Resumen operativo

Estado vivo del loop indefinido declarado el 2026-09-28 a pedido del dueño:
«afinar y mejorar esta subtab al máximo, haz todas las pruebas, sométela a
todos los posibles casos y evalúa su robustez para mejorar, así como evalúa el
apartado estético y dale un look profesional».

Objeto: Panorama › Resumen operativo (`/panorama/resumen-operativo`),
`app/src/lib/resumen-operativo.js`, `app/src/modules/puerto/ResumenOperativo.jsx`,
`app/src/modules/puerto/resumen-operativo.css`. Incluye la tarjeta «Cambios
recientes» (`components/HistorialActividad.jsx`, `historial-actividad.css`),
que alimenta «Qué pasó».

## Reglas de cada vuelta

Una vuelta = una unidad del tablero: leer el encargo y `git status --short`
→ primera unidad pendiente → alcance breve → **medir antes con un número** →
corregir lo mínimo con tokens y componentes existentes → mutante si la unidad
trae prueba o gate (revertir y verlo en rojo) → gates → QA visual en `?demo`
→ commit atómico en español, sin push → línea en «Registro» (el hash de una
unidad se anota en el commit de la siguiente).

Casos de datos: se prueban con datos armados en `node --test`, nunca con los
datos reales. En `?demo`, las acciones destructivas se cancelan.

Parar solo si el dueño lo pide, si un gate falla por algo que exige una
decisión suya, o si el tablero queda vacío y un diagnóstico completo no
encuentra nada pendiente.

## Límites que vienen del producto

- Macros y micros como vocabulario; lenguaje llano, sin jerga (`qa:jerga`).
- Leer ≠ editar: la subtab es de lectura; solo «Mi orden» escribe (en ajustes).
- Sin segunda navegación; la subtab vive en Panorama.
- Identidad y tokens existentes; colores de salud iguales a Estado y alertas.
- Sin «…» ni textos que se salgan de su contenedor.
- Datos Pulso, trazabilidad y bitácora intactos.

## Línea de base (2026-09-28, tras 9b30f42)

- build: PASS · bundle productivo sin Kit visual (84 assets).
- lib: 566 pasan, 0 fallan. electron: 20 pasan.
- tokens: 422 usados, todos definidos.
- visual-kit: 60 fallas = 36 ajenas + 24 propias (18 en
  `resumen-operativo.css` y `historial-actividad.css` por literales px; 1
  contrato «La línea base no conserva la aceptación atómica multi-proyecto»
  por el cambio de condición en `aceptarCambiosLineasBaseCronograma`; resto
  ver U1).
- qa:jerga: sin términos vetados.
- qa:recorte (nuevo en U14): 86 composiciones, todo alcanzable.

## Tablero

| # | Unidad | Prioridad | Medida antes | Estado |
|---|---|---|---|---|
| U1 | visual-kit: dejar en 0 las fallas propias (px → tokens; contrato de línea base) | alta | 24 propias | ☑ 60 → 36 |
| U2 | Robustez de datos: proyecto sin fecha final, sin etapa, sin macros, entregables sin transiciones, fechas inválidas, historial corrupto, pausados, finalizados | alta | 29/100 casos fallaban | ☑ 0/100 |
| U3 | Fecha de referencia: reunión hoy, futura, solo particulares, «Contar desde» posterior a hoy, volver a la última reunión | alta | 1 prueba | ☑ 5/5 casos |
| U4 | Textos: frase en todos los niveles y plazos (vencido, hoy, mañana, sin fecha, 100 %), singular/plural de la apertura, sin «…» | media | 120 frases, 0 errores de forma, 4 de sentido | ☑ |
| U5 | Mi orden: arrastre con mouse, teclado, proyecto nuevo o eliminado, persistencia tras recargar | media | 1 de 5 fallaba (arrastre) | ☑ 0 de 5 |
| U6 | Estética 1440×900 tema claro: jerarquía, espaciado, alineación, densidad; frente a las otras subtabs de Panorama | alta | contenido corrido 96 px; radio 14 vs 16; sin sombra | ☑ alineado a 116–1428 |
| U7 | 1180×720 y ancho estrecho: sin desbordes ni choques (`qa:choques`) | alta | 0 desbordes, 0 choques; frase cortada en 502/658 px; controles 24×20 | ☑ |
| U8 | Tema oscuro | media | 17 textos ≥5,85:1; crítico = riesgo (mismo color) | ☑ |
| U9 | Accesibilidad: teclado, foco, `aria-expanded`, nombres, contraste | media | 11 focables con nombre y foco visible; 2 fallas | ☑ 0 fallas |
| U10 | Rendimiento con cartera grande (40 proyectos, 2000 actividades): ms de `resumenOperativo` | media | 325 ms | ☑ 59,5 ms |
| U11 | Coherencia: salud y avance iguales a Estado y alertas y a Vista general | media | demo 4/4 iguales | ☑ prueba permanente |
| U12 | Estados vacíos y extremos: 0 proyectos, todos bien, uno solo | media | vacío = <p> suelto; pausa sin ver | ☑ |
| U13 | Gates globales de UI sin regresión: `qa:estetica`, `qa:dialogos`, `qa:choques` | media | todos en verde; contenido recortado sin desplazamiento | ☑ |
| U14 | Prueba automática que detecte contenido recortado sin desplazamiento en vistas es-workbench (ningún qa:* lo vio) | alta | no existe | ☑ `qa:recorte` 86/86 |
| U15 | Pie del panel: la tarjeta final toca el borde inferior al desplazarse en ancho angosto (sin respiro) y revisar respiro a 1440 | baja | 0 px de respiro a 900 | ☑ 20/20/24 px |
| U16 | Revisión visual con el panel VISIBLE (capturas reales) en 1440 y 1180, cerrado y abierto, claro y oscuro, tras los cambios de U6–U15 | alta | capturas congeladas desde U7 | ☑ 1440 claro con captura; hallazgo → U31 |
| U17 | Cabecera de fila: chevron y botón «abrir» a la derecha se leen como dos controles sueltos; evaluar unificarlos o darles jerarquía | media | dos flechas a 12 px | ☑ |
| U18 | «Qué pasó»: también fechas de entregables y fecha final movidas; hoy solo macros y micros | media | fecha final no aparecía | ☑ |
| U19 | «Qué necesita» lleva a donde se actúa: cada alerta abre la sección del proyecto que la resuelve (plan, entregables, control y riesgos) | media | 13 tipos sin destino | ☑ 0 |
| U20 | Estados de interacción de la fila: hover, foco y presionado de la cabecera; cursor; transición | baja | cabecera sin hover ni active | ☑ |
| U21 | Al volver de «Ir a …» o «Ver proyecto», los proyectos abiertos se cierran: recordar cuáles estaban abiertos durante la sesión | media | 2 abiertos → 0 al volver | ☑ 2 → 2 |
| U22 | Desde Gestión › Reuniones, un acceso «Preparar con el Resumen operativo» antes de registrar la reunión de estatus | baja | no existe | ☑ |
| U23 | Batería completa de gates tras U1–U22: lib, electron, sync agentic, tokens, visual-kit, qa:estetica, qa:dialogos, qa:choques, qa:recorte, qa:jerga, qa:truncados | media | por medir | ☑ todo verde |
| U24 | «Siguiente paso» en «Cómo va» repite el plan de recuperación genérico y se solapa con «Qué necesita»: decidir si se muestra solo cuando aporta | baja | mismo texto en 4/4 proyectos de la demo | ☑ 0/4 |
| U25 | Pedido del dueño: «Este selector puede ser más elegante, además toma en cuenta que nuestras reuniones son semanales» → el periodo se elige por semanas | alta | selector de fecha genérico | ☑ |
| U26 | Pedido del dueño: «Y este contenedor tampoco se ve muy profesional» (barra de modos de orden) → orden dentro de la cabecera de la lista | alta | barra de página con 4 pestañas sueltas | ☑ |
| U27 | Los controles nuevos (periodo semanal y «Ordenar por») a 900 px y 1180 px: sin desbordes, alineados | media | por medir | ☑ 0 desbordes en 12 casos |
| U33 | Diagnóstico completo tras U1–U32: batería entera + capturas 1440 claro y oscuro con todo abierto | alta | — | ☑ abre U34–U36 |
| U34 | «Lo principal: presión de capacidad» es jerga: nombre del factor → «Sobrecarga del equipo» | media | 1 texto en 3 filas | ☑ |
| U35 | Demo: los 4 proyectos cierran el mismo día (deadline fijo 2026-09-30 en demo-dataset.js ~87) → «Fecha final» no ordena y el «próximo hito» es el cierre común | media | 4/4 iguales | ☑ 4 fechas distintas |
| U36 | «Siguiente paso» repite el mismo consejo de sobrecarga en 3 proyectos sin decir quién ni qué semana | media | 3 filas idénticas | ☑ |
| U37 | Demo sin movimientos en la última semana: «Qué pasó» siempre vacío en ?demo (no se puede revisar su diseño) | media | 4/4 vacíos | ☑ 2/4 con movimientos |
| U28 | Pedido del dueño: «cada una [debería] tener no solo su color identitario sino su emoji» → ícono del proyecto en cada fila | alta | solo franja de color | ☑ |
| U29 | Bug reportado por el dueño: nombres blancos e invisibles en el selector de proyecto; revisar otros contenedores emergentes con el mismo riesgo | alta | selector corregido; resto sin revisar | ☑ 451 menús, 0 textos bajo 3:1 |
| R1 | Ir y volver: `irA` + pila de retorno + píldora «Volver a …» + ⌘[; solo enlaces contextuales (nunca riel, menú, subtabs, selector de proyecto) | alta | no existe | ☑ |
| R2 | Señal al llegar: `useLlegada` + efecto «levita» + `data-destacable` en entregables, macros y micros | alta | 7 lectores dispares, ninguno temporal | ☑ visto en pantalla |
| R3 | Controles y riesgos consumen su id; Estado y alertas y Por revisar migrados | alta | `?control=`/`?riesgo=` nadie los lee | ☑ |
| R4 | Resto de enlaces cruzados migrados + selección de Estado y alertas recordada | media | ~40 enlaces sin origen | ☑ |
| R5 | `qa:llegada` + tabla `docs/navegacion-ir-y-volver.md` + pruebas de cobertura | media | no existe | ☑ 10/10 |
| U31 | «Siguiente paso» del plan de recuperación de capacidad dice «reasignación segura… trabajo táctico»: jerga (lib/health-actions.js) | baja | 1 texto | ☑ 2bb9814 |
| U32 | qa:choques con la demo al día: texto que desborda en la lista del día del Calendario (86/156 px) y «casi cabe» en Coordinación (10 px) | alta | 5 hallazgos | ☑ Sin choques |
| U38 | «Qué pasó» dice «pasó a en revisión»: frase forzada para cada cambio de estado de un entregable | media | 5 estados con la misma plantilla | ☑ una frase por estado |
| U39 | Final de la señal al llegar: verlo en marcha (debe bajar y desvanecerse a la vez, sin escalones) | alta | reiniciaba en 2 de 10 enlaces | ☑ 0 reinicios |
| U40 | «Qué pasó» vacío en CLI y DIG en la demo | media | 0/7 días con movimientos | ☑ 6/7 días |
| U41 | Diagnóstico completo en la nube: batería + capturas 1440 y 1180, claro y oscuro, todo abierto | alta | — | ☑ hallazgos U42–U43 |
| U42 | La apertura dice «1 actividad terminada» cuando en la cartera pasaron 6 cosas (solo contaba terminadas y entregadas) | media | 1 de 6 movimientos | ☑ 6 de 6 |
| U43 | «Qué viene»: las micros van sin verbo («28 set «Capacitación…»») junto a «Empieza «Trabajo de campo»» | baja | 5 de 7 líneas de SAT sin verbo | ☑ 0 de 7 |

## Reapertura en la nube (2026-09-28, noche)

Reabierto con `/preparar-loop-indefinido` en la sesión en la nube, cadencia
60 s («60 s») y la misma vara. Entorno: Linux, Chromium headless en
`/opt/pw-browsers/chromium` (exportar `ARTTRACKER_QA_CHROME` para los `qa:*`);
aquí las animaciones sí corren. Siguiente: U44.

| # | Unidad | Prioridad | Medida antes | Estado |
|---|---|---|---|---|
| U44 | Sonda de casos rotos (como U2) sobre lo nuevo: `fraseDeTransicion`, campo `cambio`, apertura de U42 y micros de U43 (transiciones sin `de`, estados raros, micro sin `dias` o con 3, fechas inválidas) | alta | 160 casos: 0 excepciones; micro de 3 días decía «(2 días)» | ☑ duración real |
| U45 | Contraste en oscuro de las líneas nuevas de «Qué pasó» y de la apertura (U8 midió antes de U42) | media | claro 4,56 · oscuro 5,85 (mín.) | ☑ sin hallazgos |
| U46 | 900 px y compacta con la demo nueva (CLI y DIG con «Qué pasó»): desborde, cortes y alineación | media | sin medir | ☑ sin hallazgos |
| U47 | Diagnóstico corto tras U38–U46: textos repetidos entre filas, «Ordenar por» con la demo nueva, teclado en «Qué pasó en» | media | sin medir | ☑ hallazgos U48 y U49 |
| U48 | «Siguiente paso» idéntico en SOC y DIG (comparten a Renzo) y sin decir qué mover | media | 2 filas iguales palabra por palabra | ☑ 0 iguales |
| U49 | «Qué pasó en» con teclado: al llegar a un extremo el botón se deshabilita y el foco cae en la página | media | foco en BODY en 2 de 2 extremos | ☑ 0 de 2 |

## Pendientes para la siguiente sesión (traspaso del 2026-09-28)

El loop quedó en pausa a pedido del dueño («vamos cerrando el reloj, commit,
subimos a GitHub y dejamos una lista de pendientes para que la sesión en la
nube siga»). Para retomarlo: leer este archivo y seguir «Reglas de cada
vuelta», una unidad por vuelta, con la demo (`?demo`) y los gates de
`CLAUDE.md` (incluye `qa:recorte` y `qa:llegada`).

1. **Decisión del dueño, no tocar sin respuesta:** ¿cambiar la barra de modos
   en las demás secciones de Panorama? (ver «Decisiones abiertas»).
2. ~~**U38 · redacción de estados en «Qué pasó»**~~ hecho (ver Registro).
3. ~~**U39 · final de la señal al llegar**~~ hecho (ver Registro).
4. ~~**U40 · Qué pasó en CLI y DIG**~~ hecho (ver Registro).
5. ~~**U41 · nuevo diagnóstico completo**~~ hecho; sus hallazgos U42 y U43 también.
6. **Fuera de esta subtab, anotado:** «Kickoff» es anglicismo en el nombre de
   una macro de la demo (CLI); otros nombres de factores de salud («Exposición
   de riesgos», «Conducción sin asignar») podrían decirse más llano.
7. **qa:choques en Linux (sesión en la nube):** 8 hallazgos, los mismos con y
   sin U40 (Estado y alertas › Por proyecto: el puntaje «78» desborda 6 px y
   queda pegado al botón «Abrir», en escritorio y compacta; «casi cabe» en el
   Gantt, Proyección de carga y Coordinación compacta). En el Mac daba «Sin
   choques»: parecen métricas de las fuentes de Linux. Verlos en el Mac antes
   de tocar nada; si aparecen allí, cada uno es una unidad.

## Decisiones abiertas

- ¿Cambiar también la barra de pestañas de modos en las demás secciones de Panorama? El dueño la encontró poco profesional en el Resumen operativo; no se toca sin su decisión.

## Registro

| Fecha | Unidad | Commit | Evidencia |
|---|---|---|---|
| 2026-09-28 | Base | db81d8a, 9b30f42 | Cronograma estricto/flexible e historial; Resumen operativo. |
| 2026-09-28 | Tablero | 97c4157 | Loop abierto, cadencia 60 s. |
| 2026-09-28 | U1 | 5923d22 | visual-kit 60 → 36 (solo ajenas); mutante: volver a la condición vieja hace fallar el contrato. |
| 2026-09-28 | U2 | ec7b8b6 | Sonda de 100 casos rotos: 29 → 0 fallas (excepciones y «undefined»). Fecha «2026-13-40» ya no se lee como 9 feb. Pausados: antes contaban como activos; ahora «En pausa», al final y fuera de la salud. Mutante: sin datosSeguros fallan 2 pruebas. |
| 2026-09-28 | U3 | a2445d0 | 5 casos de reuniones correctos; el selector no deja elegir días futuros; la lógica acota una fecha futura a hoy e ignora una inválida (mutante: sin el acote falla 1 prueba). El botón decía «Volver a la última reunión» sin reuniones: ahora «Volver a la última semana» o «Volver a la reunión del …». |
| 2026-09-28 | U4 | f123eae | Matriz de 120 frases sin errores de forma. Corregido: «en curso» → «a tu cargo» (incluye pausados), «ambos» con dos, sin «se esperaba» en pausa, y la fila muestra la frase sin repetir la salud de la etiqueta. |
| 2026-09-28 | U5 | abc9470 | Flechas: extremos deshabilitados y el foco queda en la fila movida. El arrastre no reordenaba si se soltaba antes de repintar (id en estado): ahora el id va en una ref y en dataTransfer; con drag simulado la última pasó a primera. Borrados ignorados, nuevos al final (prueba). |
| 2026-09-28 | U6 | 08f0bdf | Antes: columna centrada de 72rem, contenido en x=212 frente a 116 de la barra y del resto de Panorama; radio 14 px y sin sombra. Ahora: dos columnas como Estado y alertas (lista 116–1076, panel fijo 1092–1428), radio y sombra de las regiones. Detalle sin cajas dentro de cajas. Pendiente para U7: el panel pasa arriba bajo 1100 px. |
| 2026-09-28 | U7 | 1f9b9af | 1180×720 y 900×800, cerrado/abierto/Mi orden: desborde 0, fuera del contenedor 0, choques 0, cortes visibles 0. qa:choques: ruta sin choques en escritorio y compacta. Mejoras: la frase usaba 502 de 658 px por el balanceo de líneas (ahora text-wrap: pretty, llega a 789/827); controles de orden 24×24, centrados y con hover. |
| 2026-09-28 | U8 | 46f274a | Oscuro: 17 textos medidos, mínimo 5,85:1. Etiquetas de salud en claro y oscuro ≥5,15:1. «En situación crítica» tenía el mismo color que «En riesgo»: ahora rojo sólido (--danger con --on-primary), 6,29:1 claro y 6,34:1 oscuro. |
| 2026-09-28 | U9 | 4dbd67c | 11 elementos focables, todos con nombre y foco visible (outline 2px). Fallas corregidas: botón de proyecto sin aria-controls (ahora apunta al detalle cuando está abierto) y salto H1→H4 (ahora H2 por proyecto y H3 por bloque). «Cerrar calendario» parecía tabulable pero está en un popover con display:none (falso positivo). |
| 2026-09-28 | U10 | 062c9f2 | Cartera de 40 proyectos, 400 macros, 1600 micros con 20 cambios c/u, 300 notas: 325 → 59,5 ms (mediana de 5). Capacidad del equipo calculada una vez (238 ms → 2 ms en salud), datos normalizados e indexados por proyecto una vez, historial filtrado al periodo antes de formatear, fechaValida sin crear Date (perfil: parseISO/fechaValida dominaban). |
| 2026-09-28 | U11 | f75a44f | En ?demo, salud y puntaje del Resumen = Estado y alertas en 4/4 (todos 68, poco discriminante). Prueba permanente con 8 proyectos de avance distinto: puntaje = evaluarSaludCartera, avance = progresoProyecto, etiqueta igual salvo «En pausa». Mutante (puntaje+1): falla. Sin diferencias que corregir. |
| 2026-09-28 | U12 | 6b1750f | Sin proyectos: antes un <p> suelto bajo la cabecera de lista; ahora EmptyState de la app y sin cabecera ni lista vacía (no visto en pantalla: la demo no puede quedar sin proyectos; revisado en el JSX). Pausa verificada en ?demo pausando un proyecto: va al final, «En pausa», apertura «3 en riesgo y 1 está en pausa», conteo con 5.ª casilla a lo ancho (294/294 px). Textos de uno solo, todos iguales y dos: cubiertos por pruebas de U4. Crítico: color medido en U8. |
| 2026-09-28 | U13 | 13a66bf | qa:estetica, qa:dialogos, qa:choques y qa:jerga en verde; se agregaron ?modo=mio y ?modo=etapa a las rutas de QA (6 composiciones sin choques). Diagnóstico de cierre: .page-frame-body.es-workbench recorta (overflow: clip) y la vista crecía a 1689 px en 863 visibles SIN poder desplazarse: con «Abrir todos» los últimos proyectos eran inalcanzables. Ahora la lista tiene desplazamiento propio (1440: baja 818 px hasta la última) y en angosto todo baja junto. Ningún qa:* lo detectaba → U14. |
| 2026-09-28 | U14 | 965ef89 | Nuevo `npm run qa:recorte` (scripts/qa-recorte.mjs): recorre todas las rutas a 1440×900 y 1180×720, y de nuevo tras «Abrir todos»; busca piezas bajo el recorte de .es-workbench sin ancestro desplazable. Toda la app: 86 composiciones en verde. Mutante (sin overflow-y en .resumen-principal): 6 rojas, 37–51 piezas fuera de alcance. |
| 2026-09-28 | U15 | 35c85a9 | Respiro al pie tras desplazar al final: 1440 y 1180 = 20 px; 900 = 0 → 24 px. Causa: en angosto la fila de la lista se comprimía a 299 px (min-height: 0 en un grid de altura fija) y el contenido se derramaba; su padding inferior quedaba a media lista. Ahora min-height: auto bajo 1100 px. qa:recorte y qa:choques de la ruta en verde. |
| 2026-09-28 | U17 | (en el commit de U18) | Antes: flecha de desplegar (x=991) y botón «abrir» con otra flecha (x=1017) a 12 px, ambos solo ícono. Ahora la flecha de desplegar va a la izquierda del nombre (x=133, a la derecha cerrada y abajo abierta) y el botón dice «Ver proyecto →». Frase alineada con el nombre (x=155). qa:choques, qa:recorte, jerga y visual-kit en verde. |
| 2026-09-28 | U17 | a0359d5 | (ver fila anterior) |
| 2026-09-28 | U18 | (en el commit de U19) | La fecha final no tiene historial: se muestra en «Cómo va» frente a la del plan aprobado («se postergó 10 días frente al plan aprobado (20 oct)», en rojo si se posterga). Entregables: su fecha sigue a su macro o micro, así que ya aparece como «Se movió «Macro»»; su cambio de estado ya aparecía. Prueba con postergada, adelantada, sin plan y fecha inválida; mutante (signo invertido) falla. |
| 2026-09-28 | U19 | e93ba06 | Cada alerta de «Qué necesita» lleva un enlace «Ir a …» a la sección que la resuelve (13 tipos: cronograma, entregables, controles y riesgos, funciones, pendientes de bitácora, proyección de carga, calendario). La prueba lee los tipos de attention.js y exige destino para todos menos «oportunidad». En ?demo, «Ir al cronograma» llegó a /proyectos/<id>/cronograma. qa:choques y jerga en verde. |
| 2026-09-28 | U20 | 1d4c7f2 | La cabecera de la fila (botón completo) no tenía hover ni active: solo cambiaba la flecha. Ahora fondo --surface-ice al pasar y --surface-mist al presionar, con transición --dur-fast (la app ya respeta prefers-reduced-motion). Frase sobre el fondo de hover: 5,45:1. «Ver proyecto» (btn-ghost), «Ir a …» y flechas de orden ya tenían hover y foco. Verificado por CSSOM: el panel del navegador sigue oculto. |
| 2026-09-28 | U21 | 44a394f | Con 2 proyectos abiertos, «Ir al cronograma» y volver dejaba 0 abiertos; ahora 2 (sessionStorage arttracker:resumen-abiertos, con try/catch y filtrando proyectos que ya no existen). Con el dato guardado roto, la vista abre con todo cerrado sin fallar. qa:recorte y visual-kit en verde. |
| 2026-09-28 | U22 | 19b283b | Botón «Preparar la reunión» (nombre accesible «Preparar la reunión con el Resumen operativo») junto a «Registrar reunión de estatus» en Gestión › Reuniones; navega a /panorama/resumen-operativo. Enlace contextual, no segunda navegación. qa:choques de /gestion-area/reuniones en escritorio y compacta sin choques; jerga y visual-kit en verde. |
| 2026-09-28 | U23 | (en el commit de U25) | lib 576/0 · electron 20 · sync agentic ok · tokens 421 ok · visual-kit 36 (ajenas) · qa:estetica, qa:dialogos, qa:choques, qa:recorte, qa:jerga en verde · qa:truncados 18 en 14 rutas, 0 ilegibles (censo). Sin retrocesos. |
| 2026-09-28 | U25 + U26 | 4e8482f | U25: el selector de fecha se reemplazó por un control semanal «Qué pasó en: ‹ La última semana · Desde el 21 set ›»; por defecto cuenta desde la última reunión de estatus y se amplía de a una semana (hasta 12 más); no avanza más allá de la última reunión. U26: se quitó la barra de modos de la página en esta sección; el orden va en «Ordenar por» en la cabecera de la lista, junto a «Abrir todos» (sigue en la URL ?modo=). Cabecera y panel arrancan a la misma altura (y=59). qa:choques, qa:recorte, qa:estetica, jerga y visual-kit en verde. Sin captura: el panel del navegador sigue oculto. |
| 2026-09-28 | U24 | aac9bd8 | «Siguiente paso» era el mismo texto genérico en 4/4 proyectos y todos tenían 2–3 items en «Qué necesita». Ahora solo aparece cuando «Qué necesita» está vacío: 0/4 repetidos. |
| 2026-09-28 | U29 (1.ª parte) | (commit anterior) | Selector de proyecto: el nombre heredaba el color del contenedor emergente de Astryx (blanco cuando su tema quedaba en oscuro con la app en claro). Ahora color: var(--text) en el panel y en el nombre; con los temas mezclados a propósito sale #162320. Pendiente: barrer otros popovers con texto sin color propio. |
| 2026-09-28 | U28 | (en el commit siguiente) | Ícono del proyecto (IconoProyecto, tamaño estándar) junto al nombre en las 4 filas, centrado con el nombre; la frase alineada bajo el nombre (x=171). Prueba: el resumen entrega icono y color. |
| 2026-09-28 | Demo | (commit anterior) | Demo anclada a la semana actual; salud SAT riesgo 69, CLI observación 78, DIG y SOC bien 88. |
| 2026-09-28 | R1 | 5462861 | lib/retorno.js (pila con tope 5, etiqueta por sección y proyecto, lugar = sección sin filtros, vaciado al llegar a otro lugar sin marca de salto) + app/ir-a.jsx (useIrA, useRetornoEnShell, VolverA). En ?demo: «Ir a …» del Resumen operativo → píldora «Volver a Resumen operativo» → vuelve con los 4 proyectos abiertos y el scroll en 500/500 px; ⌘[ vuelve; ✕ vacía la pila y se queda; ir a otra sección por cuenta propia vacía la pila. Hallazgo: los menús cerrados de Astryx cuentan como role=dialog aria-modal → el atajo solo se bloquea con diálogos visibles. Migrados: Resumen operativo («Ir a …», «Ver proyecto») y Reuniones («Preparar la reunión»). |
| 2026-09-28 | R2 | eec35fd | app/llegada.js: useLlegada (espera [data-destacable], centra, foco, data-llegada 2,52 s, anuncio «Aquí: …», limpia el estado; «No encontré…» a los 3 s) + senalar(). CSS «levita» en theme.css (translate + anillo --p-color que pulsa; contorno fijo para movimiento reducido). Marcados: filas de entregable (se quitó data-destacado pegado), filas del Plan, barras del Gantt; sus lectores de ?entregable/?actividad usan senalar. attention.js: la alerta de actividades lleva a la más atrasada (?actividad=kind:id) y destacarDeAtencion(item). Error hallado: consumir ?actividad/?nuevo con setSearchParams perdía location.state → ahora lo conserva. En ?demo el destacar se consumió a los 1,5 s sin aviso de «No encontré» (elemento hallado); la animación no se pudo ver: panel oculto, rAF congelado. |
| 2026-09-28 | R2 (ajuste) | (commit siguiente) | Panel visible: la señal funcionó (micro «Ajuste de preguntas filtro» con foco, inspector abierto, píldora abajo al centro). El dueño: «La animación no se ve profesional, se ve como un borde negro no muy amigable» → el anillo sólido caía en --primary casi negro. Ahora: sin contorno; tinte suave (inset) + halo difuso del color que se expande y se apaga + leve elevación; el tinte se desvanece al final; con movimiento reducido, tinte fijo. |
| 2026-09-28 | R3 | d35b72e | irA deduce qué señalar de la dirección (destacarDeRuta: entregable, control, riesgo, entrada, evento, persona, oportunidad, actividad=kind:id) → cada enlace migrado señala sin código extra. Controles y riesgos marcados (ControlProyecto). Estado y alertas: «Abrir …» y «Por revisar» por irA. En ?demo: «Abrir 2 macros o micros fuera de fecha» → micro señalada, «Volver a Estado y alertas», vuelta OK, sin «No encontré»; «Control en revisión» → control:productos teñido con el color del proyecto dentro de su columna. Error hallado y corregido: PorRevisar usaba irA fuera de su alcance (ReferenceError en el clic; la compilación no lo detecta). Riesgos: sin casos en la demo. |
| 2026-09-28 | R4 (1.ª parte) | 53ccf55 | Panorama: todo navegar/abrirProyecto/abrirCalendario del contenido pasa por irA (el cambio de subtab no). Proyectos: enlaces entre secciones del proyecto (ficha → plan, cronograma, entregables, funciones…), inspector del Gantt → Plan con la actividad; `navegar` queda para correcciones con replace. App: useAbrirContextual para Calendario, Equipo, Carga, Gestión y la bitácora desde Proyectos (setEquipoSeccion y selector siguen primarios). Calendario → cronograma con ?actividad. Vista general → Carga actual con ?persona y filas de persona marcadas. En ?demo: fecha clave → entregable señalado; persona → fila señalada; ficha → «Volver a Ficha del proyecto de SAT-2026»; riel → sin píldora y pila vacía. qa:choques: 5 hallazgos nuevos por la demo al día (U32), no por este cambio. |
| 2026-09-28 | U32 | bab89fe | Lista del día del Calendario: el título y los datos (hora, tipo, proyecto) bajan de línea en vez de «…» que igual se desbordaba. Coordinación compacta: el vacío con su botón medía 219 px en 209; se quitó margen vertical al vacío de esa región. qa:choques «Sin choques»; qa:recorte del Calendario en verde. |
| 2026-09-28 | Pedidos del dueño | 55a5f02 | «Este me debería llevar al plan de trabajo»: en Línea de tiempo, «Abrir plan de trabajo» del detalle solo abría el cronograma del proyecto (Panorama no pasaba onIrAFicha). Ahora va al Plan de trabajo de ese proyecto con la actividad señalada (verificado: Kickoff → /proyectos/<CLI>/plan-trabajo, señalada). «La animación de resalte tiene buen inicio pero su final es muy abrupto»: 3,36 s (antes 2,52), entra rápido y la segunda mitad solo desvanece tinte y sombra con curvas suaves (ease-inout, ease-std); la marca se quita en animationend (antes con un temporizador que podía cortar). No se pudo muestrear la curva: panel oculto. |
| 2026-09-28 | R4 (2.ª parte) | 5f89a12 | Coordinación: actividades y compromisos de actividad → Plan con ?actividad=kind:id. Carga (diagnóstico de capacidad): actividad del día → Plan con la actividad (antes a la ficha). Bitácora: entradas marcadas (entrada:<id>) en el diario y en Pendientes; sus lectores de ?entrada usan senalar una sola vez por entrada; se quitó .is-causal pegado. En ?demo: «Abrir Seguimiento abierto en bitácora» → Pendientes con la entrada, píldora «Volver a Estado y alertas», sin «No encontré». Consola sin errores. qa:choques, qa:recorte, qa:dialogos, qa:jerga en verde; visual-kit 36. |
| 2026-09-28 | R4 (3.ª parte) | 431a120 | Estado y alertas recuerda la alerta seleccionada en la sesión: seleccionar «2 macros…» → Abrir → Volver → el detalle sigue mostrando esa alerta. Calendario: pastillas de evento y filas del día marcadas con su id (evento:<id>, macro:<id>…), y un ?evento= que llega con el Calendario ya abierto ahora se aplica (antes solo al montar). Oportunidades marcadas. Llegada al Calendario sin probar en pantalla: la demo no trae un enlace directo a un evento. |
| 2026-09-28 | R5 + pedidos | 9137658 + 43ff88d | qa:llegada: 10 enlaces (alertas, Por revisar, Resumen operativo) llegan, muestran «Volver», señalan sin «No encontré», el tinte termina en 0,00 y «Volver» regresa; cambio voluntario sin píldora. Mutante: sin data-destacable en controles → «No encontré» en el control. Evidencia falsa hallada y corregida: el control no leía colores oklab() y no medía el tinte. Pedidos del dueño: (1) «la parte final… se sigue sintiendo clunky… varios descensos diminutos»: la bajada de 2 px iba sin capa (saltos de píxel) y en otro tramo que el desvanecido → ahora un solo tramo cubic-bezier(.45,0,.2,1) desde el 45 %, bajada y tinte juntos, capa propia (will-change); muestreo: -2 → -1,85 → -1,18 → -0,48 → -0,16 → 0 px con el tinte 0,11 → 0 a la par. (2) «que los fills de una selección como en alertas sean de color naranja o verde no se parece muy profesional»: selección y hover neutros en Estado y alertas (alertas y por proyecto); el color queda en la franja. qa:estetica: la píldora usaba --shadow-med (fuera de la escalera) → --shadow-popover; contrastes bajos surgidos con la demo al día corregidos (estado «En observación», funciones, «ajustes sugeridos»). |
| 2026-09-28 | U31 jerga en el consejo de capacidad | 2bb9814 | «Aplicar una reasignación segura o mover trabajo táctico antes del pico previsto» → «Pasar actividades a quien tenga días libres o mover las que pueden esperar a después de la semana más cargada». Evidencia falsa evitada: el veto nuevo de qa:jerga no dio rojo con el mutante porque la demo no activa el factor de capacidad en las rutas medidas → prueba de lib health-actions.test.js (mutante: 1 falla). lib 585/0 · qa:jerga sin vetados. |
| 2026-09-28 | U29 textos invisibles en menús emergentes | (este commit, solo registro) | Sonda en ?demo, 38 rutas × claro y oscuro: abre hasta 8 botones con aria-haspopup o aria-expanded por ruta (451 menús abiertos) y mide el contraste de cada texto contra su fondo compuesto. 0 textos bajo 3:1. Evidencia falsa descartada: «Usar esta fecha» salía 1,02:1 porque la sonda no veía el fondo degradado de .btn-cta y el botón estaba deshabilitado; con eso contemplado, 0. El arreglo de c4f3663 (selector) era el único caso. Sin cambios de código. |
| 2026-09-28 | U27 controles a 900/1180/1440 | 8d93e02 | Sonda u27.mjs: 3 anchos × 2 temas × (por defecto, Mi orden) = 12 casos; periodo y «Ordenar por» dentro de su contenedor (0 px de desborde), flechas del periodo centradas (±1 px), sin palabras partidas. Hallazgo por captura: a 900 px las cifras de la cabecera («4 activos · 1 con sobrecarga · próximo hito 9 dic») se partían y la línea divisoria quedaba sola al inicio de la segunda línea → bajo 960 px se separan solo por espacio y caben en una línea. tokens 423 ok · visual-kit 36 · Sin choques · estética en orden. |
| 2026-09-28 | U33 diagnóstico + U34 | 760afac | build PASS 84 · lib 585/0 · electron 20. Capturas con todo abierto: jerarquía y alineación correctas en claro y oscuro; hallazgos U34–U37. U34: el factor «Presión de capacidad» pasa a «Sobrecarga del equipo» (health-actions.js y project-health.js); qa:jerga y health-actions.test.js vetan «presión de capacidad». Los planes guardados se ligan por factorId: no se toca ningún dato. |
| 2026-09-28 | U35 demo con fechas finales propias | 7bd534a | Antes: 1 fecha final para 4 proyectos (9 dic). Después, con hoy 28 set: SOC 20 nov, SAT 4 dic, DIG 18 dic, CLI 22 ene; «Fecha final» ordena SOC → SAT → DIG → CLI. DIG evitado en 25 dic (feriado). Salud sin cambios (88/69/88/78). Batería completa tras U34 y con la demo nueva: build PASS 84 · lib 585/0 · electron 20 · recorte ✓ · diálogos ✓ · jerga sin vetados · Sin choques · llegada 10/10 · estética en orden. |
| 2026-09-28 | U36 siguiente paso con quién y cuándo | efde195 | Antes: 3 de 3 filas con el mismo consejo general. Después: «Kamila tiene 7 días de más la semana del 12 oct: …» (CLI) y «Renzo tiene 12 días de más la semana del 12 oct: …» (SOC y DIG, que comparten a Renzo). presionProyecto expone el pico (persona, semana, días de más); siguientePaso() cae al consejo general si el factor principal es otro, la persona no existe o no hay pico. Prueba nueva (6 casos; mutante: 1 falla). lib 586/0 · jerga sin vetados · Sin choques. El consejo guardado en planes de recuperación no cambia. |
| 2026-09-28 | U37 demo con movimientos recientes | (este commit) | Causa: las marcas de hora de los mutadores salían del reloj real y, al correr la demo 10 semanas, quedaban en el futuro (7 dic): el informe en revisión nunca entraba en «Qué pasó». Arreglo: `enFecha(fecha, paso)` fija esas marcas en una fecha del guion; nuevos movimientos: «Supervisión de campo» movida un día con motivo (SAT) y «Revisión de instrumentos» terminada (SOC). Antes 0/4 proyectos con «Qué pasó»; después 2/4; 0 marcas en el futuro con hoy lunes, miércoles o viernes. Salud igual el 28 set. lib 586/0 · build PASS · jerga · Sin choques · llegada 10/10 · estética en orden. Captura 1440 claro revisada. |
| 2026-09-28 | U38 frases de estado en «Qué pasó» | 7f3e225 | Antes: 5 estados con la plantilla «X pasó a <estado>» («pasó a en revisión»). Ahora `fraseDeTransicion`: «Empezó el trabajo en», «se envió a revisión», «Se aprobó», «Se entregó», y el retroceso como vuelta («volvió a pendiente», «Se reabrió», «volvió a revisión», «Se deshizo la entrega»). Prueba de 10 transiciones; mutante (retroceso invertido): 2 fallan. En ?demo (sesión en la nube, Chromium headless): «Informe de trabajo de campo» se envió a revisión, sin errores de consola. lib 586/1 (la falla es pulso-reference: el .xlsx de `referencias/` no está versionado y falta en la nube) · electron 19 + 1 omitida · build PASS 84 · sync ok · jerga sin vetados · Sin choques. |
| 2026-09-28 | U39 la señal al llegar se reiniciaba | 1183be0 | Muestreo cuadro a cuadro en Chromium headless (las animaciones sí corren): al llegar al Plan la señal subía a −1,8 px y a los ~190 ms volvía a 0 y arrancaba de nuevo, porque `senalar` se llamaba dos veces (el lector de `?actividad` y `useLlegada`) y cada llamado quitaba y reponía la marca; el temporizador del primero además cortaba el segundo al 94 %. Ahora `senalar` no reinicia una señal en curso (WeakSet). Después: 0 reinicios, marca quitada en animationend (3350/3360 ms); tras el pico, bajada y tinte monótonos (salto máx. 0,05 px por cuadro, 0 cuadros quietos): −2 → −1,43 → −0,51 → −0,14 → 0 px con tinte 0,11 → 0,08 → 0,03 → 0,01 → 0. `qa:llegada` detecta ahora el reinicio (tinte que baja y vuelve a subir); mutante (sin el arreglo): 2 de 10 en rojo («Ir al plan de trabajo» y «Abrir 2 macros o micros fuera de fecha»); con el arreglo 10/10. recorte ✓ · estética ✓ · diálogos ✓ · build PASS. |
| 2026-09-28 | U40 movimientos de CLI y DIG en la demo | e4cfee2 | Medido con «hoy» de lunes a domingo: CLI y DIG tenían 0/7 días con «Qué pasó». Ahora DIG entra a Planificación el lunes previo («Pasó a la etapa Planificación») y el fin del Kickoff de CLI se mueve 2 días con motivo el viernes previo («fin del 23 oct al 27 oct · Motivo: La contraparte pidió dos días más para revisar el plan de trabajo»): 6/7 días cada uno (CLI falta el sábado, DIG el domingo). Salud idéntica los 7 días (p. ej. el 28 set 69/78/88/88) y frases iguales. Primer intento descartado: mover el inicio del Kickoff al 13 oct lo sacaba de «Qué viene» y bajaba la sobrecarga de Kamila de 7 a 6 días. lib 586/1 (xlsx ausente) · build PASS · jerga · recorte · llegada 10/10 · Sin choques en la ruta. `qa:choques` completo en la nube: 8 hallazgos que ya estaban antes del cambio (ver pendiente 7). |
| 2026-09-28 | U41 diagnóstico | (en el commit de U42) | Nube (Linux, Chromium headless): build PASS 84 · lib 587/1 (solo pulso-reference: falta el .xlsx de `referencias/`, no versionado) · electron 19 + 1 omitida · sync ok · tokens 423 ok · visual-kit 36 (ajenas) · qa:jerga, recorte, estetica, dialogos en verde · llegada 10/10 · truncados 34 en 17 rutas, 0 ilegibles (en el Mac eran 18/14: fuentes) · choques de la ruta sin choques; completo, 8 que ya estaban (pendiente 7). Capturas 1440 y 1180 en claro y oscuro con todo abierto (3 y 4 alturas de desplazamiento): sin cortes, sin textos invisibles, sin errores de consola; jerarquía y alineación correctas. Hallazgos: U42, U43. Nota para QA: `goto('/?demo#/…')` tras `/?demo` solo cambia el hash; para aplicar el tema guardado hay que recargar. |
| 2026-09-28 | U42 la apertura resume todo lo que pasó | a1e324d | Antes, con la demo el 28 set: «Desde el 21 set: 1 actividad terminada.» (1 de 6 líneas de «Qué pasó»). Ahora cuenta terminadas, entregas, aprobados, enviados a revisión, otros cambios en entregables, cambios de etapa y fechas movidas: «Desde el 21 set: 1 actividad terminada, 1 entregable enviado a revisión, 1 cambio de etapa y 2 fechas movidas.» Las entregas ya no se reconocen por el texto («Se entregó…») sino por el campo `cambio` del hecho. Cabe en el panel a 1440, 1180 y 900 (0 px de desborde). Prueba nueva; mutante (sin las fechas movidas): 1 falla. lib 587/1 · build PASS · Sin choques · jerga · recorte. |
| 2026-09-28 | U43 micros con verbo en «Qué viene» | 39a0635 | Antes: 4 micros de SAT solo con su nombre («28 set «Capacitación de encuestadores»») entre «Empieza…» y «Termina…»: no se sabía si empezaban o vencían. Ahora «Se hace «X»» y, si ocupan dos días, «(2 días)». Cabe a 1180 (la más larga baja a una segunda línea alineada). Prueba nueva; mutante (sin la duración): 1 falla. lib 588/1 · build PASS · Sin choques · jerga · recorte. |
| 2026-09-28 | U44 sonda de casos rotos sobre lo nuevo | 6039351 | 160 casos (16 formas de `transiciones` × 6 nombres, 10 micros × 6 nombres, 4 transiciones sueltas): 0 excepciones, 0 textos con undefined/null/NaN/«»/«, y». Hallazgo: una micro de 3 días (o de 1,5) salía «(2 días)» porque el texto suponía 2 si inicio ≠ fin. Ahora dice la duración como la cuenta rangoMicro (1,5 → 2, inválida → 1): «Se hace «Larga» (3 días)». Prueba ampliada; mutante (volver al «(2 días)» fijo): 1 falla. lib 588/1 · build PASS · jerga. |
| 2026-09-28 | U45 contraste de lo nuevo | (solo registro) | Sonda a 1440 con todo abierto, claro y oscuro: 139 textos por tema, color compuesto con la opacidad heredada sobre el fondo real (canvas, así lee oklab/color()). Subtab: mínimo 4,56:1 en claro («Y 1 más», vacíos y cifras tnum) y 5,85:1 en oscuro; «Qué pasó», «Motivo: …», «Qué viene» y la apertura de U42 (5,62:1 claro) sobre 4,5. Evidencia falsa descartada: 6 textos del riel a 1:1 son `.riel-c-texto` con opacidad 0 a propósito (aparecen al pasar el cursor), fuera de la subtab. Sin cambios de código. |
| 2026-09-28 | U46 angosto y compacta | (solo registro) | 760, 900 y 1024 px con todo abierto: 0 desbordes fuera de `.sr-only`, página sin desplazamiento horizontal (0 px). `.resumen-operativo` asoma 4 px del marco bajo 1100 px por su margen negativo intencional (compensado con relleno para no cortar sombras; el contenido queda en x=116 como en 1440). Panel arriba, apertura de U42 en 2 líneas a 900 y 760, «Qué pasó» y «Qué viene» alineados. qa:choques de la ruta (escritorio y compacta, 6 composiciones) sin choques; qa:recorte en verde. Sin cambios de código. |
| 2026-09-28 | U47 (a, b) + U48 siguiente paso con lo que le toca | 2b21f55 | (b) «Ordenar por» con la demo nueva: atención SAT 69 → CLI 78 → SOC 88 → DIG 88 (empate por fecha final), fecha SOC → SAT → DIG → CLI, etapa CLI → DIG → SAT → SOC; «Mi orden» sin guardar = atención. Coherente. (a) Repetidas: SOC y DIG decían igual «Renzo tiene 12 días de más la semana del 12 oct: pasa actividades…». Primer intento descartado: sumar los días que pide el proyecto no distinguía (ambos 5). Ahora `siguientePaso(data, salud, proyectoId)` nombra las actividades abiertas de esa persona en ese proyecto esa semana: «…; aquí le toca «Procesamiento de datos»: pásala a quien tenga días libres o muévela si puede esperar» (SOC) frente a «Diseño de instrumento» (DIG); con dos, «le tocan «A» y «B»»; con más, «y N más»; sin proyecto o sin actividades, el texto de antes. `actividadesDe` tolera colecciones ausentes. Prueba con hecha, de otra persona, de otro proyecto y de la semana siguiente excluidas; mutante (sin el límite de fin de semana): 1 falla. lib 588/1 · sonda U44 160/0 · build PASS · jerga · Sin choques. |
| 2026-09-28 | U47 (c) + U49 foco en el periodo | (este commit) | (c) ‹ «Ampliar una semana» y › «Acortar una semana» tienen nombre, foco visible (outline 2 px sólido), Enter cambia el periodo («La última semana» → «Las últimas 2 semanas · Desde el 14 set») y el texto se anuncia (aria-live). Hallazgo: al volver al mínimo con › (o llegar a 13 semanas con ‹) el botón queda `disabled` y el foco caía en BODY. Ahora `moverPeriodo` pasa el foco al otro botón solo si el que se usó tenía el foco (el clic con ratón no mueve nada). Sonda u49.mjs: sin el arreglo, BODY en los 2 extremos; con él, «Ampliar una semana» y «Acortar una semana». build PASS · visual-kit 36 · Sin choques · diálogos. |
