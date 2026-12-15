# Propuesta: ArtTracker como espacio del equipo

> Copia del 15 de diciembre de 2026 (versión 1797333481-4742) de la página
> https://claude.ai/artifact/YUpXM1VkUvLUB7oAPceGGG, pasada a texto para que
> una sesión de código la lea sin abrir enlaces. Los bocetos de pantallas y
> gráficos quedan solo en la página original; aquí se anotan donde iban. Lo
> que se construye y en qué orden está en `docs/producto/equipo-plan-v1.md`;
> lo que falta decidir, en `docs/producto/decisiones.md`.

## ArtTracker como espacio del equipo cuanti

Sí es viable, y más de lo que parece. ArtTracker ya tiene la parte difícil: el ciclo de revisión con rondas, los enlaces personales y una puerta única para cambiar datos. Lo que falta es una entrada con Google, vistas que solo te corresponden a ti como analista a cargo (la gestión del equipo, quiénes lo conforman, la proyección de carga, dar por cerrado un servicio) y un lugar claro para las versiones de cada entregable. El equipo puede ver y revisar el trabajo de los demás.

La propuesta toma de ClickUp tres ideas (vistas que no son para todos, revisión con estados y observaciones que se marcan como atendidas) y deja fuera el resto a propósito. También suma un chat del equipo que entiende el trabajo: desde un mensaje se enlaza un proyecto, se deja un pendiente o se pregunta cómo va algo. Y sigue siendo una app general: tus pasos, tus días y tus formatos entran como configuración, no como funciones fijas, así otro equipo podría usarla con los suyos.

### Lo ya decidido y lo que falta decidir

1.  Decidido: el servidor es la única fuente de los datos, y tu Mac guarda una copia para consultar sin internet y un respaldo diario.
2.  Decidido: la app de Mac no se firma con Apple, así que no se actualiza sola. Al abrir avisa si hay una versión nueva y la descargas a mano.
3.  Decidido: el alcance llega hasta la versión 2, empezando por la 1.
4.  Decidido: la app es general y configurable. Los nombres de personas, clientes y herramientas van en los datos o en los ajustes, nunca en el código.
5.  Decidido: lo que va al cliente lleva dos fechas, la comprometida con el cliente y la de trabajo. Lo interno sigue con una sola.
6.  Los archivos se quedan en Drive, también los del chat, como enlace. Falta elegir cómo se conecta con Drive.
7.  La entrada: sugiero "Entrar con Google" hecho dentro de la propia app, sin Cloudflare Access.
8.  El chat: si los mensajes directos son privados (sugiero que sí) y si los pendientes que crea el equipo pasan por ti antes de entrar al plan (sugiero que sí).

*Boceto: el espacio de una persona del equipo (dibujo en la página original).*

## No se parte de cero: el corazón ya está construido

Revisé el código actual de ArtTracker. Varias piezas que harían falta en una app nueva ya existen y tienen pruebas. Esto es lo que hace viable la idea sin volverse un segundo proyecto enorme.

### Rondas de revisión

Ya existen los pasos "listo para revisión", "devolver con comentarios y plazo" y "visto bueno". Cada vuelta queda guardada como una ronda. Falta mostrárselo al equipo.

### Enlaces personales

Cada persona ya puede entrar con su propio enlace, que se puede revocar. La entrada con Google reemplaza el enlace por algo más cómodo y seguro.

### Una sola puerta para cambiar datos

Todo cambio pasa por una operación con nombre, con reglas y registro de quién la hizo. Basta crear una lista corta de operaciones permitidas al equipo.

### Lecturas con lista blanca

La API ya entrega solo campos permitidos, nunca el archivo completo. Es el mismo principio que se necesita para que tus vistas de gestión nunca lleguen al equipo.

**Antes de invitar a nadie:** según lo último anotado (12 de diciembre), la versión web está abierta como editor para quien tenga la dirección. Eso hay que cerrarlo primero, porque con el equipo dentro cualquiera podría ver o cambiar todo.

## Qué tomar de ClickUp y qué dejar fuera a propósito

ClickUp sirve para miles de equipos distintos, por eso tiene de todo. Ustedes son un coordinador y un equipo de pocas personas con un tipo de trabajo muy claro. La regla es tomar solo lo que ahorra correos y confusiones.

### Lo que sí tomamos

- **Vistas que no son para todos**En ClickUp un invitado no ve el espacio completo. Aquí el equipo ve el trabajo de todos, pero no las vistas de gestión que te corresponden a ti.
- **Estados de revisión claros**ClickUp recomienda "en progreso", "en revisión" y "aprobado". Ustedes ya tienen ese ciclo, con rondas.
- **Comentarios que se asignan y se resuelven**Cada observación es un punto que la persona marca como atendido y tú confirmas. Nada se pierde en un párrafo largo.
- **Aprobación con respuesta explícita**De Asana: el revisor responde "aprobado" o "pide cambios", y eso queda registrado con fecha.
- **Tareas desde un mensaje**En ClickUp Chat un mensaje se vuelve tarea y la tarjeta queda a la vista en la conversación. Aquí igual, con /tarea.
- **Menciones y una bandeja de novedades**Si te nombran o te devuelven algo, aparece en un solo lugar.
- **Varias vistas del mismo dato**Lista, tablero por estado y cronograma muestran lo mismo de distinta forma. ArtTracker ya tiene lista y Gantt.

