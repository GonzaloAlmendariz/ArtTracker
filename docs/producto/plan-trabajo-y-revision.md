# Plan: modelo de trabajo, reporte diario y revisión de productos

Abierto el 2026-09-30. Recoge lo que el dueño estableció sobre cómo se organiza
el trabajo del equipo y cómo debe reflejarlo ArtTracker: en el Plan de trabajo,
en el reporte diario que llena el equipo (servicios/reporte-equipo/) y en la revisión
de cada producto.

Reglas de escritura para todo lo que salga de este plan:

- Sin el punto medio «·» como separador, en la app, en el formulario y en los
  mensajes. Se separa con puntuación normal o en líneas distintas.
- Hacia el equipo, lenguaje neutro y llano: sin «macro», «micro»,
  «compromiso» ni «entregable»; sin rojo ni «Venció»; nada que suene a falla.
  Por dentro, el dueño sí ve vencidos, rondas y demoras.
- Formulario del equipo: siempre en tema claro, pensado para computadora.

## 1. El modelo: siete piezas

| Pieza | Qué es | Ejemplo real |
|---|---|---|
| Fase | La división más general del proyecto; agrupa macros. Los cronogramas casi nunca la traen; se infiere al importar y se ajusta a mano. | Diseño, Trabajo de campo, Procesamiento |
| Macro de proceso | Un proceso a cargo de una a tres personas (casi siempre una) que dura una o dos semanas. | Monitoreo del campo; limpieza y sistematización; gráficos del informe |
| Evento | Una responsabilidad de un solo día que habilita lo siguiente. Es una macro de un día, marcada como evento. | Capacitación de encuestadores: sin ella no se sale a campo |
| Micro | Una tarea específica de uno a cuatro días, casi siempre dentro de una macro. | Entregar el reporte de inconsistencias dentro de la limpieza |
| Actividad recurrente | Algo que se hace todos los días o en días fijos mientras dura su macro. No es un producto. | Ulises escanea las fichas del día de CCSS y de Convivencia mientras dura cada campo |
| Entregable | Lo que produce una micro o una macro sin micros. No toda actividad lo tiene. Es interno (para revisión del dueño) o al cliente (compromiso con fecha). | Base limpia y consistenciada; bitácora de campo; PPT de casos de burla; informe final |
| Serie de entregables periódicos | Un mismo producto que se entrega cada cierto tiempo durante una macro. Se representa con la macro, una micro por fecha y un entregable por micro. | Reporte de avance del trabajo de campo cada viernes |

Relación entre piezas:

```
Proyecto
 └─ Fase
     └─ Macro (proceso o evento)
         ├─ Actividades recurrentes (solo mientras la macro está en fechas)
         ├─ Entregable (si la macro no tiene micros)
         └─ Micro
             └─ Entregable (si produce algo)
```

### Frentes internos (16 dic 2026)

El trabajo del área que no sigue la lógica de un proyecto con cliente
(capacitaciones, herramientas propias, procesos, gestión del área) vive en un
**frente interno**: un proyecto con `naturaleza: 'frente'` (`app/src/lib/frentes.js`).

- Nace sin cliente, fecha final ni etapa del estudio, ya en marcha y con
  cronograma flexible. No tiene Etapa del estudio, Funciones, Presupuesto ni
  Cierre, y no pide «lo que entregamos».
- Sus macros son **iniciativas** y pueden ir sin fase; sus micros son las
  sesiones o pasos. Al terminar una iniciativa se anota su **Producto**
  (`macro.producto`).
- Se lista aparte («Trabajo interno») en la C, el panel del teléfono y Todos
  los proyectos, y va al final del cronograma general. No entra en la salud,
  el Estado semanal ni los indicadores de la cartera; sí en Hoy, el
  calendario, la carga y el reporte del día (un encabezado con el nombre del
  frente lleva ahí sus líneas).

```
Frente interno
 └─ Iniciativa (macro, con o sin fase)
     └─ Sesión o paso (micro)
```

## 2. Lo que la app hace hoy y lo que falta

