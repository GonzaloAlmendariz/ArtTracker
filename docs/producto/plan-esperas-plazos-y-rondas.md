# Esperas, cadenas, plazos dentro del día y rondas por llegada de data

Abierto el 2026-10-02 a partir del reporte diario del dueño (cinco proyectos).
Antes de cargar ese reporte en sus datos, el dueño pidió cubrir lo que la app
no hace y que hoy obliga a forzar el plan. Retoma U21 y U22 de
`docs/producto/plan-trabajo-y-revision.md` (§8 y la tabla de U20 a U23).

## 1. Casos reales del 2 de octubre

| Proyecto | Lo que dijo el dueño | Qué carencia lo cubre |
|---|---|---|
| Perfil de CCSS | Esperar la respuesta de Fanny para escribir a los de noveno; mientras, el cuerpo del correo y el HTML para hoy | C1 Esperas |
| Convivencia UNIV-L | Nadia (OIGD) comparte la tabla de equivalencias 2024 a 2026; la OIGD aprueba la lista y el formato de entregables | C1 Esperas |
| Juventud Activa | El equipo investigador responde hoy por la mañana; luego se envía el reporte y el instrumento; aprueban hasta el lunes | C1 Esperas, C3 Momento del día |
| Juventud Activa | Aprobación (lunes) → material (lunes) → envío a Cusco y San Martín (martes 6) → capacitación (miércoles 7) | C2 Cadenas |
| AGENCIA PDM CBI | Kamila revisa el script de limpieza hasta hoy al mediodía; la limpieza depende de cuándo llega la data | C3 Momento del día, C4 Rondas |
| Juventud Activa | «el lunes al final del día o el martes al inicio» | C3 Momento del día |

## 2. Lo que existe hoy (verificado en el código)

- **Estados de macro y micro:** solo `pendiente`, `en_curso` y `hecha`
  (`lib/domain.js:34`). No hay «En espera» en el plan. Los compromisos de la
  bitácora sí lo tienen (`lib/compromisos.js:77-83`), pero sin decir de quién
  se espera ni hasta cuándo: la fecha de «Esperando» es el día en que se dijo.
- **Esperas en las alertas:** una micro en espera con fecha pasada sale como
  «Actividad vencida» y un compromiso en espera como «Compromiso vencido»
  (`lib/attention.js:223-306`). No hay una lista de «lo que espero de otros».
- **Reporte del equipo:** «En espera» exige una nota, pero no vuelve al plan
  (`lib/reporte-equipo.js:23-26`, `servicios/reporte-equipo/src/formulario.js:453`).
- **Personas de fuera:** no hay registro; solo `proyecto.cliente` (texto) y la
  contraparte de una reunión particular.
- **Dependencias:** una predecesora por actividad, fin a inicio, solo dentro
  del proyecto (`lib/mutators.js:1165-1177`). No mueve fechas ni avisa: la ruta
  crítica (`lib/schedule-critical.js:31-121`) usa fechas planificadas y solo la
  ve el Gantt. Ninguna alerta dice «si esto se atrasa, aquello peligra».
- **Fechas:** todo es día ISO; la hora solo existe en eventos y macros-evento
  (`lib/domain.js:834-848`). Las notas no entienden «mediodía», «fin del día»
  ni «por la mañana» (`lib/transcripcion.js:114-190`).
- **Insumos:** `{nombre, estado: pendiente|recibido}`, sin fechas ni vínculos;
  cualquier campo extra se pierde al editar (`lib/mutators.js:837-851`). No
  aparecen en alertas, cierre, formulario ni calendario.
- **Series:** solo de entregas cada 1 o 2 semanas con fechas fijas
  (`lib/serie-entregas.js`). Nada arranca por la llegada de algo.
- **Defecto visto de paso:** las alertas de micros vencidas comparan la fecha de
  inicio y no el fin de la micro (`lib/attention.js`, `a.fin ?? a.fecha`).

## 3. Propuesta

### C1. Esperas: qué espero, de quién y qué destraba (U21)

- **Modelo:** campo `espera` en macro o micro, sin estado nuevo:
  `{ de, que, desde, hasta?, destraba?, llegoEn? }`. `de` es texto con
  autocompletado de lo ya escrito en el proyecto («Fanny (CCSS)»). Mientras
  no haya `llegoEn`, la actividad se lee «En espera de Fanny».
- **Formulario de micro y macro:** interruptor «Espera a alguien de fuera» con
  «De quién», «Qué» y «Respuesta esperada hasta» (opcional).
- **Alertas:** una actividad en espera no es «vencida». Solo avisa cuando pasa
  `hasta`: «Fanny no respondió: insistir o mover la fecha». Lo mismo para los
  compromisos en espera.
- **Lista «Lo que espero de otros»** en Panorama, junto a la bandeja: agrupada
  por persona, con días esperando, plazo y qué destraba. Junta actividades,
  compromisos de notas e insumos por recibir (C4).
- **«Llegó la respuesta»:** anota `llegoEn`, deja la actividad pendiente o en
  curso y lo registra en el historial.
- **Cierre del día:** una tarea en espera pregunta «¿Llegó?», no «¿Va bien?».
- **Reporte del equipo:** cuando alguien marca «En espera» con su nota, el dueño
  puede convertirla en espera del plan con un clic.

### C2. Cadenas con fecha fija al final

- **Fechas probables:** se calculan sin tocar el plan. Si una predecesora está
  vencida o en espera, su fin probable es hoy o su `hasta`; desde ahí se
  empujan las sucesoras en días hábiles.
