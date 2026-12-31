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
- **Estado:** decidida el 18 dic 2026 (ver «Decididas»): la 2, conectada
  desde la app; la 1 queda como alternativa si TI la acepta.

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
- **Estado:** decidida el 15 dic 2026 (ver «Decididas»).

### C8. Los pendientes que crea el equipo desde el chat

- **Qué decidir:** si un pendiente creado por el equipo con «/tarea» entra
  directo al plan o pasa antes por coordinación.
- **Sugerencia:** que pase por coordinación, como propuesta en su bandeja.
- **Frena:** versión 2 (chat).
- **Estado:** decidida el 15 dic 2026 (ver «Decididas»).

### C9. Resumen diario por correo

- **Estado:** decidida el 15 dic 2026 (ver «Decididas»): no se envían correos.

### C11. Si el equipo mueve el plan al escribir una nota

Hoy solo coordinación escribe en Notas. Si el equipo también escribe ahí, falta
decidir si su frase mueve la fecha al guardar o si el cambio queda propuesto y
espera el visto bueno de coordinación.

- **Sugerencia:** queda propuesto y coordinación lo acepta con un toque.
- **Frena:** abrir Notas › Escribir al equipo.

### C12. Estado semanal y el insumo de la reunión

- **Qué pasa hoy:** Proyectos › Estado semanal y Notas › Reuniones cuentan casi
  lo mismo: cómo va cada proyecto para la reunión de la semana.
- **Sugerencia:** dejar solo Notas › Reuniones y retirar Estado semanal cuando
  el insumo se haya usado en una reunión.
- **Frena:** nada; mientras tanto siguen las dos.

## Dejadas por los loops y el modelo de trabajo (decididas el 15 dic)

L1 a L17 y P1 a P6 se prepararon con capturas en
`docs/producto/sesion-decisiones/README.md` y se decidieron el 15 dic 2026
(ver «Decididas»). El dueño escribió sus respuestas, se le borraron y a las
14:27 pidió aplicar el criterio de la sugerencia («a estas alturas mejor aplica
tu criterio para todas las decisiones […] en el 95% estaba de acuerdo contigo»).
A las 15:57 recuperó parte de sus respuestas; esas mandan sobre el criterio y
van con sus palabras. Su mensaje numera 1 a 8 en el orden de la sesión: L1, L2,
L3, L4, L5, L6, L7 y L15. L13 quedó sin respuesta (el mensaje se corta) y sigue
la sugerencia, igual que L14, L16, L17 y P1 a P6.

## En uso con la propuesta, sin confirmar

