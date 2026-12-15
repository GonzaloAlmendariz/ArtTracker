# Loop de ingreso

Estado vivo del loop indefinido declarado el 2026-10-02 a pedido del dueño:
«todo lo que te he dado para que registre hoy y en otras ocasiones sea más
intuitivo y dinámico para ingresar; creo que ese es el otro principal cuello de
botella».

**Vara (aceptada por el dueño):** pegar o dictar un reporte como el del 2 oct y
dejarlo registrado en la app en pocos minutos, sin scripts ni ir sección por
sección.

Caso de prueba fijo: el reporte del 2 oct (cinco proyectos: acuerdos de
reunión, tareas con dueño y hora límite, esperas de terceros, una cadena con
fecha fija, una ronda que depende de la llegada de la data y compromisos
sueltos). Lo que Claude cargó con un script ese día (30 cambios, ver
`docs/producto/plan-esperas-plazos-y-rondas.md`) es la respuesta esperada.

## Reglas de cada vuelta

Una vuelta = una unidad del tablero:

1. Leer el encargo y `git status --short`; tomar la primera unidad pendiente.
2. `scope-lock` breve.
3. **Medir antes con un número**: el banco de U0 (`npm run medir:ingreso`)
   o, si la unidad es de interfaz, pasos y clics en `?demo`.
4. Corregir lo mínimo con tokens y componentes existentes.
5. Mutante: si el arreglo trae regla de prueba, revertirlo y ver la prueba en
   rojo.
6. Gates, QA visual en `?demo` (tema claro, 1440×900 y 1180×720), commit
   atómico en español sin push y línea en «Registro».

Parar solo si el dueño lo pide, si un gate falla por algo que exige una
decisión suya, o si el tablero queda vacío y un diagnóstico completo no
encuentra nada pendiente.

## Límites que vienen del producto

- Macros y micros son el vocabulario del cronograma; lo que se interpreta del
  texto se propone, el dueño confirma (leer ≠ editar).
- No crear una segunda navegación: el ingreso vive en lugares existentes
  (Reuniones, Bitácora, ⌘K, Panorama).
- Datos Pulso, trazabilidad, responsables históricos y bitácora intactos: la
  nota guarda lo escrito tal cual (memoria «Nombres desde notas»).
- Lenguaje llano, sin «·» como separador, sin «…» ni franjas de color.
- Nunca datos reales: todo en `http://localhost:5199/?demo`.

## Línea de base (2026-10-02)

- Dominio: `node --test app/src/lib/*.test.js` → 787 pasan, 0 fallan (árbol
  con trabajo ajeno sin commit; HEAD solo, 763).
- Electron: 28 pasan. Navegación: 8 pasan.
- `npm run build` → PASS (92 assets). `check:tokens` → 432 usados, todos
  definidos. `check:visual-kit` → **38 fallas preexistentes**; ninguna unidad
  puede sumar.
- **Banco del reporte (U0, `npm run medir:ingreso`): 39 de 109 campos bien leídos (36 %)**: encontrada 13/27, proyecto 13/27, tipo 5/27, fecha 6/14, persona 2/7, de quién 0/4, hora límite 0/2, depende de 0/1. El piso vive en `app/src/lib/ingreso-banco.test.js`.
- Caso de prueba con lo que hay hoy (medición del 2 oct, antes del banco): en
  Reunión particular, de las líneas del reporte se descartan en silencio las
  que dicen «hoy», «tiene hasta», «esperar la respuesta de»; un reporte con
  «## Proyecto» seguido de «Próximos pasos:» pierde el proyecto; pegar en
  Bitácora o en Reunión de estatus no interpreta nada (0 de 9 en «Para
  seguir»). Ingreso por Reunión particular: unos 7 pasos más uno por línea.

## Cierre del loop (2026-10-02)

Cerrado a pedido del dueño («creo que podemos ir cerrando»), tras U29.
La vara se cumple: un reporte como el del 2 oct se pega o se dicta en
Gestión del área › Reporte del día y queda registrado sin scripts ni ir
sección por sección.

- Banco del reporte: 39 → 108 de 109 pegado; 108 dictado con puntos; 65 → 104
  dictado sin ningún punto. Cada forma tiene su piso en
  `app/src/lib/ingreso-banco.test.js`.
- Dictar cuesta lo mismo que pegar (U28): mismas líneas, notas y propuestas.
- La pasada estética de todo lo nuevo (U25a a U25g) dejó una sola altura por
  fila de controles (`fila-controles` en `components/destino-del-plan.css`),
  demo con esperas e insumos, y textos cortos sin lenguaje de reunión.
- Sin push: los commits del loop están solo en local.

Lo que queda abierto, para retomar:

- U30: hecha después del cierre, a pedido del dueño («Termina esos dos»).
- U10: hecha después del cierre, a pedido del dueño. Se commiteó solo lo
  propio en `EdicionEnFila.jsx` y `Proyectos.jsx` (HEAD + lo mío), sin el
  trabajo ajeno que siguen teniendo.
