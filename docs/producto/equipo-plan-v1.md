# Plan de trabajo: ArtTracker para el equipo, versión 1

> Copia del 15 de diciembre de 2026 (revisión 103) del documento vivo
> https://claude.ai/artifact/TVV7S9dVZCayEbkXAdXptL, guardada para que una
> sesión de código la lea sin abrir enlaces. Es el plan propuesto, todavía
> sin construir: antes de cada tanda, leer `docs/producto/decisiones.md` y
> preguntar al dueño las decisiones abiertas que la frenan. Si el documento
> vivo cambia, se actualiza esta copia en el mismo PR que la use.

## Resumen

La versión 1 se construye en una tanda de base y siete tandas más: primero se pule lo que ya existe y se cierra el acceso abierto, después se entra con Google, luego se arma lo que el equipo ve y lo que puede hacer, y al final van Drive, las pantallas y los gráficos. Cada tanda termina con las pruebas del repositorio en verde y algo que se puede probar en la app. Nadie del equipo entra hasta la tanda 7. En paralelo corre una ola de perfeccionamiento que cierra lo pendiente de la app actual y afina lo planificado. Además, trece ajustes hacen que la app siga tu forma de trabajar como configuración y no como funciones fijas: tu ciclo de nueve pasos es la primera plantilla, y el estado semanal y el borrador del reporte al cliente toman tu día y tu hora, que otro equipo puede cambiar. Cada proyecto empieza por la lista de lo que entrega, y el cronograma se une a ella con una fecha comprometida para el cliente aparte de la fecha de trabajo. Cada tanda reúne todo lo que le toca, y al final están el orden en el calendario, cómo se presenta al equipo y cómo saber si la prueba funcionó.

El plan sale de revisar el código actual de ArtTracker (commit 8aad70f). Mucho de lo que pide la versión 1 ya existe; lo nuevo es sobre todo la entrada, la vista filtrada y una lista corta de acciones para el equipo.

## Lo que ya existe y se reutiliza

| Pieza | Dónde está | Lo que falta para el equipo |
| --- | --- | --- |
| Rondas de revisión: enviar, tomar, devolver, visto bueno | `app/src/lib/mutators.js` | Que cada persona envíe su ronda con el archivo |
| Observaciones punto por punto, cada una con estado | `devolverConComentarios` en `mutators.js` | Marcarlas atendidas (equipo) y confirmarlas (tú) |
| Operaciones con nombre, esquema, vista previa y registro | `app/src/lib/operaciones/catalogo.js` | Una lista corta de operaciones del equipo |
| Bandeja de propuestas que aceptas tú | `operaciones/propuestas.js` | Usarla para los pedidos de más plazo |
| Lecturas con lista blanca de campos | `operaciones/consultas.js` y `lib/web-snapshot.js` | Una lectura nueva: la vista del equipo |
| Enlaces personales con correo y sesión firmada | `servicios/web/src/enlaces.js` | Que la lista de correos autorizados salga de ahí |
| Enlace a la carpeta de Drive de cada proyecto | campo `driveUrl` en `app/src/lib/domain.js` | Un mapa de carpetas configurable por proyecto (el tuyo, cinco) |
| Tu bandeja de revisión | `modules/puerto/RevisionProductos.jsx` | Mostrar la versión y su carpeta |
| Entregables colgados de una macro o micro, con clase (interno o al cliente), oficial o interno, rondas y series | `domain.js, EntregablesLane.jsx y entregables-plan.js` | Una lista de lo que se entrega al crear el proyecto y, en lo que va al cliente, la fecha comprometida aparte de la fecha de trabajo |

Dos hallazgos cambian el orden del trabajo:

- Los datos se guardan como un solo archivo, entero, con control de versión (etag). Tu app puede hacerlo así, pero el equipo no: sus cambios tienen que pasar por operaciones que aplica el servidor, nunca por un guardado completo.
- El acceso abierto se enciende por defecto al publicar: en `.github/workflows/publicar.yml` (línea 48), `ACCESO_ABIERTO` vale «si» si la variable del repositorio no existe. Hay que cerrarlo antes que nada.

## Lo que conviene pulir antes: datos y servidor

Lo que hoy funciona bien para una persona se rompe con varias escribiendo a la vez. Estos nueve puntos salen de revisar el código; los marcados como base van en la tanda 0, antes que todo lo demás.

| Qué pulir | Qué pasa hoy | Mejora | Cuándo |
| --- | --- | --- | --- |
| Reabrir el contrato del producto | `nucleo-producto.md` dice «no abrir colaboración multiusuario por inercia» y pide definir autoridad, concurrencia, privacidad y conflictos | Escribir esa decisión en el documento, con lo ya acordado en la propuesta y una regla: nombres de personas, clientes y herramientas van en los datos o en los ajustes, nunca en el código | Base |
| Nombres fijos en la app actual | La vista de carga filtra a tres practicantes escritos por nombre en el código (capacity-planning.js). Una docena de textos dicen «Pulso»: «Equipo Pulso», «Realizado por Pulso», «metodología Pulso», «Indicadores de Pulso». Un campo sugiere «Ej. Prosecnur», y la demo usa los nombres reales del equipo | La carga lee las personas del equipo con su rol, no una lista escrita a mano. El nombre de la organización y el de su metodología son un ajuste, con Pulso por defecto. La demo pasa a nombres ficticios. Los datos ya guardados no cambian | Tanda 3 |
| Guardados que chocan | Tu app guarda el archivo entero 400 ms después de cada cambio. Si otro guardó antes, el cambio se descarta y todo guardado siguiente falla hasta recargar (`store.jsx`) | Que cada cambio, también los tuyos, viaje como operación pequeña al servidor, que ya sabe releer y reintentar (`operaciones/servicio.js`) | Base |
| Persona y correo | Las personas del equipo no tienen correo. Los enlaces tienen correo pero no saben a qué persona pertenecen. El reporte diario usa una tercera identidad | Correo en cada persona, enlace unido a su persona y una sola forma de saber quién llama | Base |
| Quién hizo cada cambio | El historial firma con «Mi perfil», que es un ajuste compartido. Lo que haga alguien del equipo quedaría a tu nombre | Que el autor salga de la sesión, nunca de los ajustes | Base |
| Registro de actividad | Solo se registran los cambios hechos por la API y nada los lee. La bitácora guarda el día, no la hora | Un solo registro de eventos escrito por el servidor: quién, qué, sobre qué y cuándo. De ahí salen el historial de cada entregable, la bandeja y más tarde el chat | Base |
| Campos que se pierden | Al guardar, un entregable se rearma solo con los campos que esa versión de la app conoce. Una app desactualizada borraría campos nuevos, como una observación atendida o la carpeta | Conservar los campos desconocidos y que el servidor rechace guardados de versiones viejas con un «actualiza la app» | Base |
| Fechas en el servidor | El plazo de corrección por defecto se calcula con la fecha en hora universal: después de las 7 p. m. de Lima cae un día después | Calcular los días con la hora de Lima, como ya hace el resto de la app | Tanda 4 |
| Permisos de dos niveles | Un enlace con edición ve todo el archivo, incluidos los secretos. La lectura de consulta oculta justo las observaciones que el equipo tiene que atender | El rol equipo con su lista de operaciones y su propia lectura | Tandas 2 y 3 |

