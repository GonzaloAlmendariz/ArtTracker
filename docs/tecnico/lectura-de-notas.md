# Lectura de notas: cómo se evalúa

La app lee lo que se escribe en Notas y propone cambios en el plan
(`app/src/lib/notas-plan/`). Son reglas, sin IA ni red. Para saber qué tan bien
lee, se compara con lo que entendería una persona del equipo.

## Qué se aplica y qué se pregunta

Lo obvio cambia el plan al guardar. Lo demás se propone, se ve en el plan como
posible y solo cuenta al confirmarlo, con Tab o con un toque
(`notas-plan/por-confirmar.js`). Se pregunta cuando:

- la frase no nombra la actividad ("Mañana se entrega"), o varias se llaman así;
- nombra más de una actividad o más de una fecha;
- se corrige, duda o habla en pasado ("no, al 22", "creo que", "iba a ser");
- mueve una fecha más de diez días hábiles, o termina algo que no empezó;
- trae palabras que no se entendieron;
- da un rango para el final ("termina entre el 25 y el 27"), o un día que no se
  trabaja: se ofrece el hábil de antes y el de después;
- termina solo una parte ("el campo de Lima Norte ya terminó", "el 80 % está listo");
- pone una condición ("salvo que el cliente pida otra cosa").

Las opciones, tres como máximo, se achican con lo que ya se sabe: lo que se entrega
ese día, de quién se habla (en la frase o antes) y las palabras usadas. Al
confirmar, el nombre de la actividad se escribe en la nota.

El verbo dice de qué paso se habla (`notas-plan/pasos-dichos.js`): "la revisé" tras
nombrar la base es su revisión, "se la envié" su envío y "los subsana para mañana"
su subsanación. Si queda un solo paso así, se aplica; si quedan dos, se pregunta
cuál. Un encargo que el plan ya tiene como paso no crea otro pendiente.

Lo que se cuenta en varias partes se lee antes que lo demás, y ya entendido no se
vuelve a leer (`notas-plan/premisas.js` y `notas-plan/encargos.js`):

- **En espera**: "no manda los cruces, por lo que no podemos empezar las tablas" deja
  las tablas en espera de los cruces, sin cambiar su fecha.
- **Varias a la vez**: "todo lo demás se atrasa un día, menos el informe" y "lo que
  sigue se adelanta 7 días" (una semana, cinco días hábiles) mueven esos días. Si hay
  más de un informe, se pregunta cuál se queda. "El campo pasa al 27, menos la
  supervisión" mueve el campo sin arrastrar la supervisión.
  "Todo se corre una semana" mueve lo que falta: lo empezado conserva su inicio, y si
  hay algo vencido se pregunta si también se corre.
- "El proyecto se atrasa una semana" o "SAT-2026 se atrasa una semana" pregunta por todo
  lo pendiente (`todo-el-proyecto.js`). Lo vencido se pregunta después, aparte.
- Un nombre con una letra cambiada, en diminutivo, con otro apellido o que tienen dos
  personas pregunta quién es (`quien-es.js`), y al confirmar queda escrito. Un nombre
  distinto que existe ("Carlos") se respeta. Sin confirmar, es alguien de fuera.
- Una frase con el nombre completo de una actividad que solo tiene otro proyecto pregunta
  si es de ese (`de-otro-proyecto.js`). Nada se mueve hasta confirmarlo.
- **Se corrige después**: "se atrasa una semana. Mejor dos" vale por lo último, y lo
  primero queda tachado (`notas-plan/matices.js`).
- **Lecciones**: "Lección: …" pregunta si funcionó bien o está por mejorar, y lo
  elegido queda escrito.
- **Encargos**: "piden una comparación, por lo que le pedí a Bruno que la haga para el
  22" es un solo pendiente, con su responsable y su día.
- **Acuerdos**: "…por lo que quedamos en el viernes" es la fecha de lo que se venía
  hablando. "Preguntó por la entrega y todo sigue igual" no cambia nada.
- **Cada una con su fecha** (`notas-plan/cada-fecha.js`): "tener la limpieza el 7 para
  entregar la base el 14" pone el 7 en una y el 14 en la otra. "Conversar con Bruno la
  posibilidad de…" es un pendiente, y cada fecha se pregunta.
- **Comentarios de una revisión** (`notas-plan/pasos-dichos.js`): "ya envié mis
  comentarios" o "ya tiene mis observaciones" es la revisión de quien escribe, nunca
  el envío. "Los subsana para mañana" es la subsanación; si el plan no la tiene, queda
  como pendiente de quien los recibió.