Funcionan así en la app. Confirmadas el 15 dic 2026 (ver «Decididas»).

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
| Las macros y micros las cierra coordinación: con su visto bueno y al indicar que se envió, se cierran el paso y la macro. Para quien lo hizo, su parte termina con el visto bueno. En lo que no lleva producto, avisa que terminó y coordinación lo cierra | 23 dic 2026 | «yo soy quien cierra las macros y las micros, entonces si yo doy el visto bueno a algo e indico que se ha enviado, eso se cierra. Pero para el practicante, él ya acabó su responsabilidad enviando la última versión y yo dándole el visto bueno» |
| Los pasos de una micro son opcionales y se pueden poner al crearla: si los lleva, quien la hace los marca, quedan guardados y luego entrega; si no los lleva, no se le piden | 23 dic 2026 | «que este selector de pasos sea opcional […] si indico dentro de la creación de la micro que no necesita pasos, simplemente no los necesita y no se los pide» |
| C9. Sin correo de resumen diario: cada persona ve sus pendientes y novedades al entrar a la app (Hoy › Novedades, con el número sin leer en el riel). El envío queda en el código, apagado y sin nada en pantalla | 15 dic 2026 | «basta con que la persona se registre y entre a su cuenta de esta app y ahí va a ver todo lo pendiente, ¿no? O sea, no hace falta que se lo enviemos a su correo electrónico» |
| L1. Esc en un formulario corto con algo escrito pregunta «¿Descartar lo escrito?» antes de cerrar (tanda 6) | 15 dic 2026 | «1. a» |
| L2. Fecha y hora con selector propio en todas partes, adaptado al tamaño de la pantalla (tanda 6) | 15 dic 2026 | «2. si, en todas aprtes y adaptado a las dimensiones de la pantalla» |
| L3. El estado del proyecto sigue a su etapa y avisa del cambio con Deshacer (tanda 3) | 15 dic 2026 | «3. si» |
| L4. Cuenta como «en curso» toda actividad abierta cuyas fechas incluyen hoy, aunque nadie la marque (tanda 3) | 15 dic 2026 | «4. si» |
| L5. Al importar un cronograma, primero una pantalla cuidada para elegir qué fila es macro y cuál micro, agregar una macro si hace falta y meter micros dentro de macros arrastrando; después se ajustan las fechas. Una fila corta (1 o 2 días) llega propuesta como micro de la macro que la contiene | 15 dic 2026 | «sugiero que al incio haya una patalla eegant que te haga escoger que es macro, que es micro, que te permite agregar una macr si hace falta y poder usanos drag and drop poder meter micros dento de macros de forma sencilla para ya luegi definir u ajodyar mejro las fehcas» |
| L6. Micro a macro siempre, conservando fechas; macro a micro solo sin micros y de 2 días o menos (tanda 3) | 15 dic 2026 | «6. si» |
| L7. Un insumo se liga al entregable que lo necesita y avisa si no llegó; se distingue con claridad lo que entregamos de lo que necesitamos del cliente para empezar (tanda 4 y pantallas de la tanda 6) | 15 dic 2026 | «7. si, diferencianod claramente un entregable nuestroa a un insumo que necesitmaos de ellos apra comenzar» |
| L8. Una decisión se liga a las macros, micros o entregables que cambia: en Notas › Bitácora › Decisiones, «+ Qué cambia» escribe la referencia `#` en la línea de la nota, y la decisión aparece primero, marcada, en el detalle de esa pieza (cierra L8) | 15 dic 2026 | «L8. Apliquesmolo de forma intujtiva.» |
| L9. Sin la línea de descripción bajo cada pestaña: minimalismo. Las barras de modos de Alertas y Todos los proyectos se quedan. Reemplaza lo decidido el 12 dic (Notas con una línea de para qué sirve cada pestaña) | 15 dic 2026 | «Es que que cadapestana tenga una descipccio me parece un poco ai slop, prefieor el minimalismo» |
| L10. «Cómo van» muestra un rótulo por grupo al ordenar por etapa (ya hecho) y por mes al ordenar por fecha final | 15 dic 2026 | «L10 si» |
| L11. Las líneas sin proyecto del reporte del día van a una nota general del área, visible en la Bitácora | 15 dic 2026 | «L11. a» |
| L12. Un día de la semana igual a hoy («el martes» escrito un martes) es el de la semana siguiente, como hoy | 15 dic 2026 | «si fuera hoy pondría hoy, no martes» (14:27); a las 15:57 escribió «L12 es hoy» y al preguntarle eligió «La semana siguiente» en la tarjeta |
| L13. En las reuniones, la tarjeta sin marcar de «Revisar lo acordado» muestra solo su línea, como en el reporte | 15 dic 2026 | sin respuesta; criterio: «aplica tu criterio para todas las decisiones» |
| L14. Si la macro ya terminó, la micro sugerida va para hoy y se avisa que alarga la macro | 15 dic 2026 | «aplica tu criterio para todas las decisiones» |
| L15. Paleta nueva de claro y oscuro con buen contraste en los dos temas; Observación, Decisión y Reporte del día con colores propios | 15 dic 2026 | «8.a, de forma forma perfeional la apleta de colroes para que en ambos trmas el contratoe sea bueno» |
| L16. Controles y riesgos: una línea por etapa con sus campos en «Editar», y «Nuevo riesgo» solo al pulsar «Registrar riesgo» (cuando se vuelva a usar el módulo) | 15 dic 2026 | «aplica tu criterio para todas las decisiones» |
| L17. El banco de reportes de prueba sigue con nombres inventados | 15 dic 2026 | ídem |
| P1 a P6 se confirman tal como funcionan: revisión 5 días hábiles antes al cliente (1 interno), editable; «Listo para revisión» llega a la bandeja y pasa a «En revisión» al tomarlo; recurrente en dos proyectos, una por macro; avance como entregable propio con «es avance de»; micros internas dentro de macros oficiales; entregable al cliente oficial por defecto | 15 dic 2026 | «en el 95% estaba de acuerdo contigo y con tu criterio» |
| El servidor es la única fuente de los datos, también para la app de escritorio | 14 dic 2026 | «Sí, el servidor» |
| El Mac guarda una copia local para consultar sin internet y respaldos descargables | 14 dic 2026 | «peor que s epeuda ceasagrlogar locla en mac no me parece ua mala opcio» |
| La app de Mac no se firma con Apple: avisa de una versión nueva y se descarga a mano; la versión vieja lee pero no guarda | 14 dic 2026 | «… no se puede hacer para Apple» (dictado) |
| El alcance llega hasta la versión 2, empezando por la 1 | 14 dic 2026 | «Me queod con la version 2 no la tres» |
| El equipo puede ver y revisar el trabajo de los demás; solo coordinación ve la gestión del equipo, quiénes lo forman, la proyección de carga y el cierre de un servicio | 14 dic 2026 | «lo que no peude revisar es lo que me correposnde a mi como anialsta, que es la gesiotn dle equipo, quienes conforman el equipo, las poryecciones de carga, dar por cerraod un sericios» |
| Los archivos del chat van solo como enlace de Drive, sin subida directa | 14 dic 2026 | elegido sobre la propuesta |
| «Entrar con Google» se comprueba dentro de la app (el Worker), sin Cloudflare Access delante | 15 dic 2026 | eligió «Dentro de la app (Worker)» en la tarjeta |
| C1. Drive se conecta con la cuenta del dueño (solo nombres y carpetas), con el botón «Conectar Drive» de Ajustes › Accesos, sin copiar tokens a mano; la cuenta de servicio queda como alternativa por variables si TI acepta un miembro externo | 18 dic 2026 | «aplica tu criterio para todas las decisiones» (15 dic); el 18 dic pidió dejar todo listo para «lo de Google» |
| La app es general y configurable: roles y opciones en lugar de nombres propios | 14 dic 2026 | «Entiendo de que sea adaptado a mi uso personal, pero eso no quiere decir que no sea una app generalista que otra persona pueda utilizar también» |
| Los entregables se definen al inicio del proyecto y se unen al cronograma | 15 dic 2026 | «creo que no hay una forma muy como clara al inicio de decir, mira, los entregables son estos» |
| Lo que va al cliente lleva dos fechas, la comprometida con el cliente y la de trabajo; lo interno, una sola | 15 dic 2026 | «Sí a las dos fechas» |
| Avisos solo dentro de la app, sin notificaciones del sistema | 25 set 2026 | ver `docs/loops/loop-usabilidad.md` |
| Esperas: de quién se espera, momento del día, rondas copiadas, cadenas con motivo en lo oficial | 2 oct 2026 | ver `docs/producto/plan-esperas-plazos-y-rondas.md` §5 |
| Paleta nueva de los temas claro y oscuro (identidad 1.4): se queda el fondo verdoso; estados y módulos apagados, acento oscuro más sobrio; Observación, Decisión y Reporte del día con colores propios (cierra L15) | 15 dic 2026 | «sentía que los colores tenían que ser mejores, una mejor paleta de colores»; eligió «B · Cálida» en la tarjeta y luego: «ojo per el fondo verdecito caracteristico esparte d ela iendtidad de la app» |
| C7. Los mensajes directos del chat son privados: solo los leen quienes conversan, coordinación incluida (tanda 8) | 15 dic 2026 | eligió «Privados y tareas pasan por ti» en la tarjeta |
| C8. Una /tarea creada por el equipo en el chat llega a la bandeja de coordinación antes de entrar al plan (tanda 9) | 15 dic 2026 | eligió «Privados y tareas pasan por ti» en la tarjeta |
| La versión 2 empieza ya, por el chat, sin esperar la prueba con el equipo | 15 dic 2026 | «¿Porque hacía fine de enero si puede ser ahora?» |
| Sin franjas laterales de acento ni brillos claros arriba en las cajas | 12 dic 2026 | ver `AGENTS.md` (`qa:franjas`, `qa:brillos`) |
| El trabajo interno y de mejora continua (capacitaciones, herramientas propias, procesos, gestión del área) vive en ArtTracker como «frentes internos»: un proyecto sin cliente, fecha final, etapa del estudio, funciones ni cierre; sus macros son iniciativas, sus micros las sesiones o pasos, y al terminar una iniciativa se anota su «Producto». No entra en la salud ni en los indicadores de la cartera; sí en Hoy, el calendario, el cronograma y la carga | 16 dic 2026 | «todo el trabajo de pulso … no está ligado a un proyecto como tal sino a procesos internos y de mejora continua»; eligió «A. Frentes internos» en la tarjeta; «esto está integrado a ArtTracker» |
| El equipo ve los frentes y anota en ellos como en cualquier proyecto, y sus horas cuentan en la carga | 16 dic 2026 | «aplica tu criterio para todas las decisiones» (15 dic) |
| Lo que resulta de una iniciativa se llama «Producto» (no «Qué dejó»), y los textos de la app evitan giros que suenen a texto generado | 16 dic 2026 | «esa expresión “qué dejó” se ve mal, se ve como uso de IA generativa … producto es una mejor expresión» |
| Vistas por rol: la de coordinación responde «cómo va la cartera» y la del equipo «qué me toca». Coordinación: Hoy con Prioridades, Novedades y Por revisar; Proyectos con Todos, Estado semanal y Cronograma general (Coordinación sale y sus medidas van plegadas al pie de Todos los proyectos); Equipo con Personas, Carga (Esta semana, Próximas semanas, Disponibilidad) y Funciones; el espacio de una persona se abre con su nombre en Personas. Equipo: tres lugares, Mi día (una sola lista), Mis proyectos (solo donde participa, sin salud ni carga, los demás plegados al pie) y Chat; el proyecto abre en «Tu parte». Los títulos de tarjeta no van en forma de pregunta | 16 dic 2026 | «Mejorar las vistas que yo manejo como analista de las vistas que manejan los chicos», «Ambas deben ser mucho más puras y mejor pensadas»; eligió «Todos (A1–A4 y E1–E4)» en la tarjeta; sobre «Quién está haciendo qué»: «esto es ai slop en toda su regla» |
| El bloque de media hora del Calendario (Semana y Día) lleva hora y título en una línea y el título puede cortarse con «…»: el título entero se lee al tocar el bloque (detalle; en el teléfono, en una hoja) y al pasar el puntero. No se agranda el bloque para no mentir sobre su duración. `qa:truncados --exigir` lo permite, como las píldoras del mes | 17 dic 2026 | «aplica tu criterio para todas las decisiones» (15 dic); el 17 dic pidió una ronda del calendario en el teléfono |
| «Escribir nota» usa el editor con formato del reporte del día (viñetas, negrita, títulos, casillas; «/ @ $ #» solo si se teclean), con «Proyecto» para poner un encabezado, a dónde irá cada parte a la vista y borrador. Reemplaza el campo de texto plano del 12 dic; el anotador sigue corriendo una sola vez, al guardar | 17 dic 2026 | «Escribir notas aún se ve super rústico, necesitamos mejorar las features de escritura» |
| Los recordatorios del chat (`/recordar`) también llegan por correo, enviados desde el Gmail de coordinación. Cambia C9 solo para los recordatorios; el resumen diario sigue sin enviarse | 21 dic 2026 | «Y si quiero que los recordatorios les lleguen a su correo? también»; entre un servicio con dominio propio y su Gmail: «me gusta más el segundo porque la app no tiene dominio aún» |
| Quién hace cada parte de una entrega: el equipo la prepara y resuelve los comentarios; coordinación da el visto bueno y la envía al cliente. Con el visto bueno, al equipo no le queda nada pendiente de ese producto | 21 dic 2026 | «yo suelo enviar las cosas al lciente, ellos se cargar de tnerlas listas y solver mis comentarios y yo darle el viaot bueno» |
| C10. Una devolución se ve en el Plan como filas propias: se agregan "Subsanación" y "Revisión 2", y el borrador queda hecho | 21 dic 2026 | «ok, merge», a la propuesta de publicarlo con la subsanación como fila propia |
| Lo que se devuelve se subsana el mismo día: es la fecha que propone la app al devolver, y se puede cambiar | 21 dic 2026 | «ese mismo día él me tiene que entregar eso, no importa si se tiene que amanecer o se tiene que quedar hasta las 8 o 9 de la noche» |
| Enviar de noche cuenta como a tiempo (la madrugada, hasta las 6:00, es de la noche anterior). Junto a la hora del envío se indica "Fuera del horario laboral" (de 6:30 p. m. a 6:00 a. m.) y no se avisa nada más | 21 dic 2026 | «si le entrega la noche cuenta como a tiempo, pero igual se debe marcar como fuera del horario laboral»; «cuando se envíe, en la hora, indicar que ha sido fuera del horario laboral. Nada más» |
| El detalle de un producto no repite lo mismo: arriba lo que toca hacer; el historial y los tiempos, plegados. Se dice "versión", no "ronda" | 21 dic 2026 | «no se vuelva algo demasiado complejo […] igual de sencillo de entender tanto para mí, el coordinador y el analista, como para el practicante» (la palabra "versión" es criterio de Claude) |
| Notas que mueven el plan: se escribe con el cronograma al lado, cada frase corre su barra en vivo y Guardar aplica los cambios; al tocar una barra salen las notas que cambiaron su fecha. Primero la escritura y las notas de cada barra; después, el recorrido desde la última reunión y retirar Seguimiento y Decisiones como pestañas | 22 dic 2026 | «de acuerdo veamos de aplciarlso con la msiaestetica, logica, aniamciones fluida en la app» |
| Al devolver una entrega, quien la corrige recibe también un correo corto, con el plazo y un botón a las observaciones (que se leen en la app), desde el Gmail de coordinación, y quien devuelve ve si salió. Amplía a las devoluciones el cambio a C9 del 21 dic | 22 dic 2026 | «como nos aseguramos que les llegue una notificación de correo electrónico?»; «Ok hagamos eso», a que "Devolver" mande el correo solo; «Los corres deben ser muchos mas sencillo ya que estamos describiendo todo en los comentarios»; «puedes diseñarlo con mejores features» (qué sumar es criterio de Claude); al devolver, «por un lado, un párrafo introductorio […] y luego la lista», donde cada enunciado puede llevar detalle, «pero esa descripción es opcional»; con el visto bueno también llega un correo, «porque así él ya sabe»: «o tiene que subsanar o ya acabó su chamba» |
| Cuando el equipo envía una versión o una versión corregida, coordinación recibe un correo corto y un aviso en la app que se queda hasta cerrarlo, además del chat | 22 dic 2026 | «a mí tendría que llegar […] a mi correo cuando ellos o envían su borrador […] o envían una versión subsanada a partir de mis comentarios»; «o quizás no correo, pero sí un aviso en la aplicación» |
| Los correos al equipo fuera del horario laboral salen al siguiente día de trabajo a las 8:00 a. m. El aviso a coordinación de una entrega recibida sale a cualquier hora (criterio de Claude) | 22 dic 2026 | «envirlo ahora nos eira lo correcta fuera dle horairo laboral se mana al dia siguiente a las 8am» |\n| Al mover con una nota una fecha acordada con el cliente, el motivo es la frase escrita: no se pide nada más | 22 dic 2026 | «Basta la frase escrita» |
| Antes de publicar las notas que mueven el plan: que el gráfico se entienda solo, que las reuniones semanales entren en el mismo flujo y pulir la estética. La reunión de estatus recorre los proyectos con lo que cambió desde la anterior y deja el diálogo aparte | 22 dic 2026 | «la diferencia de los gráficos o lo que busca representar no todo termina de entenderse»; «¿dónde están las reuniones semanales?»; «hay un tema estético también a pulir» |
| Notas › Reuniones es el insumo de la reunión semanal: por proyecto, qué se entrega y cuándo, qué cambió desde la anterior con su porqué y qué falta conversar; y del equipo, qué toca a cada persona hasta la siguiente. En la reunión, cada punto queda junto a la nota para apuntar lo que se decide | 22 dic 2026 | «tener el insumo de la reunión semanal con todos los puntos para recapitular la semana y apuntar las decisiones que se tomen el lunes» |
| Si una etapa se atrasa o termina antes, lo que sigue suele correrse lo mismo, pero no siempre: el plan hace lo más probable y la nota (o un toque) dice lo contrario. Una actividad puede quedar sin fecha firme de cierre, "hasta completar las cuotas", sin contar como atraso | 22 dic 2026 | «si el campo se atrasa una semana o 2 semanas, los entregables también suelen, aunque no es una regla general»; «a veces se mantiene el campo como abierto de forma indefinida hasta que se llenen ciertas cuotas» |
| C13. Al leer las notas la app no depende de un modelo de lenguaje: el modelo sirve para construir (escribir textos de prueba, encontrar patrones) y la app lee sola. Solo se aplica sin preguntar lo extremadamente obvio; lo demás se predice, con las opciones filtradas por fecha, persona y lo ya mencionado, y se confirma con Tab. Lo que se escribe y se corrige sirve para que mejore | 22 dic 2026 | «sí me gustaría que no sea dependiente de ese modelo»; «a menos que no sea algo extremadamente obvio, antes de asumir algo, es mejor que siempre haga la pregunta»; «podría ir prediciendo cosas y tú vayas apretando tab cuando quieras confirmar» |
| La reunión semanal sirve para tres cosas y se ven en ese orden en cada proyecto: el resumen de la semana pasada, lo que viene y los acuerdos, que se anotan ahí mismo | 23 dic 2026 | «ver lo que pasó la semana pasada en resumen, ver lo que se viene e ir anotando los acuerdos de la semana»; «en realidad son tres» |
| En la reunión, "Semana pasada" y "Lo que viene" conservan su alto: lo que no cabe se desliza dentro de su tarjeta y no empuja lo de abajo | 23 dic 2026 | «no tiene por qué empujar abajo […] sino que el contenedor tenga scroll interno» |
| Lo que se cambia en el cronograma se explica en Notas: al mover una barra, cambiar cuánto dura o quién la hace, una ventana pequeña pide escribir la decisión con el mismo lector de las notas, con la frase y los motivos sugeridos según lo movido. Solo se guarda si la nota dice exactamente lo que cambió; si dice otra fecha, se corrige la nota o se mueve la barra a esa fecha, y sin nota la barra vuelve a su lugar. Que también falte el motivo para guardar es criterio de Claude | 23 dic 2026 | «si hago algún cambio en el cronograma como cambiar una fecha […] poder registrarlo con una decisión con el mismo motor que al registrar algo en las notas […] dándome ayudas en base a lo que moví»; «que solo acepte si escribo lo que moví como tal, porque tiene que ser recíproco al 100%» |
| ⌘Z (Ctrl+Z) deshace el último cambio en cualquier pantalla, también cuando el aviso ya se cerró. Con la ventana del motivo abierta y sin nada escrito, devuelve la barra a su sitio. Mientras se escribe, deshace el texto. Un correo que ya salió no se deshace (criterio de Claude) | 24 dic 2026 | «el commanz z no esta funciando» |
| El aviso de un cambio dice qué cambió y cómo quedó, sobre fondo claro (oscuro en el tema oscuro). Se lee entero hasta el final y recién ahí se desvanece (criterio de Claude) | 24 dic 2026 | «el aviso dle cambio se ve bastate feo» |
| Una pestaña abierta con una versión anterior lo dice arriba, con un botón para recargar. Nunca se recarga sola (criterio de Claude) | 24 dic 2026 | «no me pide anotar por que»: su pestaña era de antes de ese cambio |
| El cronograma se abre en otra ventana, al lado de la reunión: sigue al proyecto del que se habla y lo que se decide ahí queda en la reunión. En el teléfono no va | 23 dic 2026 | «permitir que el cronograma se pueda abrir en otra ventana para poder tener la reunión a la vez que el cronograma y poder tomar apuntes mientras veo el cronograma» |
| Toda la sección Notas queda al nivel de Reuniones. El reporte del día se escribe en una sola hoja, con los proyectos al lado. Bitácora queda en Escribir, Notas y Lecciones aprendidas: lo de Seguimiento va al lado de las notas y Decisiones es un filtro (cómo queda cada pantalla es criterio de Claude) | 23 dic 2026 | «solo profundizaste en reuniones y dejaste las otras dos vistas completamente igual, por lo que siento toda la sección debe ponerse al día» |
| Equipo se rehace entero: Personas, Carga y Funciones. En Personas (criterio de Claude), una tarjeta por persona con su semana, su próxima entrega y sus proyectos; tocarla abre su ficha dentro de Equipo, que reemplaza al "Espacio de" que veía coordinación | 23 dic 2026 | «Todo equipo merece varias sesiones profundas de mejorar visual y revamp completo» |
| Las funciones de cada proyecto intervienen en el plan: al crear una actividad se propone a quien tiene la función que dice su nombre (se cambia con un toque), y al cambiar de persona una función se pregunta si sus pendientes pasan a quien entra | 23 dic 2026 | «siento que de momento es eso, solo información»; eligió «Proponer y pasar el trabajo» en la tarjeta |
| Los textos de toda la app siguen el criterio de redacción del dueño: rótulos que nombran, términos del oficio, sin explicar lo evidente y una oración por idea. Los nombres que él ya eligió se conservan ("Mi día", "Lo que viene", "Semana pasada", "Cómo van"), y en Por revisar se sigue diciendo "ronda" y "subsanada". Las palabras elegidas en cada caso son criterio de Claude | 23 dic 2026 | «Tasa toda la all por el critorios de redaccion» |
| Las fallas del artefacto de propuestas se corrigen sin preguntar una por una, salvo las que responda con No o con ajustes. Donde una falla traía opciones, vale la recomendada | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Los feriados nacionales cuentan en toda la app sin registrarlos, y el calendario dice cuál es. Ninguna fecha propuesta cae en un día sin trabajo; elegirla a mano sigue permitido | 23 dic 2026 | «Debe decir que dia festivo es» |
| En Mi día el equipo ve qué está en espera y de quién, solo el nombre (antes se ocultaba). Lo que pide o avisa recibe respuesta en su fila: coordinación puede contestar "Todavía falta" y decir qué, si quiere. El motivo para pedir más plazo es opcional. Son las opciones recomendadas por Claude | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Si la reunión semanal cae en un día sin trabajo, la app propone el siguiente día hábil o saltar esa semana, y no la mueve sola | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| En Por revisar va primero lo que se entrega antes. Con observaciones sin verificar, el botón principal es devolver; el visto bueno sigue a un toque y dice cuántas faltan | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| El cronograma muestra hasta qué día llegaría lo que se atrasa, sin mover el plan: coordinación elige mover o dejar la fecha. Lo que el plan tenía a la vez se corre los mismos días. Lo ve solo coordinación (criterio de Claude) | 23 dic 2026 | Respondió "Sí" en el artefacto de propuestas |
| Al mover una fecha se ve, antes de guardar, qué más se mueve, con sus fechas y responsables. Lo acordado con el cliente no se mueve | 23 dic 2026 | Respondió "Sí" en el artefacto de propuestas |
| De las mejoras de impacto medio o bajo sin respuesta propia vale la recomendación de Claude. Las de impacto alto sin respuesta no están aprobadas | 23 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Un producto no se puede marcar como enviado sin borrador y visto bueno: la app dice cuál falta, en cualquier pantalla, en el chat y en la API. Al enviarlo, los pasos que quedaron abiertos se cierran solos, con Deshacer. Vale para los productos cuyo plan o cuyas versiones llevan borrador o revisión; los demás se siguen marcando con un toque (este alcance es criterio de Claude) | 23 dic 2026 | «Es no no se peude enviar algo que no haya pasaod por un borrador, por mis visto bueno rpeviamente» |
| En Hoy, el borrador, la revisión y el envío de una entrega son una sola fila, con su recorrido y el botón del paso que toca. Cada tipo de paso lleva siempre el mismo icono | 23 dic 2026 | «Esta perfecto pero cada tipos ya sea brrado o entrega tiene un cino estandar identificable»; «El visor de pasos se puede ver algo mejor» |
| El botón del reporte del día queda a la vista todo el día. Si a las 4:30 p. m. no se ha escrito, la app lo recuerda, sin correo; la hora se cambia en Ajustes | 23 dic 2026 | «Todo e dia y normalmente lo lleno a las 4:30 entcones a esa hora podria mandar un recodatorio, esa hora en jaustes deberia ser editable de todas formas» |
| Lo que se guarda sin conexión queda en el equipo, dice "Pendiente de envío" y se envía solo al volver la conexión | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Un atraso dicho otra vez para lo mismo se pregunta antes de mover el plan de nuevo | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Lo escrito en una reunión o un reporte no sale en el chat del equipo: sale solo la fecha, el encargo o la persona que cambió | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Al eliminar un evento que se repite se elige entre esa fecha y todas; por defecto, solo esa | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Cargar otra vez el Excel conserva lo cambiado en ArtTracker y muestra cada cambio, con la opción de usar la del Excel | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Un mensaje del chat que no sale se queda en su lugar como "No enviado", con "Reintentar" y "Borrar" | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| "Publicar cronograma" y "Exportar PDF" se retiran. Queda "Descargar PDF", una hoja por proyecto, para el equipo o para el cliente; la del cliente no lleva responsables, atrasos ni lo interno | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Las fallas encontradas en la revisión del 23 dic se corrigen todas, sin preguntar una por una; las mejoras esperan su respuesta. En las notas, un rango para el final, un día que no se trabaja, una parte terminada y lo vencido al correr todo se preguntan antes de cambiar el plan (criterio de Claude) | 23 dic 2026 | «filtremos todas las fallas paraa que por default sean si» |
| El número del chat cuenta solo lo dirigido a quien lee: un directo, su nombre con @, una respuesta a lo suyo, un recordatorio sin confirmar o la pregunta de estado de un proyecto a su cargo. Lo demás sin leer lleva un punto, sin número, y va debajo | 23 dic 2026 | «Sí» a la propuesta CH2 |
| Un mensaje propio se puede editar durante 15 minutos y queda "Editado". Los que ya crearon un pendiente, un recordatorio o un estado no se editan. En un mensaje de otro día, "mañana" u "hoy" llevan su fecha al lado | 23 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Los estados del trabajo del equipo avanzan solos: "Ando en ello" lo pone en avance; al enviar, en espera de comentarios; luego comentada, subsanada y versión final aprobada. Son los mismos de Por revisar, y solo coordinación cierra. El reporte del día llega con la respuesta propuesta por lo registrado; cuenta cuando la persona pulsa "Enviar", y "Sin avance" nunca se propone | 23 dic 2026 | «Si y s epeude actualizar sola aun de frma robusta y le dan ok al recodatorio quizas el recodatirio podria decir algo como "Ando en ello" y si le dan se marca sola a en avcne, cuanod lo mandas pasa a completada, en espera de comentarios, luego comentada, subsanada o algo ais y finalmente verison final aporobada» |
| Cada tarea del equipo dice quién va antes y quién sigue: papel, avatar, nombre y en qué va. Al cerrarse una, quien sigue recibe en Novedades que ya puede empezar, sin correo | 23 dic 2026 | «Peor por lo que me muestran aun no esta dle 100 claor el repsoable ni uien esera» |
| Al pedir apoyo desde una tarea, la tarea dice a quién se pidió y cuándo, con un botón a la conversación | 23 dic 2026 | «y de donde sale este peido de apoyo?» |
| La pregunta semanal va primero por los proyectos con trabajo esa semana; los demás quedan en un renglón que se abre | 24 dic 2026 | Sí con ajustes en la propuesta del 23 dic |
| El reporte del día se escribe en una frase y la app llena el estado de cada tarea: lo que no está claro lo pregunta, lo que quedó mal se corrige con el lápiz y todo lo que se ve se confirma al pulsar "Enviar". Lo que falta de otra persona se le pide por el chat con el mensaje ya escrito. Coordinación recibe el reporte por estado, con lo que espera primero, y desde ahí pide, mueve la fecha, cierra o devuelve | 24 dic 2026 | "Sí, así", sobre las imágenes de la propuesta |
| En el teléfono, Fechas abre para el equipo como lista de días; el cronograma queda a un toque | 23 dic 2026 | Sí a la propuesta |
| Un proyecto nuevo se escribe en una frase. De ahí salen el nombre, el cliente y la fecha final, y el código se propone en gris y se confirma con Tab. No se proponen fechas intermedias, y el icono y el color se eligen ahí mismo | 23 dic 2026 | «No me gusta que adinme las fechas intermedias y que paos con los iconos y el color?» |
| Lo escrito a medias en el reporte del día, los horarios, una devolución o un envío queda como borrador en ese equipo y se dice con su palabra. Retirar un envío devuelve el texto y los archivos al formulario | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Un aviso por correo de visto bueno o de devolución sale cuando se cierra "Deshacer", no antes | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Eliminar una macro o una micro se puede deshacer. Con micros o entregables dentro, se elige qué pasa con ellos | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Al construir el cronograma, las filas escritas y sin agregar se conservan, y al terminar se pregunta si se agregan | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| El equipo ve de otra persona una tarjeta con sus proyectos en común y "Escribir". Su carga y su ficha son de coordinación | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Un mensaje del chat cuenta como leído solo con la ventana a la vista. Lo dirigido a uno conserva su número hasta que se ve, y "1 mensaje para ti" lleva a él | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Más plazo durante una corrección cambia la fecha de la corrección, no la de entrega. Desde el 30 dic, la de entrega también se mueve si quedaría antes de la corrección | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| La sobrecarga es de la persona y no baja el estado de sus proyectos: sale aparte en Todos los proyectos, con las semanas y los proyectos de cada una | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Un visto bueno dado por error se retira, y el plan vuelve a como estaba antes de darlo | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| El entregable con comentarios se dice "En subsanación" y el aprobado, "Con visto bueno", en todas las vistas | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Mover una macro o una micro en el Calendario o en el Plan pide el motivo y muestra lo que se mueve con ella, igual que el Cronograma | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Una fecha de un evento que se repite se mueve sola; "Esta y las siguientes" se elige aparte. Si cae en feriado, se propone el siguiente día hábil o saltarla, y no se mueve sola | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| El aviso antes de una reunión llega en la web solo con ArtTracker abierto, y solo a quien participa | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Al buscar en el Calendario, lo que no coincide se atenúa y los resultados salen en una lista por fecha | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Una actividad vencida se dice "Vencida" en todas las vistas. Si una micro nueva termina antes o después que su macro, se propone dejar la entrega en la fecha de la macro | 23 dic 2026 | «filtremos todas las fallas para que por default sean si» |
| Todos los proyectos es una sola lista, agrupada por atención o por etapa. Cómo van y el tablero por etapa se retiran, y las cifras de arriba filtran la lista. Cada proyecto lleva una barra con su próxima entrega, en vez de todas sus actividades encimadas | 23 dic 2026 | "Solo la lista única". «Esta suepr bien solo el graifoc tan comprimido es algo sificl de entender» |
| En el Plan, una micro se marca hecha de un toque, a nombre de su responsable; el aviso deja cambiarlo o deshacer. Si ya venció, se pregunta qué día se hizo. Una macro, o una micro sin responsable o en espera, sigue preguntando | 23 dic 2026 | "Sí, con opción de cambiarla" |
| Una micro se agrega escribiéndola al final de su macro: nombre, quién y cuándo. Debajo se ve cómo quedó leída y ahí se corrige. Con la línea vacía se propone el paso que suele seguir, con su responsable y su día, y dice por qué; Tab o "Agregar" lo acepta. La ventana completa queda en "Más opciones" | 23 dic 2026 | Respondió "Sí" a escribirla en una línea. Del paso siguiente: "Pero que su epxlicaiocn sea mas intuitiva para que se entienda" |
| Qué entregas van al cliente se marca una vez por proyecto, en el Resumen. Con eso, si un atraso hace que una ya no llegue, el Resumen dice cuál, cuántos días hábiles y por qué, y deja ver las fechas nuevas antes de guardarlas. Lo acordado con el cliente no se mueve. El aviso lo ve solo coordinación (criterio de Claude) | 24 dic 2026 | Respondió "Sí" y eligió "Marcarlas una vez por proyecto" |
| En el cronograma, con las actividades de una sola persona, el avatar de quien va antes sale al inicio de la barra. El detalle dice a quién se espera, qué debe terminar y quién sigue, con nombre y fecha. Lo ve también el equipo, y no se dice "atrasada" | 24 dic 2026 | Respondió "Sí" y eligió "Sí, con nombre y fecha, sin decir "atrasada"" |
| Los mensajes para uno avisan en el teléfono o la computadora con la app cerrada, si se activa en ese dispositivo. Desde las 6:30 p. m. esperan a las 7:00 a. m. del siguiente día de trabajo, también lo urgente. Un directo avisa quién escribe, no qué dice | 24 dic 2026 | «Esperoa a las 7am, solo de las 6:30pm en alente» |
| En el Plan, cada actividad lleva su barra en una misma escala de fechas, y arriba van tres cifras: hecho, lo que cae hasta el viernes y la próxima entrega. Una macro con todo hecho ofrece "Cerrar la macro"; no se cierra sola (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| La vista de árbol junta en una tarjeta lo que cae el mismo día y abre en hoy. La altura ya no mide los días: cada paso lleva su fecha (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| En el Resumen, cada dato se edita por separado con su lápiz y lo vacío no ocupa una tarjeta: se agrega desde un botón. El cambio de estado se propone cuando el plan ya empezó, y se acepta o se descarta (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Las fechas escritas en el alcance se comparan con el plan. Si difieren, el Resumen lo dice y ofrece actualizar el texto. El plan no cambia por eso (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| El cronograma, el Plan y Mi día se recorren con las flechas, y Enter abre el detalle. En el Calendario, M, S, D y A cambian la vista, H va a hoy y N abre un evento nuevo (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Corregir una nota corrige también el plan. Si se quita la frase que movió una fecha, se pregunta en el momento qué pasa con esa fecha | 23 dic 2026 | «filtremos todas las fallas paraa que por default sean si» |
| La carga de una persona cuenta lo vencido que sigue sin terminar, descuenta sus vacaciones y no suma lo que está en espera de alguien más | 23 dic 2026 | «filtremos todas las fallas paraa que por default sean si» |
| Revisar y enviar es siempre de quien coordina, si en la misma actividad está el paso que se revisa. Al dejar alguien una función se pregunta a quién pasan sus pendientes | 23 dic 2026 | «filtremos todas las fallas paraa que por default sean si» |
| Un proyecto necesita Coordina y Ejecuta; las demás funciones, solo si su plan tiene ese trabajo. Coordinar varios proyectos no es una alerta | 23 dic 2026 | «filtremos todas las fallas paraa que por default sean si» |
| Con carga de más, la cifra que sobra es un botón: propone hasta dos personas a las que les cabe esa actividad, avisa si no está en el proyecto y muestra cómo quedarían las dos semanas antes de pasarla. Solo entran actividades sin empezar, y se puede deshacer | 24 dic 2026 | Respondió que sí, con el aviso "no está en el proyecto" |
| Una actividad y su micro del mismo día y la misma persona cuentan una sola vez en los días de carga (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Personas: las cifras de arriba filtran sin quitar a nadie; quien está libre va en una tarjeta baja y su ficha propone actividades que le caben; la ficha dice qué cambió de fecha en siete días y qué se terminó desde el lunes, en lugar del gráfico por semana (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Para retirar a alguien se pasa su trabajo proyecto por proyecto; los pendientes escritos en una nota se cambian en la nota (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Carga: las entregas se ven en su día sin sumar carga; "Por carga" ordena solo cuando se pide; cuánto toma una actividad al día se responde ahí mismo ("Todo el día" es 5 de 10, "Medio día" 3 y "Un rato" 1); las semanas seguidas por el mismo motivo son un solo bloque (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Funciones: al elegir a alguien sale primero quien ya tiene esa función en otros proyectos; los pendientes se pasan por actividad, con sus pasos adentro, y se ve la carga de quien los recibe, que informa y no impide guardar (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Carga: desde el martes la cifra dice lo que queda de la semana ("Quedan 5 en 2 días") y el total va en el detalle; el feriado se resta también de los días disponibles; el lunes y el fin de semana se mide la semana entera (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Horarios: se marca qué días trabaja cada persona, siempre o en una semana. Una actividad que cruza su día libre no suma ese día; la que cae entera en él, sí (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Cada persona avisa sus ausencias desde Mi día y coordinación las confirma en Hoy; hasta entonces su horario no cambia. El motivo solo lo lee coordinación, y no sale ningún correo al confirmar (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| En la ficha de una persona, "Anotar" recibe una frase ("Hugo toma el diseño de instrumento"), la dibuja en sus semanas y la guarda como nota del proyecto. El proyecto sale de la actividad nombrada y solo se pregunta si puede ser de varios (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Carga: cada semana del equipo dice cuántas personas tienen espacio; "Completa" solo cuando nadie lo tiene. Un paso vencido y su actividad son un solo atraso, y se ve el paso (criterio de Claude) | 24 dic 2026 | «filtremos todas las fallas paraa que por default sean si» |
| Un recordatorio del chat mira el plan: lo ya enviado no se recuerda y dice "Enviada", y la fecha que salió del plan se mueve con él. Una fecha escrita a mano se respeta y al lado se ve la del plan | 23 dic 2026 | «filtremos todas las fallas paraa que por default sean si» |
| Al escribir en el chat, una entrega se ofrece con dos palabras de su nombre, y una fecha, cuando está completa | 23 dic 2026 | «filtremos todas las fallas paraa que por default sean si» |
| Chat: el buscador encuentra también lo que dicen los mensajes de las conversaciones que cada quien puede ver, y abre la conversación en ese mensaje (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Chat: un día hábil antes de la fecha de un recordatorio, quien lo envió ve quién falta confirmar y puede volver a avisar una vez por día. Nada se reenvía solo y no sale otro correo (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| Un recordatorio del chat también puede ser de un paso del plan, como el borrador, con su propia fecha. Al elegir un día salen las entregas y los pasos que vencen ese día. Un paso hecho, o que su responsable avisó que terminó, deja de recordarse y dice "Terminada" | 24 dic 2026 | «si bien ese día se tiene el entregable, yo quería hacer recordar cuándo tenían que tener listo su borrador y no me deja» |
| Una nota puede cerrar lo que otra dejó pendiente. Siempre se pregunta y Tab lo acepta, y esos pendientes se ven también en el plan | 23 dic 2026 | «Sí» a la propuesta |
| El texto en gris va de una palabra en una: Tab la pone y sigue con la siguiente | 23 dic 2026 | «Sí» a la propuesta |
| Cuando una frase no se entiende, la app lo dice y ofrece respuestas para escoger. "Solo un comentario" la deja como está | 23 dic 2026 | «debe aclar que no se entedió bien de forma elegante y dar sugerencias para escoger» |
| En el reporte del día, tocar lo que contó el equipo (o Tab) lo escribe bajo su proyecto y mueve el plan al guardar. Si se borra la frase, la línea vuelve | 23 dic 2026 | «Sí» a la propuesta |
| Cierre del día deja de ser una sección: lo que seguía sirviendo vive en el Reporte del día, y su hora, el reporte del equipo y las tareas diarias se configuran en Ajustes. Lo registrado antes se conserva | 23 dic 2026 | «Unirlo al Reporte del día» |
| El Reporte del día muestra los últimos cinco días de trabajo y quién reportó en cada uno. Tocar a una persona deja solo lo suyo. Lo guardado se corrige y se copia ahí mismo | 23 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| En su reporte, el equipo elige la nueva fecha aparte del motivo, y puede repetir el motivo del reporte anterior. "En avance" no se ofrece en un evento: ocurre o no ocurre | 23 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| Lo que sigue en espera tres días o más dice cuántos lleva | 23 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| En Notas, las de un mismo proyecto y día van bajo un solo nombre. Señalar un pendiente lo une con una línea a su nota y tocarlo lleva a ella | 23 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| Una actividad que termina después de cambiar de fecha dos veces o más propone su lección durante un mes, con la situación ya escrita. Lo aprendido lo escribe la persona. Descartada, no vuelve | 23 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| Al eliminar una nota se ven los cambios que hizo en el plan y se elige conservarlos o deshacerlos. Lo que cambió después de la nota se conserva | 23 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| En Reuniones van primero los proyectos con algo atrasado o por conversar, luego los que entregan hasta la siguiente reunión y al final, en un renglón, los que no tienen pendientes. El orden se fija al empezar la reunión, y las pestañas dicen cuáles ya se vieron | 23 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| Si la reunión semanal cae en feriado se ofrece pasarla al siguiente día de trabajo o saltarla, y la del lunes que no se anotó se pregunta hasta el miércoles ("Anotarla" o "No hubo"). Las reuniones agendadas para hoy y mañana van arriba. Al agendar se avisa del feriado y de los cruces | 23 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| Un acuerdo que se corrige en la misma reunión se dice una vez, con el último dato, y lo que se movió igual va junto ("semanas 1 a 4"). Al encargar algo se ve lo que esa persona ya tiene esa semana, desde dos actividades | 23 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| Todas las reuniones, la semanal y las particulares, se llevan en la misma vista: lo que pasó, lo que viene, los acuerdos y el cronograma. Una reunión agendada se abre con sus proyectos y sus temas, y puede tener varios proyectos. "Cronograma" lo abre en otra ventana. La ventana anterior queda para pegar una transcripción | 23 dic 2026 | «Hasta sera genial un boton de abrir fechas en otra ventana» |
| Estado semanal pasa a Reuniones: cada proyecto dice ahí cómo va, qué respondió cada persona y quién falta. La pestaña se retira después de usar Reuniones en una reunión | 24 dic 2026 | «Pasar lo que falta a Reuniones y retirarla» |
| Lo que pasó en la semana va por importancia: entregas, lo atrasado, lo terminado y lo demás. Tres o más actividades que se movieron juntas son una línea que se abre. Una respuesta con dudas o trabada dice cuántas semanas seguidas lleva. Una fecha que cambia varias veces antes de leerse es un solo aviso, y si vuelve a la que era no queda ninguno | 24 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| En una nota se pregunta antes de anotar: quién es, si el nombre está mal escrito, lo tienen dos personas o trae otro apellido; si se corre todo lo pendiente, cuando se atrasa el proyecto; y si la frase es de otro proyecto, cuando la actividad solo está ahí | 24 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| Un acuerdo sin terminar de una reunión, un reporte o una nota sigue en "Por conversar", con su responsable, su fecha y de cuándo es, hasta que se responde: "Terminado", "Poner fecha" o "Ya no va". Con fecha pasa al plan (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Desde el tercer cambio de fecha, una actividad vuelve a "Por conversar" con cuántas veces cambió y cuántos días suma. Si alguien respondió con dudas y el plan dice que va bien, salen los dos juntos (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Al anotar un encargo con fecha se ve en qué macro queda y se puede cambiar antes de guardar. Primero va la que nombra la frase, después la de su responsable y la más corta de ese día (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Al terminar una reunión sale una tarjeta por persona con sus encargos y sus fechas cambiadas. Cada una se copia aparte, y lo que quedó sin fecha se completa ahí (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| El día de la reunión semanal, Hoy la muestra en la agenda con "Empezar", y desde ahí se puede saltar esa semana. Sale de la lista con la primera nota (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| En el teléfono, Reuniones es una fila por proyecto con lo atrasado y lo que hay por conversar, y el detalle se abre ahí mismo. En el iPad horizontal, los acuerdos y el cronograma van lado a lado, con lo que cambia primero (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| En una nota se puede mover la fecha de un entregable por su nombre, registrar su visto bueno o la conformidad del cliente, agendar la próxima reunión, dejar un tema para ella y anotar lo que envía el cliente. Siempre se pregunta antes. Devolver con observaciones se hace en Por revisar, porque necesita la lista y avisa al equipo (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Si alguien anota un encargo muy parecido a uno abierto, se pregunta si es el mismo (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| En la pregunta de la semana, "Con dudas" y "Trabada" ofrecen hasta tres motivos que la app ya conoce. En la reunión, una respuesta que dice que falta algo de fuera ofrece "Registrar espera" (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| En el reporte del día, lo que no dice su proyecto ofrece los tres más probables y "Otro". Lo que termina hoy y nadie contó se pregunta de uno en uno, hasta tres por día, y nunca impide guardar (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Novedades se divide en "Por atender" y "Para saber". Lo de arriba sale cuando se resuelve, no cuando se lee, y el número del menú cuenta solo eso (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Cada reunión anterior tiene un "Acta para el cliente" con acuerdos, envíos del cliente y próximas entregas de un solo proyecto. Se revisa, se copia y se envía aparte; no lleva el texto de la nota ni nombres del equipo (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| El reporte del día dice en una línea lo que se anotó ese día en la reunión y no está en el plan: "Reunión 2 encargos, 1 problema". Se abre al tocarla, y un encargo repetido en el reporte no se crea otra vez | 24 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| En el buscador se puede escribir "Reunión con Bruno el lunes a las 10" o "Supervisión termina el 15 de enero": abre la reunión por agendar o la nota junto al plan, y se confirma ahí. Al abrir un resultado queda "Volver a", arriba, donde no tapa nada | 24 dic 2026 | «para todas las de impacto medio para abajo ve con tu recomendación» |
| En Hoy se puede escribir en una frase lo que pasó, de varios proyectos a la vez. Las filas nombradas responden mientras se escribe; si falta el proyecto o la actividad, se pregunta, y lo que no se confirma queda como texto | 23 dic 2026 | Sí a la propuesta |
| Un evento se escribe en una línea sobre el calendario ("Reunión el jueves 10am"), que lo dibuja con borde punteado mientras se escribe. El formulario sigue en "Más detalles" | 24 dic 2026 | «Esta increible» (calendario-c4) |
| Con dos reuniones anteriores del mismo nombre o proyecto se proponen sus personas, su duración y su enlace. Si alguien ya tiene dos entregas ese día, se avisa y se propone otro; nunca impide guardar (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| El Calendario del equipo abre en lo de cada persona, y "Todo el equipo" queda a un toque. La persona elegida se recuerda en ese equipo o teléfono (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| En el Calendario, pasar el puntero por una actividad que cruza semanas eleva todos sus tramos a la vez | 24 dic 2026 | «debería elevarse también en las otras semanas para que se vea que es parte de un todo» |
| El Bosque muestra todos los proyectos en columnas sobre los mismos días, con sus fases y entregas. Tocar uno lo abre con sus macros y micros, en una hoja que ya no sigue esos días (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| En el Cronograma, el equipo avisa que terminó, entrega o pide más plazo desde el detalle de su actividad. Quien no puede mover no ve la mano ni la ayuda de teclado (criterio de Claude) | 24 dic 2026 | «para todas las de ipacto medio para abjo ve con tu recomendaicon» |
| El detalle de un entregable abre con una sola acción principal, según el momento. La línea de estados es de lectura y el cambio manual va en el menú de tres puntos | 23 dic 2026 | «En el menú de tres puntos» |
| Un entregable dice qué archivos incluye. Si al enviar falta uno, la app pregunta una vez y deja enviar; la versión queda con el aviso de lo que no trae | 23 dic 2026 | «Pregunta y deja enviar» |
| El seguimiento después del envío (hasta cuándo comenta el cliente, conforme o pide cambios) es solo para lo que va al cliente. Uno interno termina al entregarlo. Lo que pide el cliente entra al plan como dos actividades, corregir y volver a enviar | 23 dic 2026 | «debe ser solo para los entregables que solicitan el visot bueno del lciente porque no e slo mismo tener un entregale interno que uno que va a cliente» |
| En Por revisar cada dato va una vez: la fecha de entrega junto al nombre, y quién envió y cuándo junto a la versión. Al dar el visto bueno se guarda al tocar y la línea de etapas avanza sola | 23 dic 2026 | De impacto medio para abajo, «ve con tu recomendaicon» |
| Al devolver después de las 6:30 p. m. se propone el día en que sale el correo; "Hoy mismo" sigue a un toque | 23 dic 2026 | Ídem. Cambia la regla del mismo día solo para lo que se devuelve de noche |
| Las observaciones se ordenan arrastrando, una puede pasar a detalle de otra o sumarse a la pauta de su tipo, y Tab termina el nombre empezado. Nunca se propone una observación | 23 dic 2026 | Ídem |
| La pregunta del equipo sobre una observación queda debajo de ella y es un mensaje de la conversación: avisa una sola vez | 23 dic 2026 | Ídem |
| En Entregables, lo que se repite cada semana va en una fila con sus fechas en puntos. Una semana atrasada o con comentarios sale aparte. Igual en "Más adelante" de Mi día y en la ficha de cada persona. Los avances de un producto van con sangría debajo de él | 23 dic 2026 | De impacto medio para abajo, «ve con tu recomendaicon» |
| Las observaciones pendientes de un avance salen al revisar el producto final, y pasan a la devolución si siguen sin resolver | 23 dic 2026 | Ídem |
| Los datos de un entregable se cambian en su detalle, uno por uno, con su lápiz. La fila solo se lee | 23 dic 2026 | Ídem |
| El nombre propone el tipo y de qué es avance. Nada se asigna sin un toque | 23 dic 2026 | Ídem |
| Un proyecto sin entregables propone los envíos que ya están en su plan | 23 dic 2026 | Ídem |
| Un insumo se escribe en una frase, que se separa en qué, de quién y para cuándo | 23 dic 2026 | Ídem |
| Un documento interno termina con el visto bueno: no se pregunta si se envió, y sus pasos del plan quedan hechos. Si nadie marcó para quién es, con el visto bueno se pregunta si va al cliente | 24 dic 2026 | «Luego me pregunta si lo envió pero eso no se envía, es un documento interno» |
| El historial y los tiempos de un entregable se abren en una ventana, desde su detalle en Entregables y en el Cronograma. Las observaciones se leen ahí como en Por revisar | 24 dic 2026 | «esto se ve mal, aquixas seria meor una ventana emerjgente» |
| Al arrastrar en el Cronograma la barra va con el puntero y una sombra marca los días donde quedará. Cerca del borde el cronograma avanza solo. En el Calendario, la etiqueta y los días marcados son los que quedan al soltar (criterio de Claude) | 25 dic 2026 | «la otra vez quise pover una fecha del cronograma si se saltaba de forma bruza a la siguiente semana, no se sentia pulido» y «si a toso» |
| Una fecha movida y su motivo a medias siguen ahí al volver a esa pantalla. Se olvidan con "No mover" o al guardar (criterio de Claude) | 25 dic 2026 | «si a toso» |
| Los periodos especiales ("Baja carga") se quitan del Calendario, el Cronograma y la Vista de árbol: ningún día se pinta por eso ni se puede marcar. Los feriados siguen. Los periodos ya guardados no se borran, solo dejan de verse (lectura de Claude) | 24 dic 2026 | «que los das esten pintados de moradod lo hace confusi [...] no lo pintemos, croe que es mejor no inckuir ese feutra» |
| El buscador general entiende con una letra cambiada, junta lo de una persona, lo que termina en una fecha y lo atrasado, y abre con lo pendiente. Lo mal escrito solo se busca si lo escrito tal cual no encuentra nada | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Una fecha escrita ("el primer lunes de enero", "la quincena") se entiende igual en las notas, el buscador y los campos de fecha | 25 dic 2026 | Ídem |
| Si al escribir una nota se elige dos veces la misma actividad para unas palabras, queda aprendido para todo el equipo, en ese proyecto. La lista está en Ajustes, Notas, y ahí se quita (opción recomendada) | 25 dic 2026 | Ídem |
| Las notas se buscan por actividad, persona y mes: se ofrece al escribir y se acepta con Tab o tocando. Lo que se ofrece nunca oculta resultados | 25 dic 2026 | Ídem |
| Tocar el cambio de fecha de una nota muestra por qué fechas pasó esa actividad, qué día cambió y el motivo | 25 dic 2026 | Ídem |
| Una decisión puede reemplazar a otra anterior. Al escribirla se propone la más parecida y la une quien escribe. La anterior queda tachada en Decisiones y ya no sale como vigente | 25 dic 2026 | Ídem |
| En Pendiente, lo atrasado va en su propio grupo, arriba. Una línea sin fecha la recibe ahí mismo | 25 dic 2026 | Ídem |
| En iPhone y iPad vertical, Pendiente se resume en cifras y las notas quedan más arriba. Tocar una cifra abre su lista | 25 dic 2026 | Ídem |
| Con el teclado del iPhone abierto, la sugerencia y Guardar van en una barra sobre el teclado | 25 dic 2026 | Ídem |
| Cada lección dice qué proyectos en curso llegan a su etapa: los que están en ella o en la anterior. Al cambiar de etapa, el Resumen del proyecto muestra dos semanas las lecciones de otros, dos como máximo. "No aplica" la quita de ese proyecto (las dos semanas las eligió Claude) | 25 dic 2026 | Ídem |
| En Personas se ve también lo que alguien tiene en revisión y en espera, y sus pendientes de notas con el proyecto de cada uno (personas P1 y P2) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| En Funciones, la app propone a quién darle una función y muestra lo pendiente de cada quien. Al crear una actividad, si dos personas sirven por igual, pregunta entre las dos (opción recomendada). La plantilla y el Excel muestran quién haría cada actividad antes de crearla (funciones F2, F3, F5, F6, F8 y F10) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| En Carga, la semana en que alguien no está dice su ausencia ("Vacaciones") y cuántas actividades tiene. Al tocarla se elige quién la ve o se pasa al día en que vuelve. Tocar un ajuste sugerido lo muestra en el gráfico antes de aplicarlo, sin ventana de confirmación (criterio de Claude, personas y carga CH6 y CH7) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| En Horarios, los días y las ausencias se escriben en una frase ("vacaciones del 4 al 15 ene") y se ve cómo quedó leída antes de guardar. Al elegir responsable se avisa si esa persona no está en esas fechas, sin impedirlo. Solo lo ve quien asigna (criterio de Claude, carga CH8 y CH9) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Chat: nombrar a alguien con @ le deja un aviso en Novedades que lleva al mensaje. Es solo en la app, sin correo (opción recomendada). No sale por un nombre escrito a mano ni en un mensaje directo de dos, y no queda pendiente si ya se leyó en el chat (chat CH3) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Chat: los pasos de una entrega en el mismo día van en una sola línea por conversación, con su versión y su estado. Al tocarla se ven todos con quién y a qué hora. La entrega se sigue avisando también en General (chat CH4) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Chat: una pregunta propia a alguien que en un día hábil no contestó, no reaccionó ni escribió después ahí se recuerda arriba de la conversación. Solo la ve quien preguntó, por 14 días, y se quita con un toque (criterio de Claude, chat CH8) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Chat: en un proyecto, @ empieza por su gente y # por sus tres entregas más próximas. Nadie sale de la lista (chat CH19) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Chat: una conversación ya vista se muestra enseguida al volver y lo nuevo se suma debajo. Se guarda solo mientras la pestaña está abierta (chat CH14) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| La lista de proyectos dice qué venció y cuándo, en lugar de un motivo general. Una respuesta "Trabada" del equipo sube el proyecto a "Necesitan atención" sin cambiar el estado que calcula la app, y vale hasta la siguiente pregunta semanal (opciones recomendadas por Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Una entrega o un paso vencido se pregunta en su fila: "Sí" con su fecha, "Otro día" o "Todavía no". Una entrega antigua se pregunta solo si el trabajo que seguía ya está hecho y tiene su visto bueno | 25 dic 2026 | Ídem |
| El Resumen tiene una sola lista de fechas, el plan. "Fechas clave" se retira: las entregas se abren desde su fila, y lo que no pertenece a una actividad tiene fila propia | 25 dic 2026 | Ídem |
| El Resumen marca los feriados, propone el día de trabajo anterior o, si ya pasó, el siguiente, y cuenta los plazos en días de trabajo | 25 dic 2026 | Ídem |
| El plan del Resumen muestra lo que cambió desde la última reunión registrada o, si no hay, desde hace siete días | 25 dic 2026 | Ídem |
| En el Resumen, quien es del equipo ve primero lo suyo y lo demás en segundo plano | 25 dic 2026 | Ídem |
| En el Cronograma, el detalle de una actividad se abre debajo del gráfico y sus acciones dependen de su estado. El margen se cuenta en días de trabajo | 25 dic 2026 | Ídem |
| El Cronograma puede mostrar lo que cambió desde la última reunión: la fecha anterior queda en contorno detrás de la barra | 25 dic 2026 | Ídem |
| En el Plan, las macros terminadas quedan en una línea, y lo que cada uno contrae se recuerda en su aparato | 25 dic 2026 | Ídem |
| El Excel del cronograma se carga en dos pasos, el archivo y la vista previa. Lo que falta resolver va arriba, y al terminar se queda en el Plan | 25 dic 2026 | Ídem |
| No se proponen fechas intermedias al crear actividades en el Cronograma: el Plan ya propone el paso siguiente (descartada por Claude al evaluar) | 25 dic 2026 | Ídem |
| El Calendario propone hasta tres horas en que todas las personas están libres según ArtTracker. No propone de 1 a 2 p. m., y prefiere los días en que nadie entrega (supuesto de Claude) | 25 dic 2026 | Ídem |
| "A las 3" se lee como 15:00 y queda marcada para elegir 3:00. De dos personas con el mismo nombre no se elige ninguna: se pregunta | 25 dic 2026 | Ídem |
| Al elegir un día, un punto dice que alguna de las personas ya tiene algo. Ningún día se bloquea. Con el dedo, en un día con punto, el primer toque muestra qué hay y el segundo lo usa | 25 dic 2026 | Ídem |
| Una micro o una macro se marca como hecha desde el Calendario cuando llegó su día, y se queda ahí atenuada y con el visto | 25 dic 2026 | Ídem |
| Desde el día de trabajo anterior, una reunión propone hasta tres puntos de su proyecto. Solo se guardan al tocar "Agregar", y la nota de la reunión se abre con ellos | 25 dic 2026 | Ídem |
| En Por revisar se abre una entrega a la vez. Tras el visto bueno o la devolución se abre la siguiente, y las observaciones se escriben junto a los archivos (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Al verificar, van primero las observaciones que el equipo no marcó como corregidas. Una puede quedar resuelta en parte: lo que falta pasa a la ronda siguiente (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Al marcar una observación como corregida, el equipo puede decir qué cambió. Coordinación lo lee al revisar (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Cada archivo de una versión nueva dice si es nuevo o si cambió, y se nombra el que no vino. La comparación es por nombre y peso, sin abrir el contenido (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Antes de enviar, la app lee los Excel en el equipo de quien envía: cuenta casos y columnas y avisa si hay datos personales o códigos repetidos. Solo se guardan esas cifras y los nombres de las columnas, y nunca impide enviar (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Un archivo que falla al subir se vuelve a intentar sin elegirlo otra vez (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Los entregables se ordenan por fecha: primero lo que pide algo ahora. "Por fase" queda a un toque, y cada equipo o teléfono recuerda su elección (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| La fecha acordada con el cliente se guarda aparte de la fecha de trabajo. Al mover una entrega se pregunta si lo acordado sigue igual (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| En el teléfono y el iPad vertical, el detalle de un entregable sube como una hoja sobre la lista (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Varios entregables se anotan por filas, cada una con su fecha, para quién es y su tipo (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Un insumo puede unirse a la actividad que lo espera. Cuando ya no queda margen, se propone mover esa actividad, y nada se mueve sin un toque (criterio de Claude) | 25 dic 2026 | «Evalua las 80 e inplelentalas» |
| Un pedido de más plazo muestra en Hoy quién lo pide, de qué fecha a cuál y el motivo. Pedir y aceptar siguen igual | 30 dic 2026 | «siento que se podría notificar mejor y mostrar mejor, pero el procedimiento no está mal» |
| Un pedido se cierra solo cuando la entrega ya tiene la fecha pedida, o una posterior, y quien lo pidió ve en qué quedó (criterio de Claude) | 30 dic 2026 | Ídem |
| Coordinación recibe un correo corto por cada pedido. Fuera del horario laboral sale al siguiente día de trabajo a las 8:00 a. m., y no sale si ya se resolvió (criterio de Claude) | 30 dic 2026 | Ídem |
| Al aceptar más plazo para una corrección, la entrega final pasa a esa fecha si quedaría antes, y se ve antes de aceptar. Lo que va al cliente no se mueve solo (regla del 1 oct) | 30 dic 2026 | Eligió "Moverla si ya no alcanza" |

Las decisiones más antiguas de cada loop siguen en su documento («Decisiones
abiertas» con las resueltas tachadas o anotadas).