| Pieza | Hoy | Falta |
|---|---|---|
| Fase | `proyecto.etapas` y `macro.etapaId`. Se infiere solo al importar (`schedule-import.js`, `PHASES`) y se edita en el Plan de trabajo. | Corregir la incoherencia: «capacitación» es Campo al importar pero Diseño en `detectarProyecto` (`domain.js`). |
| Macro de proceso | Completa. | Nada de base. |
| Evento | No existe como tipo; es una macro de un día más. | Bandera `evento` en la macro; en el Gantt, forma de hito; se relaciona con los controles Pulso (por ejemplo, el de Campo). |
| Micro | `dias` limitado a 1 o 2 (`microValida` en `mutators.js`, redimensionado y leyenda en `Gantt.jsx`). | Ampliar a 1 a 4 días. |
| Actividad recurrente | `tareasFijas`: por persona, con un proyecto opcional, sin macro ni periodo (rige desde que se crea hasta que se retira). | Colgarla de una macro: se pide solo entre el inicio y el fin de esa macro, en los días elegidos. Migrar las tareas fijas existentes. |
| Entregable | Cuelga de una micro o de una macro sin micros; cinco estados; `transiciones` ya cuenta rondas; lista «Por revisar» en `enfoque.js`; métricas de revisión en `coordination.js`. | Clase (interno o al cliente), anticipación de la revisión, comentarios y plazo de corrección por ronda, turno visible (equipo o dueño), aviso inmediato. |
| Serie periódica | El importador une la primera y la última marca de la fila en un bloque (`markedRange` en `schedule-import.js`). | Detectar series al importar y crearlas a mano en el Plan de trabajo. |

Casos reales detectados al revisar los cronogramas importados: solo dos filas
son series (marcas separadas por una semana; los demás huecos son fines de
semana o feriados).

| Cronograma | Actividad | Fechas marcadas |
|---|---|---|
| UNIV-L Convivencia | Envío de reporte del trabajo de campo | vie 11, 18 y 25 de setiembre; vie 2 de octubre |
| Juventud Activa | Reporte de avance del trabajo de campo | lun 19 y 26 de octubre; lun 2 y mié 11 de noviembre |

## 3. El ciclo de revisión de un producto

```
En manos del equipo ──► Listo para revisión ──► En revisión del dueño ──► Visto bueno ──► Entregado al cliente
        ▲                  (aviso inmediato)               │
        └────── Con comentarios, plazo de corrección ◄─────┘   (ronda 1, 2, 3…)
```

- El equipo puede terminar antes de la fecha; se espera que así sea. Cada
  entregable tiene una fecha de revisión: la fecha de entrega menos la
  anticipación (interno: 1 día hábil; al cliente: la que fije el dueño).
- Al marcar «Listo para revisión», el aviso sale en el momento (no espera al
  reporte de las 5:40 p. m.) y al dueño le llega una notificación.
- El dueño confirma «En revisión» cuando lo toma; el equipo ve que está en sus
  manos y ese día no se le pide nada sobre ese producto.
- El dueño da el visto bueno o lo devuelve con comentarios y un plazo de
  corrección (1 día hábil por defecto, ajustable en cada devolución).
- Cada vuelta es una ronda con sus comentarios, fechas y turno. Puede haber
  una, dos o tres rondas.
- Correspondencia con los estados actuales, sin crear estados nuevos:

| Momento del ciclo | Estado guardado | Detalle |
|---|---|---|
| En manos del equipo | `pendiente` o `en_curso` | |
| Listo para revisión | `en_revision` | ronda abierta, sin fecha de inicio de revisión |
| En revisión del dueño | `en_revision` | ronda con fecha de inicio de revisión |
| Con comentarios | `en_curso` | última ronda cerrada con comentarios y plazo |
| Visto bueno | `aprobado` | |
| Entregado al cliente | `entregado` | |

## 4. Qué se pregunta cada día en el formulario del equipo

Agrupación: proyecto, fase, proceso, tareas. Sin nombres internos.

| Elemento | Opciones del día |
|---|---|
| Proceso sin producto (supervisión de campo) | Sin avance, En avance, Completado, En espera (con nota) |
| Actividad recurrente de ese proceso | Realizada, No realizada, En espera (solo los días que tocan) |
| Tarea con producto | Sin avance, En avance, Listo para revisión, En espera. Luego «En revisión de coordinación». Si vuelve: comentarios, ronda y plazo, con Corrigiendo, Corrección lista, En espera |
| Evento | Solo su día: Realizado, Reprogramado |
| Reporte de una serie | Solo cuando se acerca su fecha, con su propio ciclo de revisión |
| Acuerdo de reunión | Lo normal es que pase al plan como macro o micro (Revisar lo acordado) y se pregunte como tarea; solo los acuerdos que aún no pasan al plan aparecen como «Acordado en reunión» |