- Las 5 fallas que quedan del dictado sin puntos son ideas pegadas sin
  ninguna señal entre ellas; no se forzaron reglas frágiles.
- La parte 109 del banco («se acordó que los detalles serán agregados»)
  sale como decisión por la regla vigente de «acordamos que».

## Tablero

| # | Unidad | Prioridad | Medida antes | Estado |
|---|---|---|---|---|
| U0 | Banco del reporte del 2 oct: fixture con el texto y lo esperado por línea (proyecto, tipo, persona, fecha, hora límite, espera con de quién, dependencia) y `npm run medir:ingreso` que dice «X de N» | Alta | no existe | Hecha: 39 de 109 |
| U1 | «hoy» como fecha y la hora límite leída al pegar (`fechasDeTexto`, `lineasCandidatas`) | Alta | «hoy» no se lee | Hecha: 39 → 63 de 109 |
| U2 | Formas de compromiso: «tiene hasta», «queda pendiente», «debe», «envía hoy», infinitivos en lista | Alta | se descartan | Hecha: 63 → 88 de 109 |
| U3 | Esperas en el texto: «esperar la respuesta de X», «a la espera de», «queda esperar» → espera con de quién (persona de fuera) | Alta | 0 reconocidas | Hecha: 88 → 95 de 109 |
| U4 | Proyecto por encabezado y por nombre aproximado («Perfil CSS», «Convivencia UNIV-L»): un reporte de varios proyectos se reparte solo | Alta | se pierde tras un subtítulo | Hecha: 0 → 5 de 5 títulos aproximados |
| U5 | «Ingresar reporte»: un solo lugar para pegar, que reparta por proyecto y deje revisar y registrar todo de una vez, sin título ni bloque escondido | Alta | ~7 pasos + 1 por línea | Hecha: 5 acciones |
| U6 | Al plan sin pérdidas: hora límite, espera y fecha de hoy viajan a la macro o micro creada (`acordado.js`); nombres limpios («se compromete a», «tiene hasta hoy al mediodía para») en `nombreLimpio` | Alta | se pierden | Hecha: hora 0 → 3 de 3, espera 0 → 2 de 2, nombres 9 → 11 de 13 |
| U7 | Cadenas desde el texto: «cuando aprueben X, Y para el martes» → Y depende de X | Media | queda como hito sin efecto | Hecha: banco 95 → 97, depende de 1 de 1 |
| U8 | Insumos y lecciones desde el texto: «llega la base», «Lección:» | Media | «Lección:» se lee como hablante | Hecha: banco 97 → 100 |
| U9a | Tipos que faltaban: recomendaciones como acuerdo, «mantener / se mantienen» (decisión o estado), «se tomó la decisión de», dos ideas en una oración («… y queda pendiente …», «… y hoy …») | Media | 5 partes del banco mal | Hecha: banco 100 → 108 de 109 |
| U9b | Hechos y cambios desde el texto: «ya se terminó X», «X quedó listo» (marcar hecha la actividad citada), «X pasa al lunes» | Media | 1 de 6 frases | Hecha: 6 de 6 |
| U10 | Campos en un solo lugar: espera, hora límite y «depende de» editables en la fila y en el formulario desde cualquier vista | Media | 3 de 9 (vía × campo) | Hecha: 9 de 9 (la fila, después del cierre) |
| U11 | «Pasar al plan» desde cualquier compromiso (sin @persona y fuera del Cierre del día) | Media | solo Cierre del día (0 de 2 vistas más) | Hecha: Bitácora › Seguimiento y Esperas |
| U11b | Una entrada de Bitácora (sin reunión) se puede revisar después con «Revisar lo acordado» | Media | solo reuniones | Hecha |
| U12 | Recorrido completo: registrar el reporte del 2 oct en `?demo` y medir pasos y tiempo contra U0 | Alta | — | Hecha: 5 acciones + 1 por propuesta marcada |
| U13 | Escribir en el diálogo del reporte sin redibujar todo: memorizar la lista de líneas y cada nota (hoy, cada letra redibuja 27 líneas y 4 editores) | Alta | 244–342 ms por letra en desarrollo | Hecha: 8–27 ms por letra |
| U14 | «Marcar todas» en Revisar lo acordado (hoy 14 clics para 14 propuestas) | Media | 14 clics | Hecha: 1 clic |
| U15 | Nombre cuando la línea nombra una actividad que ya existe: «Terminar la codificación de la base» propone «De la base» (micro dentro de la actividad citada, con nombre completo) | Media | nombre roto | Hecha |
| U16 | Prueba con el texto real del dueño contra sus proyectos reales (solo lectura; el texto no se commitea) | Alta | — | Hecha: 5 de 5 proyectos |
| U17 | Acceso desde ⌘K: «Ingresar reporte del día» | Media | solo desde Reuniones | Hecha |
| U19 | El reporte no es una reunión (dueño, 2 oct): subpestaña propia «Reporte del día» en Gestión del área, notas tipo «Reporte del día», fuera de Reuniones; la Bitácora deja de repetir el ícono del módulo | Alta | en Reuniones, tipo reunión | Hecha |
| U18 | «Cuando aprueben X, Y» con la condición al inicio | Media | 0 de 3 | Hecha: 3 de 3 |
| U20 | Subpestañas que repiten el ícono de su módulo | Media | 1 (Calendario › Calendario) | Hecha, con prueba |
| U21 | Calendario › panel del día: los eventos con nombre largo se superponen (los crea un reporte: «Entrega los documentos con el cuerpo de los correos…») | Alta | 15 de 15 filas desbordan | Hecha: 0 de 15 |
| U22 | Gate de desborde de contenido: texto que se derrama fuera de una fila encogida (qa:bordes no lo detecta) | Alta | no existe | Hecha: qa:bordes mide el panel del día y las líneas partidas |
| U23 | Fechas relativas («en dos días») que caen en fin de semana: pasar al lunes y avisar | Media | 8 de 8 frases caen sábado o domingo | Hecha: 0 de 8, con aviso |
| U24 | Reporte dictado: un solo párrafo sin títulos ni viñetas, con el proyecto dicho al inicio de la oración | Alta | 104 de 109 | Hecha: 108 de 109 |
| U25 | Pasada estética de todo lo nuevo del loop (pedido del dueño: «haz una perfeiconamienot estetico a todo lo nuevo») | Alta | 7 superficies | Hecha: U25a a U25g |
| U26 | Dictado sin ningún punto: cada proyecto queda en una sola línea | Media | 65 de 109, 4 líneas | Hecha: 102 de 109, 21 líneas |
| U27 | Fallas restantes del dictado sin puntos | Media | 102 de 109 | Hecha: 104; las 5 que quedan son ideas pegadas sin señal |
| U28 | Medir de punta a punta el dictado sin puntos en la UI | Media | por medir | Hecha: igual que pegado |
| U29 | Ruido en las líneas leídas: «Sigue el tema anterior» bajo un proyecto ya dicho y «Revisar» en líneas completas | Alta | 8 de 8 con «Sigue el tema anterior», 6 de 8 con «Revisar» | Hecha: 0 y 4 (las 4 sin quién o cuándo) |
| U30 | «Ulises termina la codificación el martes» se lee como hito, no como tarea | Media | 1 de 1 | Hecha: tarea de Ulises para el martes |