### Lo que dejamos fuera

- **Espacios, carpetas y listas**Ustedes ya tienen proyecto, fase, proceso y tarea. Otra jerarquía solo duplicaría.
- **Llamadas, notas de voz y bases pesadas en el chat**El chat entra en la versión 2, pero sin llamadas ni grabaciones. Los archivos van como enlace de Drive con una tarjeta, igual que las versiones.
- **Compartir cada cosa a mano**En ClickUp hay que compartir cada lista nueva y es fácil olvidarse. Aquí el equipo ve todo el trabajo y solo tus vistas de gestión quedan aparte.
- **Campos y automatizaciones a medida**Ya tienen su vocabulario (estado, etapa, funciones). No hace falta un constructor de campos.
- **Seguimiento de horas, pizarras, documentos**No resuelven el problema que tienes y suman pantallas.
- **Anotaciones sobre el PDF**Útiles, pero caras de construir. Quedan para más adelante si se echan de menos.

## Dos roles bastan: coordinación y equipo

ClickUp tiene cuatro niveles de permiso por cada elemento compartido. Para un equipo de este tamaño eso se vuelve trabajo de administración. Con dos roles y una regla simple (el equipo ve todo el trabajo; la gestión del equipo es tuya) se cubre todo.

| Qué                                                                | Coordinación (tú)           | Persona del equipo                                                                    |
|--------------------------------------------------------------------|-----------------------------|---------------------------------------------------------------------------------------|
| Proyectos que ve                                                   | Todos                       | Todos los del equipo, con lo suyo resaltado                                           |
| Cronograma                                                         | Completo, y lo edita        | Lo ve en lectura, con su parte resaltada                                              |
| Entregables                                                        | Todos; crea, asigna, revisa | Ve y revisa los de todos; en los suyos sube versiones y marca observaciones atendidas |
| Comentarios                                                        | En todo                     | En todo el trabajo del equipo                                                         |
| Trabajo de otras personas                                          | Sí                          | Sí, puede verlo y comentarlo                                                          |
| Gestión del equipo: quiénes lo conforman, altas y bajas, funciones | Sí, solo tú                 | No la ve                                                                              |
| Proyección de carga del equipo                                     | Sí, solo tú                 | No la ve                                                                              |
| Dar por cerrado un servicio                                        | Sí, solo tú                 | No                                                                                    |
| Presupuesto, riesgos, oportunidades, notas privadas                | Sí                          | No los ve                                                                             |
| Borrar o cambiar fechas                                            | Sí                          | No; puede pedir más plazo (sugiero que el pedido llegue a tu bandeja)                 |

Lo importante es que el filtro se aplica en el servidor, no en la pantalla. Así nadie puede ver tus vistas de gestión aunque sepa abrir las herramientas del navegador. Cada proyecto puede llevar aprobación final y decir quién la da: alguien del equipo o una persona sin cuenta, cuya fecha anotas tú. Más adelante podría sumarse un tercer rol de solo lectura para quien solo necesita ver el avance.

## Un entregable de punta a punta

Este es el recorrido que ya existe por dentro, con un cambio: ahora el equipo lo ve y participa. Cada vuelta de revisión crea una versión nueva, así siempre se sabe cuál es la última y qué se pidió en cada una.

1

### Por hacer

Sale de la lista de lo que se entrega y queda unido a la actividad que lo produce, con fecha y responsable.

Lo ve todo el equipo

2

### En avance

La persona lo trabaja y puede comentar dudas.

Turno del equipo

3

### Enviado a revisión

Elige el archivo de la versión 1 en la carpeta del proyecto y deja una nota. Te llega el aviso al momento.

Pasa a tu turno

4

### Con observaciones

Lo devuelves con una lista de puntos y un plazo. La persona marca cada punto y sube la versión 2.

Se repite las veces que haga falta

5

### Visto bueno

Lo apruebas. Queda fijada la versión final.

Lo cierras tú

6

### Entregado

Si es para el cliente, registras la fecha de envío y su conformidad.

Solo coordinación

Hacia el equipo se mantiene la regla que ya tiene ArtTracker: lenguaje llano, sin "macro", "micro" ni "entregable", sin rojo y sin "venció". Ellos ven "Te toca a ti", "En manos de" con el nombre de quien revisa, o "Con observaciones". Los vencidos y el conteo de rondas los ves tú.

## Antes del primer entregable: la lista de lo que se entrega