- **Quién revisa** (`notas-plan/quien-revisa.js`): una propuesta que va al cliente la
  revisa el equipo antes de enviarla y después el cliente, que en el plan son sus
  comentarios. "La oficina la revisó" termina el paso de ellos y nunca el del equipo;
  "la revisión de la propuesta pasa al 13" pregunta cuál de las dos. Si el equipo
  no tiene esa revisión en el plan, es la del cliente.
- **El plazo del cliente** (`notas-plan/plazo-del-cliente.js`): "yo les mando la
  propuesta el 12 y ellos tienen hasta el viernes 15 para darme sus comentarios" son
  dos pasos: el envío, de quien escribe, y los comentarios, del cliente. Ese plazo
  nunca mueve el envío ni la actividad entera; "tienen tres días para responder" se
  cuenta desde el envío. Si el plan no tiene ese paso, se espera su respuesta.
- **Lo que hay que cambiar** (`notas-plan/arreglos.js`): "le gustó, salvo los colores.
  Bruno los cambia y me los pasa el 19" es el pendiente "Cambiar los colores".
- **Volvió con un problema** (`notas-plan/tras-enviar.js`): "Rosa encontró un error en el
  primer entregable, hoy Bruno lo corrige y mañana se envía" da por enviada la entrega.
  Corregirla y volver a enviarla son dos pendientes nuevos, con responsable y día.
- **Quién lo manda** (`notas-plan/pasos-dichos.js`): si el envío al cliente lo hace otra
  persona, "Bruno manda el informe el 6" es lo que Bruno prepara, y se pregunta cuál.
- **No podrá terminar**: "Bruno no podrá terminar el programa de la segunda entrega,
  estamos a la espera" deja la entrega en espera, con qué falta y quién lo debe.
- **De eso depende**: "de ello depende el informe" deja el informe en espera de lo que
  se acaba de encargar, para el mismo día.
- **Ya no se hace**: se guarda como decisión, entera. El plan no cambia.
- **Sin cambios** (`notas-plan/sin-cambios.js`): "todo va conforme a lo planeado" queda
  anotado y no mueve nada. Una actividad que ya tocaba el día que se dice, también.
- **Un plazo que empieza y termina hoy** ("desde hoy hasta el 22 de diciembre", un 22 de
  diciembre) se pregunta: ese día o el del mes siguiente. Lo elegido corrige el texto.

- **Cierra un pendiente de otra nota** (`notas-plan/casillas.js`): "Carla ya envió la base
  corregida" propone marcar ese pendiente, y siempre se confirma. Al guardar, la casilla de
  la otra nota queda marcada (`compromiso.cumplir`).
- **No se entendió** (`notas-plan/sin-entender.js`): una frase terminada que nombra una
  actividad y no dice qué le pasa. Se dice, y se ofrecen respuestas: "Solo un comentario",
  "Terminado", una fecha. Solo en Notas, y deja de preguntar tras tres comentarios.
- **Lo que contó el equipo** (`notas-plan/frase-de-linea.js`): en el reporte del día, una
  línea tocada escribe su frase con la actividad ya dicha, y no se pregunta cuál es. Lo que
  el plan ya tiene solo se cuenta.

Lo que va entre asteriscos es contexto (`contexto-de-nota.js`): se guarda y se ve en
cursiva, y no se lee. Sin cerrar, llega hasta el final del renglón. Por qué alguien no
está ("Rosa tiene exámenes hasta el 8") tampoco es algo por hacer.

Lo gris que se ofrece con Tab solo termina el nombre, la medida o el mes que ya se
empezó, una palabra a la vez (`notas-plan/completar.js`): Tab la pone y enseña la siguiente. Qué pasó, cuántos días y cuándo lo dice quien
escribe.

