# Decisiones del dueño: abiertas y tomadas

Lista única de lo que el dueño tiene que decidir antes de construir, y de lo
que ya decidió. Reúne las decisiones del plan «ArtTracker para el equipo,
versión 1» y las que dejaron abiertas los loops y los documentos de producto.
Abierto el 15 de diciembre de 2026, a pedido del dueño: «Tenga todas bien
definidas en el proyecto para que la sesión de códigos sepa preguntármelas».

Van juntos: el plan de construcción en `docs/producto/equipo-plan-v1.md` y la
propuesta de diseño y funciones en `docs/producto/equipo-propuesta.md`.

## Cómo usar este archivo (sesiones de código)

1. **Antes de empezar una tanda o una unidad de un loop**, buscar aquí las
   decisiones abiertas cuyo campo «Frena» nombre esa tanda o esa sección.
2. **Preguntarlas al dueño todas juntas, antes de escribir código.** Una
   pregunta por decisión, con las opciones y la sugerencia de este archivo, en
   lenguaje llano y sin nombres internos (ni ids ni nombres de funciones).
3. **No decidir por él.** Si no contesta, avanzar solo en lo que no depende de
   la respuesta y dejarlo dicho; no construir sobre la sugerencia como si
   estuviera aprobada.
4. **Al recibir la respuesta**, pasar la decisión a «Decididas» con la fecha y
   sus palabras tal como las escribió, y corregir el documento de origen si lo
   tiene (el loop o el plan de producto).
5. **Si al construir aparece una decisión nueva** que cambia lo que ve el
   equipo, los datos o algo que no se puede deshacer, agregarla aquí como
   abierta antes de preguntarla.

Las decisiones marcadas «En uso con la propuesta» ya funcionan así en la app,
pero el dueño nunca las confirmó: se preguntan en la sesión de decisiones y no
frenan nada mientras tanto.

Regla de redacción (15 dic): la app es general y configurable. En el código no
van nombres de personas, clientes ni herramientas; las respuestas del dueño que
nombren a alguien se traducen a roles o ajustes.

## Las tandas de la versión 1, para leer el campo «Frena»

| Tanda | Qué hace |
| --- | --- |
| Etapa A | Sesión de decisiones con el dueño y pendientes técnicos, antes de la tanda 0 |
| 0 | Pulir la base: servidor como única fuente, copia local de lectura en el Mac, persona con correo, autoría, registro de eventos, guardado por operaciones |
| 1 | Cerrar el acceso abierto de la versión web |
| 2 | Entrar con Google y roles coordinación y equipo |
| 3 | Vista del equipo, «Ajustes del espacio», lista de lo que se entrega al crear el proyecto |
| 4 | Operaciones del equipo: revisión, observaciones, pedidos de plazo, avance de campo |
| 5 | Lectura de las carpetas de cada proyecto en Google Drive |
| 6 | Pantallas del equipo y del celular |
| 7 | Gráficos y prueba con dos personas (no antes del 11 de enero de 2027) |
| Etapa B | Pulido de la app actual, en paralelo a las tandas 3 a 7 |
| Versión 2 | Chat del equipo y avance de campo leído de una fuente externa |

## Abiertas: para construir la versión 1 y la 2

### C1. Cómo se conecta Google Drive

- **Qué decidir:** con qué cuenta lee la app las carpetas de los proyectos.
- **Por qué importa:** define qué permiso pide la app y quién puede revocarlo.
- **Opciones:** (1) una cuenta de servicio como lectora de la unidad
  compartida; (2) la cuenta del dueño, con permiso de ver solo nombres y
  carpetas.
- **Sugerencia:** la 1. Antes hay que preguntar a TI de la PUCP si la unidad
  compartida acepta miembros de fuera; si no, la 2.
- **Frena:** tanda 5.
- **Estado:** abierta. Depende de la respuesta de TI.

### C2. Crear el proyecto de Google Cloud para «Entrar con Google»

- **Qué decidir:** no es una opción sino un paso del dueño: crear el proyecto
  una vez y pasar el identificador de la app.
- **Por qué importa:** sin él no hay inicio de sesión con Google. Al pedir solo
  correo y nombre, Google no exige verificación.
- **Frena:** tanda 2.
- **Estado:** pendiente del dueño. Puede hacerlo en sus vacaciones (18 dic a
  10 ene).

### C4. Quiénes prueban primero