Hoy un entregable solo nace dentro del cronograma: cuelga de una actividad y su fecha es el fin de esa actividad. Al crear un proyecto nadie anota qué se prometió, así que si el cronograma no lo trae, no existe, y mover una actividad mueve también la fecha prometida al cliente. La app ya pide el motivo, pero después no queda a la vista qué se había comprometido. La propuesta da vuelta el orden: primero la lista de lo que se entrega, y el cronograma se arma para cumplirla.

*Boceto: la lista de lo que entrega un proyecto (dibujo en la página original).*

- **Se anota al crear o aprobar el proyecto**Nombre, para quién (cliente o interno), fecha comprometida o "por definir", tipo de producto y la referencia a la propuesta o los términos de referencia. Se puede pegar la lista de la propuesta. La plantilla de ciclo trae los suyos marcados y quitas los que no van.
- **Cada entregable, unido a la actividad que lo produce**Si uno no tiene actividad, la lista lo dice y ofrece crearla o unirlo a una que ya existe. Al importar el cronograma del cliente, la app cruza sus filas con la lista y pregunta antes de unir.
- **Dos fechas para lo que va al cliente (decidido)**La comprometida, que es oficial, y la de trabajo, que es el fin de su actividad. Si el trabajo se pasa de lo comprometido, avisa. Cambiar lo comprometido, o sumar y quitar un entregable al cliente, pide el motivo y el enlace a donde se acordó.
- **El índice del proyecto**El equipo ve la lista completa, con la versión vigente, la ronda y la carpeta de cada entregable. Dar por cerrado un servicio parte de ella: cada uno entregado o marcado como "ya no aplica".

La lista dice qué se entrega y para cuándo; el cronograma dice quién y cómo. La app avisa cuando no coinciden, así no hay que cuadrarlos a mano. Los tipos de producto y los campos de la lista se configuran en Ajustes del espacio.

## Un chat del equipo que entiende el trabajo

Un chat es la parte más cara de mantener. Vale la pena si sabe qué es un proyecto, una tarea y un entregable, porque así cada conversación deja algo en el plan y no solo mensajes. ArtTracker ya tiene la mitad: en las notas en vivo, @ nombra personas, \# enlaza proyectos y tareas, \$ pone fechas y / abre acciones. El chat usaría las mismas teclas, así que no hay nada nuevo que aprender.

### Canal del equipo

Uno solo, con todos. Para avisos, acuerdos de la semana y lo que hoy va al grupo de WhatsApp.

### Un canal por proyecto

Se crea solo cuando creas el proyecto. Avisa a quienes tienen algo asignado ahí y el resto del equipo puede leerlo, igual que el trabajo.

### Mensajes directos

Uno a uno o en grupos pequeños, entre cualquiera del equipo, tú incluido. Sugiero que sean privados: solo los leen quienes están en la conversación.

## Lo que se puede hacer mientras escribes

Cada acción deja algo real: un enlace que abre el proyecto, un pendiente con dueño y fecha, o un avance que queda en el proyecto y en la bitácora. Lo que se responde en el chat no se queda atrapado en el chat.

*Boceto: canal del equipo con un pendiente y un pedido de estado (dibujo en la página original).*

- **\# Enlazar un proyecto o entregable**Escribes \#DCI y lo eliges de la lista. Queda como una pastilla que abre el proyecto y deja volver al chat, como los enlaces que ArtTracker ya tiene entre secciones.
- **@ Avisar a alguien**Le llega a su bandeja de novedades, aunque no esté mirando ese canal.
- **/tarea Dejar un pendiente**Con @persona y \$fecha crea un pendiente asignado. Se ve como tarjeta en el chat, con su estado al día, y se marca hecho desde ahí. Si lo creas tú, entra al plan. Si lo crea alguien del equipo, llega a tu bandeja para que lo ubiques en el cronograma, porque el cronograma lo manejas tú.
- **Volver pendiente un mensaje**Como en ClickUp: sobre cualquier mensaje, "Volver pendiente". La tarjeta queda unida al mensaje que la originó.
- **/estado Preguntar cómo va**Pregunta a quien tiene a cargo el proyecto. Responde con un botón (las mismas opciones del reporte diario) y una nota opcional. La respuesta actualiza el proyecto y queda en la bitácora con su nombre y hora.

### De ClickUp Chat y Slack tomamos

- **Canales y directos**La forma que todos ya conocen.
- **Tarea desde el mensaje, con tarjeta visible**Es lo mejor de ClickUp Chat: el pendiente no se pierde entre mensajes.
- **Canal por proyecto**Cada estudio con su propia conversación, sin mezclarse.
- **Menciones y no leídos**Saber qué te nombró y qué te falta ver.
- **Archivos en la conversación**Pegas un enlace de Drive y se ve como una tarjeta que dice de qué proyecto y carpeta es, y abre Drive. Llega con el chat, en la versión 2.

### Y dejamos fuera