«En espera» reemplaza a «Con impedimento» y pide «¿Qué se espera o qué apoyo
se necesita?». Todas las tareas asignadas son obligatorias; los proyectos con
función pero sin tareas del día son opcionales.

## 5. Unidades de trabajo, en orden

Cada unidad se cierra con: `cd app && npm run build`, `node --test
app/src/lib/*.test.js`, `node --test app/electron/*.test.cjs`, `cd
servicios/reporte-equipo && npm test`, revisión visual con `?demo=reporte` y `/demo`,
y `grep -n "·"` sobre los archivos tocados.

### U1. Lenguaje y agrupación del formulario

- Agrupar por fase, luego proceso, luego tareas (hoy dice «Etapa» sobre la
  macro, lo que choca con el modelo).
- «En espera» en lugar de «Con impedimento», también en ArtTracker.
- Sin rojo ni «Venció» hacia el equipo; fechas neutras.
- Archivos: `servicios/reporte-equipo/src/formulario.js`, `app/src/lib/reporte-equipo.js`
  (la hoja lleva la fase), `CierreDia.jsx`.
- Terminado: el formulario no muestra términos internos, rojo ni «·».

### U2. Entregables: clase, anticipación y rondas

- Campos nuevos del entregable: `clase` (`interno` o `cliente`, por defecto
  `interno`), `anticipacionDias` (por defecto 1 si es interno; al cliente, el
  valor que fije el dueño), `rondas[]` con `enviadoEn`, `enviadoPor`,
  `revisionDesde`, `resultado` (`visto_bueno` o `comentarios`), `comentarios`,
  `plazoCorreccion`, `cerradaEn`.
- Mutadores: `marcarListoParaRevision`, `empezarRevision`, `darVistoBueno`,
  `devolverConComentarios`, `reenviarCorregido`. Registran también
  `transiciones` para no romper las métricas actuales.
- Migración: los entregables existentes quedan como internos, sin rondas; las
  transiciones previas se conservan.
- Plan de trabajo (`EntregablesLane.jsx`, `InsumosEntregables.jsx`): editar
  clase y anticipación; ver rondas y comentarios; editar el encargado de la
  entrega (hoy existe en el modelo pero ninguna vista lo edita).
- Terminado: pruebas de dominio del ciclo completo con tres rondas.

### U3. Bandeja «Por revisar» y aviso inmediato

- Servicio: `POST /api/r/<token>/listo` para avisar que un producto está listo
  sin esperar el reporte; el dueño lo lee con la clave.
- ArtTracker: al traer un aviso, aplica `marcarListoParaRevision` y notifica
  («Kamila envió a revisión: PPT de casos de burla»).
- Panorama: bandeja con los productos listos, en revisión y con comentarios
  vencidos; acciones empezar revisión, visto bueno, devolver con comentarios y
  plazo. Parte de la lista «Por revisar» que ya existe en `enfoque.js`.
- La hoja publicada lleva el estado del ciclo, la ronda, los comentarios y el
  plazo, para que el equipo los vea.
- Terminado: recorrido completo en local, desde marcar listo en el formulario
  hasta el visto bueno en ArtTracker, con dos rondas.

### U4. Formulario: una tarea, un ciclo

- La tarea con producto muestra su ciclo en lugar de las opciones genéricas.
- En revisión del dueño, la tarea no cuenta como pendiente.
- Con comentarios, muestra los comentarios, la ronda y el plazo.
- Terminado: la confirmación y el resumen reflejan el ciclo.

### U5. Actividades recurrentes colgadas de su macro

- Campo `macroId` y días de la semana en la actividad recurrente; vigente
  solo entre el inicio y el fin de la macro.
- Plan de trabajo: crear y editar actividades recurrentes dentro de la macro.
- Migrar las `tareasFijas` actuales (quedan sin macro y siguen funcionando
  como hoy hasta que el dueño las asigne).
- Formulario y Cierre del día: la actividad aparece bajo su proceso.
- Terminado: el caso de Ulises con fichas diarias en dos campos distintos.

### U6. Evento y micros de uno a cuatro días

- Bandera `evento` en la macro (de un día); forma de hito en el Gantt;
  relación opcional con un control Pulso.
- `microValida`, redimensionado del Gantt, leyenda y pruebas para 1 a 4 días.
- Resolver la incoherencia de «capacitación» entre importador y detección.

### U7. Series de entregables periódicos