- **Qué decidir:** qué personas del equipo usan la app primero.
- **Por qué importa:** la prueba mide si el equipo la usa sin ayuda.
- **Sugerencia:** dos personas durante dos semanas, antes de invitar a todos.
- **Frena:** tanda 7.
- **Estado:** abierta.

### C5. Adónde llegan los pedidos de más plazo

- **Qué decidir:** si un pedido de plazo del equipo llega a la bandeja de
  propuestas del dueño o queda solo como comentario.
- **Por qué importa:** en la bandeja se aprueba o rechaza y la fecha cambia con
  motivo; como comentario se puede perder.
- **Sugerencia:** a la bandeja.
- **Frena:** tanda 4.
- **Estado:** abierta.

### C6. Primera fuente del avance de campo en la versión 2

- **Qué decidir:** de dónde lee la versión 2 el avance de campo.
- **Opciones:** de Prosecnur, que ya lee Kobo; o directo de Kobo con la clave
  de cada estudio.
- **Sugerencia:** Prosecnur, como integración opcional; la app queda abierta a
  otras fuentes.
- **Frena:** versión 2. No frena ninguna tanda de la versión 1.
- **Estado:** abierta.

### C7. Privacidad de los mensajes directos del chat

- **Qué decidir:** si coordinación puede leer los mensajes directos entre
  personas del equipo.
- **Sugerencia:** que sean privados.
- **Frena:** versión 2 (chat).
- **Estado:** abierta.

### C8. Los pendientes que crea el equipo desde el chat

- **Qué decidir:** si un pendiente creado por el equipo con «/tarea» entra
  directo al plan o pasa antes por coordinación.
- **Sugerencia:** que pase por coordinación, como propuesta en su bandeja.
- **Frena:** versión 2 (chat).
- **Estado:** abierta.

## Abiertas: dejadas por los loops y el modelo de trabajo

Se ven en una sola sesión con capturas (etapa A, unos 20 minutos):
`docs/producto/sesion-decisiones/README.md`. Primero las que tocan lo que verá
el equipo.

### L1. Esc con cambios sin guardar

- **Qué decidir:** si Esc en un formulario con algo escrito pregunta antes de
  descartar.
- **Por qué importa:** hoy, en 6 de 7 formularios cortos, Esc cierra y pierde
  lo escrito sin aviso. Con el equipo en la web, pasa más.
- **Opciones:** (a) preguntar antes de descartar; (b) cerrar y conservar el
  borrador al reabrir; (c) dejarlo como está.
- **Sugerencia:** (b) en formularios cortos; el editor largo ya retiene el
  primer Esc.
- **Frena:** tanda 6.
- **Origen:** `docs/loops/loop-estetica.md` (U33).
- **Estado:** abierta.

### L2. Selector de fecha propio

- **Qué decidir:** si los campos de fecha y hora usan un selector propio en vez
  del calendario del sistema.
- **Por qué importa:** el del sistema cambia entre Mac, navegador y celular; el
  equipo lo verá distinto en cada uno.
- **Opciones:** selector propio; o dejar el del sistema.
- **Sugerencia:** propio, con el mismo aspecto en la web y el celular.
- **Frena:** tanda 6.
- **Origen:** `docs/loops/loop-estetica.md`.
- **Estado:** abierta.

### L3. El estado del proyecto sigue a su etapa

- **Qué decidir:** si un proyecto pasa de «Iniciado» a «Ejecución» solo al
  entrar en campo, o si sigue pidiendo confirmación.
- **Por qué importa:** hoy la demo muestra proyectos en campo que dicen
  «Iniciado»; el equipo leerá ese estado.
- **Sugerencia:** que siga a la etapa y avise del cambio con Deshacer.
- **Frena:** tanda 3.
- **Origen:** `docs/loops/loop-movimiento.md`.
- **Estado:** abierta.

### L4. Qué cuenta como «actividad en curso»

- **Qué decidir:** si cuentan también las actividades abiertas cuyo rango de
  fechas incluye hoy, aunque nadie las haya marcado «en curso».
- **Por qué importa:** es la base de «Qué te toca hoy» del equipo.
- **Sugerencia:** sí, contarlas.
- **Frena:** tanda 3.
- **Origen:** `docs/loops/loop-fluidez.md` (candidato 3).
- **Estado:** abierta.

### L5. Filas del Excel importado como micro

- **Qué decidir:** si una fila corta del cronograma importado (1 o 2 días)
  puede entrar como micro, y cómo se elige su macro.
- **Por qué importa:** hoy toda fila entra como macro; la tanda 3 cruza la
  lista de entregables con lo importado.
