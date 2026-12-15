# Loop de trabajo y revisión

Estado vivo del loop indefinido declarado el 2026-09-30 a pedido del dueño,
para ejecutar `docs/producto/plan-trabajo-y-revision.md` unidad por unidad. Vara, con
sus palabras: «que sea entendible, didáctico y que sobre todo tenga un orden
que les permita registrar esa información todos los días y yo pueda recabar y
revisar esa información siempre».

El detalle de cada unidad (qué cambia, archivos, criterio de terminado) está
en el plan; este archivo guarda el tablero, las reglas de cada vuelta y el
registro.

## Reglas de cada vuelta

1. Leer el encargo del loop y `git status --short`.
2. Tomar la primera unidad pendiente del tablero que no requiera al dueño.
3. `scope-lock` breve: archivos, exclusiones, validación.
4. Medir antes con un número (conteo en `?demo=reporte` o `/demo`, prueba en
   rojo, cifra de un script).
5. Corregir lo mínimo con tokens y componentes existentes.
6. Mutante: si el arreglo trae una prueba o un gate, revertir y verlo en rojo.
7. Gates (abajo) y QA visual en tema claro, 1440×900 y 1180×720, más el
   formulario del equipo en 1280×800.
8. Commit atómico en español, sin push, con `git add` de rutas explícitas.
9. Línea en «Registro» (el hash de la unidad se anota en el commit de la
   siguiente).

Parar solo si el dueño lo pide, si un gate falla por algo que exige una
decisión suya, o si el tablero queda vacío y un diagnóstico completo no
encuentra nada pendiente. U9 y U10 se hacen solo con su confirmación, paso a
paso; mientras no la haya, se saltan.

## Límites que vienen del producto

- Macros y micros siguen siendo el vocabulario del cronograma en ArtTracker;
  hacia el equipo, lenguaje llano sin esos términos.
- Leer no es editar: seleccionar muestra detalle; editar requiere una acción
  explícita.
- Sin segunda navegación; la bandeja «Por revisar» vive en Panorama.
- Datos Pulso, trazabilidad, responsables históricos y bitácora intactos; las
  migraciones conservan `transiciones`.
- Sin «·» como separador en ningún texto.
- Formulario del equipo: tema claro, computadora primero, lenguaje neutro.
- Nunca datos reales fuera de U9; el objeto de trabajo es `?demo=reporte` en
  `http://localhost:5199` y el servicio local en `http://localhost:8790`
  (`/demo` y los enlaces que publica la demo).

## Línea de base (2026-09-30)

| Gate | Cifra |
|---|---|
| `cd app && npm run build` | PASS, bundle productivo sin Kit visual (87 assets) |
| `node --test app/src/lib/*.test.js` | 674 pasan, 0 fallan |
| `node --test app/electron/*.test.cjs` | 28 pasan |
| `cd servicios/reporte-equipo && npm test` | 14 pasan |
| `cd app && npm run check:tokens` | 431 usados, todos definidos |
| `cd app && npm run check:visual-kit` | 38 fallas preexistentes; ninguna unidad suma (37 desde U3b) |
| `node herramientas/agentic/sync-agentic-os.mjs --check` | en sincronía, 10 skills |

## Tablero