En la nota, las opciones y los botones va el nombre completo de la actividad. El corto
solo sirve para reconocerla. Lo que el nombre lleva entre paréntesis ("hasta el
viernes") no se lee como fecha.

## Qué se ve mientras se escribe

Cada palabra se vuelve a leer, y a mitad de una frase lo leído cambia: "terminó el 15"
no es "terminó el 15 de enero". `notas-plan/mientras-se-escribe.js` decide qué se enseña:

- tecleando, solo lo que se leyó igual dos palabras seguidas; nada de lo que estaba a la
  vista se va mientras su frase siga escrita;
- las preguntas y los pendientes sin responsable o sin fecha esperan una pausa de medio
  segundo o el punto, y nunca salen tras una palabra que pide otra ("inicia la");
- lo gris espera un cuarto de segundo y no se ofrece por dos letras.

Tab hace una cosa a la vez: pone lo gris; si no hay, confirma la pregunta que lo tiene
marcado, y en el reporte del día escribe la línea del equipo que lleva "Tab". Tecleando solo enseña lo que viene. Sin nada que ofrecer, el primer Tab se
queda en la nota (si saliera, lo que se sigue tecleando caería en Guardar) y el segundo
seguido pasa al siguiente control. Al guardar siempre se lee la nota entera.

Con teclado en pantalla, lo gris y Guardar pasan a `BarraDeTeclado.jsx`, que se coloca con
`visualViewport`. Chrome no la muestra sola: se comprueba en un iPhone.

Una "Decisión:" que se parece a otra vigente del proyecto propone reemplazarla
(`decisionParecida`, en `decisiones.js`). No se une sin un toque. Queda en la nota nueva,
en `reemplaza`, y la anterior no se modifica.

La hora (`notas-plan/horas.js`) acompaña a la fecha de la frase. Si alguien terminó
una actividad y su envío todavía falta, lo que terminó es el paso anterior.

```bash
cd app
npm run evaluar:notas                  # todo
npm run evaluar:notas -- reserva       # solo las notas que no se usan para corregir
npm run evaluar:notas -- dev --ver     # las que se leen mal, para corregir
npm run evaluar:notas -- --notas otras.jsonl --planes otra-cartera.js
```

## Qué se mide

- **Completas y bien**: la nota se leyó entera y sin errores.
- **A medias**: faltó algo; lo que falta queda como texto y el plan no cambia.
- **Cambian algo no dicho**: al guardar, sin haber preguntado, el plan quedaría
  distinto de lo que dice la nota. Es el error que importa.
- **Proponen algo no dicho**: la primera opción de una pregunta no es la correcta.

Y por dimensión: si se da cuenta, qué actividad es, qué pasó, para cuándo, quién,
en qué otro proyecto y si inventa algo.

## Las notas de prueba

`pruebas/notas-de-evaluacion.jsonl` tiene 172 notas de dos estudios inventados, en
16 situaciones (atrasos, encargos, dudas, correcciones, nada que cambiar…) y 6 formas
de escribir (rápida, viñetas, corta, cuidada, dictada, coloquial). Las escribió
alguien que no conocía las reglas. Un conjunto mayor, de 480 notas y seis planes,
queda fuera del repositorio porque se parece a planes reales.

La mitad `dev` se mira para corregir. La `reserva` no se mira: dice cómo le irá con
una nota nueva. Si se corrige con ella, hay que escribir otra.

## Resultado del 22 dic 2026 (480 notas)

| | Antes | Reglas corregidas | Preguntando lo que no es obvio | Un modelo de lenguaje pequeño |
|---|---|---|---|---|
| Notas vistas al corregir: completas y bien | 39 % | 85 % | 86 % | |
| Notas nuevas: completas y bien | 34 % | 44 % | 50 % | 94 % |
| Notas nuevas: cambian algo no dicho | 22 % | 17 % | 1 % | 3 % |

Las 233 notas nuevas reciben 107 preguntas, en 98 notas. En 75 la opción correcta
está entre las que se muestran, y en 64 es la primera. "Completas y bien" cuenta la
primera opción como confirmada. Las señales de duda se eligieron mirando también
estas notas, así que la próxima medida necesita textos nuevos.

Tras corregir con las nueve primeras notas del dueño (23 dic), las mismas 480 dan 86 %
en las vistas al corregir y 53 % en las nuevas; ninguna cambia algo no dicho. Cinco
notas mejoran y ninguna empeora.

## Aprender de muchos textos, sin depender de un modelo

La app no usa ningún modelo de lenguaje al leer (C13 en
`docs/producto/decisiones.md`). Lo que sí se probó es que aprenda de notas ya
resueltas: un clasificador pequeño, que cabe en la app y funciona sin internet,
dice qué pasa en la nota (cambia una fecha, terminó algo, es un encargo…).

| Notas con las que aprende | Acierto en notas nuevas (F1) |
|---|---|
| 60 | 0,45 |
| 120 | 0,54 |
| 247 | 0,64 |
| 433 | 0,70 |
| Las reglas de hoy | 0,66 |
| Las reglas y 433 notas juntas | 0,76 |

Hasta 247, aprende solo de las notas `dev`; con 433 suma cuatro quintos de la
reserva y se mide en el quinto que falta.

Corregir regla por regla arregla lo visto y ayuda poco con lo nuevo; con más textos,
en cambio, el acierto sigue subiendo. Cuando las reglas y lo aprendido coinciden en
que algo cambia, aciertan 92 de cada 100 veces; las reglas solas, 82. Falta reunir más
textos y medir con notas que no se hayan mirado antes de sumarlo a la app.