## Decisiones abiertas

> 15 dic 2026: las preguntas de este documento que pasaron a la lista única (L1 a L17, P1 a P6) se decidieron; ver «Decididas» en `docs/producto/decisiones.md`.

- El banco usa nombres ficticios para clientes, proyectos y contrapartes
  (el repositorio se publica en GitHub); el equipo y la forma del reporte son
  los reales. Si el dueño prefiere el texto real, se cambia en
  `app/src/lib/ingreso-banco.js`.

## Registro

| Fecha | Unidad | Commit | Evidencia |
|---|---|---|---|
| 2026-10-02 | U0 banco y medidor | 0ca61ec | `npm run medir:ingreso`: 39 de 109; 14 de 27 partes no aparecen |
| 2026-10-02 | U1 «hoy» y hora límite al pegar | baecc26 | banco 39 → 63 de 109 (fecha 6 → 13 de 14, hora límite 0 → 2 de 2, aparecen 13 → 19 de 27); mutante sin «hoy»: 2 pruebas en rojo |
| 2026-10-02 | U2 formas de compromiso | 0c33bbc | banco 63 → 88 de 109 (tipo 5 → 17 de 27, aparecen 19 → 24, persona 7 de 7, fecha 14 de 14); la tarea escrita es señal débil (manda la sección); mutante: 2 en rojo |
| 2026-10-02 | U3 esperas en el texto | 95407b7 | banco 88 → 95 de 109 (de quién 0 → 4 de 4, tipo 17 → 19); la línea pegada sale «- [ ] … @[esperando]» y Esperas lee de quién del texto (`lib/espera-en-texto.js`); mutante: 2 en rojo. Queda: «enviado a Cusco» comparte oración con la espera (se separa en U7) |
| 2026-10-02 | U4 proyecto por título aproximado | a1ee596 | títulos aproximados (orden, errata, sigla incompleta o con una letra, palabra recortada) 0 → 5 de 5; «Próximos pasos:» ya no borra el proyecto del título; banco sigue en 95; mutante: 1 en rojo |
| 2026-10-02 | U5 Ingresar reporte del día | 3f66b8c | Reuniones › «Ingresar reporte del día»: abrir, pegar, «Leer el reporte» (marca solo los proyectos nombrados y suma todas las líneas a sus notas), «Revisar lo acordado», «Registrar reporte» = 5 acciones (antes ~7 + 1 por línea); probado en ?demo con 3 proyectos y un título con errata; foco en el campo (data-autofocus); qa:dialogos y qa:jerga en verde. «hoy» se escribe como la fecha (la nota se relee otros días). Texto corregido a pedido del dueño: «Pega el reporte con el nombre de cada proyecto como título» |
| 2026-10-02 | U6 al plan sin pérdidas | a193336 | propuestas del banco: hora límite 0 → 3 de 3, espera 0 → 2 de 2 (las otras 2 esperas no van al plan: quedan como pendientes en espera), nombres limpios 9 → 11 de 13; quedan «Con respecto a… se tomó la decisión de retirar… y queda pendiente dimensionar…» (oración con dos ideas) y «Se esta a la espera de las decisiones» (U9); mutante: 1 en rojo |
| 2026-10-02 | U7 cadenas desde el texto | c9fc4ab | la oración se parte en «de tal forma que» / «para luego»; «Con ello…», «Una vez que…» siguen a la anterior; la línea lleva `dependeDe` y al pasar al plan la segunda se crea con la primera como predecesora (si ambas van). Banco 95 → 97 de 109 (depende de 1/1, tipo 21/27); mutante: 1 en rojo. Pendiente: «cuando aprueben X, Y» (condición al inicio) |
| 2026-10-02 | U8 lecciones e insumos | 9f498fa | al pegar: «Lección:», «Aprendizajes:», «medidas que se plantearon», «para la próxima vez» → línea «**Lección:**»; «llega la base», «nos envían la data» → «**Insumo:**»; al registrar crean la lección (etapa del estudio) y el insumo por recibir con su fecha, sin duplicar, y «Deshacer» los quita. Banco 97 → 100 de 109; ?demo: «Reporte registrado: 1 nota en la bitácora; 1 lección; 1 insumo por recibir»; mutante: 1 en rojo |
| 2026-10-02 | U9a tipos que faltaban | dbcf4ae | banco 100 → 108 de 109 (encontrada 27/27, tipo 26/27); la que falta («se acordó que los detalles serán agregados…») sale decisión por la regla vigente de «acordamos que» y se deja; «entre hoy y el lunes» no se parte; mutante: 2 en rojo |
| 2026-10-02 | U9b hechos y cambios | 67d2431 | 6 frases de prueba (scratchpad u9b.mjs): 1 → 6 de 6. «Ya se terminó / quedó lista / se completó» + actividad citada → tarjeta «Marcar como hecha» (confirmarActividadRealizada, por Pulso con los responsables de la actividad); «pasa al martes», «se posterga(n) al viernes 23» → mover. «Ya» al inicio ya no es muletilla; plurales de los verbos de cambio. ?demo: tarjetas «Marcar como hecha la micro “Piloto en Lima Norte”» y «Mover la micro…»; mutante: 1 en rojo |
| 2026-10-02 | U10 campos en cualquier formulario | d247cc7 | espera, hora límite y «depende de» en el formulario de macro y micro abierto desde el Plan o desde el Cronograma (antes: plan sin «depende de», cronograma sin espera ni hora): 3 → 6 de 9; el cronograma trae la espera y la hora de la actividad; subtítulos sin «las dependencias se definen en Cronograma». Edición en fila (EdicionEnFila.jsx) sin tocar: tiene trabajo ajeno sin commit. Commit solo de lo propio en Proyectos.jsx (HEAD + lo mío) |
| 2026-10-02 | U11 Pasar al plan desde cualquier compromiso | 14fa5f9 | componente compartido `components/PasarAlPlan.jsx` (calcula su propuesta; sin quién ni cuándo no aparece) en Bitácora › Seguimiento y en Esperas; ?demo: «“Enviar la base corregida” pasó al plan como micro, con su entregable» y el compromiso deja de figurar abierto. El Cierre del día sigue con su copia (CierreDia.jsx tiene trabajo ajeno sin commit): unificar cuando se commitee |
| 2026-10-02 | U12 recorrido completo | 3ddde8c | ?demo con REPORTE_BANCO (títulos de la demo, 4 proyectos): abrir, pegar, «Leer el reporte» (27 líneas, 4 de 4 proyectos), «Revisar lo acordado» (14 propuestas), marcar 14, «Registrar y agregar 14 al plan» → «Reporte registrado: 4 notas en la bitácora; 14 actividades nuevas en el plan; 1 lección». Antes: unos 7 pasos más 1 por línea y 39 de 109 bien leídos; ahora 5 acciones más 1 por propuesta y 108 de 109. Tiempo de la app (síncrono, panel visible, desarrollo): leer 110 ms, revisar 31 ms, marcar 1 ms; escribir una letra tras leer 244–342 ms (U13). Ojo: medir con requestAnimationFrame con el panel oculto infló las cifras (4,8 s) |
| 2026-10-02 | U13 escribir sin redibujar todo | 0bf7933 | ReunionParticular.jsx: la lista de líneas es un componente memorizado (`ListaCandidatas`), cada nota usa `EditorDeNota = memo(EditorRico)` con onChange y actividades estables, y lo acordado se recalcula con `useDeferredValue`. Por letra (síncrono, desarrollo): 244–342 → 8–27 ms. El flujo completo registra lo mismo (4 notas, 14 actividades, 1 lección); qa:dialogos y qa:suelto en verde |
| 2026-10-02 | U14 Marcar todas | b5be777 | botón «Marcar todas» / «Quitar todas» en Revisar lo acordado (reunión de estatus, particular y reporte); registrar el banco en ?demo: 5 acciones + 14 clics → 6 acciones; mismo resultado (4 notas, 14 actividades, 1 lección). Además «Título del reporte» en el modo reporte. Hallazgo nuevo: U15 |
| 2026-10-02 | U15 nombre con actividad citada | fda2230 | si tras la macro, micro o entregable citado sigue «de», «del», «para», «con», «sobre» o «en», la cita queda en el nombre: «#Terminar la codificación de la base» → «Terminar la codificación de la base» (antes «De la base»); «Revisar el avance de #Encuestas» sigue «Revisar el avance»; hecho/mover sigue 6 de 6; mutante: 1 en rojo |
| 2026-10-02 | U11b revisar una entrada guardada | df7d6e2 | botón «Revisar lo acordado» en cada entrada editable de Bitácora › Entradas (`modules/bitacora/RevisarEntrada.jsx`, `cambioSobreEntrada` en useRevisarAcordado): marca la nota y crea lo acordado con la nota como origen; se deshace. ?demo: 8 entradas, las ya procesadas dicen «no tiene compromisos ni cambios»; «Se aprueba ampliar…» → «Nota revisada; 1 actividad nueva en el plan» y al reabrir ya no la propone; qa:dialogos y qa:jerga en verde |
| 2026-10-02 | U16 texto real | d6c4550 | reporte real del 2 oct contra los proyectos reales (solo lectura, script en el scratchpad): 5 de 5 proyectos con títulos aproximados («Convivencia UNIV-L», «Ser Adolecente», «AGENCIA CBI», «Perfil CSS», «Acredita Institucional»), 4 esperas con de quién, 3 horas límite. Arreglado lo que el banco no tenía: «de tomo la decisión» (errata de «se tomó»), «Pero en paralelo para redactar…», viñetas dobles «• ⁃» y aviso cuando el día no calza con la fecha («el lunes 6 de octubre» → «El 6 de octubre es martes, no lunes: revisa la fecha»). 25 → 27 líneas; banco sigue 108/109; mutante: 1 en rojo |
| 2026-10-02 | U17 ⌘K reporte | e7698f4 | comando «Ingresar reporte del día» en la paleta (alias reporte, pegar reporte, reporte diario) → /gestion-area/reuniones?registrar=reporte abre el diálogo con el foco en el campo; las acciones de la paleta van antes que proyectos y plan (antes, «reporte» lo dejaba 14.º de 15, ahora 1.º). Desde cualquier pantalla: ⌘K, «reporte», Enter |
| 2026-10-02 | U19 el reporte no es una reunión | 15e2c8f | pedido del dueño: «un reporte es una forma de yo mismo organizarme, no una reunión». Gestión del área › Reporte del día (subpestaña, ícono propio), mismo flujo sin diálogo; cada proyecto recibe una nota tipo «Reporte del día» (TIPOS_ENTRADA), sin sesión de reunión; Reuniones ya no tiene el botón ni cuenta esas notas (0 notas registradas tras registrar el banco); ⌘K lleva a la subpestaña. La Bitácora usa BookOpenText (antes repetía el ícono NotebookPen del módulo). ?demo: 4 notas, 14 actividades, 1 lección; qa:dialogos, jerga, truncados, suelto, recorte en verde; visual-kit 38 (sin cambio) |
| 2026-10-02 | U18 condición al inicio | 5fe6f42 | «Cuando X, Y», «Una vez que X, Y», «Apenas X, Y» → «Esperar que X» (espera con de quién si se nombra) + Y que depende de ella; 0 → 3 de 3 frases; banco 108; mutante: 1 en rojo. En el plan, la tarea se crea sola: la espera sigue como compromiso en espera |
| 2026-10-02 | U20 íconos únicos | f922827 | Calendario › Calendario repetía CalendarDays del módulo → CalendarClock (CalendarRange ya era de Cronograma: lo detectó la prueba). Prueba nueva `app/src/app/iconos.test.js`: ninguna subpestaña repite el ícono de su módulo ni de otra; mutante: 1 en rojo; visual-kit 38. Hallazgo: U21 |
| 2026-10-02 | U21 panel del día del Calendario | 148b141 | `.cal-day-list` (grilla de alto fijo) encogía cada fila a 48 px y el texto largo se derramaba sobre la siguiente: 15 de 15 filas desbordaban (contenido hasta 88 px). `grid-auto-rows: max-content` → 0 de 15 a 1440×900 y 1180×720. Las cajas no se intersectan (el desborde es del contenido): qa:bordes no lo vio porque el panel del día solo aparece al elegir un día; hallazgo para el gate. visual-kit 38 |
| 2026-10-02 | U22 gate de desborde | de4fca1 | qa:bordes mide también `.detail-panel` y marca una línea que un recorte parte por la mitad (las que quedan enteras fuera de vista no cuentan). La demo trae hoy un evento de 30 min con nombre largo. Destapó dos defectos más: en Semana y Día el título se cortaba a media línea (95–120 px de desborde) → el título muestra solo las líneas enteras que caben (`round(down, …, 1lh)`, relleno 2 px, cabeza de 1.15) y el bloque de 30 min muestra hora + una línea; en Agenda el nombre llevaba «…» → envuelve. qa:bordes 8308 cajas en verde en todas las rutas; truncados 0 fuera de lo permitido a 1440 y 1180; suelto y recorte en verde; mutante (sin el arreglo): 4 vistas en rojo; visual-kit 38. Además se restauró `grid-auto-rows: max-content` de `.cal-pulse-next > div`, que estaba quitado sin commitear (contradecía su propio comentario) |
| 2026-10-02 | U23 fechas contadas en fin de semana | 702e673 | «mañana», «pasado mañana» y «en N días/semanas» que caen sábado o domingo pasan al lunes y la línea lo avisa: «en dos días» cae domingo: pasa al lunes 5 oct 2026. Un día dicho por su nombre («el sábado») o una fecha escrita no se mueven; los feriados tampoco (solo marcan el día). 8 de 8 frases en fin de semana → 0 de 8; dos expectativas viejas cambian a propósito (dichas un viernes: «pasado mañana» y «mañana» → lunes 28 set). lib+app 813; banco 108/109; mutante: 2 en rojo; visto en Gestión › Reporte del día de ?demo |
| 2026-10-02 | U24 reporte dictado | fbe72cb | la dictación entrega un párrafo sin títulos ni viñetas. «En X, …», «Para X, …», «Sobre X, …», «Pasando a X, …» y «X: …» al inicio de una oración nombran el proyecto de esa oración (aproximado y en minúsculas también), y las siguientes lo siguen por contexto con su aviso. Antes, la primera tarea tras «En Ayuda Monetaria,» se perdía y «Ayuda Monetaria: …» se leía como alguien que habla. Banco dictado (`reporteDictado()` en ingreso-banco.js, ahora con piso propio): 104 → 108 de 109, igual que pegado; banco pegado 108; lib+app 815; mutante: 1 en rojo; visto en Reporte del día de ?demo (2 notas, una por proyecto). Sin ningún punto: 65 de 109 (U26) |
| 2026-10-02 | U25a pasada estética: Reporte del día y Revisar lo acordado | 446e690 | pedido del dueño a mitad de la pasada: «Cuidado esto se ve desordenado y no simétrico con alturas diferentes» (fila de ajustes de cada tarjeta). Antes: destino y esfuerzo 54 px, responsable 32 px arriba, «Es avance de» 32 px abajo con etiqueta encima, interruptor sin caja. Ahora: las cinco cajas a 42 px (`--h-cta`), mismo borde superior, contenido centrado; el interruptor lleva caja y «Es avance de» va dentro («No es avance de otro» o «Avance de …», sin «…»: el valor largo baja a su propia línea con la misma altura). Medido a 1440×900 y 1180×720. Además: subtítulo «Pega o dicta el reporte y nombra cada proyecto»; en el reporte, «Reporte pegado», «Reporte», «Volver a leer» y «Lo que escribiste» en lugar del lenguaje de reunión, sin la frase que narraba; contador de caracteres solo cerca del límite; motivos de cada línea en etiquetas; Revisar lo acordado: «Marca lo que va al plan y ajústalo», «0 de 2 al plan» (antes dos cifras repetidas), «En la nota de X». Gates: build PASS, lib+app 815, jerga, diálogos, truncados y bordes en verde; visual-kit 38 |
| 2026-10-02 | U25b estética: Panorama › Esperas | 2bb6a19 | hallazgo: la demo no traía ninguna espera, así que la pantalla solo mostraba el estado vacío y ningún gate la veía. La demo suma tres (vencida de Lucía, en plazo del equipo investigador, llegada de Marta con 3 días de demora). En cada tarjeta el título es lo que se destraba y lo que se espera iba debajo en gris sin etiqueta: ahora es el primer dato, «Qué se espera». qa:bordes en Panorama 6024 cajas, truncados 1440 y 1180, suelto, recorte y jerga en verde; lib+app 815; visual-kit 38 |
| 2026-10-02 | U25c estética: Pasar al plan | 395d4e0 | la misma fila desordenada que en Revisar lo acordado: destino 39 px y el interruptor sin caja (24 px), y «Es avance de» con su etiqueta encima. La regla de la fila pasa a una clase compartida, `fila-controles` (+ `fila-control-selector`, `fila-control-interruptor`) en components/destino-del-plan.css, que usan las dos pantallas; un selector sin opciones ya no deja un hueco de 192 px. Medido: Pasar al plan 2 cajas a 39 px y Revisar lo acordado 5 cajas a 42 px, mismo borde superior por fila. El compromiso de la demo decía «Enviar la base corregida — @Kamila — 4 oct» con plazo en domingo: ahora «@Kamila envía la base corregida el 5 oct» (lunes). build, bordes, truncados 1440 y 1180, suelto, jerga y diálogos en verde; lib+app 815; visual-kit 38 |
| 2026-10-02 | U25d estética: Insumos y la ronda | a09c8ec | hallazgo: la demo no traía insumos, así que la lista y los diálogos de ronda no se veían. La demo suma dos (uno con de quién y fecha esperada en CLI-2026, otro que llega cuando llega en SAT-2026). «Llegó: abrir la ronda» era un botón fantasma que se leía como texto suelto: ahora secundario con el ícono de repetir. En los diálogos, la fecha medía 28 px junto a un campo de texto de 32 px: ahora 32 (`.astryx-dialog-cuerpo .app-date-field .sf-disparador`), medido en Detalles del insumo y en Abrir la ronda, mismo borde superior. Subtítulo de Abrir la ronda: «Llegó «X»» (antes narraba qué copia la ronda). build, bordes y truncados (1440 y 1180) en Proyectos, suelto, jerga y diálogos en verde; lib+app 815; visual-kit 38 |
| 2026-10-02 | U25e estética: Revisar una entrada de la Bitácora | 20bac48 | el diálogo repetía su título y su instrucción: «Revisar lo acordado» + «Elige qué de esta nota se sigue y qué va al plan» arriba, y otra vez «REVISAR LO ACORDADO» + «Marca lo que va al plan y ajústalo» adentro. Ahora el diálogo dice una vez «Revisar lo acordado» y «Marca lo que va al plan y ajústalo», y adentro solo queda la cifra «0 de 1 al plan» (prop `sinTitulo` de RevisarAcordado). La fila de ajustes ya usa fila-controles: 4 cajas a 40 px, mismo borde superior. build, diálogos, jerga, truncados y bordes en verde; lib+app 815; visual-kit 38 |
| 2026-10-02 | U25f estética: campo de espera | f19f8c1 | en el diálogo de editar una micro, la fila «De quién» + fecha estaba desalineada 16 px: la etiqueta «Respuesta esperada hasta» ocupaba dos líneas en 154 px. Ahora «Respuesta hasta» (la misma que usa Esperas). Quedaba 0,6 px más arriba porque la etiqueta de la fecha medía 17,0 px contra 17,6 de Astryx: interlineado 1.6 en `.app-date-field > span`, para todas las fechas de la app. Medido: los dos campos a 496,2 px y 32 px de alto. Gates en todas las rutas: bordes 8366 cajas, truncados, suelto (14544 textos), diálogos y jerga en verde; build; lib+app 815; visual-kit 38 |
| 2026-10-02 | U25g estética: Reporte del día antes de leer y «Para seguir» | e862a60 | «Se recuperó lo que estabas escribiendo» salía con la página vacía: el borrador guardaba el título automático «Reporte del 2 oct» y eso contaba como escrito. Ahora un borrador sin texto, notas, proyectos ni título propio no se recupera (el real sí: probado escribiendo y recargando). La fecha del reporte medía 538 px estirada en la columna del título: ahora 154 px. «Para seguir» decía «Elige qué es cada línea. Los compromisos y lo que esperas de otros van a Seguimiento, al calendario y a la próxima reunión.»: queda «Elige qué es cada línea». Cierra la pasada estética (U25a a U25g). build, bordes, truncados 1440 y 1180, suelto, diálogos y jerga en verde; lib+app 815; visual-kit 38 |
| 2026-10-02 | U26 dictado sin ningún punto | 5106a92 | la dictación sin puntuación dejaba un párrafo por proyecto: 65 de 109, 4 líneas, proyecto 6 de 27. `cortarDictado` en transcripcion.js, solo para texto sin ningún signo de oración: corta antes de otro proyecto dicho como tema (con o sin coma; sin coma, solo con su nombre exacto) y, en tramos de más de 18 palabras, antes de alguien del equipo que hace algo, «hoy» + quién, una tarea en infinitivo, «se» + decisión o envío, o alguien de fuera con su institución; nunca tras «de», «para», «que», «y», un verbo que pida infinitivo ni una fecha; el conector que abre la idea («pero en paralelo», «adicionalmente») pasa con ella. Banco sin puntos (`sinPuntos()` en ingreso-banco.js, piso propio 102): 65 → 102 de 109, 21 líneas, proyecto 27 de 27; sin puntos y sin coma tras el proyecto: 93 → 102. Pegado y dictado con puntos siguen en 108. Además, lo que se agrega al final de una línea (quién, entregable, «esperando») ya no va tras « — »: tu regla de separadores. Las notas viejas con raya se siguen leyendo. lib+app 817; mutante: 2 en rojo; visto en Reporte del día de ?demo (5 líneas, cada una en su proyecto) |
| 2026-10-02 | U27 fallas del dictado sin puntos | 6351f9d | tres causas con señal clara: (1) el corte por tema consumía el texto y tomaba «para el lunes 5 de octubre En Ayuda Monetaria,» como un tema (contenía el proyecto): ahora mira adelante sin consumir y exige que lo dicho SEA el proyecto; (2) la protección de fechas bloqueaba «… el miércoles 7 Kamila va a…»: ahora solo frena «se …» y «hoy …» tras una fecha, y la persona o la tarea solo se frenan justo tras «hoy» («hoy Renzo envía» va junto); (3) una cola «Renzo hoy» se pega a la anterior como con puntos. Sin puntos: 102 → 104 de 109 en las dos variantes (con y sin coma tras el proyecto), 23 líneas, proyecto 27 de 27; pegado y con puntos siguen en 108. Las 5 que quedan son ideas pegadas sin ninguna señal (una es la 109 de siempre): no se fuerzan. Piso sin puntos 104; lib+app 817; mutante del tema estricto: 2 en rojo |
| 2026-10-02 | U28 dictado de punta a punta | (sin código) | en Reporte del día de ?demo, el mismo reporte de 8 ideas sobre 3 proyectos, pegado con títulos y dictado sin puntos: los dos dan 8 de 8 líneas en su proyecto, 3 notas y 4 propuestas al plan, así que las acciones hasta registrar son las mismas (U12: 5 + 1 por propuesta). Dictar no cuesta más. Hallazgos comunes a las dos formas: «Sigue el tema anterior» en 7 de 8 líneas aunque el proyecto ya esté dicho (U29); «Revisar» en 6 de 8, incluso en «@Kamila envía la base 2 oct al mediodía», que tiene quién y cuándo (U29); «Ulises termina la codificación el martes» leída como hito (U30) |
| 2026-10-02 | U29 ruido en las líneas leídas | 49295cd | con 8 ideas en 3 proyectos (pegado con títulos y dictado sin puntos): «Sigue el tema anterior» 8 → 0 y «Revisar» 6 → 4. (1) El aviso ya no sale bajo un título de proyecto (vale para lo que sigue) ni tras un tema dicho dentro de un dictado (vale para el resto de esa línea); en una conversación de varias líneas se mantiene, porque el tema cambia sin decirlo (la prueba de siempre sigue en verde). (2) Una tarea escrita en infinitivo o en presente con quién y cuándo tiene confianza alta: «Kamila envía la base corregida hoy al mediodía» ya no pide revisión; las 4 que quedan sí les falta quién o cuándo. Banco 108/108/104; lib+app 818; dos mutantes en rojo (1 y 1) |
| 2026-10-02 | U30 tarea leída como hito | 74e4f25 | «Ulises termina la codificación el martes» salía como hito porque «termina» está en la lista de hitos y no era tarea en presente. Ahora termina, cierra, inicia, codifica, limpia, redacta y similares en presente, con alguien del equipo y un día por delante, son su tarea con confianza alta; sin nadie («el campo termina el martes», «la capacitación inicia el miércoles 7») siguen siendo hito. 3 de 3 frases con persona pasan a tarea; banco 108/108/104; lib+app 819; mutante: 1 en rojo |
| 2026-10-02 | U10 la fila del plan | (este commit) | la edición en fila (F2, doble clic o el lápiz) suma hora límite («Sin hora límite», «A primera hora», «Al mediodía», «Al final del día»), «depende de» (las mismas opciones del formulario, sin ciclos) y «Espera a» con sugerencias de quién; qué se espera y hasta cuándo siguen en Más opciones. Vaciar quita la espera; cambiar de quién conserva qué y hasta cuándo; una espera que ya llegó no se toca. Todos los controles a 28 px con el mismo borde superior por renglón; cada selector y el nombre esperado miden lo que muestran (sin cortar «Lucía (Oficina de egresados)»). Probado en ?demo: guardar «Al mediodía» y Deshacer. 3 → 9 de 9 vía × campo; lib+app 820; mutante: 1 en rojo; HEAD + lo mío verificado en worktree aparte (796 pruebas, build PASS) |
