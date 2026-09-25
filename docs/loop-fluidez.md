# Loop de fluidez

Registro del loop de mejora continua pedido por el dueño el 2026-09-25: que
ArtTracker se sienta fluido, fácil de manejar e intuitivo, animado pero
dinámico, nunca lento ni difícil de entender. Una mejora pequeña por
iteración, verificada y commiteada por separado (sin push).

**Prioridad 1 (pedido explícito):** el manejo de macros y micros se siente
torpe. No queda claro qué contiene cada una ni cómo alternar entre ellas, y
faltaba arrastre o apoyo visual para reorganizarlas.

Nota de QA: con el panel del navegador integrado oculto, las capturas y
`requestAnimationFrame` se congelan (≈1 fps); medir con `PerformanceObserver`
(`longtask`) o con el panel visible.

Verificación por iteración: `npm run build` (fuera del sandbox),
`node --test app/src/lib/*.test.js`, `check-visual-kit` sin fallas nuevas
contra la base (41 fallas previas conocidas) y QA en el navegador con `?demo`.

## Hecho

| # | Mejora | Archivos | Evidencia |
|---|--------|----------|-----------|
| 0 | Macro arrastrable a otra fase (sobre una macro: antes de ella; sobre la fase: al final, también vacía). Asa visible aunque sea la única macro de su fase. | `mutators.js` (`moverMacroAFase`), `Proyectos.jsx` | commit `daf2126`; 2 pruebas nuevas; QA con fase vacía «Planificación e insumos» |
| 21 | «Nuevo proyecto» dice qué falta: junto a los botones, «Para crear el proyecto falta: nombre, código, fecha final.», que se actualiza al completar y desaparece cuando el botón se habilita. Antes el botón quedaba apagado sin explicar que faltaba la fecha final. | `Proyectos.jsx`, `proyectos.css` | QA: 3 campos → 1 → sin aviso y botón habilitado; cancelado sin crear |
| 20 | Plan vacío con dos caminos: «Nueva fase» e «Importar cronograma Excel»; el segundo lleva al Cronograma con el importador ya abierto (`?importar=1`, que se retira de la URL al abrir). Antes el plan vacío no mencionaba el importador, que es el flujo del dueño. | `Proyectos.jsx`, `Gantt.jsx` | QA: proyecto nuevo en demo → plan vacío → importador abierto; URL limpia |
| 19 | Fase sin macros como zona de acción: «Sin macros en esta fase · arrastra una aquí o usa «+ Macro»» con borde punteado; mientras se arrastra una macro se ilumina y dice «Suelta aquí para llevar la macro a esta fase». | `Proyectos.jsx`, `proyectos.css` | QA: vaciar fase → texto en reposo; arrastrar → receptora; soltar → macro de vuelta, zona desaparece |
| 18 | Formularios con contexto: «Nueva/Editar micro» dice «Actividad de 1 o 2 días dentro de «Trabajo de campo»» (o pide elegir su macro); «Nueva/Editar macro», «Actividad con inicio y fin dentro de una fase». Antes solo listaban campos. | `Proyectos.jsx` | QA: ambos diálogos abiertos y cerrados sin guardar |
| 17 | El detalle de una macro dice qué contiene: nueva fila «Contiene» con sus micros por nombre, fecha y duración, o «Sin micros · la macro se sigue como una sola actividad». | `Proyectos.jsx`, `proyectos.css` | QA: «Trabajo de campo» lista sus 3 micros |
| 16 | Importador: fase en lote y lista completa. Si hay filas «sin pista», una barra en tono de aviso las cuenta y permite asignarles una fase de una vez («Asignar a las N»); quedan como «Elegidas en la revisión». El selector de fase ofrece siempre las 6 fases estándar además de las del libro (antes solo las presentes: no se podía elegir «Cierre y conformidad»). | `ScheduleImportDialog.jsx`, `schedule-import.js` (`FASES_IMPORTACION`), `schedule-import.css` | QA con el Excel UNSA: 1 fila sin pista asignada en lote, barra desaparece; 6 opciones de fase |
| 15 | Importador: la revisión explica cada fase. «Deducida por «levantamiento»» (palabra del nombre, con sus tildes originales), «Sin pista en el nombre · revísala» en tono de aviso cuando cae por defecto en la primera fase, «Declarada en el libro» o «Elegida en la revisión» (antes, corregir a mano la marcaba como «Declarada en el libro»). Reglas: «capacitacion» → Trabajo de campo y «bases de datos» → Planificación. | `schedule-import.js`, `ScheduleImportDialog.jsx`, `schedule-import.css`, prueba nueva | QA con el Excel UNSA: 26 filas con su motivo; capacitaciones de campo pasan de Planificación a Trabajo de campo |
| 14 | Importador de cronograma: la tabla de revisión ya no pide desplazamiento lateral a 1280px. La columna del nombre es flexible (mínimo `--column-label`, se lleva el sobrante); el diálogo se ensancha hasta +`--column-label` cuando la ventana lo permite (sin tocar el `theme.css` congelado); la columna «Entregable» cabe su encabezado (sobraban 9px). Calendario y Gestión del área revisados sin fricción evidente. | `schedule-import.css`, `ScheduleImportDialog.jsx` | QA con el Excel UNSA: desborde lateral 9px → 0; nombre 202px con scroll → 241px sin scroll; diálogo sin desborde |
| 13 | Equipo · Carga actual: cada actividad abierta con el fin ya pasado dice «Pendiente · vencida» en tono de aviso («Debía terminar el 14 ago» en el título); antes «Pendiente» a secas parecía al día. **Medición de fluidez:** las navegaciones entre módulos no generan tareas largas (>50 ms) en producción; el retraso de ~1 s observado era la pestaña del navegador integrado en segundo plano (rAF limitado). Nueva config `arttracker-prod` en `.claude/launch.json` para medir sobre el build. | `Equipo.jsx`, `equipo.css`, `.claude/launch.json` | QA: 15/15 actividades abiertas marcadas; PerformanceObserver `longtask` vacío en 5 rutas |
| 12 | Panorama: «Actividades en curso 0» ya no parece «todo al día». La métrica no cambia (cuenta el estado «en curso»); si hay macros o micros abiertas con fecha de fin vencida, el indicador pasa a tono de aviso y añade «N abiertas con la fecha de fin vencida». `Kpi` gana la prop opcional `detalle`. | `Puerto.jsx`, `ui.jsx`, `puerto.css` | QA: «0 · 15 abiertas con la fecha de fin vencida» en ámbar |
| 11 | Panorama: la tabla de cartera decía «Sin fases definidas» cuando todas las fases ya habían cerrado sus fechas (el proyecto sí tiene fases). Ahora: fase en curso por su nombre; la siguiente como «Próxima: …»; si todas pasaron, «Ejecución · terminó 11 set»; «Sin fases definidas» solo sin fases. Texto completo en `title` si se recorta. | `Puerto.jsx` | QA: 4/4 filas con «Ejecución · terminó 11 set» |
| 10 | Nombres de micros legibles en el Cronograma: la clase `.gantt-barra` nombraba a la vez la barra de herramientas y las barras de actividad; `.gantt-barra > * { flex: none }` de la barra de herramientas impedía que el rótulo se encogiera, así que nunca se detectaba el desborde y la barra lo recortaba («C», «Pilot»). Las reglas se acotan a `.gantt-toolbar.gantt-barra`; ahora el nombre sale al costado cuando no cabe. | `gantt.css` | QA: 6/6 micros con el nombre completo al costado; barra de herramientas y macros sin cambios |
| 9 | El Cronograma ya no abre vacío con trabajo atrasado: si hay macros o micros abiertas que empezaron antes de la semana pasada, la ventana por defecto arranca en el lunes de la primera y la vista se abre en ese comienzo (no en hoy). Sin trabajo atrasado, igual que antes (semana pasada → 31 dic, centrado en hoy). Una ventana elegida por la persona no cambia. La jerarquía macro/micro del Gantt ya era clara (1.1 / 1.1.1, negrita vs. tenue). | `Gantt.jsx` | QA SAT-2026: antes «18 set — 31 dic» sin barras; ahora «6 jul — 31 dic» con macros y micros a la vista |
| 8 | El asa se descubre y responde al teclado: gana contraste al pasar por su fila; con foco, ↑/↓ mueven la actividad un lugar entre sus pares (fases, macros de su fase, micros de su macro), con el mismo destello y el foco siguiendo al asa. `aria-keyshortcuts` y título lo anuncian. Antes el asa era enfocable pero no respondía a ninguna tecla. | `Proyectos.jsx`, `proyectos.css` | QA: ↑ sube «Piloto en Lima Norte» al primer lugar, foco conservado; en el tope ↑ no hace nada |
| 7 | Feedback tras soltar: la actividad movida (reordenada, macro a otra fase o micro a otra macro) aparece en su lugar con un destello que se apaga (`--dur-slow`, entra desde arriba); la marca se retira sola a los 900 ms. Sin animación con reduced-motion. La mutación se aplica antes: no retrasa nada. | `Proyectos.jsx`, `proyectos.css` | QA: micro reordenada primera, animación `acts-recien-movida`, marca limpia a los 1,1 s |
| 6 | Indicador de inserción al arrastrar: `data-drop-modo`. «antes» (soltar sobre otra actividad) dibuja una línea en el hueco donde caerá, con entrada breve (`--dur-fast`, sin animación con reduced-motion); «final» (fase que recibe una macro, macro que recibe una micro) conserva contorno y fondo. La actividad arrastrada no se marca como destino de sí misma. | `Proyectos.jsx`, `proyectos.css` | QA a 1280×800: línea sobre «Piloto en Lima Norte», contorno en «Supervisión de campo»; limpio tras dragend |
| 5 | Mover sin arrastrar ya existía (Editar → «Fase» en la macro, «Macro asociada» en la micro). Se corrigió su consistencia: `updMicro` que cambia de macro ahora retira el esfuerzo de una macro destino que era hoja, igual que el arrastre y `addMicro`. | `mutators.js`, `mutators.test.js` | 1 prueba nueva (421/421) |
| 4 | «Confirmar realizado» compacto en el Plan de trabajo: nuevo `mode="compacto"` del control compartido muestra solo la marca (e iniciales si ya se confirmó); estado completo en `title` y `aria-label`. El inspector del cronograma conserva el modo completo. | `ActivityCompletionControl.jsx`, `activity-completion.css`, `Proyectos.jsx` | 420/420; QA: disparador 42×38 px, abre el mismo diálogo |
| 3 | Sin franja vacía de entregables: una micro o macro sin entregables ya no repite «Entregables · Sin entregable… · Vincular entregable»; la fila ofrece un ícono discreto (borde punteado) que abre Insumos y entregables. La franja queda solo cuando hay entregables (o para reasignar). La jerarquía de SAT-2026 entra completa en 1280×800. | `Proyectos.jsx`, `proyectos.css` | 420/420; QA: 5 acciones en fila, clic navega a Insumos y entregables |
| 2 | Qué es cada cosa, dicho en la interfaz: la introducción del plan explica fase → macro (inicio y fin) → micro (1 o 2 días) y el arrastre; cada macro dice «Macro · 3 micros» o «Macro · sin micros»; la micro, solo «Micro» (la anidación ya muestra su macro); títulos en «+ Macro» y «+ Micro»; leyenda del cronograma alineada. Sin «tareas» (glosario). | `Proyectos.jsx`, `Gantt.jsx` | 420/420; QA a 1280×800 en SAT-2026 |
| 1 | Micro arrastrable a otra macro (sobre una micro: antes de ella; sobre la fila de la macro: al final). Si la macro destino era hoja, su esfuerzo pasa a las micros, como en `addMicro`. Demo `?demo` enriquecido: SAT-2026 con dos fases y cinco micros para QA. | `mutators.js` (`moverMicroAMacro`), `Proyectos.jsx`, `demo-dataset.js` | 2 pruebas nuevas (420/420); QA: micro→micro de otra macro, micro→fila de macro, macro→otra fase |

## Candidatos siguientes

1. **Indicador de inserción al arrastrar.** Hoy se resalta el bloque
   completo; una línea entre filas mostraría dónde cae exactamente.
4. **Importador → micros (pendiente del dueño, ligado al punto siguiente).**
   Hoy toda fila del Excel entra como macro; marcar filas de 1–2 días como
   micro de una macro exige decidir cómo elegir la macro padre.
5. **Convertir micro ↔ macro.** Requiere decisión de producto: qué pasa con
   las fechas (una micro es de 1–2 días) y con las micros de una macro que se
   convierte. **Pendiente del dueño.**
6. Tabla de revisión del importador: a 1280px necesita scroll lateral y corta
   la columna del nombre.