- **Llamadas y videollamadas**Para eso ya tienen Meet o Zoom.
- **Asistentes de IA, integraciones y bots**Suman piezas que alguien tiene que mantener.
- **Subir archivos directo al chat**Todo va como enlace de Drive. Así ninguna base con datos de personas queda en tu cuenta de Cloudflare y no hay almacenamiento que mantener.
- **Hilos de respuesta desde el inicio**Primero ver si hacen falta. Pueden llegar en la versión 3.

## Cómo encaja con los datos y qué cuesta mantenerlo

El chat no es una isla. Un mensaje puede crear un pendiente, enlazar un proyecto o un entregable y registrar un avance, siempre por las mismas operaciones con nombre que ya usa ArtTracker. Así queda una sola verdad: lo que se dijo en el chat y lo que dice el plan no se contradicen.

### Aparte de tus datos

El chat corre en su propio espacio de Cloudflare, separado del que guarda proyectos y cronograma. Si el chat falla, el plan sigue funcionando.

### En tiempo real, sin gasto

Usa conexiones que "duermen" cuando nadie escribe y en ese tiempo no consumen. Cloudflare cuenta cada 20 mensajes recibidos como una sola solicitud, y el plan gratuito da 100 000 solicitudes al día. Diez personas con unos cientos de mensajes diarios quedan muy lejos.

### El costo real es tu tiempo

Lo que pide atención: reconectar cuando el celular se bloquea, avisos que lleguen sin molestar, no leídos, editar y borrar mensajes. Es la pieza más grande de la versión 2.

El riesgo más grande no es técnico: que WhatsApp siga siendo el lugar de siempre y el chat quede vacío. Ayuda un acuerdo simple con el equipo: lo que es de un proyecto va a ArtTracker y WhatsApp queda para lo urgente o lo personal.

## Pensado para cómo trabajas tú, sin quedar escrito en el código

Una app de equipo genérica no sabe que tus estudios pasan siempre por los mismos pasos, que el lunes es el estatus y el viernes el reporte de campo. ArtTracker lo sabrá por configuración: cada pieza de abajo es una plantilla, un ajuste o una integración opcional, y tu forma de trabajar es la configuración con la que arranca. Otro equipo puede usar la misma app con la suya.

### Plantillas de ciclo de estudio

Un estudio nuevo nace con los pasos de su plantilla en el cronograma, cada uno unido a su carpeta de Drive y, si la pieza vive fuera, a su enlace. La primera plantilla es la tuya: propuesta, instrumento, listado, bases, capacitación, campo, limpieza, entregables y cierre, con las carpetas 1 a 5.

### Un paso espera a otro

Un paso puede esperar a que otro esté aprobado. En tu plantilla, campo espera al instrumento: si aún no está aprobado, lo dice y pide confirmar para empezar igual. La revisión sigue la pauta de cada tipo de producto y sale con la plantilla de observaciones del equipo, lista para su carpeta.

### Estado semanal

Antes de la reunión de estatus, en el día y la hora que configures (los tuyos, lunes a las 10:00), una línea por estudio con su salud, lo que cambió en la semana y lo trabado. Se arma sola con lo que el equipo ya registra, para que llegues con el estado claro de cada proyecto sin preguntar a nadie.

### Borrador del reporte al cliente

El día que elijas (el tuyo, viernes), la app arma con el avance que registra el equipo la tabla por público (meta, efectivas y lo que falta) y un párrafo desde una plantilla de texto con tu tono. Tú lo copias a tu correo. La app nunca le escribe a un cliente.

### Cambios con su constancia

Si una fecha del cronograma oficial con el cliente se mueve, la app pide el motivo y el enlace a donde se acordó; en tu caso, el correo. El equipo ve por qué cambió.

### Qué te toca hoy, en el celular

Arriba en tu espacio: lo que espera tu revisión, lo vencido y lo que cambió desde ayer, en frases cortas que se leen entre reuniones.

### Respeta la semana de cada persona

Cada persona tiene sus días y su horario de trabajo. Ningún aviso fuera de ellos, el resumen diario llega a su hora de inicio (la tuya, las 8:00) y un plazo que cae en un día no laborable se marca al crearlo.

### Otras herramientas, como integración

ArtTracker no repite lo que hace otra herramienta. Cada estudio guarda sus enlaces y, más adelante, una integración opcional lee el avance de campo; la tuya sería Prosecnur. Pasos marcables en las tareas, aprobación final elegida por proyecto y plantilla de cierre completan el cuadro.

### Todo en Ajustes del espacio

Solo lo ve coordinación: roles, plantillas de ciclo, tipos de producto, mapa de carpetas, pautas de revisión, días y horarios, etiquetas de cliente, integraciones y el nombre de la organización. Ahí también pasan los nombres que hoy están fijos en la app, como «Equipo Pulso» o los tres practicantes de la vista de carga.

