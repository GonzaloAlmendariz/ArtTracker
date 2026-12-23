---
name: pulir-vista
description: Mejora una pantalla de ArtTracker de principio a fin, en dos vueltas y con una crítica independiente. Usar cuando pidan pulir, rediseñar, simplificar, modernizar o hacer más intuitiva una vista, o cuando algo "se ve mal".
---

# Pulir una vista

La mayor parte del trabajo en este repo es esto. Sin un final claro se vuelve una ronda
detrás de otra, y sin mirarlo en Safari vuelve como "sigue viéndose mal". Por eso son dos
vueltas y un cierre.

## Primera vuelta

1. Mira la pantalla de hoy con `npm run ver`. Si llegó una captura, reproduce esa misma: la
   ruta, el tamaño y el tema.
2. Lee `docs/tecnico/guia-diseno.md` y busca otra pantalla de la app que ya resuelva lo
   mismo. Se parte de esa.
3. Dile en tres líneas qué estorba, qué cambia y qué se queda igual. Si cambia dónde vive
   algo o quita una función, espera su respuesta; si no, sigue.
4. Construye con las piezas que existen (`components/ui.jsx`, `Piezas.jsx`,
   `Indicadores.jsx`). Una pieza nueva se justifica con dos lugares que la usen.
5. Mira la lámina y corrige lo que tú mismo le señalarías.

## Crítica y segunda vuelta

6. Lanza un agente nuevo con solo tres cosas: la lámina, la sección "Cómo tiene que verse y
   leerse" de `AGENTS.md` y una frase con lo que pidió el dueño. Pídele las cinco cosas que
   el dueño señalaría primero, con su lugar en la imagen. No le cuentes qué cambiaste: si
   sabe lo que quisiste hacer, lo da por bueno.
7. Corrige lo que sea cierto. No hay tercera vuelta sin que él la pida.

## Cierre

8. `npm run ver -- <ruta> --comparar` y muéstrale la lámina con dos o tres líneas: qué
   cambió, qué no pudiste comprobar y qué más viste sin tocarlo.
9. Para publicar, sigue `steward`.