- Importador: si las marcas de una fila están separadas por cinco o más días
  hábiles de forma regular, crear la macro, una micro de un día por marca y un
  entregable por micro («Reporte de avance, semana 1»…).
- Plan de trabajo: «Repetir cada…» para crear una serie a mano (día de la
  semana, desde, hasta).
- Formulario: cada reporte aparece solo cuando se acerca su fecha.
- Terminado: reimportar los dos cronogramas reales en una copia y comprobar
  las dos series.

### U8. Cronograma, calendario e indicadores

- Gantt: ventana de revisión antes de cada entrega al cliente.
- Calendario: entregas al cliente e inicio de su revisión.
- Indicadores internos (solo para el dueño): rondas por producto, productos
  que llegan sobre la hora, correcciones vencidas.

### U9. Corrección de los datos reales (con confirmación en cada paso)

Respaldo con `npm run respaldar`, prueba en seco, escritura con
`writeDataAtomic`, y la app cerrada.

- UNIV-L Convivencia: convertir «Envío de reporte del trabajo de campo» en la
  serie de cuatro reportes; mover el entregable «Reporte del trabajo de campo»
  al reporte del 2 de octubre; marcar como entregados los ya enviados.
  Renombrar o borrar «Reunión de coordinación para la estructura del
  entregable» y «Aprobación de entregables».
- Juventud Activa: responsables según funciones (Campo: Sabina;
  Procesamiento: Ulises; Cualitativo: Gabriela; el dueño en evaluación del
  piloto y entrega final; ¿Renzo en la edición final del cuestionario?);
  productos propuestos; estados que no calzan con las fechas; serie de
  reportes de avance; errata «Llimpieza».
- Perfil de CCSS: Magda en «Ejecución de encuestas»; Renzo y Kamila en
  «Procesamiento de datos»; renombrar «Envío de Informe en Word y PPT» a
  «Informe en Word y PPT»; revisar los dos acuerdos abiertos.
- AGENCIA PDM CBI y Convivencia UNIV-S: importar sus cronogramas o crear la
  actividad mínima de lo que Kamila hace hoy; la línea de UNIV-S «a la espera»
  pasa a Esperando respuesta.
- Marcar a Kamila como «Trabaja los sábados».

### U10. Puesta en marcha

- Commits por unidad (`cerrar-trabajo`), empaquetado (`npm run empaquetar`) e
  instalación.
- En la app instalada: conectar el servicio, encender el reporte, pegar el
  enlace del equipo en el grupo de WhatsApp.
- Opcional: aviso al celular con ntfy (`servicios/reporte-equipo/LEEME.md`).

## 6. Decisiones abiertas

Valores propuestos hasta que el dueño confirme:

| Decisión | Propuesta |
|---|---|
| Anticipación de revisión de un entregable al cliente | 5 días hábiles, editable por entregable |
| Cuando el equipo marca «Listo para revisión» | Pasa solo a la bandeja; el dueño confirma «En revisión» al tomarlo |
| Plazo de corrección por defecto | 1 día hábil (confirmado) |
| Actividad recurrente que abarca dos proyectos | Una por macro (una en cada campo), no una sola compartida |

## 8. Casos reales del 30 set: la naturaleza de las actividades

El dueño compartió lo pendiente del equipo para ese día como insumo para
precisar el modelo (no para registrarlo todavía). Cada caso, con su naturaleza
y la pieza que le corresponde:

| Caso | Naturaleza | Pieza | ¿Lo cubre la app? |
|---|---|---|---|
| Renzo: cálculo de envíos por correo con la data de DTI, comparado con la acreditación anterior, con las limitaciones de DM y la opción de Mailchimp (vie 2 oct) | Producir un análisis para revisión interna; necesita un insumo de un tercero (DTI) y usa un antecedente (la acreditación anterior) | Micro con entregable interno | Sí el entregable y su revisión. No: el insumo de DTI no queda ligado al entregable que lo necesita |
| Renzo: estructura y cuerpo de los correos por actor (vie 2 oct) | Producir un borrador para revisión interna | Micro con entregable interno | Sí |
| Kamila: script en R de la limpieza de AGENCIA CBI hasta la segunda ronda (hoy) | Corregir un producto devuelto; el comentario cambia la forma del producto (de limpieza manual a script) | Ronda de corrección del entregable | Sí, con el ciclo de revisión. AGENCIA no tiene plan todavía (0 fases, 0 macros) |
| Kamila: estructura del informe de CCSS, introducción y metodología, primer avance (lun 5 oct) | Avanzar por partes un producto mayor, antes de lo que dice el cronograma (el informe final figura del 2 al 13 nov) | Entregable que es avance de otro | No: cada entregable es un producto completo; un avance no tiene lugar propio |
| Ulises: cuerpo del correo a estudiantes de noveno (hoy) | Producir un borrador para revisión interna | Micro con entregable interno | Sí |
| Ulises: enviar ese correo si hay autorización del cliente; si no, después | Ejecutar una acción puntual condicionada a una autorización externa, que a su vez espera una tarea del dueño | Micro de un día con condición | A medias: el equipo puede marcar «En espera», pero el plan no dice qué se espera ni de quién |
| Dueño: enviar a CCSS el cambio de metodología (hoy) | Coordinar: una tarea propia que habilita la de otro | Compromiso del dueño | Sí el compromiso. No: el vínculo con la tarea que desbloquea |
| Dueño: registrar en la bitácora el cambio de metodología y el porqué | Decidir y dejar constancia | Decisión en la bitácora | Sí la decisión. No: la decisión no queda ligada a las actividades que cambia |

Tipos de actividad que aparecen (la naturaleza, no el nombre):

1. **Producir**: un producto que se revisa (informe, borrador, script).
2. **Corregir**: rehacer un producto devuelto con comentarios.
3. **Avanzar por partes**: entregar una parte de un producto mayor antes de terminarlo.
4. **Ejecutar una acción puntual**: enviar, capacitar, presentar; a veces condicionada.
5. **Sostener**: lo recurrente mientras dura una macro (fichas del día).
6. **Coordinar**: lo que hace el dueño para habilitar el trabajo de otro.
7. **Decidir y registrar**: el cambio y su porqué, en la bitácora.

Precisiones del dueño (30 set):

- **AGENCIA PDM CBI es un ciclo mensual**: cada mes llega una base nueva y sobre
  ella se llama, se limpia, se codifica y se llena la bitácora. Es una serie,
  pero de procesos (macros) por ronda, no de entregas de un día; «particular
  incluso para AGENCIA». Candidato a unidad: ciclo mensual de rondas (una macro
  por ronda con sus micros de llamadas, limpieza, codificación y bitácora).
- **Lo interno se adelanta a lo oficial**: «oficialmente la fase de informe
  empieza allí, pero a la interna siempre se pueden ir avanzando cosas para
  ganar tiempo». Un avance interno puede empezar antes que su fase oficial sin
  que sea un error (ver §9: lo interno fuera de las fechas de la fase oficial
  no debería avisar como «fuera de fase»).

Piezas que faltan, propuestas como unidades (esperan decisión del dueño):

| Unidad | Qué agrega | Pregunta abierta |
|---|---|---|
| U20. Avances de un producto | Un entregable puede ser avance de otro («Informe final, avance 1: introducción y metodología»), con su fecha y su revisión; el producto final muestra sus avances | ¿El avance es un entregable propio ligado al final (propuesta) o una ronda del mismo? |
| U21. Actividad condicionada | Una micro declara qué espera y de quién («Autorización de CCSS»); el formulario lo muestra, «En espera» no es falla y la bandeja del dueño lo recuerda; se puede ligar al compromiso del dueño que la habilita | ¿Basta un texto de condición o se liga siempre a un compromiso? |
| U22. Insumo que necesita un entregable | Un insumo (la data de DTI) se liga al entregable que lo necesita; si el insumo no llegó, el entregable lo avisa | ¿Se muestra también en el formulario del equipo? |
| U23. Decisión que cambia actividades | La entrada de decisión de la bitácora se liga a las actividades que cambia (el correo a estudiantes de noveno) y se ve desde ellas | Hecho el 15 dic 2026 (L8): «+ Qué cambia» en el registro de decisiones y la decisión primero en el detalle de la pieza |

## 9. Cronograma oficial y cronograma interno

Pedido del dueño (30 set): «Hay que diferenciar entre el cronograma general y
el cronograma interno. Básicamente el cronograma interno son todas las cosas
que adicionamos al cronograma oficial, pero tenemos que ser capaces de poder
hacer esa distinción».

| | Oficial | Interno |
|---|---|---|
| Qué es | Lo acordado con el cliente: el Excel importado o el plan que se le envió | Lo que el equipo agrega para cumplirlo: micros, revisiones, entregables internos, series |
| De dónde sale | Por defecto, lo importado del cronograma del cliente | Por defecto, lo creado en ArtTracker |
| Quién lo cambia | Una nueva versión del cliente (reimportar) o el dueño | El dueño y el equipo |