Decidido: el servidor es la única fuente de los datos. La app de escritorio deja de guardar en un archivo de tu Mac y lee y escribe en el servidor, igual que la web. Los datos se siguen pudiendo tener en tu Mac, de dos formas que recomiendo juntas. Primero, la app de escritorio guarda una copia que se actualiza con cada cambio del servidor: sin internet la abres y consultas todo, pero no editas hasta reconectar, para que no haya dos versiones que choquen. Segundo, un botón «Descargar respaldo» y un respaldo automático diario en una carpeta de tu Mac, con el archivo completo. Las dos entran en la tanda 0.

## Lo que conviene pulir antes: interfaz y diseño

La base visual está sana: los colores salen de un solo archivo de marca, el modo oscuro está cubierto y casi no hay colores escritos a mano. Lo que falta es que la app sepa para quién habla y tenga las piezas que el equipo va a usar.

| Qué pulir | Qué pasa hoy | Mejora | Cuándo |
| --- | --- | --- | --- |
| Manejo de errores | Si una sección falla al cargar, la app queda en blanco | Un aviso tranquilo con «Volver a intentar» en cada sección | Base |
| Vocabulario por público | «Venció» y el rojo son regla en tus vistas, y cada pantalla escribe sus propias palabras. El lenguaje del equipo solo existe en el formulario del reporte diario | Un módulo pequeño de palabras y tonos según quién mira, y `qa:jerga` con un modo para el equipo | Tanda 6, antes de las pantallas |
| Lo que ve quien no edita | Hoy ve tus pantallas con controles que no guardan nada | Mostrar las secciones según el público, con el mismo mecanismo que ya oculta módulos apagados | Tanda 6 |
| Piezas compartidas | Faltan avatar con tamaños, hilo de conversación, tarjeta de archivo y fila de bandeja. Ya existen el recorrido de rondas, el editor de observaciones, tu bandeja de revisión y el menú de `@ / $ #` | Hacer las piezas que faltan una sola vez, mostrarlas en el Kit visual y recién después las pantallas | Tanda 6 |
| Consistencia | Hay unos 40 anchos de pantalla distintos en los estilos y 411 botones hechos a mano frente a 159 del kit. Las pruebas visuales no corren en CI | Fijar 3 o 4 cortes de pantalla y sumar `check:visual-kit` y los `qa:*` de las rutas nuevas a CI | Base, poco a poco |
| Gráficos fuera del catálogo | Tres anillos hechos con CSS y una minilínea suelta, fuera de `graficos.jsx` | Pasarlos a `graficos.jsx` antes de sumar los gráficos nuevos | Tanda 7 |
| Archivos muy grandes | `Proyectos.jsx` tiene 2843 líneas y el cronograma más de 2200 | El detalle del entregable va en su propio archivo, no dentro de Proyectos | Tanda 6 |
| Segunda copia del diseño | El formulario del reporte diario copia los colores a mano | Que tome los colores del archivo de marca, o que el reporte pase a la app en la versión 2 | Versión 2 |

La auditoría de deuda del repositorio nunca se corrió (`deuda-baseline.md` tiene la plantilla, pero ningún valor). Correrla una vez da una línea base para medir si cada tanda deja la app mejor o peor; va en la etapa A de la ola de perfeccionamiento.

### Lo que hacen Linear y ClickUp

