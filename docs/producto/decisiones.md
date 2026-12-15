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

## Dejadas por los loops y el modelo de trabajo (decididas el 15 dic)

L1 a L17 y P1 a P6 se prepararon con capturas en
`docs/producto/sesion-decisiones/README.md` y se decidieron el 15 dic 2026
(ver «Decididas»). El dueño escribió sus respuestas, se le borraron y pidió
aplicar el criterio de la sugerencia: «a estas alturas mejor aplica tu criterio
para todas las decisiones […] en el 95% estaba de acuerdo contigo». Sus dos
excepciones están en la tabla con sus palabras: la paleta de colores y
«el martes» escrito un martes. El detalle de cada pregunta sigue en el archivo
de la sesión.

## Decididas

| Decisión | Fecha | Sus palabras |
| --- | --- | --- |
| L1. Esc en un formulario corto con algo escrito cierra y guarda el borrador; al reabrir, aparece lo escrito (tanda 6) | 15 dic 2026 | «aplica tu criterio para todas las decisiones» |
| L2. La hora también usa un selector propio, igual en la web, el Mac y el celular (tanda 6) | 15 dic 2026 | ídem |
| L3. El estado del proyecto sigue a su etapa y avisa del cambio con Deshacer (tanda 3) | 15 dic 2026 | ídem |
| L4. Cuenta como «en curso» toda actividad abierta cuyas fechas incluyen hoy, aunque nadie la marque (tanda 3) | 15 dic 2026 | ídem |
| L5. Una fila corta del Excel (1 o 2 días) entra como micro de la macro anterior que la contiene, con revisión en la tabla del importador (tanda 3) | 15 dic 2026 | ídem |
| L6. Micro a macro siempre, conservando fechas; macro a micro solo sin micros y de 2 días o menos (tanda 3) | 15 dic 2026 | ídem |
| L7. Un insumo se liga al entregable que lo necesita y avisa si no llegó; el equipo lo ve en la ficha del entregable (tanda 4) | 15 dic 2026 | ídem |
| L8. Una decisión de la bitácora no se liga a las actividades por ahora; basta nombrarlas y el motivo en cada cambio de fecha (tanda 4) | 15 dic 2026 | ídem |
| L9. Las barras de modos de Alertas y Todos los proyectos se quedan; el cambio de «Cómo van» no se extiende | 15 dic 2026 | ídem |
| L10. «Cómo van» muestra un rótulo por grupo al ordenar por etapa (ya hecho) y por mes al ordenar por fecha final | 15 dic 2026 | ídem |
| L11. Las líneas sin proyecto del reporte del día van a una nota general del área, visible en la Bitácora | 15 dic 2026 | ídem |
| L12. Un día de la semana igual a hoy («el martes» escrito un martes) es el de la semana siguiente, como hoy | 15 dic 2026 | «si fuera hoy pondría hoy, no martes» |
| L13. En las reuniones, la tarjeta sin marcar de «Revisar lo acordado» muestra solo su línea, como en el reporte | 15 dic 2026 | «aplica tu criterio para todas las decisiones» |
| L14. Si la macro ya terminó, la micro sugerida va para hoy y se avisa que alarga la macro | 15 dic 2026 | ídem |
| L15. Mejorar la paleta de colores de los temas claro y oscuro, no solo separar Observación de Reporte del día; se propone con capturas antes de aplicarla (tanda 6) | 15 dic 2026 | «sentía que los colores tenían que ser mejores, una mejor paleta de colores» |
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
| La app es general y configurable: roles y opciones en lugar de nombres propios | 14 dic 2026 | «Entiendo de que sea adaptado a mi uso personal, pero eso no quiere decir que no sea una app generalista que otra persona pueda utilizar también» |
| Los entregables se definen al inicio del proyecto y se unen al cronograma | 15 dic 2026 | «creo que no hay una forma muy como clara al inicio de decir, mira, los entregables son estos» |
| Lo que va al cliente lleva dos fechas, la comprometida con el cliente y la de trabajo; lo interno, una sola | 15 dic 2026 | «Sí a las dos fechas» |
| Avisos solo dentro de la app, sin notificaciones del sistema | 25 set 2026 | ver `docs/loops/loop-usabilidad.md` |
| Esperas: de quién se espera, momento del día, rondas copiadas, cadenas con motivo en lo oficial | 2 oct 2026 | ver `docs/producto/plan-esperas-plazos-y-rondas.md` §5 |
| Sin franjas laterales de acento ni brillos claros arriba en las cajas | 12 dic 2026 | ver `CLAUDE.md` (`qa:franjas`, `qa:brillos`) |

Las decisiones más antiguas de cada loop siguen en su documento («Decisiones
abiertas» con las resueltas tachadas o anotadas).