- **Sugerencia:** entrar como micro de la macro anterior que la contiene en
  fechas, con revisión en la tabla del importador.
- **Frena:** tanda 3.
- **Origen:** `docs/loops/loop-fluidez.md` (candidato 1).
- **Estado:** abierta. Va junto con L6.

### L6. Convertir una micro en macro, y al revés

- **Qué decidir:** si se permite y qué pasa con las fechas y con las micros de
  una macro que se convierte.
- **Sugerencia:** permitir micro a macro (conserva fechas); macro a micro solo
  si no tiene micros y dura 2 días o menos.
- **Frena:** tanda 3.
- **Origen:** `docs/loops/loop-fluidez.md` (candidato 2).
- **Estado:** abierta.

### L7. Insumo que necesita un entregable

- **Qué decidir:** si un insumo de un tercero se liga al entregable que lo
  necesita y avisa si no llegó, y si eso se ve en el formulario del equipo.
- **Frena:** tanda 4 (lo que ve el equipo de cada entregable).
- **Origen:** `docs/producto/plan-trabajo-y-revision.md` §8 (U22).
- **Estado:** abierta.

### L8. Decisión de la bitácora ligada a las actividades que cambia

- **Qué decidir:** si una decisión registrada se liga a las actividades que
  cambia, o basta con nombrarlas en el texto.
- **Frena:** ninguna tanda; etapa C.
- **Origen:** `docs/producto/plan-trabajo-y-revision.md` §8 (U23).
- **Estado:** abierta.

### L9. Barra de modos en las demás secciones de Panorama

- **Qué decidir:** si el cambio de la barra de pestañas de modos que se hizo en
  el Resumen operativo se lleva al resto de Panorama.
- **Frena:** etapa B.
- **Origen:** `docs/loops/loop-resumen-operativo.md`.
- **Estado:** abierta.

### L10. Rótulos de grupo al ordenar la cartera

- **Qué decidir:** si «Ordenar por» etapa o fecha final muestra un rótulo por
  grupo (por etapa o por mes).
- **Frena:** etapa B.
- **Origen:** `docs/loops/loop-resumen-operativo.md` (U71).
- **Estado:** en uso sin confirmar: el 15 dic la lista ya muestra un rótulo
  por etapa. Basta confirmar.

### L11. Líneas sin proyecto del reporte del día

- **Qué decidir:** si existe una nota general de Gestión del área para las
  líneas sin proyecto, o si siempre van a un proyecto.
- **Frena:** etapa B.
- **Origen:** `docs/loops/loop-reporte-dia.md` (U7b).
- **Estado:** abierta.

### L12. «El martes» escrito un martes

- **Qué decidir:** si en el reporte del día «el martes», escrito un martes, es
  hoy. Hoy se lee como el siguiente y la línea pide revisar la fecha.
- **Frena:** etapa B.
- **Origen:** `docs/loops/loop-reporte-dia.md` (U38).
- **Estado:** abierta.

### L13. Tarjeta compacta en «Revisar lo acordado» de las reuniones

- **Qué decidir:** si en las reuniones (estatus y particular) la tarjeta sin
  marcar muestra solo su línea, como ya lo hace el reporte del día.
- **Frena:** etapa B.
- **Origen:** `docs/loops/loop-reporte-dia.md` (U29).
- **Estado:** abierta.

### L14. Micro sugerida cuando su macro ya terminó

- **Qué decidir:** si «Revisar lo acordado» propone la micro hoy y avisa que
  alarga la macro, o la deja dentro de las fechas de la macro.
- **Frena:** etapa B.
- **Origen:** `docs/loops/loop-flujos.md` (F5).
- **Estado:** abierta.

### L15. Colores de los tipos de nota

- **Qué decidir:** en tema claro, Observación y Reporte del día usan el mismo
  color en la Bitácora (lo detectó `qa:usabilidad`, regla «leyenda», el
  15 dic). Si Reporte del día lleva otro tono de la marca o se confía en la
  etiqueta. En tema oscuro, Decisión ya tiene color propio y se distingue de
  Observación.
- **Por qué importa:** el color sale de la identidad fija de la marca.
- **Sugerencia:** otro tono de la marca para Reporte del día en tema claro.
- **Frena:** tanda 6.
- **Origen:** `docs/loops/loop-flujos.md` (F16) y la batería del 15 dic
  (`docs/tecnico/deuda-baseline.md`).
- **Estado:** abierta.

### L16. Controles y riesgos en una línea por etapa

- **Qué decidir:** si cada etapa va en una línea con sus campos en «Editar», y
  «Nuevo riesgo» aparece solo al pulsar «Registrar riesgo».
