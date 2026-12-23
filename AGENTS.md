# ArtTracker

Aplicación web donde quien coordina un área de estudios y su equipo llevan el plan
de cada proyecto: cronograma, entregas y revisiones, notas, chat y calendario. La usan
a diario desde Safari, en Mac, iPad e iPhone. La versión de escritorio
(`app/electron/`) sigue, pero ya no es la principal.

El repositorio es público: nada de datos de clientes, correos, nombres del equipo ni
claves, tampoco en pruebas, capturas o descripciones de PR. Lo que cambia de un
equipo a otro va en ajustes, no en el código.

## Antes de tocar

- Interfaz: lee `docs/tecnico/guia-diseno.md`. Dice qué piezas ya existen, qué forma
  lleva cada cosa y qué falla en Safari. Las opciones de un componente de Astryx salen
  con `npx astryx component Button`, desde `app/`.
- Producto: busca el tema en `docs/producto/decisiones.md`. Lo que el dueño decida se
  anota ahí en el mismo PR, con la fecha y sus palabras.
- Datos: todo cambio pasa por una operación de `app/src/lib/operaciones/catalogo.js`.
  La interfaz, la API y el chat comparten esas reglas; un atajo las rompe en las otras.

## Cómo tiene que verse y leerse

La app se consulta de un vistazo, muchas veces en el teléfono. Estas son las correcciones
que el dueño más ha repetido; romper una cuesta una vuelta entera.

- **Palabras de todos los días.** Ni jerga ni frases que suenen a texto generado ("toda
  la cartera", "qué dejó"). La pantalla no explica lo que ya se ve. Los textos son
  cortos e impersonales, y dicen para qué sirve algo.
- **Cifra con rótulo, no una frase que cuente:** la frase hay que leerla entera. Está
  hecho en `Indicadores.jsx`.
- **Signos:** comillas rectas "así", sin punto medio como separador, iconos y no emojis.
- **Tocar muestra; editar se pide.** Un dato se lee, y para cambiarlo hay un lápiz o un
  botón "Editar". Un campo siempre abierto se cambia sin querer.
- **Una lista se edita por filas:** agregar, mover y quitar cada elemento. Nunca un
  cuadro de texto con una línea por elemento, que obliga a reescribir para mover uno.
- **Nada parece un enlace si no lo es.** Al pasar el puntero cambia el fondo; el texto
  no se subraya ni cambia de color.
- **Nada cortado, encimado ni pegado al borde,** y sin huecos grandes. Lo que va en
  pareja mide lo mismo. Vale en Mac, iPad e iPhone.
- **Cada dato se dice una vez** por pantalla. Sin ceros ni secciones vacías.
- **Un estado se dice con fondo, icono y palabra;** el color solo no se entiende. Sin
  franjas de color a un lado ni brillos blancos arriba.
- **Las personas llevan su avatar** donde hay sitio; en el calendario y el árbol, sus
  iniciales.
- **Lo que entra con animación sale con la misma.**
- **Se entiende igual de fácil** si lo usa quien coordina, quien analiza o quien
  practica. Cada uno ve primero lo suyo.

## Cómo es el trabajo que la app acompaña

- El cronograma tiene macros y micros. Lo que se entrega tiene versiones, no rondas.
- Coordinación cierra macros y micros, da el visto bueno y envía al cliente. El equipo
  entrega, avisa que terminó y resuelve los comentarios.
- Entregar de noche cuenta como a tiempo: hasta las 6:00 a. m. es de la noche anterior.
  Los correos al equipo fuera de horario salen el siguiente día hábil a las 8:00 a. m.
- El avance de campo no se registra aquí: lo lleva otra herramienta.
- Las fechas se calculan en hora de Lima; las pruebas corren en UTC para notarlo.

## Comprobar

- `herramientas/comprobar.sh`: tokens, pruebas y las dos compilaciones, en un minuto. Es
  lo mismo que corre el CI.
- `cd app && npm run ver -- /panorama/hoy`: la pantalla en Mac, iPad e iPhone, en Chrome
  y en el motor de Safari. Va en todo cambio que se vea; con `--comparar` pone al lado lo
  publicado. Chrome no muestra varias de las fallas que el dueño encuentra en su iPad.
- Una corrección que se repite por segunda vez se escribe en este archivo o en la guía de
  diseño. Si se puede medir, además entra como prueba que falla con el caso viejo.

## Code review rules (revisión de PR)

Aquí una falla importante es: perder o pisar datos; mostrarle a alguien lo que no le
toca; un correo o aviso de más; una fecha mal calculada (madrugada, feriado, zona
horaria); un estado que se pierde al volver, deshacer o recargar; algo que en Safari o
con el dedo no funciona. Cita archivo y línea, y di cómo se llega al fallo. Los detalles
de estilo, tres como máximo.
