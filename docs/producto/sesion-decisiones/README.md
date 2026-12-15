# Sesión de decisiones (etapa A)

> **Decidida el 15 dic 2026.** El dueño pidió aplicar las sugerencias salvo
> dos cambios: mejorar la paleta de los temas claro y oscuro (L15) y, en L12,
> «el martes» un martes es la semana siguiente. Ver «Decididas» en
> [`decisiones.md`](../decisiones.md).

Para contestar con calma, sin la app abierta. Son las 17 preguntas que dejaron
los loops (L1 a L17) y 6 cosas que ya funcionan así pero que nunca confirmaste
(P1 a P6). Cada una trae cómo se ve hoy, las opciones y lo que sugiero.
Calculo unos 20 minutos.

**Cómo contestar:** basta con escribir en el chat del proyecto algo como
«L1 b, L2 sí, L3 sí, L5 como sugieres…». Lo que no contestes sigue abierto y no
se construye sobre la sugerencia. Al recibir tus respuestas, cada una pasa a
«Decididas» en [`decisiones.md`](../decisiones.md) con la fecha y tus palabras.

Las capturas son de la demo (datos inventados), en un computador de 1280 px.
Se rehacen con `node app/scripts/capturas-decisiones.mjs` y el servidor de
desarrollo en marcha.

**Orden:** primero lo que verá el equipo (tandas 3, 4 y 6), después el pulido
de la app que ya usas (etapa B) y al final lo que solo hay que confirmar.

---

## 1. Lo que verá el equipo

### L1. Esc con algo escrito en un formulario corto

Hoy, en 6 de 7 formularios cortos (nuevo evento, persona, reunión…), Esc cierra
y se pierde lo escrito sin aviso. Con el equipo en la web pasará más seguido.

![Formulario «Nuevo evento» con un título escrito](capturas/L1-formulario-corto.jpg)

- **a)** Preguntar «¿Descartar lo escrito?» antes de cerrar.
- **b)** Cerrar, pero guardar el borrador: al reabrir, aparece lo que estaba.
- **c)** Dejarlo como está.

**Sugiero la b.** No interrumpe y no se pierde nada. El editor largo (notas y
reportes) ya retiene el primer Esc. Frena la tanda 6.

### L2. Selector de fecha propio

Los campos de fecha ya usan un selector propio (en la captura de L1, «mar 15
dic»), pero los de hora («09:00 AM») siguen con el del sistema, que se ve
distinto en Mac, en cada navegador y en el celular.

- **Sí:** también la hora con un selector propio, igual en todas partes.
- **No:** dejar la hora con el del sistema.

**Sugiero sí**, para que el equipo vea lo mismo en la web y en el teléfono.
Frena la tanda 6.

### L3. El estado del proyecto sigue a su etapa

En «Todos los proyectos › Por etapa», la Encuesta de satisfacción está en
Campo y su estado sigue diciendo «Iniciado». Hoy el estado solo cambia a mano.

![Proyectos por etapa: el de Campo dice «Iniciado»](capturas/L3-estado-y-etapa.jpg)

- **Sí:** al pasar a Campo (o a la etapa que corresponda), el estado cambia
  solo y aparece un aviso con «Deshacer».
- **No:** sigue pidiendo que lo cambies tú.

**Sugiero sí.** Es lo que el equipo leerá primero. Frena la tanda 3.

### L4. Qué cuenta como «actividad en curso»

Hoy solo cuenta como «en curso» lo que alguien marcó así. Una actividad abierta
cuyas fechas incluyen hoy, pero que nadie marcó, no aparece como en curso.

![Hoy › Prioridades](capturas/L4-prioridades-hoy.jpg)

- **Sí:** contar también las abiertas cuyas fechas incluyen hoy.
- **No:** solo las marcadas.

**Sugiero sí.** Es la base de «Qué te toca hoy» para cada persona del equipo.
Frena la tanda 3.