Todo esto, más seis funciones nuevas y una ola de perfeccionamiento de la app actual, está detallado tanda por tanda en el [plan de trabajo de la versión 1](https://claude.ai/artifact/TVV7S9dVZCayEbkXAdXptL). La prueba con dos personas empieza al terminar la última tanda de la versión 1, nunca antes del lunes 11 de enero, a tu vuelta de vacaciones.

## Qué construir primero y qué después

La versión 1 es pequeña a propósito: resuelve el problema que describiste (que suban, que comentes, que corrijan) y nada más. Si el equipo la usa de verdad, las siguientes valen la pena.

Versión 1: la puerta y los entregables

- Cerrar el acceso abierto de hoy.
- Entrar con Google y lista de correos autorizados.
- "Tu espacio": lo que le toca a cada uno, lo que está en tus manos y su parte del cronograma.
- Anillos de avance por proyecto y el cronograma con la línea de hoy.
- "Trabajo del equipo": los proyectos y entregables de todos, para ver y comentar.
- La lista de lo que entrega cada proyecto, definida al crearlo y unida al cronograma, con fecha comprometida para lo que va al cliente y avisos cuando no coinciden.
- Conectar la carpeta de cada proyecto en Drive y reconocer sus carpetas según el mapa que configures (el tuyo, cinco).
- Enviar una versión eligiendo el archivo de la carpeta del proyecto, con una nota. Se ve en qué carpeta está.
- Devolver con observaciones punto por punto y plazo.
- Enviar la versión corregida y marcar observaciones atendidas.
- Conversación dentro de cada entregable.
- Tu bandeja "Por revisar", que ya existe en parte.
- Pauta de revisión por tipo de producto y observaciones que dicen dónde están (pregunta, hoja o página).
- Plantillas de ciclo de estudio (la primera, tu ciclo de nueve pasos), el Estado semanal y "Qué te toca hoy".
- El equipo registra el avance de campo, y la app arma el borrador del reporte al cliente.
- Motivo y correo en cada cambio de fecha.
- Vista de archivos de cada proyecto, carpeta por carpeta.
- Para coordinación: "Ver como equipo", "Ajustes del espacio", dar por cerrado un servicio con su plantilla y cerrar las sesiones de alguien que se va.
- Copia de tus datos en tu Mac, para consultar sin internet, y aviso en la app de Mac cuando hay una versión nueva.

Versión 2: el chat y el equipo al día

- Chat del equipo: canal general, un canal por proyecto y mensajes directos, en tiempo real.
- En el chat: \# enlaza un proyecto o entregable, @ avisa a una persona y /tarea deja un pendiente asignado.
- Preguntar con /estado cómo va un proyecto y que el responsable lo actualice ahí mismo.
- Adjuntar un archivo pegando su enlace de Drive, que se ve como tarjeta en el mensaje y dice de qué proyecto y carpeta es.
- Bandeja de novedades y marca de no leído.
- Correo de resumen diario para quien tenga algo pendiente.
- El reporte diario del equipo se llena desde aquí, con el mismo inicio de sesión. Se dejan de usar los enlaces sueltos.
- Historial de versiones con lo que cambió en cada una.
- Novedades del Drive en la bandeja.
- Gráficos del equipo: el camino de cada entregable y el ritmo semanal de cada persona. Para ti, la carga del equipo en gráfico.
- Pregunta semanal por proyecto, en el día y la hora que configures, con las respuestas en el Estado semanal.
- Avance de campo leído por una integración opcional; la primera, Prosecnur.

Versión 3: fuera del alcance por ahora

- Avisos en el celular desde la app instalada.
- Hilos de respuesta y búsqueda en el chat.
- Vista de tablero por estado.
- Rol de solo lectura para quien solo necesita ver el avance.
- Anotaciones sobre PDF o imagen.
- Leer el contenido de algunos archivos de Drive, por ejemplo filas y variables de una base.
- Cuántas rondas toma cada tipo de entregable, para planificar mejor los plazos.

## Las pantallas clave

Mismo lenguaje visual de ArtTracker, según tu guía de diseño: petróleo como color de marca, superficies claras y planas, vidrio solo en la barra de abajo del teléfono y el color reservado para señalar estados. "Tu espacio" está arriba; estas son las otras dos.

*Boceto: detalle de un entregable con versiones (dibujo en la página original).*

*Boceto: bandeja por revisar del coordinador (dibujo en la página original).*

## Gráficos que den gusto mirar

La base minimalista se queda: superficies claras y el color para señalar. Lo que suma son unos pocos gráficos con carácter, hechos con la secuencia petróleo de ArtTracker, que el equipo pueda tocar. Pasar el dedo muestra la fecha y tocar abre el proyecto. Son cuatro ideas, de la más simple a la más vistosa.

### Anillos de avance Versión 1

**62 %**DCI

**85 %**Acreditación

**40 %**UNSA

El anillo de afuera es el proyecto y el de adentro, tu parte en él. Se dibujan al abrir "Tu espacio" y tocar uno abre el proyecto.

### Cronograma vivo Versión 1

**Limpieza**

**Procesamiento**

**Tablas**

**Informe**

Cada barra se llena con el avance real y una línea marca hoy. Se ve al instante qué va adelantado y qué se quedó. Al pasar el dedo aparecen las fechas y quién lo tiene.

### El camino de un entregable Versión 2

Cada versión es un punto y cada devolución, una curva con sus observaciones. El rombo es el visto bueno, igual que el hito del ícono. Se ve cuántas vueltas tomó sin leer nada.

### Tu ritmo Versión 2

*Boceto: semanas con avances (dibujo en la página original).*

Un cuadrito por semana que se oscurece cuando avanzas, entregas o cierras observaciones. Es solo de cada persona: nadie ve el ritmo de otro, así no se vuelve una competencia.

Para ti, aparte: la proyección de carga del equipo como barras apiladas por persona y semana, dentro de tus vistas de gestión. Lo que mantiene todo elegante: la misma secuencia petróleo, animaciones cortas al entrar (y ninguna si el dispositivo pide menos movimiento), cifras tabulares, y nada de tortas ni efectos 3D.

## Qué cambia en los datos

Son cambios acotados. Casi todo se suma a lo que ya existe; no hay que rehacer el modelo.

| Pieza                           | Cambio                                                                                                                                                                                                                         | Para qué                                                                                                 |
|---------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------|
| Dónde viven los datos           | El servidor es la única fuente. Tu Mac guarda una copia para consultar sin internet y un respaldo diario descargable. Una app de Mac desactualizada puede leer pero no guardar hasta que bajes la versión nueva                | Que nada se pierda, puedas ver tus datos sin conexión y una versión vieja no borre campos nuevos         |
| Persona del equipo              | Agregar su correo de Google y si tiene acceso activo                                                                                                                                                                           | Saber quién entra y cortar el acceso cuando alguien se va                                                |
| Ajustes del espacio (nuevo)     | Roles, plantillas de ciclo y de cierre, tipos de producto, mapa de carpetas, pautas de revisión, plantillas de observaciones y de reporte, días y horarios, etiquetas de cliente, integraciones y el nombre de la organización | Que la app sirva a otro equipo sin tocar el código                                                       |
| Entregable                      | Nace de la lista del proyecto, con tipo de producto y referencia a la propuesta. Si va al cliente, guarda la fecha comprometida aparte del fin de su actividad                                                                 | Que lo prometido no se mueva sin aviso y nada quede fuera del cronograma                                 |
| Carpeta del proyecto            | El enlace a la carpeta de Drive ya existe en cada proyecto. Se suma su mapa de carpetas (el tuyo, cinco) y, en cada entregable, la carpeta donde va                                                                            | Saber de qué proyecto y carpeta es cada archivo                                                          |
| Copia de las carpetas (nuevo)   | Nombres, carpetas, fechas de cambio y quién cambió cada archivo, refrescados cada pocos minutos                                                                                                                                | Mostrar las carpetas al instante sin preguntar a Google en cada clic                                     |
| Ronda de revisión               | Cada ronda guarda una versión: número, archivo de Drive con su carpeta, nota, quién, cuándo y la fecha de cambio del archivo al enviarse                                                                                       | Que v1, v2 y v3 queden separadas y se puedan abrir                                                       |
| Observaciones                   | Pasan de texto suelto a una lista de puntos con estado (abierta, atendida, confirmada) y con dónde está cada uno: pregunta, hoja o página                                                                                      | Revisar rápido qué se corrigió y qué no                                                                  |
| Conversaciones (nuevo)          | Tipo (canal del equipo, proyecto, entregable o directo), quiénes participan y a qué pertenece                                                                                                                                  | Un solo modelo para el chat, los canales por proyecto, los directos y la conversación de cada entregable |
| Mensajes (nuevo)                | Texto con piezas enlazadas (@persona, \#proyecto, \$fecha) en el mismo formato de las notas en vivo, autor, fecha y si se editó                                                                                                | Que un proyecto nombrado sea un enlace y se pueda buscar todo lo que se habló de él                      |
| Pendientes desde el chat        | El mensaje guarda el pendiente que creó y el pendiente guarda su mensaje de origen. Los del equipo entran como propuesta a tu bandeja                                                                                          | Que la tarjeta en el chat y el plan muestren lo mismo                                                    |
| Pedidos de estado               | Proyecto, a quién se pregunta y la respuesta elegida. La respuesta pasa por la operación de avisar avance                                                                                                                      | Que el avance quede en el proyecto y la bitácora, no solo en el chat                                     |
| Leídos (nuevo)                  | Por persona y conversación, hasta qué mensaje leyó                                                                                                                                                                             | La marca de no leído y la bandeja                                                                        |
| Novedades (nuevo)               | Por persona: qué pasó, sobre qué, y si ya lo vio                                                                                                                                                                               | La bandeja y el resumen por correo                                                                       |
| Vista del equipo (nueva)        | Una lectura que arma el servidor con el trabajo del equipo, sin las vistas de gestión                                                                                                                                          | Que la gestión del equipo, la carga y los cierres queden solo para ti                                    |
| Operaciones del equipo (nuevas) | En la versión 1: enviar versión, marcar observación atendida, comentar, pedir más plazo y registrar el avance de campo. Con el chat de la versión 2: escribir, crear pendiente y responder estado                              | Lo único que el equipo puede cambiar, con registro                                                       |

## Entrar con Google, sin pagar nada extra

En el código ya se descartó Cloudflare Access porque pide tarjeta. La alternativa es hacer el inicio de sesión con Google dentro de la propia app, que es gratuito y es lo que usan casi todas las apps con "Entrar con Google".

### 1. Botón

La persona toca "Entrar con Google" y elige su cuenta, sea personal o de la institución.

### 2. Google confirma

Google devuelve un comprobante firmado con su correo. Solo se piden correo y nombre, nada de su Drive ni su correo.

### 3. La app decide

Si el correo está en tu lista de equipo y tiene acceso activo, entra; si no, ve un mensaje amable y nada más.

### 4. Sesión

Se queda con una sesión firmada, como la de hoy. Quitar a alguien de la lista corta su acceso en el siguiente clic.

Hay que crear una vez un proyecto en Google Cloud para obtener el identificador de la app. Al pedir solo correo y nombre, Google no exige la revisión larga que pide para permisos más delicados. Tu enlace personal de dueño se queda como entrada de respaldo.

## Los archivos se quedan en Drive, y ArtTracker sabe dónde está cada uno

Revisé la unidad compartida: cada proyecto de 2026 tiene las mismas cinco carpetas, con pequeñas diferencias de nombre. Eso permite que ArtTracker lea la carpeta de cada proyecto y muestre en qué proyecto y en qué carpeta vive cada archivo, sin que nadie copie rutas.

| Carpeta              | Cómo se llama en los proyectos que revisé                                           |
|----------------------|-------------------------------------------------------------------------------------|
| 1\. Insumos          | Igual en DCI, Acreditación Institucional y Diseño Industrial                        |
| 2\. Instrumentos     | Igual en los tres                                                                   |
| 3\. Trabajo de campo | Igual en los tres                                                                   |
| 4\. Procesamiento    | "4. Procesamiento" en DCI; "4. Sistematización" en Acreditación y Diseño Industrial |
| 5\. Informe          | "5. Informe" en DCI y Diseño Industrial; "5. Informes" en Acreditación              |

El mapa de carpetas es un ajuste: el tuyo trae estas cinco y otro equipo define el suyo. ArtTracker reconoce cada carpeta por el número del inicio, así "Procesamiento" y "Sistematización" cuentan como la carpeta 4. Después la recuerda por su identificador de Drive, así que si alguien la renombra el mapa no se rompe. Si un proyecto viene distinto, lo confirmas una vez al conectarlo y queda guardado.

*Boceto: archivos de un proyecto leídos desde Drive (dibujo en la página original).*

*Boceto: elegir el archivo de una versión (dibujo en la página original).*

### Reconoce cualquier enlace

Si alguien pega un enlace de Drive en una versión o en el chat, aparece como "DCI, 4. Procesamiento, nombre del archivo". Si está fuera de la carpeta del proyecto, la app lo dice.

### Elegir sin copiar enlaces

Al enviar una versión, la persona ve los archivos recientes de la carpeta que corresponde a ese entregable y elige uno.

### Ninguna versión se pisa sin aviso

Drive guarda la fecha del último cambio. Si el archivo de una versión cambia después de enviado, la app lo marca.

### Lo que pasa en Drive llega a la bandeja

En la versión 2: "Kamila agregó 3 archivos a 3. Trabajo de campo", sin tener que entrar a mirar.

### Cómo se conecta con Drive

ArtTracker solo necesita leer nombres, carpetas y fechas, no el contenido de las bases. Hay tres formas de darle ese permiso. En las tres, el equipo no conecta nada: entra con Google como siempre y abre los archivos en Drive con sus propios permisos.

| Opción                                                          | Cómo funciona                                                                                                                                      | A favor                                               | Lo que hay que ver                                                                                     |
|-----------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------|--------------------------------------------------------------------------------------------------------|
| 1\. Una cuenta de servicio como lectora de la unidad compartida | Una cuenta técnica de Google que solo ve lo que se comparte con ella. Se agrega a la unidad con permiso de lector                                  | Ve solo esa unidad y no depende de tu cuenta          | La PUCP tiene que permitir miembros de fuera en la unidad compartida                                   |
| 2\. Tu cuenta, conectada una vez                                | Te conectas con permiso de ver nombres y carpetas, no contenido. Google tiene un modo personal para apps de un solo dueño que no pide verificación | Funciona aunque la unidad no acepte miembros de fuera | Ese permiso alcanza los nombres de todo tu Drive, aunque la app solo lea las carpetas de los proyectos |
| 3\. Cada persona elige su archivo con el selector de Google     | Permiso de "solo los archivos que eliges"                                                                                                          | No necesita aprobación de nadie                       | No da la ruta de carpetas ni la vista por carpeta, que es justo lo que buscas                          |

Sugiero la opción 1 y, si la PUCP no permite agregar la cuenta de servicio, la 2. Leer el contenido de los archivos (por ejemplo, contar filas o variables de una base) es posible más adelante, pero pide un permiso más fuerte, así que lo dejo para la versión 3.

### ¿Y guardar los archivos en Cloudflare?

Lo comparé con dejarlo todo en Drive. Las bases de encuestas tienen datos de personas, así que importa quién las guarda.

|                          | Enlaces a Drive                                                                                            | Guardarlos en Cloudflare                                                                           |
|--------------------------|------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|
| Cómo funciona            | La persona sube el archivo a la carpeta del proyecto en Drive y lo elige en ArtTracker                     | La persona arrastra el archivo a ArtTracker y queda guardado ahí                                   |
| Costo                    | Ninguno; usan el Drive que ya tienen                                                                       | Gratis hasta 10 GB guardados; es probable que Cloudflare pida registrar una tarjeta para activarlo |
| Quién custodia los datos | Sigue en el Drive del trabajo, con sus permisos                                                            | Tu cuenta personal de Cloudflare pasa a guardar bases con datos de encuestados                     |
| Versiones                | La versión es el archivo elegido. Si alguien lo sobrescribe, la app lo nota por la fecha de cambio y avisa | Cada versión es una copia fija; nadie la puede pisar                                               |
| Vista previa             | La da Drive, si la persona tiene permiso                                                                   | Se puede mostrar dentro de ArtTracker                                                              |
| Trabajo de construcción  | Moderado: leer las carpetas y guardar su copia                                                             | Bastante más: subida, límites de tamaño, respaldo, borrado                                         |

Sugiero que bases, cuestionarios e informes se queden en Drive. No te vuelve custodio de datos sensibles, el equipo ya trabaja así y con la lectura de carpetas se resuelve lo que faltaba: saber dónde está cada archivo y que ninguna versión se pise. La app no guarda ningún archivo, tampoco los del chat: solo el enlace.

## ¿Aguanta a largo plazo? Sí, con estos cuidados

S/ 0

### Costo esperado

Un equipo de diez personas queda muy por debajo de los límites gratuitos de Cloudflare para la app y sus datos.

1

### Persona que lo mantiene

Ese es el riesgo real. Por eso la propuesta crece sobre lo que ya existe, y el chat entra en la versión 2 sin llamadas ni bots. Los archivos van como enlace de Drive en lugar de subirse a la app, porque la subida de archivos es lo que más se rompe.

JSON

### Salida siempre abierta

Los datos se exportan completos. Si un día el equipo adopta otra herramienta, no quedan atrapados.

- Cerrar el acceso abierto antes de que entre el equipo.
- No mover conversaciones con clientes aquí; esto es interno.
- Acordar con el equipo qué va al chat de ArtTracker y qué sigue en WhatsApp.
- Probar dos semanas con dos personas, con las medidas fijadas antes: que entren solas, que envíen sus versiones por la app y que atiendan las observaciones a tiempo. Si no entran por su cuenta, la versión 2 no vale la pena todavía.
- Presentarlo al equipo con la app andando sobre un entregable real, en 30 minutos, y no con diapositivas largas.

Fuentes consultadas el 14 de diciembre de 2026, además del código de ArtTracker:

- [ClickUp: invitados y niveles de permiso](https://help.clickup.com/hc/articles/6310022323991-Guests-overview)
- [ClickUp: revisiones con estados y comentarios asignados](https://help.clickup.com/hc/en-us/articles/6328033402007-Use-ClickUp-for-design-reviews)
- [Límites de ClickUp como portal para externos](https://www.fast.io/resources/clickup-client-portal.md)
- [Asana: aprobaciones](https://help.asana.com/s/article/approvals)
- [Cloudflare R2: precios y capa gratuita](https://developers.cloudflare.com/r2/pricing)
- [ClickUp: crear o enlazar tareas desde mensajes del chat](https://help.clickup.com/hc/en-us/articles/26425806391703-Create-or-connect-tasks-from-Chat-messages)
- [Google Drive: permisos que puede pedir una app y cuáles requieren revisión](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [Google: apps sin verificar y modo personal](https://support.google.com/cloud/answer/7454865?hl=en)
- [Cloudflare Durable Objects: precios, plan gratuito y conexiones en vivo](https://developers.cloudflare.com/durable-objects/platform/pricing/)