- **Alerta de cascada:** si una fecha probable pasa una fecha fija (oficial,
  evento, entregable al cliente, fecha final del proyecto), sale «Si la
  aprobación llega el lunes en la tarde, el envío del martes 6 queda sin
  margen». La holgura se muestra en el detalle de la actividad.
- **Acción:** «Mover a continuación» en cadena, solo para lo interno. Lo
  oficial pide motivo, como hoy.
- **Límite:** sigue una predecesora por actividad y dentro del proyecto. Choca
  con el trabajo sin commit del modo Construir (`lib/constructor-cronograma.js`,
  `Gantt.jsx`): se hace después de cerrarlo.

### C3. Momento del día

- **Modelo:** campo `momento` junto a la fecha (`primera_hora`, `mediodia`,
  `fin_dia`) en micro, entregable y compromiso. La fecha sigue siendo día ISO.
- **Horas de Lima:** primera hora 09:30, mediodía 12:00, fin del día = hora del
  Cierre del día (17:30).
- **Vencido:** una sola función `vencido(item, ahora)` para alertas, cierre,
  Resumen y formulario. Antes de esa hora dice «Hoy, hasta el mediodía»; después,
  vencido.
- **Notas:** entender «hasta el mediodía», «por la mañana», «en la mañana»,
  «a primera hora» y «al final del día» sin confundir «mañana» con el día
  siguiente.

### C4. Rondas que empiezan cuando llega la data (U22 parcial)

- **Insumo con fechas:** `esperadoPara?` (puede quedar sin fecha), `llegoEn`,
  `ronda` y vínculo opcional al entregable que lo necesita. Mientras no llega,
  aparece en «Lo que espero de otros».
- **Al marcar «Llegó»:** se ofrece «Abrir la ronda» y se crea la macro «Ronda N
  (mes)» con sus micros fechadas desde el día de llegada, copiando la ronda
  anterior (mismos pasos, duraciones, desfases y responsables).
- **Entre rondas** el proyecto no se ve atrasado: la macro de la ronda cerrada
  queda hecha y la siguiente no existe hasta que llega la base.

## 4. Orden propuesto

1. C1 Esperas (lo usan cuatro de los cinco proyectos de hoy).
2. C3 Momento del día (pequeño; lo usan AGENCIA y Juventud Activa hoy).
3. C4 Rondas (necesita C1 para la espera de la base).
4. C2 Cadenas (después de cerrar el trabajo del modo Construir).

Después, cargar el reporte del 2 oct con todo esto (ver la conversación del
2 oct: nota de reunión de UNIV-L, avance del informe de Kamila como entregable
«es avance de», «Diseño de rutas» alargada al lunes 5 con motivo
«Actualización de fechas pactadas», limpieza de AGENCIA hasta hoy).

## 5. Decisiones del dueño

Decididas el 2026-10-02:

- **D1. De quién se espera:** texto con autocompletado dentro del proyecto; sin
  registro de contrapartes por ahora.
- **D2. Momento del día:** tres marcas: primera hora (09:30), mediodía (12:00)
  y fin del día (hora del Cierre del día, 17:30). Sin hora exacta.
- **D3. Rondas de AGENCIA:** copiar la ronda anterior con fechas desde el día de
  llegada; sin plantilla fija.
- **D4. Cadenas:** avisar con el margen que queda y ofrecer «Mover a
  continuación» para lo interno; lo oficial pide motivo.

## 6. Registro

- **C1 Esperas (2 oct).** `lib/esperas.js`: `espera` en macro o micro,
  `loQueEsperoDeOtros`, `respuestasRecientes`. Las alertas separan espera de
  atraso: «Sin respuesta de X» al pasar el plazo (`lib/attention.js`). Campo
  «Espera a alguien de fuera» en los formularios (`components/CampoEspera.jsx`),
  marca «En espera de X» en el plan, bloque «Espera» con «Llegó la respuesta»
  en el detalle, nueva sección Panorama › Esperas
  (`modules/puerto/EsperasDeOtros.jsx`) y en el Cierre del día «Llegó la
  respuesta» o «Sigue en espera». De paso: una micro vence al terminar su
  último día, no al empezar.
- **C3 Momento del día (2 oct).** `lib/momento-dia.js`: `momento` en macro y
  micro (primera hora, mediodía, fin del día = hora del cierre), `vencioAhora`
  con hora de Lima en alertas y Cierre del día, textos «Solo hoy, hasta el
  mediodía» y «Venció hoy al mediodía», compromisos que lo leen del texto,
  «Hora límite» en los formularios.
- **C4 Rondas (2 oct).** `lib/rondas.js`: insumo con `de`, `esperadoPara`,
  `llegoEn` y `rondaMacroId`; los pendientes salen en Esperas. «Llegó: abrir la
  ronda» en Insumos (`modules/proyectos/RondaInsumo.jsx`) copia la ronda
  anterior desde el día de llegada (`abrirRonda`, se puede deshacer).
- **C2 Cadenas (2 oct).** `lib/cascada.js`: fechas probables desde lo vencido
  o en espera, riesgo en lo fijo (oficial, evento o entrega al cliente) con su
  margen, alerta «Se pasa» o «Sin margen» y bloque «Cadena» con «Mover a
  continuación» para lo interno (`moverCadenaAContinuacion`). No se tocó el
  modo Construir del Gantt (trabajo ajeno sin commit).
- Gates del 2 oct: 787 pruebas de dominio, 28 de Electron, 8 de navegación,
  build, qa:jerga, qa:truncados, qa:recorte, qa:suelto, qa:bordes y
  qa:dialogos en verde.