- **Linear:** la bandeja se llena sola con lo que te importa. Sigues un pendiente al crearlo, cuando te lo asignan o cuando te mencionan, y cada aviso se puede posponer o marcar leído. Tiene además una pestaña de prioridad. ([Linear, bandeja](https://linear.app/docs/inbox))
- **ClickUp:** cada tarea tiene comentarios y un panel de actividad con su historia completa. Los comentarios asignados aparecen como pendientes debajo de la descripción, y un punto marca lo no leído. ([ClickUp, actividad y comentarios](https://help.clickup.com/hc/en-us/articles/29723182607127-Task-activity-and-comments))
- **La lección para ArtTracker:** las dos apps sacan el historial, la bandeja y los no leídos de un solo registro de eventos. Por eso ese registro va en la tanda 0, y no al final.

## Funciones nuevas que valen la pena

Son seis, elegidas por cómo trabaja hoy el equipo: revisa instrumentos de encuesta, guarda cada estudio en carpetas fijas de Drive y pacta los cambios de cronograma por correo. Cuatro entran en la versión 1 sin agrandarla mucho; dos esperan a la versión 2.

| Función | Qué resuelve | Costo | Cuándo |
| --- | --- | --- | --- |
| Pauta de revisión por tipo de producto | Instrumento, base de datos e informe llevan su lista de puntos. Para un instrumento: lógica, coherencia, restricciones, ortografía y opciones de respuesta. Cada equipo edita sus pautas; estas son las de partida. Quien envía la recorre antes, y tus observaciones se agrupan por punto | Bajo: una lista por tipo y una marca por punto | Tandas 4 y 6 |
| Observación con ubicación | Cada observación dice dónde está: la pregunta (P12 o su nombre en el XLSForm), la hoja y fila, o la página. Es lo útil de las notas sobre el archivo de ClickUp, sin sacar el archivo de Drive | Bajo: un campo más en la observación | Tanda 4 |
| El equipo registra el avance de campo | El avance de campo ya existe, pero solo lo anotas tú. Quien supervisa campo registra las efectivas del día y tú ves el ritmo sin pedirlo | Bajo: una operación más del equipo | Tanda 4 |
| Motivo en cada cambio de fecha | Al mover una fecha, la app pide el motivo y, si hay, el enlace al correo donde se acordó. El equipo ve «Pasó del 10 al 17 de diciembre: pedido del cliente» | Bajo, porque usa el registro de eventos de la tanda 0 | Tanda 4 |
| Pregunta semanal por proyecto | Una vez por semana, el día y la hora que configures (para ti, el jueves en la tarde), la app pregunta a cada persona cómo va su parte, con tres respuestas (bien, con dudas, trabada) y una línea. Las respuestas llegan juntas al Estado semanal, listas para la reunión de estatus | Medio: aviso programado, formulario y vista de respuestas | Versión 2, lo primero |
| Avance de campo leído de otra herramienta | Una integración opcional por estudio lee las efectivas por día y por cuota de la app de campo o la plataforma de encuestas. Para ti, la primera es Prosecnur, que ya lee Kobo, como en tu monitoreo en R. Sin integración, el avance se registra a mano | Medio por cada fuente; la primera depende de cómo Prosecnur comparta sus datos | Versión 2 |

Dejé fuera el registro de horas, los tableros que cada uno arma a su gusto, las automatizaciones generales y el gráfico de colina de Basecamp. Suman pantallas que un equipo pequeño no necesita para entregar a tiempo.

Fuentes: [Basecamp, preguntas automáticas](https://signalvnoise.com/svn3/new-in-basecamp-3-flexible-automatic-check-ins/), [ClickUp, notas sobre archivos](https://help.clickup.com/hc/en-us/articles/6325985679383-Proofing-Image-video-and-PDF-Annotation) y [Linear, actualizaciones de proyecto](https://linear.app/docs/project-updates).

## Ola de perfeccionamiento

Corre junto a las tandas y tiene tres etapas: cerrar lo que ya está abierto, pulir la app que ya usas y afinar lo planificado. La primera conviene hacerla antes de la tanda 0, porque despeja decisiones y deja una línea base para medir.

### Etapa A. Cerrar lo que ya está abierto (antes de la tanda 0)

- **Tus decisiones pendientes, en una sola sesión:** los loops dejaron 17 preguntas sin respuesta, y hay 6 cosas que ya funcionan con la propuesta pero que nunca confirmaste. Están todas en docs/producto/decisiones.md, en el repositorio. Propongo verlas juntas, con capturas, en unos 20 minutos. Las que más cambian el uso diario:
  - Si Esc con cambios sin guardar debe preguntar antes de descartar. Hoy descarta en 6 de 7 formularios cortos.
  - Si las fechas usan un selector propio en vez del calendario de macOS.
  - Si el estado de un proyecto sigue a su etapa sin pedir confirmación.
  - Si una fila del Excel importado puede entrar como micro, y si una micro se puede convertir en macro.
  - Si «el martes», escrito un martes, es hoy.
  - Si la barra de modos cambia en las demás secciones de Panorama, y si las líneas sin proyecto del reporte van a una nota general del área.
- **Pendientes técnicos ya anotados:** la batería completa que quedó sin correr (U72), los avisos de choques que hay que confirmar en tu Mac, 7 botones apagados sin motivo en el Resumen operativo, «Kickoff» y dos nombres de factores poco llanos, y una prueba que falla en la nube porque depende de un Excel no versionado.
- **Línea base:** correr una vez la auditoría de deuda y medir el tamaño de la app y el tiempo de cada vista, para saber después si cada tanda mejora o empeora.

Tamaño: chica. Casi todo es decidir y anotar.

### Etapa B. Pulir la app que ya usas (en paralelo a las tandas 0 a 3)

- **Errores y datos:** el aviso de error por sección y los guardados por operaciones, que ya están en la tanda 0.
- **Consistencia:** pasar de unos 40 anchos de pantalla a 3 o 4, llevar los 411 botones hechos a mano al botón del kit de a pocos, cada vez que se toca una pantalla, y correr `check:visual-kit` y los `qa:*` principales en cada PR.
- **Archivos grandes:** Proyectos (2843 líneas), el cronograma (2248) y el calendario (casi 2000) se parten por sección. Cada cambio toca menos y se revisa mejor.
- **Carga por partes:** las secciones principales ya se cargan recién cuando las abres. Falta medir cuánto pesa la primera carga en un celular, porque el equipo entrará desde el navegador y a veces desde el teléfono, y que cada persona baje solo su vista y no el archivo completo, que es lo que resuelve la tanda 3.

Tamaño: mediana, repartida. Ninguna pieza frena a las demás.

### Etapa C. Afinar lo planificado

Revisé cada tanda y cada función con una pregunta: qué haría que falle con el equipo real.

| Lo planificado | Cómo afinarlo | Por qué | Dónde entra |
| --- | --- | --- | --- |
| Copia en tu Mac sin internet | Que diga a qué hora se tomó («Sin conexión, datos de las 3:40 p. m.») y que los respaldos diarios se borren solos a los 30 días | Sin la hora no sabes si lo que ves está al día; sin límite, la carpeta crece sin fin | Tanda 0 |
| App de escritorio al día | Sin firma de Apple, que descartaste, la app no se puede actualizar sola. Al abrir compara su versión con la del servidor y, si hay una nueva, muestra «Hay una versión nueva» con el enlace para descargarla a mano. Una versión vieja puede leer pero no guardar, y la web siempre está al día | Una versión vieja puede borrar campos nuevos. Sin firma, macOS pide confirmar la primera vez que abres cada versión nueva | Tanda 0 |
| Probar sin datos reales | Un segundo servidor con los datos de la demo para probar cada tanda | Nada se prueba sobre los datos reales, como ya pide la regla del repositorio | Tanda 1 |
| Entrar con Google | Una lista de sesiones abiertas por persona y un botón para cerrarlas todas | Si alguien pierde el celular o deja el equipo, cortas su acceso al momento | Tanda 2 |
| Vista del equipo | Un botón «Ver como equipo» solo para coordinación | Revisas lo que ven antes de invitarlos y cuando algo te parece raro | Tanda 3 |
| Enviar versión | Poder retirar un envío mientras no lo hayas tomado | Un archivo equivocado se corrige sin pedirte nada | Tanda 4 |
| Drive | Reconocer las carpetas por su identificador y no por su nombre, marcar archivos fuera de las carpetas del mapa y un botón «Actualizar ahora» | Si alguien renombra «4. Sistematización», el mapa no se rompe | Tanda 5 |
| Pantallas del equipo | Una primera entrada guiada de tres pasos: tu espacio, cómo enviar una versión y dónde ver las observaciones | La prueba depende de que entren solos desde el primer día | Tanda 6 |
| Prueba con dos personas | Medirla con el registro de eventos: cuántas versiones llegan por la app y no por correo, cuánto tardan tus revisiones y cuántas veces entran por semana | Decides con datos si sumar al resto o ajustar antes | Tanda 7 |
| Avisos al equipo | Avisos dentro de la app, como pediste para ti, más un correo de resumen diario que cada persona puede apagar | Sin algo fuera de la app, una devolución puede pasar días sin verse | Versión 2 |
| Chat | Hacerlo con las mismas piezas que los comentarios y el registro de eventos, y empezarlo solo si la pregunta semanal y los comentarios no alcanzan | Evita una segunda conversación que compita con la de cada entregable | Versión 2 |
| Avance de campo | Leerlo con una integración opcional por estudio (en tu caso, Prosecnur). Si una fuente pide clave, que sea de solo lectura, guardada en el servidor y nunca en el archivo de datos | El archivo de datos lo leen más personas que el servidor | Versión 2 |

## Hecho a tu medida

Revisé el plan contra tu doc sobre cómo trabajas y tus notas, con una pregunta: qué haría que la app se sienta tuya. Salen trece ajustes, y ninguno lleva un nombre propio ni una costumbre escrita como función fija. Cada uno es un rol, una plantilla, un ajuste o una integración opcional, y tu forma de trabajar es la configuración con la que arranca la app. Así otro equipo puede usarla con la suya. Casi todos son baratos porque usan piezas que ya existen o que el plan ya construye.

**Regla para todo el plan.** Los nombres de personas, clientes y herramientas van en los datos o en los ajustes, nunca en el código ni en los textos de la app. Los roles son dos, coordinación y equipo, y quien da la aprobación final se elige en cada proyecto. Lo que hoy depende de un día, una hora o un formato tuyo es un ajuste que trae tu valor por defecto. Drive, la app de campo y la plataforma de encuestas son integraciones opcionales: sin ellas la app funciona y el dato se anota a mano. Todo se configura en «Ajustes del espacio», que solo ve coordinación y nace en la tanda 3.

| Cómo trabajas | Qué cambia en la app | Dónde entra |
| --- | --- | --- |
| Cada estudio pasa por los mismos nueve pasos, de la propuesta al cierre, y cada paso deja su pieza en un lugar fijo | Plantillas de ciclo de estudio: cada paso es una macro con su carpeta de Drive y, si vive fuera, su enlace. La primera es la tuya, con los nueve pasos, las carpetas 1 a 5 y enlaces a Kobo, Sheets o Prosecnur; otro equipo arma la suya. Un estudio nuevo nace con su cronograma armado. Usa las plantillas de cronograma que ya existen | Tanda 5 |
| Un instrumento se aprueba antes de elegir aulas o reclutar | Un paso de la plantilla puede esperar a que otro esté aprobado. En la tuya, campo espera al instrumento: avisa «Falta aprobar el instrumento» y pide confirmar para empezar igual. Queda anotado quién confirmó | Tanda 4 |
| El equipo prueba cada instrumento, una persona arma el formato de observaciones y todo va a la carpeta Instrumento | La ronda de revisión exporta las observaciones agrupadas por punto con una plantilla de exportación que el equipo define una vez: columnas, orden y encabezado. La primera copia el formato que ya usan, y sale lista para guardar en Instrumento y pasar al cliente como sugerencias formales | Tanda 6 |
| Los lunes a las 10:00 es la reunión de estatus cuantitativa, y coordinación espera el estado claro de cada proyecto | Una vista «Estado semanal»: una línea por estudio con su salud, lo que cambió en la semana y lo trabado. Se arma sola con lo que el equipo ya registra, para el día y la hora de la reunión, que se configuran (los tuyos, lunes a las 10:00). La pregunta semanal de la versión 2 sale con margen antes, en tu caso el jueves en la tarde, sin escribir a nadie en días no laborables | Tanda 6, y la pregunta en la versión 2 |
| El viernes mandas el reporte de campo a cada cliente con estudio abierto, con el cumplimiento del mínimo por público | Un borrador del reporte de avance al cliente, el día que configures (el tuyo, viernes): tabla por público con meta, efectivas y lo que falta, y un párrafo que sale de una plantilla de texto que guardas una vez, con tu tono y tu cierre. Tú lo copias a tu correo. La app nunca envía | Tanda 7 |
| Los cambios de cronograma siempre se acuerdan por correo | Si el cambio toca el cronograma oficial con el cliente, la app pide el enlace al correo. Si es interno, basta el motivo | Tanda 4, con el motivo de cambio de fecha |
| Algunas personas del equipo trabajan mejor con instrucciones paso a paso por escrito | Una tarea puede llevar pasos marcables, y tú guardas pasos tipo, como «armar base de barrido», para reusarlos | Tanda 4 |
| En algunos proyectos, alguien de coordinación da la aprobación final | Un entregable puede llevar «aprobación final» y decir quién la da: una persona del equipo o alguien sin cuenta, cuya fecha anotas tú. Cada proyecto elige si la lleva y quién aprueba | Tanda 4 |
| Cierras cada proyecto con tu plantilla de cierre | «Dar por cerrado un servicio», que solo ve coordinación, abre una plantilla de cierre que se configura. La tuya: reunión de cierre, lecciones aprendidas (ya existen), versión final de cada entregable y cierre administrativo | Tanda 3 |
| Llevas unos ocho estudios a la vez, de la propia institución y de clientes externos | La vista del equipo y el Estado semanal caben en una pantalla con ocho a diez estudios, con una etiqueta de tipo de cliente que defines tú (la tuya: interno o externo) y filtro por cliente | Tandas 3 y 6 |
| Lees entre reuniones desde el celular, a veces por voz, y preguntas «¿cómo vamos?» | Arriba en tu espacio, «Qué te toca hoy»: lo que espera tu revisión, lo vencido y lo que cambió desde ayer, en frases cortas. Pensado primero para el celular | Tanda 6 |
| No trabajas sábado ni domingo y empiezas a las 8 | Cada persona tiene sus días y su horario de trabajo. Los avisos callan fuera de ellos, el resumen diario sale a la hora en que empieza cada uno (la tuya, las 8:00) y un plazo que cae en un día no laborable se marca al crearlo | Tanda 6 la marca, y los avisos en la versión 2 |
| Prosecnur, una app aparte, va absorbiendo el instrumento, las bases, el campo y los envíos | ArtTracker no repite lo que hace otra herramienta: cada estudio guarda sus enlaces, y en la versión 2 una integración opcional lee el avance de campo. Tu primera integración es Prosecnur, que ya lee Kobo, para no pedir la clave de Kobo de cada estudio | Versión 2, si lo decides |

## Los entregables, definidos desde el inicio

Hoy un entregable solo nace dentro del cronograma: se crea en el Plan de trabajo colgado de una macro o de una micro, y su fecha es el fin de esa actividad. Al crear un proyecto, la app pide sus fases y nunca la lista de lo que se prometió. Si el cronograma no trae un entregable, ese entregable no existe y nada avisa que falta. La propuesta da vuelta el orden: la lista de lo que se entrega es la primera pieza del proyecto, y el cronograma se arma para cumplirla.

**Regla.** La lista dice qué se entrega y el cronograma dice cómo se llega. Cada entregable al cliente tiene una actividad que lo produce, y cada actividad que termina en una entrega tiene su entregable. Nada de esto lleva nombres de clientes ni de personas: tipos de producto y campos van en Ajustes del espacio.

| Qué cambia | Cómo funciona | Dónde entra |
| --- | --- | --- |
| La lista «Lo que entregamos» | Al crear o aprobar un proyecto, coordinación anota lo que se entrega: nombre, para quién (cliente o interno), fecha comprometida o «por definir», tipo de producto y la referencia a la propuesta o los términos de referencia, por ejemplo «Producto 2». Se puede pegar la lista de la propuesta, una línea por entregable. Antes de la aprobación puede quedar por definir; después, la ficha muestra «Falta definir lo que entregamos» hasta completarla | Tanda 3 |
| La plantilla trae sus entregables | Cada paso de la plantilla de ciclo puede traer entregables por defecto. En la tuya: instrumento aprobado, base final e informe. Al crear el estudio aparecen marcados y quitas los que no van. Las plantillas de cronograma de hoy ya traen tres | Tanda 5 |
| Cada entregable, unido a su actividad | Un entregable de la lista sin actividad aparece como «Sin actividad que lo produzca», con dos botones: crear la macro o micro que lo produce, que termina en su fecha, o unirlo a una que ya existe. Se mantiene la regla actual: cuelga de una macro sin micros o de una micro | Tanda 3 |
| Fecha comprometida y fecha de trabajo | Un entregable al cliente guarda dos fechas: la comprometida con el cliente, que es oficial, y el fin de la actividad que lo produce, que es interna. Hoy son una sola: mover la actividad mueve la fecha prometida, y aunque la app ya pide el motivo, después no queda a la vista qué se había comprometido. Con las dos, pasarse de lo comprometido avisa «Pasa la fecha comprometida», y cambiar lo comprometido pide el motivo y el enlace a donde se acordó. Lo interno sigue con una sola fecha. Decidido el 15 de diciembre | Tanda 4, con el motivo de cambio de fecha |
| Al importar el cronograma del cliente | El importador ya reconoce las filas que parecen una entrega. Ahora las cruza con la lista y pregunta: «Esta fila parece el informe final: ¿unir?». Si una fila no está en la lista, ofrece sumarla; si un entregable de la lista no aparece en el archivo, lo dice | Tanda 4 |
| Revisión de la lista | Arriba de la lista, un resumen que se lee de un vistazo: cuántos entregables al cliente hay, cuáles no tienen actividad, fecha o responsable, cuáles caen fuera de su fase o después del fin del proyecto, y qué actividad termina en entrega sin entregable | Tanda 4 |
| Cambios en la lista | Sumar o quitar un entregable al cliente después de la aprobación cambia lo acordado, así que pide motivo y enlace, igual que una fecha oficial. Lo interno se suma y se quita libre. Quitar no borra: queda como «ya no aplica» con su motivo, como hoy | Tanda 4 |
| Entregas que se repiten | Un reporte semanal se anota una sola vez en la lista, con su día y su periodo, y crea su serie en el cronograma, que ya se muestra en una sola fila | Tanda 3 |
| La lista como índice del proyecto | Una vista por proyecto con cada entregable, su fecha, estado, versión vigente, ronda, carpeta y conformidad del cliente. El equipo la ve completa, porque es trabajo y no gestión. «Dar por cerrado un servicio» parte de ella: cada entregable entregado o marcado como «ya no aplica» | Tanda 6 la vista; el cierre en la tanda 3 |

Así el cronograma y los entregables dejan de ser dos cosas que hay que cuadrar a mano: la lista dice qué y para cuándo, el cronograma dice quién y cómo, y la app avisa cuando no coinciden.

## Decisiones antes de empezar

Ninguna frena las tandas 1 a 4. La de Drive tiene que estar lista antes de la tanda 5. La lista completa, con estas y las que dejaron los loops, está en el repositorio en docs/producto/decisiones.md: cada una dice qué tanda frena, y la sesión de código te pregunta las abiertas antes de empezar esa tanda.

- [ ] Cómo se conecta Drive. Sugiero la opción 1, una cuenta de servicio como lectora de la unidad compartida. Antes hay que preguntar a TI de la PUCP si la unidad acepta miembros de fuera. Si no, va la opción 2: tu cuenta, con permiso de ver solo nombres y carpetas.
- [ ] Crear un proyecto en Google Cloud para «Entrar con Google». Lo haces tú una vez y te da el identificador de la app. Al pedir solo correo y nombre, Google no exige verificación.
- [ ] Quiénes prueban primero. Sugiero dos personas del equipo durante dos semanas, antes de invitar a todos.
- [ ] Si los pedidos de más plazo llegan a tu bandeja de propuestas (sugiero que sí) o solo como comentario.
- [x] Decidido el 16 de diciembre: el avance de campo no se lee de otra herramienta. ArtTracker y Prosecnur funcionan por separado (Prosecnur es un archivo local) y el avance se sigue anotando a mano.
- [x] Decidido el 15 de diciembre: los entregables al cliente llevan dos fechas, la comprometida con el cliente y la de trabajo. Lo interno sigue con una sola.

Ya decidido: el servidor es la única fuente de los datos, también para la app de escritorio, y tu Mac guarda una copia para consultar sin internet y respaldos descargables. También decidido: la app de Mac no se firma con Apple, así que no se actualiza sola; avisa cuando hay una versión nueva y la descargas a mano. Las dos cosas entran en la tanda 0.

## Orden en el calendario

Sin plazos inventados: solo qué va antes de qué, con tus fechas reales.

1. **Hasta el 17 de diciembre.** Nada de ArtTracker: tienes las sesiones 4 y 5 de Prosecnur. Si quieres adelantar algo, preguntar a TI de la PUCP si la unidad compartida acepta una cuenta de servicio, porque esa respuesta no depende de ti.
2. **Vacaciones, del 18 de diciembre al 10 de enero.** Si quieres dedicar parte a tus apps: la sesión de decisiones de la etapa A, crear el proyecto de Google Cloud y las tandas 0 a 2, que no necesitan al equipo.
3. **Desde el lunes 11 de enero.** Las tandas 3 a 7, con la etapa B en paralelo. La tanda 5 avanza junto a la 4 si Drive ya está decidido.
4. **Al terminar la tanda 7.** La sesión corta y la prueba de dos semanas con dos personas.
5. **Con el resultado.** Sumar al resto del equipo y decidir si arranca la versión 2.

## Las tandas, de la 0 a la 7

Van en orden: cada una se apoya en la anterior. La tanda 5 (Drive) puede avanzar en paralelo desde que termina la 3. Cada tanda es un PR propio con las pruebas de `CLAUDE.md` en verde. Además, cada una se prueba primero en el servidor de prueba, deja tu uso diario igual que antes y, si suma algo para el equipo, queda apagada con un interruptor hasta la tanda 7. Lo que traen la ola de perfeccionamiento y «Hecho a tu medida» va dentro de cada tanda, en «También entra», así cada tanda se lee completa en un solo lugar.

### 0. Pulir la base

- **Qué:** lo marcado como base en las dos tablas de arriba, en este orden: escribir la decisión en el contrato del producto, unir cada persona con su correo, firmar cada cambio con quien lo hizo, crear el registro de eventos, llevar la app de escritorio al servidor como única fuente con su copia local de lectura y sus respaldos descargables, pasar tus guardados a operaciones pequeñas, conservar campos desconocidos y poner el aviso de error por sección.
- **También entra:** la copia de tu Mac muestra la hora de su última sincronización y guarda 30 días de respaldos. Antes de pasar tus datos al servidor: un respaldo, un ensayo con una copia y los conteos de proyectos, tareas y entregables, que deben coincidir antes y después. La app de Mac, sin firma de Apple, avisa «Hay una versión nueva» al abrir y la descargas a mano; mientras no la actualices, puede leer pero no guardar.
- **Dónde:** `domain.js` y `mutators.js` (persona con correo, campos que se conservan), `enlaces.js` y `acceso.js` (quién llama), `operaciones/servicio.js` y `worker.js` (operaciones con sesión y registro), `store.jsx` y la app de escritorio en app/electron (guardado por operaciones en el servidor, sin archivo local, y el aviso de versión nueva).
- **Cómo se prueba:** una prueba con dos escritores a la vez que no pierde ningún cambio, una con una app desactualizada que no borra campos nuevos y ve el aviso de versión nueva, una de que la app de escritorio abre y guarda en el servidor, y las pruebas actuales en verde.
- **Tamaño:** grande. Es la tanda que más se nota después: todo lo del equipo se apoya en ella.

### 1. Cerrar el acceso abierto

- **Qué:** que al publicar el acceso quede cerrado salvo que se pida lo contrario. Tu enlace de dueño sigue funcionando igual.
- **También entra:** un servidor de prueba con los datos de la demo, donde se prueba cada tanda antes de tocar tus datos reales.
- **Dónde:** `.github/workflows/publicar.yml` y la prueba de humo `servicios/web/scripts/humo.mjs`.
- **Cómo se prueba:** abrir la dirección sin sesión muestra «Entrar» y la API responde que falta iniciar sesión.
- **Tamaño:** chica.

### 2. Entrar con Google

- **Qué:** botón «Entrar con Google» hecho en el propio Worker. El servidor comprueba la firma de Google, que el correo esté verificado y que esté en la lista de personas activas. Luego entrega la misma cookie de sesión de hoy, ahora con un rol: coordinación o equipo. En tu espacio, coordinación eres tú.
- **También entra:** la lista de sesiones abiertas de cada persona y un botón para cerrarlas todas. Quitar a alguien de la lista cierra también esas sesiones.
- **Dónde:** un módulo nuevo `servicios/web/src/google.js`; `acceso.js` pasa de «edita o no» a un rol; la lista de correos sale de `enlaces.js`.
- **Regla clave:** en cada petición del equipo se vuelve a mirar la lista. Quitar a alguien corta su acceso en el siguiente clic.
- **Cómo se prueba:** pruebas con llaves falsas, como las que ya existen para Access: rechaza un correo fuera de la lista, uno sin verificar, un comprobante vencido y uno de otra app.
- **Tamaño:** mediana.

### 3. La vista del equipo

- **Qué:** una lectura nueva que arma el servidor con el trabajo de todos (proyectos, cronograma, entregables con sus rondas y observaciones) y sin tus vistas de gestión: quiénes forman el equipo, la carga, el cierre de servicios, presupuesto, riesgos, oportunidades y notas privadas.
- **También entra:** «Ver como equipo», solo para coordinación, «Dar por cerrado un servicio» con su plantilla de cierre y la pantalla «Ajustes del espacio», también solo para coordinación, donde cada tanda siguiente suma sus ajustes. Además, sacar del código los nombres fijos de la app actual, como dice la tabla de arriba. La vista cabe con ocho a diez estudios en una pantalla y lleva la etiqueta de tipo de cliente. Además, la lista «Lo que entregamos» de cada proyecto, unida a su actividad en el cronograma y con sus entregas que se repiten, como dice la sección de entregables.
- **Dónde:** `operaciones/consultas.js` y una ruta nueva en `worker.js`. La lectura y el guardado completos siguen siendo solo tuyos.
- **Cómo se prueba:** una prueba que falla si cualquier campo de gestión aparece en la vista del equipo, al estilo de `secretos.test.js`.
- **Tamaño:** mediana.

### 4. Lo que el equipo puede hacer

- **Qué:** una ruta para que el equipo aplique operaciones de una lista corta, firmadas con su nombre: enviar versión, marcar una observación como atendida, comentar en un entregable, pedir más plazo y registrar el avance de campo. Cada observación lleva dónde está (pregunta, hoja o página) y el punto de la pauta de revisión al que corresponde. Cuando tú mueves una fecha, la app pide el motivo. Para ti se suma confirmar una observación.
- **También entra:** retirar un envío mientras no lo hayas tomado, el aviso «Falta aprobar el instrumento» antes de campo, el enlace al correo cuando cambia una fecha del cronograma oficial, pasos marcables en las tareas y la marca de aprobación final, con quien aprueba elegido en cada proyecto. También la fecha comprometida de los entregables al cliente, la revisión de la lista, el cruce con el cronograma importado y el motivo al cambiar lo acordado. Cuando alguien deja el equipo, lo suyo que sigue abierto pasa a tu bandeja para reasignarlo y su nombre se queda en el historial. Si la tanda se alarga, se parte en dos PR: lo que hace el equipo y lo que haces tú.
- **Reglas:** enviar versión y marcar observaciones solo en lo que la persona tiene a cargo; comentar en cualquier entregable. Nada se borra ni cambia fechas.
- **Dónde:** `catalogo.js` (operaciones nuevas sobre `marcarListoParaRevision` y las observaciones que ya existen) y `worker.js`. El servidor lee, aplica y guarda con el etag; si choca con otro guardado, vuelve a intentar.
- **Cómo se prueba:** pruebas del catálogo y de la revisión del cambio, que ya rechaza tocar otra colección o borrar algo.
- **Tamaño:** grande.

### 5. Drive y el mapa de carpetas

- **Qué:** conectar Drive según la decisión de arriba y leer solo nombres, carpetas y fechas. Reconocer las carpetas según el mapa de carpetas que se configura (el tuyo: 1 a 5, por el número del inicio) y guardar una copia que se refresca cada pocos minutos.
- **También entra:** reconocer cada carpeta por su identificador de Drive, marcar archivos fuera de las carpetas del mapa, el botón «Actualizar ahora» y las plantillas de ciclo de estudio, con cada paso unido a su carpeta y a sus entregables por defecto.
- **En los datos:** cada entregable sabe en qué carpeta va; cada versión guarda el archivo, su carpeta y la fecha de cambio al enviarse. Si el archivo cambia después, la app avisa.
- **Dónde:** un módulo nuevo `servicios/web/src/drive.js` y el campo `driveUrl` que ya existe.
- **Cómo se prueba:** pruebas con respuestas de Drive falsas, incluidos los nombres reales («4. Sistematización», «5. Informes»).
- **Tamaño:** grande.

### 6. Las pantallas del equipo

- **Qué:** «Tu espacio», «Trabajo del equipo», el detalle de un entregable con sus versiones y su conversación, el selector de archivo al enviar y la vista de archivos por carpeta. Tu bandeja «Por revisar» muestra versión y carpeta. Al enviar una versión, la persona recorre la pauta de revisión de ese tipo de producto.
- **También entra:** la primera entrada guiada de tres pasos, «Qué te toca hoy», el Estado semanal, la exportación de observaciones con la plantilla del equipo, la marca de plazos que caen en días no laborables y la vista de lo que entrega cada proyecto.
- **Reglas:** la misma navegación de hoy, sin una segunda. Hacia el equipo, lenguaje llano: sin «macro», «micro» ni «entregable», sin rojo y sin «venció». Además, la guía de diseño común: ArtTracker es sobria y plana, con vidrio solo en la barra de abajo del teléfono, sin franjas de color a un lado y sin brillos arriba.
- **Cómo se prueba:** el build y los `qa:*` de `CLAUDE.md`, en especial `qa:jerga`, `qa:franjas`, `qa:brillos`, `qa:truncados` y `qa:capas-movil`.
- **Tamaño:** grande.

### 7. Gráficos y prueba con el equipo

- **Qué:** los anillos de avance en «Tu espacio» y el cronograma que se llena con el avance real y marca hoy. Colores validados en claro y oscuro, cifras en palabras y sin animación si el equipo pide menos movimiento.
- **También entra:** el borrador del reporte de avance al cliente y las medidas de la prueba, que salen del registro de eventos.
- **Después:** invitar a las dos personas de prueba, nunca antes del lunes 11 de enero, cuando vuelves de vacaciones, con la sesión corta y las medidas de más abajo. A las dos semanas, ver si entran por su cuenta y qué señalan antes de sumar al resto.
- **Tamaño:** mediana.

## Cómo se presenta al equipo

Lo que aprendiste en la sesión 2 de Prosecnur sirve aquí: una presentación larga, paso a paso, no se entendía, y lo que funciona es ver la app andando. Para ArtTracker, entonces:

- Una sesión de 30 minutos con las dos personas de prueba, sobre un entregable real: entran con Google, ven su espacio, envían una versión y atienden una observación tuya.
- Una guía de una página para consultar después, con las cinco acciones del equipo y a quién preguntar.
- Sin diapositivas largas. La sesión se graba, como haces con Prosecnur.
- Al sumar al resto, la misma sesión, con las dudas que dejaron las dos primeras personas ya resueltas.

## Cómo saber si la prueba funcionó

Las medidas se fijan antes de empezar, para no leer el resultado a conveniencia. Salen del registro de eventos, sin preguntar a nadie.

- Entran por su cuenta, sin que se los recuerdes, al menos tres días por semana.
- Envían por la app las versiones de sus entregables, en lugar de por correo o WhatsApp.
- Atienden tus observaciones dentro del plazo que pones.
- Lo que señalan entra a una lista y se resuelve antes de invitar al resto.

Si a las dos semanas no entran por su cuenta, conviene ajustar antes de sumar más gente, y el chat de la versión 2 espera.

## Riesgos y cómo se cuidan

| Riesgo | Cómo se cuida |
| --- | --- |
| Que el equipo vea algo de tu gestión | El filtro va en el servidor y una prueba falla si aparece un campo prohibido |
| Que tú y alguien del equipo guarden a la vez | Todos los cambios, también los tuyos, van como operaciones al servidor, que relee y reintenta si hubo otro guardado |
| Que la PUCP no acepte la cuenta de servicio | Se pasa a la opción 2, tu cuenta con permiso de ver solo nombres |
| Que alguien sobrescriba el archivo de una versión | Se guarda la fecha de cambio al enviar y la app avisa si cambia |
| Que alguien que se va siga entrando | La lista de personas activas se revisa en cada petición |
| Que el equipo no lo use | Prueba con dos personas antes de invitar a todos |
| Que mantenerlo te quite demasiado tiempo | La versión 1 no trae chat; el chat espera a ver si el equipo entra. Lo que no está en una tanda va a la versión 2 |
| Quedarte sin internet o que el servidor falle | La app de escritorio abre su copia local en modo lectura, tu Mac guarda un respaldo diario y el servidor ya hace respaldos cada hora |
| Que pasar tus datos al servidor pierda algo | Respaldo antes, ensayo con una copia y conteos que deben coincidir antes y después (tanda 0) |
| Que una tanda rompa tu uso diario | Cada tanda se prueba en el servidor de prueba, con las pruebas en verde, y lo del equipo queda apagado hasta la tanda 7 |
| Que la versión 1 crezca sin fin | Lo que no está en una tanda va a la lista de la versión 2. Una idea nueva entra a la versión 1 solo si reemplaza a otra |
| Que tu app de Mac quede vieja | Sin firma de Apple no se actualiza sola: al abrir avisa si hay versión nueva, el servidor no acepta guardados de una versión vieja y la web siempre está al día (tanda 0) |

## Lo que queda para la versión 2

- El chat: canal del equipo, canal por proyecto, mensajes directos, /tarea y /estado.
- Archivos en el chat como enlace de Drive con tarjeta.
- Bandeja de novedades, novedades del Drive y correo de resumen diario.
- El reporte diario del equipo dentro de la app, con el mismo inicio de sesión.
- Historial de versiones con lo que cambió en cada una.
- Gráficos del camino de cada entregable y del ritmo semanal de cada persona y, para ti, la carga del equipo en gráfico.
- La pregunta semanal por proyecto, en el día y la hora que configures, con las respuestas en el Estado semanal.
- ~~El avance de campo leído por una integración opcional~~: descartado el 16 de diciembre; las dos apps funcionan por separado y el avance se anota a mano.