### L5 y L6. Macros y micros al importar y al convertir

Van juntas. Hoy toda fila del Excel importado entra como macro, aunque dure un
día, y no se puede convertir una micro en macro ni al revés.

![Plan del proyecto con macros y micros](capturas/L6-plan-macros-micros.jpg)

- **L5.** Una fila corta del Excel (1 o 2 días) entra como micro de la macro
  anterior que la contiene en fechas, y en la tabla del importador puedes
  cambiarlo antes de aplicar. **Sugiero sí.**
- **L6.** Convertir: de micro a macro siempre (conserva sus fechas); de macro
  a micro solo si no tiene micros y dura 2 días o menos. **Sugiero sí.**

Frenan la tanda 3, que cruza los entregables con lo importado.

### L7. Insumo que necesita un entregable

Hoy un insumo de un tercero (una base, una autorización) y el entregable que lo
necesita viven por separado.

![Entregables del proyecto](capturas/L7-entregables.jpg)

- **Sí:** el insumo se liga al entregable; si no llegó a tiempo, el entregable
  avisa, y el equipo lo ve en la ficha del entregable.
- **No:** quedan separados, como hoy.

**Sugiero sí**, porque es una causa frecuente de entregas tarde. Frena la
tanda 4.

### L15. Colores de los tipos de nota

En tema oscuro, Decisión ya tiene su color propio (violeta) y se distingue de
Observación: esa parte de la pregunta original quedó resuelta.

![Bitácora en tema oscuro](capturas/L15-bitacora-oscuro.jpg)

Lo nuevo: en **tema claro**, Observación y Reporte del día usan exactamente el
mismo verde oscuro (lo detectó la prueba de leyendas al correr la batería
completa). En la leyenda de «Entradas por tipo» no se distinguen.

![Bitácora en tema claro](capturas/L15-bitacora-claro.jpg)

- **a)** Dar a Reporte del día otro tono de la marca en tema claro (por
  ejemplo, un verde azulado más claro).
- **b)** Dejarlo igual y confiar en la etiqueta.

**Sugiero la a.** El color sale de la identidad de la marca, por eso no lo
cambié sin preguntarte. Frena la tanda 6.

---

## 2. Pulido de la app que ya usas (etapa B)

### L8. Una decisión de la bitácora ligada a lo que cambia

Hoy una decisión registrada nombra las actividades en el texto.

![Registro de decisiones](capturas/L8-decisiones.jpg)

- **Sí:** ligarla a las actividades que cambia, para verla desde cada una.
- **No:** basta con nombrarlas.

**Sugiero no por ahora.** El motivo en cada cambio de fecha (tanda 4) cubre el
caso más común. No frena nada.

### L9. La barra de modos en Panorama

En «Cómo van» (Resumen operativo) quitaste la barra de pestañas de la página
porque no se veía profesional, y el orden pasó a «Ordenar por» dentro de la
lista. Otras secciones siguen con su barra, como Alertas («Por urgencia · Por
proyecto») o Todos los proyectos («Resumen · Por etapa»).

![Cómo van: el orden dentro de la lista](capturas/L9-resumen-operativo.jpg)

![Alertas: barra de modos arriba a la derecha](capturas/L9-otra-seccion-panorama.jpg)

- **Sí:** llevar el mismo cambio a las demás secciones.
- **No:** dejar las barras donde están.

**Sugiero no**: en Alertas y Todos los proyectos los modos cambian toda la
vista, no solo el orden, y ahí la barra se entiende bien.

### L10. Rótulos de grupo al ordenar la lista de proyectos

Al preparar esta sesión encontré que ya está hecho: con «Ordenar por» etapa,
la lista de «Cómo van» muestra un rótulo por grupo («Inicio», «Planificación»,
«Campo»…) con su número.

![Cómo van ordenado por etapa, con rótulos por grupo](capturas/L10-ordenar-por-etapa.jpg)