Datos reales (30 set, solo lectura): en HSVG26, CCSS26 y DARS26 las 63 macros
vienen del Excel del cliente (oficiales); lo agregado son 4 micros y 3
entregables en HSVG26 (internos). UNIV-S26 y CBI26 no tienen cronograma cargado.

Propuesta (U25):

1. Cada macro, micro y entregable sabe si es oficial o interno. Por defecto se
   deduce del origen (importado = oficial; creado en la app = interno) y el
   dueño lo puede cambiar con un interruptor «Parte del cronograma oficial»
   (sirve para los proyectos sin Excel, donde el oficial se arma a mano).
2. El cronograma permite ver «Oficial» u «Oficial e interno», y marca lo
   interno para distinguirlo de un vistazo.
3. Lo que se comparte con el cliente (Markdown del proyecto, vista compartida)
   lleva solo lo oficial.
4. Reimportar actualiza lo oficial y conserva lo interno (el modo «Actualizar
   e integrar» ya conserva lo que solo está en ArtTracker).
5. El formulario del equipo no cambia: cada persona ve todas sus tareas.

6. Una actividad interna puede adelantarse a las fechas de su fase oficial (el
   primer avance del informe de CCSS, del 1 al 5 oct, cuando la fase de
   informe empieza el 19 oct): no se marca «fuera de fase».

Preguntas abiertas: ¿una micro interna puede vivir dentro de una macro oficial
(propuesta: sí, es el caso normal)? ¿Un entregable al cliente es siempre
oficial (propuesta: sí por defecto, editable)?

## 10. Lo que se repite va en una sola fila

Observación del dueño (30 set): «no sé por qué algo repetitivo necesita una
fila para cada evento que se repite; puede ser algo que se pase en cada
momento en la misma fila si es repetitivo». Hoy una serie de 4 reportes
semanales ocupa 8 filas en el cronograma. Propuesta (U26): los datos siguen
igual (una micro de un día por entrega, con su entregable, para que el
formulario y la revisión funcionen por fecha), pero el cronograma y el Plan de
trabajo las muestran como una sola fila con el nombre de la serie («Reporte de
avance del campo, cada semana») y una marca en cada fecha, con el rombo de su
entregable encima y su estado; al elegir una marca se abre esa entrega.

## 7. Estado al abrir el plan

- Código del reporte del equipo y del formulario: sin commit.
- Servicio publicado en https://arttracker-reporte.flowtracker-gonzalo.workers.dev
  (demostración en `/demo`).
- Datos reales: corregido UNIV-L Convivencia el 30 de setiembre (productos de
  Ulises, estados de tres macros, tres líneas del acta cumplidas). Respaldo en
  `~/Documents/ArtTracker-backups/arttracker-2026-09-30_025519.json`.
- Corregido en la app: un acuerdo que nombraba dos veces a la misma persona
  se le contaba doble (`compromisos.js`).

## 11. Panel de revisión y observaciones (2 oct 2026)

Pedido del dueño: «si voy a revisión se abre algo profesional abajo para
ello». Decisiones: las observaciones van en lista, una por punto, y no se
guarda la versión revisada.

- Bajo un entregable que espera tu revisión, está en tus manos o el equipo
  corrige, se abre un panel con las rondas a la izquierda. A la derecha van el
  estado, lo observado en la última devolución y las acciones según de quién
  es el turno: empezar la revisión, devolver con observaciones, dar el visto
  bueno o registrar que lo reenviaron (`modules/proyectos/PanelRevision.jsx`).
- Cada devolución guarda `ronda.observaciones` (`{ id, texto, estado }`,
  pendiente o resuelta). Cuando el producto vuelve, el dueño las verifica
  una a una (`marcarObservacion`), y el visto bueno dice cuántas quedan sin
  verificar. Las rondas antiguas con comentario de corrido se leen como una
  observación por línea, sin marcar.
- La barra de cinco estados ya no se salta el ciclo. «En revisión» abre una
  ronda, «Aprobado» da el visto bueno y volver a «En curso» un producto en
  revisión abre la devolución con observaciones. Antes solo cambiaba la
  etiqueta y Panorama › Revisión de productos no se enteraba.
- Panorama devuelve con la misma lista (`components/EditorObservaciones.jsx`)
  y muestra las observaciones una por punto.