| # | Unidad | Prioridad | Medida antes | Estado |
|---|---|---|---|---|
| U0 | Guardar en commits el reporte del equipo y el formulario ya hechos (26 archivos sin commit) | Alta | 26 archivos en `git status` | Cerrada |
| U1 | Lenguaje y agrupación del formulario: fase, proceso, tareas; «En espera»; sin rojo ni «Venció» | Alta | En `/demo`: 2 «Etapa», 8 «impedimento», 1 «Venció» en rojo | Cerrada |
| U2a | Modelo del ciclo de revisión: clase, anticipación, rondas, mutadores y `lib/revision.js` | Alta | 675 pruebas; sin `revision.js` | Cerrada |
| U2b | Plan de trabajo: editar clase y anticipación, ver rondas y comentarios, editar el encargado de la entrega | Alta | 3 campos en la edición del entregable; encargado sin interfaz | Cerrada |
| U3a | Aviso inmediato: `POST /api/r/<token>/listo`, lectura del dueño, ronda abierta una sola vez y ciclo de cada producto en la hoja | Alta | Sin aviso: el producto listo solo se sabía en el reporte de la tarde | Cerrada |
| U3b | Bandeja «Por revisar» en Panorama con acciones: empezar revisión, visto bueno, devolver con comentarios y plazo | Alta | 0 productos listos visibles sin entrar a cada proyecto | Cerrada |
| U4 | Formulario: una tarea, un ciclo | Alta | En `/demo`: 6 controles por tarea con producto; tarea en revisión contaba como pendiente (faltan 7) | Cerrada |
| U4b | Un acuerdo que pasó al plan (Revisar lo acordado) deja de estar abierto; ya no se pide dos veces | Alta | 3 acuerdos reales de Ulises duplicados con sus micros | Cerrada |
| U4c | Acuerdos sin pasar al plan: mostrar al dueño los acuerdos abiertos que aún no son macro ni micro, con la acción de pasarlos | Media | 1 acuerdo abierto en `?demo=reporte`, sin forma de pasarlo desde el Cierre del día | Cerrada |
| U5 | Actividades recurrentes colgadas de su macro | Media | Una tarea diaria de una macro terminada (23 set) se seguía pidiendo | Cerrada |
| U6a | Micros de uno a cuatro días | Media | Micro de 3 días aceptada: no | Cerrada |
| U6b | Evento: macro de un día que se realiza o se reprograma | Media | Bandera guardada: no; «Capacitación del equipo» → Diseño | Cerrada |
| U7a | Series al importar: una micro y un entregable por entrega | Media | Fila de los viernes: 1 macro, 0 micros, 0 entregables | Cerrada |
| U7b | «Repetir cada…» para crear una serie a mano en el Plan de trabajo | Media | 4 reportes semanales: 8 acciones (4 micros y 4 entregables) | Cerrada |
| U8a | Cronograma: ventana de revisión antes de cada entrega al cliente | Media | Franjas en ?demo=reporte: 0 | Cerrada |
| U8b | Calendario: entregas al cliente e inicio de su revisión | Media | Eventos de inicio de revisión: 0 | Cerrada |
| U8c | Indicadores internos del dueño: rondas, productos sobre la hora, correcciones vencidas | Media | Banda con 5 cifras, ninguna de rondas ni de llegada | Cerrada |
| U9 | Corrección de los datos reales | Requiere al dueño | | En espera de confirmación |
| U10 | Puesta en marcha (empaquetar, instalar, conectar) | Requiere al dueño | | En espera de confirmación |
| D1 | Diagnóstico de recorrido: el formulario como el equipo y el ciclo de un producto al cliente como el dueño | Alta | | Cerrada |
| U11 | Formulario: los mismos rótulos y el mismo orden al llenar, al confirmar y al ver lo enviado | Alta | «Avancé» al llenar y «En avance» después; «Corrigiendo» aparece como «En avance» en lo enviado; lo enviado lista 8 tareas en otro orden y sin agrupar | Cerrada |
| U12 | Revisión de productos: fechas con el mismo formato y «hoy» dicho como hoy | Media | «30 set 2026» junto a «30 set, 09:30 a. m.» en la misma bandeja; la revisión que empieza hoy dice «desde el 30 set 2026» | Cerrada |
| U13 | Revisión de productos: registrar un producto que llegó fuera del formulario (correo, en persona) | Media | Desde «Lo que viene» y «El equipo está corrigiendo» no hay acción: 0 formas de pasarlo a «Esperan tu revisión» sin el formulario | Cerrada |
| D2 | Pasada completa de QA de interfaz, con la demo del reporte incluida | Alta | Los qa:* no veían ?demo=reporte | Cerrada |
| D3 | QA del formulario del equipo en PC (desbordes, contraste, teclado) | Alta | Al elegir una opción con el teclado, el foco volvía al inicio de la página | Cerrada |
| U14 | Importador: tildes escritas como referencias («Env&#237;o») | Baja | 2 de 3 nombres del libro sintético con referencias | Cerrada |
| D4 | Diagnóstico del modelo en el Plan de trabajo, el cronograma y la demo | Alta | | Cerrada |
| U15 | Plan de trabajo: la pista de primer uso dice qué es cada pieza (fase, macro, evento, micro, entregable, actividad diaria, serie con «Repetir») | Media | Nombra 3 de 7 piezas | Cerrada |
| U16 | La demo muestra el modelo completo: la capacitación como evento, una actividad diaria con macro, una serie semanal con sus entregables y cada entregable en su macro o micro | Media | Capacitación como micro; 0 actividades diarias; 0 series; 2 de 3 entregables sueltos | Cerrada |
| U17 | Cronograma: la fila de un entregable («1.2.2.R1») sin choque con su botón y con el nombre completo | Alta | Con la demo nueva: 3 choques de 9×13 px y 4 pegados de 1 px entre el número y el botón; 6 nombres cortados con «…» a 1440 y 2 a 1180 | Cerrada |
| U18 | Línea de tiempo por fases: los rombos de entregable no tapan el porcentaje de la fase | Media | 3 choques de 17×18 px entre el rombo y la barra con «0%»/«50%» | Cerrada |
| U19 | Insumos y entregables: la fila de un entregable con nombre largo no choca con sus pasos ni con su fecha | Alta | 8 choques a 1440 y 33 en compacta (pasos contra fecha, nombre, «Vinculado a…» e historial); 3 textos pegados al borde | Cerrada |
| P1 | Naturaleza de las actividades con los casos reales del 30 set (insumo del dueño, sin registrarlos) | Alta | | Cerrada |
| U20 | Avances de un producto (entregable que es avance de otro) | Media | 0 en los datos; aparece en lo nuevo del 30 set (informe de CCSS) | Espera decisión del dueño |
| U21 | Actividad condicionada (qué espera y de quién) | Alta | 8 casos: 5 actividades abiertas de envío o aprobación del cliente y 3 acuerdos «a la espera» | Espera decisión del dueño |
| U22 | Insumo que necesita un entregable | Baja | 0 insumos registrados en los 5 proyectos activos | Espera decisión del dueño |
| U23 | Decisión que cambia actividades | Baja | 8 decisiones, 0 nombran una actividad del plan | Espera decisión del dueño |
| D5 | Cifras de cada naturaleza en los datos reales (solo lectura) | Media | | Cerrada |
| U24 | «?» abre la ayuda de atajos también en las páginas de proyecto | Media | En /proyectos/:id/*, «?» no abría nada (el selector de proyecto cerrado tiene role="dialog" y bloqueaba la ayuda) | Cerrada |
| D6b | Censos de columnas y saltos de línea | Baja | | Cerrada |
| U26a | Una serie (algo que se repite) en una sola fila del cronograma, con una marca en cada fecha y su entregable en la misma fila | Alta | La serie de 4 reportes semanales ocupa 8 filas (4 micros y 4 filas de entregable) | Cerrada |
| U26b | La serie en una sola fila también en la lista del Plan de trabajo | Alta | 4 filas en el plan | Cerrada |
| U25 | Cronograma oficial e interno: cada actividad y entregable sabe si es oficial (del cliente) o interno (agregado), se filtra y se marca en el cronograma y lo compartido lleva solo lo oficial | Alta | Hoy no hay forma de distinguirlos (solo `importSource` interno, sin interfaz); datos: 63 macros oficiales, 4 micros y 3 entregables internos | Pendiente |

## Decisiones abiertas

Ver la sección 6 del plan. Hasta que el dueño confirme, se usan las propuestas:
anticipación al cliente de 5 días hábiles; «Listo para revisión» entra solo a
la bandeja y el dueño confirma al tomarlo; una actividad recurrente por macro.

## Registro

| Fecha | Unidad | Commit | Evidencia |
|---|---|---|---|
| 2026-09-30 | U0 | 9e6c054 8785d4d 491c421 c0124a8 | Árbol limpio; mutante de compromisos: 18 pasan, 1 falla al revertir |
| 2026-09-30 | U1 | ce9085f | `/demo` después: 0 «Etapa», 0 «impedimento», 0 «Venció», 0 en rojo, 0 «·»; fases Diseño, Procesamiento, Análisis e informes; mutante de plazo neutro: 1 falla al revertir; lib 675 |
| 2026-09-30 | U2a | a20a93b | 4 pruebas nuevas (ciclo de 3 rondas, feriado, entregable antiguo); mutante sin apertura de ronda: 2 fallan; lib 679 |
| 2026-09-30 | U2b | b9f298c | Edición del entregable: 3 campos nuevos (para quién, revisión, encargado); fila con «Al cliente», «Revisión desde el 20 oct» y «Listo para revisión, ronda 2»; historial con rondas y comentarios; guardado del encargado probado en `?demo=reporte`; 1440×900 y 1180×720 sin desbordes |
| 2026-09-30 | U3a | 580417c | Recorrido local: `POST /listo` con el enlace de Kamila → Traer reportes → «Cuestionario con preguntas filtro ajustadas» en revisión, ronda 1; traer de nuevo no abre otra; mutante sin control de duplicado: 1 falla; lib 680, servicio 15 |
| 2026-09-30 | U3b | e7cd8ca | Panorama › Revisión de productos (destino 29, contrato de navegación actualizado como en Cierre del día): en `?demo=reporte` 1 esperando, 1 próxima; devolver con comentarios mueve el producto a «El equipo está corrigiendo» con plazo jue 1 oct; 1440×900 y 1180×720 sin recortes; lib 681; kit visual 39→37 (token `--active-rail-w`) |
| 2026-09-30 | U3b ajuste | 5268bab | Pedido del dueño: «Tu responsabilidad» y «Responsabilidad del equipo» en vez de turnos |
| 2026-09-30 | U4 | 78e81eb | `/demo` después: elaboración 4 controles, en revisión 0 y no pendiente (faltan 6), con comentarios 3 opciones con ronda 2 y plazo; «Listo para revisión» pide confirmar y pasa a revisión (faltan 5); confirmación con «Listo para revisión», «En revisión de coordinación» y «Corrigiendo»; enlace local de Kamila muestra el estado que publicó ArtTracker |
| 2026-09-30 | U4b | 166bc9b | Pregunta del dueño: «¿lo acordado en la reunión no se vuelve una micro/macro?». Sí: la actividad guarda `origen {entradaId, linea}`, pero `compromisosDeCartera` no lo miraba. Ahora el acuerdo trae `linea` y `enPlan`, y `soloAbiertos` lo excluye; con datos reales (lectura) reconoce los 3 de Ulises; mutante: 1 falla; lib 682 |
| 2026-09-30 | U4c | f8f0358 | Cierre del día: «Pasar al plan» en cada acuerdo abierto con propuesta; muestra «Se crea como micro «Enviar la base corregida» en «Diseño de instrumento», para el 2 oct, a cargo de Kamila»; al crear, el acuerdo sale de la tarjeta y queda Deshacer; prueba en acordado.test.js; lib 683 |
| 2026-09-30 | U5 | d834a6f | Después: la de la macro terminada ya no se pide, la de «Trabajo de campo» sí y con su proyecto; «Mientras dure» en Tareas diarias; en el formulario va dentro de su proyecto, fase y proceso; lib 685; pruebas de vigencia (dentro, fuera, macro hecha, macro borrada) |
| 2026-09-30 | U6a | c51a4c4 | Antes: una micro de 3 días se rechazaba. Después: `DIAS_MICRO` (1 a 4) en `domain.js` gobierna la validación, la edición en fila, los diálogos, el arrastre del cronograma y los textos («de 1 a 4 días»); 5 días se rechaza. Mutante (volver a [1, 2]): 1 prueba falla. Gates: build PASS, lib 686, app 8, electron 28, visual-kit 37, tokens ok |
| 2026-09-30 | U6b | d78fc9e | Antes: `addMacro` con `evento` no guardaba la bandera y una fase «Capacitación del equipo» se clasificaba como Diseño (el importador la pone en Campo). Después: `esEvento` en `domain.js`; la bandera solo vale en una macro de un día y se apaga al alargarla; interruptor «Evento de un día» en el diálogo de la macro; fila del Plan «Evento de un día»; en el cronograma, rombo grande con el color del proyecto, sin asas; Cierre del día con «Evento» y «Realizado»/«Reprogramado»; formulario con solo esas dos opciones y la nueva fecha obligatoria (publicado, versión f29b340d); capacitación = Campo. Mutantes: sin la bandera en la hoja 1 falla; «Reprogramado» en una tarea que no es evento 1 falla. Gates: build PASS, lib 690, app 8, electron 28, servicio 16, visual-kit 37, tokens ok, jerga ok |
| 2026-09-30 | U7a | 3514828 | Antes: una fila con marcas los viernes 11, 18 y 25 set y 2 oct entraba como una macro del 11 set al 2 oct, sin micros ni entregables. Después: `serieDeMarcas` en `schedule-import.js` (3 o más marcas sueltas, separadas por 5 a 10 días hábiles; semanal hasta 7) y `aplicarImportacionCronograma` crea la macro, una micro de un día por entrega («…, semana 1») y un entregable por micro; al reimportar, la entrega que cambió de fecha mueve su micro sin duplicarla. Las marcas seguidas de lunes a viernes y los bloques de dos días no son serie. En la revisión del importador, fila propia «Se repite cada semana: 4 entregas (…)» con el ícono Repetir; el interruptor de entregables cuenta las entregas. QA en ?demo=reporte con un .xlsx sintético: la macro quedó con 4 micros. Mutantes: detección 2 fallan, aplicación 2 fallan. Gates: build PASS, lib 694, app 8, electron 28, visual-kit 37, tokens ok, jerga ok. Hallazgo aparte: `read-excel-file` no decodifica referencias numéricas («Env&#237;o») en libros que las usan (openpyxl); Excel guarda UTF-8 |
| 2026-09-30 | U7b | bed8f5b | Antes: 4 reportes semanales pedían 8 acciones (4 diálogos de micro y 4 entregables). Después: 1 diálogo. «Nueva micro» (con macro) trae el interruptor «Repetir»: última entrega, frecuencia (cada semana o cada dos), «Cada entrega con su entregable» y la vista previa de las entregas con su fecha (y «feriado» si cae en uno); «Crear 4 entregas» aplica `crearSerieDeEntregas` en un solo cambio con Deshacer. Lógica en `lib/serie-entregas.js` (`fechasDeSerie`, `nombreDeEntrega`, que también usa el importador). QA en ?demo=reporte: «Supervisión de campo» pasó de 1 a 5 micros y Deshacer la dejó en 1. Mutante: sin entregable por entrega, 1 falla. Gates: build PASS, lib 697, app 8, electron 28, visual-kit 37, tokens ok, jerga ok, diálogos ok |
| 2026-09-30 | U8a | 4a2cd7b | Antes: ninguna señal de cuándo empieza la revisión de una entrega al cliente (0 franjas). Después: `ventanasDeRevision(proyectos, { feriados })` en `lib/revision.js` (solo clase «Al cliente», sin entregar, desde `fechaRevision` hasta la entrega) y, en la cinta de Compromisos del cronograma, una franja tenue del color del proyecto que termina en el rombo; el rombo dice «Entrega al cliente; revisión desde el …» y la leyenda suma «Revisión, antes de entregar al cliente». QA en ?demo=reporte: 1 franja («Informe de trabajo de campo», 20 al 27 oct) cuyo extremo cae a 0 px del centro del rombo. Mutante: sin el filtro de clase, 1 falla. Gates: build PASS, lib 698, app 8, electron 28, visual-kit 37, tokens ok, jerga ok, truncados 0 fuera de lo permitido. Sin captura: el panel del navegador estaba oculto |
| 2026-09-30 | U8b | 6fa39a0 | Antes: el calendario no distinguía la entrega al cliente ni mostraba cuándo empieza su revisión (0 eventos). Después: `eventosDeRevision(data)` en `lib/revision.js` (fuera de `derivarEventosCalendario` para no crear un ciclo de imports) agrega «Revisión: <entregable>» de todo el día en la fecha de inicio, con tipo «Inicio de revisión», ícono de Revisión de productos y «Abrir en Insumos y entregables»; la entrega se rotula «Entrega al cliente» (y «Macro con 1 entregable al cliente» o «Micro con entrega al cliente» cuando el entregable cuelga de una actividad). Entra en los filtros Operativo y Entregables. QA en ?demo=reporte, octubre: «Revisión: Informe de trabajo de campo» el 20 oct y la entrega el 27 oct; el botón lleva al entregable. Mutante: fecha de inicio cambiada por la de entrega, 1 falla. Gates: build PASS, lib 699, app 8, electron 28, visual-kit 37, tokens ok, jerga ok, llegada 13/13 |
| 2026-09-30 | U8c | b2f21c4 | Antes: la banda de Revisión de productos tenía 5 cifras de lo que hay que hacer hoy y ninguna de cómo viene el ciclo. Después: `indicadoresRevision(data)` en `lib/revision.js` (proyectos en marcha; rondas por producto con un decimal, cuántos pasaron de dos rondas y cuántos llegaron sobre la hora, es decir con la primera ronda enviada después del día en que debía empezar su revisión) y dos cifras más en la banda, separadas con fondo tenue: «Rondas por producto» y «Llegaron sobre la hora» (ámbar si hay alguno), con su explicación al pasar el cursor. Las correcciones vencidas ya estaban en la banda («Corrección vencida»). QA en ?demo=reporte: 7 cifras sin desborde a 1024 px (rondas 2, sobre la hora 0). Mutante: medir con la última ronda, 1 falla. Gates: build PASS, lib 700, app 8, electron 28, visual-kit 37, tokens ok, jerga ok, truncados a 1180 0 fuera de lo permitido, recorte ok |
| 2026-09-30 | D1 | 153bb97 | Formulario /demo como Ana Torres: 9 tareas (2 diarias, 1 evento, 1 vencida compartida, 2 acuerdos, 1 producto en elaboración, 1 en revisión sin opciones, 1 en corrección); 8 elecciones y 3 notas bastan, «Todas las tareas registradas», confirmación agrupada por proyecto, envío y «Modificar reporte» recuperan lo elegido. Hallazgos → U11. Dueño en ?demo=reporte: Empezar revisión (Esperan → En tu revisión), Devolver con comentarios (plazo por defecto jue 1 oct, pasa a «El equipo está corrigiendo» con los comentarios, Deshacer lo regresa). Hallazgos → U12 y U13. Sin cambios de código |
| 2026-09-30 | U11 | 62edd4f | Antes: 2 rótulos distintos entre pantallas y lo enviado en otro orden. Después: opciones del producto «Sin avance», «En avance», «Listo para revisión», «En espera» (sin primera persona); `bloquesResumen(tareas, extras, general)` arma lo mismo al confirmar y al ver lo enviado (los grupos del formulario, en su orden, con `etiquetaDe`; un producto guardado como completado se lee «Listo para revisión»; lo enviado suma «Otras actividades y observaciones»). QA DOM en /demo (Ana Torres, 9 tareas): confirmación y enviado idénticos en 4 grupos y 9 filas, rótulos iguales al llenado; el caso «Listo para revisión» se lee igual en las tres. Servicio publicado (versión e4768dbd), verificado con curl. Sin prueba automática del cliente (el script vive en la página); gates: sintaxis del script ok, servicio 16 |
| 2026-09-30 | U12 | fcedc7a | Antes: la bandeja mezclaba «30 set 2026» (fmtLargo) con «30 set, 09:30 a. m.» y no decía «hoy». Después: `cuandoEnFrase(fecha, hoy)` y `cuandoConHora(instante, hoy)` en `lib/revision.js` («hoy», «mañana», «ayer» o «el 5 oct»; el año solo si no es el de hoy) en las cuatro frases de FilaRevision. QA en ?demo=reporte: «Renzo lo envió hoy, 09:30 a. m.», «Revisión desde hoy; entrega mañana», «Corrección para mañana»; 0 fechas con año. Mutante: sin «hoy», 1 falla. Gates: build PASS, lib 701, app 8, electron 28, visual-kit 37, tokens ok, jerga ok |
| 2026-09-30 | U13 | ae79d19 | Antes: 0 formas de pasar a revisión un producto que llegó por correo o en persona. Después: «Ya lo recibí» en «Lo que viene», «El equipo está corrigiendo» y «Corrección con plazo vencido»: `recibirParaRevision` (mutators.js) abre una ronda sin remitente y la toma en el mismo paso, con Deshacer; en «En tu revisión» se lee «Recibido hoy, 10:06 a. m.» (`recibido` en bandejaRevision: sin remitente y revisión desde el mismo instante). QA en ?demo=reporte: 1 clic, el producto pasó de «Lo que viene» a «En tu revisión» y Deshacer lo regresó. Mutante: sin tomarlo en el mismo paso, 1 falla. Gates: build PASS, lib 702, app 8, electron 28, visual-kit 37, tokens ok, jerga ok |
| 2026-09-30 | D2 | 9433884 | Primera pasada: choques 0, estética en orden, diálogos ok, bordes 6689, suelto 11536, truncados 0 fuera de lo permitido a 1440 y 1180, recorte ok, llegada 13/13; pero los barridos solo veían ?demo (bandeja vacía, Cierre del día sin reportes). `scripts/qa-rutas.mjs` suma un escenario con ?demo=reporte: Revisión de productos con productos, Cierre del día con los reportes del equipo y Línea de tiempo con la ventana de revisión. Con él apareció 1 hallazgo de estética: el rombo del evento con radio 2 px fuera de la escalera (el rombo rotado mide más de 16 px y deja de contar como glifo) → radio 0. Después: choques 0, estética en orden, bordes 7262, suelto 12382, recorte ok, truncados, llegada, diálogos y jerga ok, visual-kit 37 |
| 2026-09-30 | D3 | e4695de | /demo (Ana Torres) a 1280×800 y 1024×768, antes y después de elegir opciones: 99 y 108 textos, 0 desbordes, 0 con «…», 0 con contraste bajo (4,5:1; 3:1 los grandes), sin scroll horizontal; 45 elementos enfocables con la regla global `:focus-visible` (contorno de 2 px). Defecto: al elegir una opción con Espacio o Enter, `pintar` redibujaba todo y el foco quedaba en `body` (volvía al inicio). Arreglo: `pintar` recuerda la opción enfocada (tarea y valor) y la vuelve a enfocar si no toca enfocar la nota. Después: tras Espacio el foco sigue en «Realizada» con el contorno visible y Tab pasa a la tarea siguiente. Servicio publicado (versión e30d03d6), 16 pruebas |
| 2026-09-30 | U14 | 81fd58c | Antes: con un .xlsx guardado por openpyxl, 2 de 3 nombres quedaban «Env&#237;o…» y «Reuni&#243;n de coordinaci&#243;n» (read-excel-file no decodifica referencias). Después: `decodificarEntidades` en `schedule-import.js` (decimales, hexadecimales y &amp; &lt; &gt; &quot; &apos; &nbsp;; lo demás queda igual) dentro de `text()` y `normalizarTexto()`; los 3 nombres salen con tildes y la serie se sigue reconociendo. Mutante: sin decodificar en `text()`, 1 falla. Gates: build PASS, lib 703, app 8, electron 28, visual-kit 37 |
| 2026-09-30 | D4 | 7da3718 | Datos de ?demo=reporte (node): 9 macros, 1 de un día y es evento; 0 macros de un día con nombre de evento sin marcar; 1 micro con nombre de evento («Capacitación de encuestadores», 1 día, dentro de «Trabajo de campo») que en el modelo del dueño es un evento; 3 entregables, 1 al cliente, 0 sin responsables, 2 sin macro ni micro; 0 actividades diarias; 0 series. Pantalla: la leyenda del cronograma cubre los 6 glifos (macro, micro, entregable, fecha final, revisión, evento); la pista del Plan de trabajo nombra 3 de 7 piezas. Hallazgos → U15 y U16. Sin cambios de código |
| 2026-09-30 | U15 | b4c5090 | Antes: la pista del Plan de trabajo nombraba 3 de 7 piezas. Después: «Fase / Macro / evento / Micro / Entregable / tareas diarias» con su definición en una línea cada una y «Repetir» para el reporte de cada semana, más la línea de manejo que ya estaba; id nuevo `plan-piezas` para que quien cerró la pista anterior la vea una vez. QA en ?demo=reporte: 7 de 7 piezas, 874×75 px a 1024 de ancho. Gates: build PASS, lib 703, app 8, visual-kit 37, jerga ok, suelto 12404, bordes 7262, recorte ok, truncados a 1180 0 fuera de lo permitido |
| 2026-09-30 | U16 | 9024981 | Antes (d4.mjs sobre ?demo=reporte): 3 entregables, 2 sin macro ni micro, 0 series, 0 actividades diarias. Después: «Informe de trabajo de campo» en la macro nueva «Redacción del informe de campo» y «Base de datos final» en «Procesamiento de datos»; serie «Reporte de avance del campo, semana 1 a 4» (viernes, en «Supervisión de campo», al cliente con 1 día de anticipación, con `crearSerieDeEntregas`); tarea diaria de Ulises «Digitación de las fichas del día» con macro «Trabajo de campo». La capacitación sigue como micro (es predecesora del piloto en el guion); el evento de la demo es «Capacitación de supervisores de campo» (?demo=reporte). Medido: 7 entregables, 0 sueltos, 1 diaria con macro; lib 703, app 8, build PASS. Con la demo nueva, la batería de QA destapó defectos que ya existían con más entregables por proyecto: choques 56 (antes 0), bordes 2 vistas, truncados 6 a 1440 y 2 a 1180 fuera de lo permitido → U17, U18 y U19. Estética, diálogos, recorte, llegada (15/15), jerga y suelto (13929) en orden |
| 2026-09-30 | U17 | 816eebb | Antes: el número «1.2.2.R1» no cabía en su ancho fijo y se montaba sobre el botón del entregable; 4 de 5 nombres de la serie se cortaban con «…» en la columna izquierda (el texto junto al rombo ya se leía entero). Después (gantt.css): en la fila de entregable el número mide lo que ocupa (`width: auto`, mínimo el de siempre) y el nombre envuelve en dos líneas; la fila crece a 53 px solo cuando hace falta. Medido: 0 desbordes y 0 nombres cortados en el cronograma de SAT; qa:choques 56 → 45 (0 en gantt-deliverable-action; quedan U18 y U19); truncados a 1440 0 fuera de lo permitido (antes 6), a 1180 1 (en Insumos y entregables → U19) |
| 2026-09-30 | U18 | 79cdc63 | Antes: en la vista por fases la barra (24 px) iba centrada en la fila de 62 px y los 6 rombos de entregable quedaban encima: 6 de 6 tocaban la barra y 2 tapaban el porcentaje; qa:choques 3 a escritorio y 1 en compacta. Después (gantt.css, solo nivel «Fases»): la barra sube (8 a 32 px) y los rombos van en su franja debajo, en su fecha (39 a 57 px): 0 cruces con la barra y 0 con el porcentaje. qa:choques 45 → 41 (quedan solo los de Insumos y entregables, U19); estética en orden; visual-kit 37 |
| 2026-09-30 | U19 | 1f1feb9 | Causa: la lista de entregables es una grilla de alto fijo; con 5 filas repartía ese alto (5 × 66 px) aunque cada fila necesitaba ~123 px, y los pasos de una fila quedaban sobre la siguiente. Arreglo (proyectos.css): `grid-auto-rows: max-content` en las listas de insumos y entregables (cada fila mide lo que pide y la lista se desplaza); además, el botón «Ir al próximo entregable» del encabezado envuelve el nombre en vez de «…». Medido: filas desbordadas 0 (fila de 123 px), qa:choques 41 → 0 («Sin choques»), qa:bordes 2 vistas → 0 (8112 cajas), truncados 0 fuera de lo permitido a 1440 y a 1180, recorte ok, estética en orden, visual-kit 37, build PASS. Con esto la batería vuelve a pasar entera con la demo completa |
| 2026-09-30 | P1 | eec4ebf | El dueño compartió lo pendiente del equipo del 30 set («úsalo de insumo para establecer la naturaleza de las actividades; aún no lo agregues»). Lectura de sus datos, sin escribir: CCSS26 con 5 fases y 21 macros («Ejecución de encuestas» en curso y sin responsable; «Informe final» del 2 al 13 nov), CBI26 sin fases ni macros, sin proyecto de acreditación. Resultado en docs/producto/plan-trabajo-y-revision.md §8: 8 casos con su naturaleza y pieza, 7 tipos de actividad (producir, corregir, avanzar por partes, acción puntual, sostener, coordinar, decidir y registrar) y 4 piezas que faltan (U20 a U23), cada una con su pregunta. Sin cambios de código ni de datos |
| 2026-09-30 | D5 | 4bb42b4 | Datos reales, solo lectura (5 proyectos activos, 7 entregables): (1) avances de un producto: 0 por nombre y 0 grupos con la misma raíz; (2) condicionadas: 5 actividades abiertas de envío o aprobación (HSVG26 «Envío de reporte del trabajo de campo», «Envío y revisión de entregables», «Aprobación de entregables»; DARS26 «Evaluación del piloto… aprobación»; CCSS26 «Envío de Informe en Word y PPT») y 3 acuerdos abiertos a la espera de otro (DARS26 ×2, UNIV-S26 «a la espera de la próxima base»); (3) insumos: 0 registrados; 1 entregable que es una base (DARS26); (4) 8 entradas de decisión, 0 nombran una actividad del plan. Orden recomendado al dueño: U21, U20, U22, U23 |
| 2026-09-30 | U24 | 81a2f2a | D6 (otras revisiones del repo): qa:carga contra el build (arttracker-prod, 5200): 0 de 42 rutas con tareas > 50 ms, tope 150 ms ok. qa:usabilidad fallaba en «atajos»: `pideAyudaDeAtajos` (lib/atajos.js) no abría la ayuda si existía cualquier `[role="dialog"]`, y el selector «Elegir proyecto» (SelectorDeObjeto.jsx, Popover de Astryx) queda en el documento cerrado y sin cajas en todas las páginas de proyecto: «?» no hacía nada ahí (medido: 0 diálogos abiertos tras «?» en /proyectos/:id/ficha; en /panorama/vista-general sí abría). Arreglo: solo cuentan `dialog[open]` o un `role="dialog"` visible; prueba nueva (mutante con la regla vieja: 1 falla). La sonda de qa-usabilidad leía el primer `role=dialog` del documento (el selector cerrado): ahora lee el diálogo abierto o uno visible. Después: «?» abre «Atajos de teclado» en la ficha del proyecto; la regla «atajos» pasa. Queda «deshabilitado»: 7 botones sin motivo, todos en Panorama › Resumen operativo («Acortar una semana» ×5, «Subir» el primero y «Bajar» el último en ?modo=mio), preexistentes y del loop del Resumen operativo en pausa: anotados, sin tocar. lib 704, app 8, build PASS |
| 2026-09-30 | D6b | a3b58d9 | qa:columnas: 0 columnas desalineadas a 1440. qa:saltos: 24 (censo). De hoy: los títulos de grupo de Revisión de productos son un falso positivo (la sonda cuenta el número del grupo, a otra altura, como segunda línea; medidos en 1 línea de 417 px); los nombres de la serie en la fila de entregable del cronograma quedaban «…del / campo, semana 1» → `text-wrap: balance` en `.gantt-deliverable-label strong`: la segunda línea mide 112–114 % de la primera, medido en el panel y en el Chrome de las sondas. El censo sigue listando 4 textos iguales desde otro elemento que no identifiqué. El resto (20) es preexistente y ajeno a lo de hoy. visual-kit 37, build PASS |
| 2026-09-30 | U26a | 38ed99e | Pedido del dueño: «algo repetitivo… puede ser algo que se pase en cada momento en la misma fila». Antes: la serie de SAT-2026 ocupaba 8 filas del cronograma. Después: `seriesDeMicros`, `nombreDeSerie` y `estadoDeSerie` en lib/serie-entregas.js (micros «…, semana n» o «…, entrega n» de una misma macro, 2 o más); en Gantt.jsx `filasDeMicros` arma una fila `serie` («Reporte de avance del campo, cada semana», ícono Repetir, «0/4») con una marca por fecha y el rombo del entregable con el tono de su estado (GanttSerieRow.jsx); elegir una marca abre esa micro en el detalle (la selección la busca dentro de la serie). Los datos no cambian. Medido: 1 fila (antes 8), 4 marcas, 4 rombos; la marca 2 abre «semana 2». Mutante: exigir 5 entregas, 1 falla. Gates: build PASS, lib 705, app 8, choques 0, truncados 0 fuera (1440 y 1180), bordes 7972, suelto 13704, estética ok, jerga ok, visual-kit 37 |
| 2026-09-30 | U26b | ccc1d36 | Antes: la serie ocupaba 4 filas en el Plan de trabajo. Después: una fila «Reporte de avance del campo, cada semana», «0 de 4 hechas», con su responsable y las fechas de entrega como botones (tono del estado de su entregable); cada fecha abre su micro en el detalle. Y, por la observación del dueño sobre la fila del cronograma («El formatito puede verse algo mejor»): la fila de serie muestra el nombre arriba y «Cada semana, 0 de 4 hechas» debajo, como la fila de entregable (42 px), sin el «0/4» suelto. Medido: plan 4 filas → 1; la fecha 3 abre «semana 3»; choques 0, bordes 7944, truncados a 1180 0 fuera de lo permitido, suelto 13676, lib 705, app 8, visual-kit 37, build PASS |

## Cierre del loop (30 set, a pedido del dueño)

«Y finalizando el loop, evaluamos la posibilidad de agregar las tareas que te
comenté a mis datos, evaluándolo muy bien». El loop se cierra aquí.

Hecho: U1 a U8 del plan, U11 a U19, U24, U26a y U26b, con los diagnósticos D1
a D6 y P1 (ver el registro). El formulario del equipo está publicado en su
última versión (e30d03d6).

Queda abierto, en este orden:

1. ~~Registrar en los datos reales las tareas del 30 set~~: HECHO el 30 set
   ~13:36 con el «sí» del dueño. Respaldo previo
   `~/Documents/ArtTracker-backups/arttracker-2026-09-30_133635.json`; escrito
   con `writeDataAtomic` de la app (dejó `.bak`). Se agregaron: ACRED26
   «Acreditación institucional» (fase, macro «Plan de envíos de correo», 2
   micros y 2 entregables de Renzo, uno con SurveyMonkey y Mailchimp); en CBI26
   la fase «Procesamiento y sistematización», la macro «Limpieza de datos,
   rondas 1 y 2» y el «Script en R» devuelto con el comentario del dueño y
   plazo hoy; en CCSS26 la macro del primer avance del informe (1 al 5 oct), 2
   micros de Ulises (cuerpo del correo y envío a los 28 de noveno si CCSS
   autoriza) y 2 entradas de bitácora (compromiso del dueño y la decisión del
   seguimiento de noveno, que el dueño completará). Verificado: todo lo previo
   intacto. Sin asignar: el enlace de Kobo aparte para esas respuestas.
2. U25, cronograma oficial e interno (plan §9): propuesta lista, sin empezar.
3. U20 a U23 (plan §8): esperan decisión del dueño; recomendación U21 y U20.
4. U9 (el resto de los datos reales) y U10 (empaquetar e instalar): esperan
   confirmación.
5. (Hecho el 15 dic, etapa A: los 7 botones dicen por qué están apagados.) Fuera de este loop: 7 botones deshabilitados sin motivo en Panorama ›
   Resumen operativo (qa:usabilidad), del loop del Resumen operativo en pausa.