- **Sí:** se queda así (y lo mismo por mes al ordenar por fecha final).
- **No:** quitar los rótulos.

**Sugiero sí.** Solo hace falta que lo confirmes.

### L11. Líneas sin proyecto del reporte del día

Tu reporte tiene una sección «Adicionales» para lo que no es de un proyecto.

![Reporte del día con la fila «Adicionales»](capturas/L11-reporte-del-dia.jpg)

- **a)** Esas líneas van a una nota general del área, visible en la Bitácora.
- **b)** Siempre van a un proyecto que eliges al guardar.

**Sugiero la a.** Es como ya escribes tus apuntes.

### L12. «El martes» escrito un martes

Si un martes escribes «el martes» en el reporte, hoy se lee como el martes de
la semana siguiente y la línea pide revisar la fecha.

- **a)** Es hoy.
- **b)** Es el martes siguiente (como ahora).

**Sugiero la b**, con la pregunta de revisión que ya aparece: cuando hablas de
hoy sueles escribir «hoy».

### L13. Tarjeta compacta en «Revisar lo acordado» de las reuniones

En el reporte del día, una tarjeta que no marcaste muestra solo su línea. En
las reuniones (estatus y particular) sigue mostrando todo el detalle.

![Reuniones con una reunión de estatus registrada](capturas/L13-reuniones.jpg)

- **Sí:** que las reuniones hagan lo mismo que el reporte.
- **No:** dejarlas como están.

**Sugiero sí**, por coherencia entre las dos pantallas.

### L14. Micro sugerida cuando su macro ya terminó

Cuando «Revisar lo acordado» propone una micro y su macro ya terminó:

- **a)** La propone para hoy y avisa que alarga la macro.
- **b)** La deja dentro de las fechas de la macro, aunque ya pasaron.

**Sugiero la a.** Una micro con fecha pasada se vuelve un vencido al instante.

### L16. Controles y riesgos en una línea por etapa

Esta sección es parte de un módulo que está apagado por defecto y que no
usabas. Hoy cada control muestra todos sus campos abiertos.

![Controles y riesgos](capturas/L16-controles-riesgos.jpg)

- **Sí:** cada etapa en una línea; sus campos aparecen al pulsar «Editar», y
  «Nuevo riesgo» solo al pulsar «Registrar riesgo».
- **No:** dejarlo así.

**Sugiero sí**, pero sin apuro: va cuando alguien vuelva a usar el módulo.

### L17. Nombres en el banco de reportes de prueba

**Sugiero confirmar que siguen siendo inventados.** El repositorio está en
GitHub y la regla del 15 dic pide no poner nombres propios en el código.

---

## 3. Ya funcionan así: solo confirmar

Responde «P1 a P6 sí» si estás de acuerdo con todas, o nombra la que cambias.

| | Cómo funciona hoy | Frena |
| --- | --- | --- |
| P1 | Un entregable al cliente se pasa a revisión 5 días hábiles antes (1 si es interno); se puede cambiar en cada entregable | tanda 4 |
| P2 | Cuando el equipo marca «Listo para revisión», llega a tu bandeja y pasa a «En revisión» cuando lo tomas | tanda 4 |
| P3 | Una actividad que se repite y abarca dos proyectos se registra una vez en cada uno | nada |
| P4 | Un avance de un producto es un entregable propio, ligado al final con «es avance de» | tanda 3 |
| P5 | Dentro de una macro oficial puede haber micros internas | nada |
| P6 | Un entregable al cliente es oficial por defecto; se puede cambiar | tanda 3 |

---

## Fuera de esta sesión

Las decisiones C1 a C8 (Google Drive, Entrar con Google, quiénes prueban,
pedidos de plazo, chat) están en [`decisiones.md`](../decisiones.md). C2 es un
paso tuyo que puedes hacer en vacaciones y C3 ya te la pregunté aparte.