- **Frena:** etapa B.
- **Origen:** `docs/loops/loop-estetica-2.md` (U31b). Preguntado el 4 oct con
  captura, sin respuesta.
- **Estado:** abierta.

### L17. Nombres del banco de reportes

- **Qué decidir:** si el banco de prueba del ingreso sigue con nombres
  ficticios para clientes y proyectos o usa el texto real.
- **Sugerencia:** ficticios; el repositorio está en GitHub y la regla del
  15 dic pide nada de nombres propios en el código.
- **Frena:** ninguna tanda.
- **Origen:** `docs/loops/loop-ingreso.md`.
- **Estado:** abierta; casi resuelta por la regla del 15 dic. Basta confirmar.

## En uso con la propuesta, sin confirmar

Funcionan así en la app. Se confirman en la sesión de decisiones.

| Decisión | Cómo funciona hoy | Frena | Origen |
| --- | --- | --- | --- |
| P1. Anticipación de revisión de un entregable al cliente | 5 días hábiles (1 si es interno), editable por entregable | tanda 4 | `plan-trabajo-y-revision.md` §6 |
| P2. Cuando el equipo marca «Listo para revisión» | Pasa a la bandeja; coordinación confirma «En revisión» al tomarlo | tanda 4 | §6 |
| P3. Actividad recurrente que abarca dos proyectos | Una por macro, no una compartida | ninguna | §6 |
| P4. Avance de un producto | Entregable propio ligado al final con «es avance de» | tanda 3 | §8 (U20), usado desde el 2 oct |
| P5. Micro interna dentro de una macro oficial | Permitido; es el caso normal | ninguna | §9 |
| P6. Entregable al cliente | Oficial por defecto, editable | tanda 3 | §9 |

## Decididas

| Decisión | Fecha | Sus palabras |
| --- | --- | --- |
| El servidor es la única fuente de los datos, también para la app de escritorio | 14 dic 2026 | «Sí, el servidor» |
| El Mac guarda una copia local para consultar sin internet y respaldos descargables | 14 dic 2026 | «peor que s epeuda ceasagrlogar locla en mac no me parece ua mala opcio» |
| La app de Mac no se firma con Apple: avisa de una versión nueva y se descarga a mano; la versión vieja lee pero no guarda | 14 dic 2026 | «… no se puede hacer para Apple» (dictado) |
| El alcance llega hasta la versión 2, empezando por la 1 | 14 dic 2026 | «Me queod con la version 2 no la tres» |
| El equipo puede ver y revisar el trabajo de los demás; solo coordinación ve la gestión del equipo, quiénes lo forman, la proyección de carga y el cierre de un servicio | 14 dic 2026 | «lo que no peude revisar es lo que me correposnde a mi como anialsta, que es la gesiotn dle equipo, quienes conforman el equipo, las poryecciones de carga, dar por cerraod un sericios» |
| Los archivos del chat van solo como enlace de Drive, sin subida directa | 14 dic 2026 | elegido sobre la propuesta |
| «Entrar con Google» se comprueba dentro de la app (el Worker), sin Cloudflare Access delante | 15 dic 2026 | eligió «Dentro de la app (Worker)» en la tarjeta |
| La app es general y configurable: roles y opciones en lugar de nombres propios | 14 dic 2026 | «Entiendo de que sea adaptado a mi uso personal, pero eso no quiere decir que no sea una app generalista que otra persona pueda utilizar también» |
| Los entregables se definen al inicio del proyecto y se unen al cronograma | 15 dic 2026 | «creo que no hay una forma muy como clara al inicio de decir, mira, los entregables son estos» |
| Lo que va al cliente lleva dos fechas, la comprometida con el cliente y la de trabajo; lo interno, una sola | 15 dic 2026 | «Sí a las dos fechas» |
| Avisos solo dentro de la app, sin notificaciones del sistema | 25 set 2026 | ver `docs/loops/loop-usabilidad.md` |
| Esperas: de quién se espera, momento del día, rondas copiadas, cadenas con motivo en lo oficial | 2 oct 2026 | ver `docs/producto/plan-esperas-plazos-y-rondas.md` §5 |
| Sin franjas laterales de acento ni brillos claros arriba en las cajas | 12 dic 2026 | ver `CLAUDE.md` (`qa:franjas`, `qa:brillos`) |

Las decisiones más antiguas de cada loop siguen en su documento («Decisiones
abiertas» con las resueltas tachadas o anotadas).
