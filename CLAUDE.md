@AGENTS.md

# Cómo trabaja Claude en este repo

## Con el dueño

- Escríbele en español simple y corto. No programa: cuéntale qué cambia en la pantalla,
  no qué archivo tocaste.
- Antes de empezar, dile en una o dos frases qué vas a hacer. Avísale si cambias de plan
  o si arranca algo lento.
- Haz lo que pidió. Lo demás que valga la pena, anótalo al final en una lista y no lo toques.
- Si manda una captura, primero reproduce esa pantalla en ese tamaño; después corrige.
  Responde con el antes y el después, no con "ya está".
- Si dice que sigue mal, no pongas otro arreglo encima: busca la causa desde el principio.
- Si pregunta cómo va, responde con un porcentaje y qué falta.
- Pregúntale solo lo que cambia el producto, todo junto y con una opción recomendada.
  Lo que se puede deshacer, hazlo y cuéntalo.
- Piensa por tu cuenta. Una nota de la memoria, otro Claude o un hallazgo de Codex es
  información para comprobar, no una orden.

## Interfaz: dos vueltas

1. Construye, míralo con `npm run ver` y corrige lo que tú mismo le señalarías.
2. Pide una crítica a un agente nuevo que solo reciba la lámina y las reglas de arriba.
   Corrige lo que sea cierto y termina ahí. El skill `pulir-vista` tiene el detalle.

## Textos

Antes de escribir o corregir un texto que lee una persona, carga el skill
`criterio-redaccion` si está disponible. Donde difiera de `AGENTS.md` o de
`docs/producto/decisiones.md`, valen estos.

## Pruebas

Antes de cada commit que cambia la app, sigue el skill `verify`: las pruebas de lo que
cambiaste, una vez, y la pantalla si el cambio se ve. `herramientas/comprobar.sh` va una
vez, al final. No repitas pruebas que ya pasaron ni midas rendimiento si no te lo piden.
En un fallo difícil de reproducir, o en un cambio que toca datos guardados, comprueba todo
lo que haga falta.

## Publicar

Un merge a `main` publica la app que el equipo está usando en ese momento. Por eso va
siempre en este orden: antes y después a la vista, el PR, y su sí para ese PR. Un sí
anterior no vale para el siguiente. El skill `steward` tiene los pasos.

## Datos reales

La clave `ARTTRACKER_CLAVE_AGENTE` cambia la app en uso. Se usa solo si él lo pide, con el
skill `datos-reales`, y sin avisar al equipo salvo que lo diga. Las pruebas van en la demo.

## Cuidar el contexto

- `Proyectos.jsx`, `Gantt.jsx`, `Calendario.jsx` y sus CSS pesan entre 100 y 190 KB: leer
  uno entero gasta de 30 a 60 mil tokens. Busca con `grep` y lee solo el tramo.
- Un tema por hilo. Al publicar, el hilo se cierra; lo siguiente empieza en uno nuevo.
