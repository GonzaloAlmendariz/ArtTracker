# Loop de fluidez

Registro del loop de mejora continua pedido por el dueño el 2026-09-25: que
ArtTracker se sienta fluido, fácil de manejar e intuitivo, animado pero
dinámico, nunca lento ni difícil de entender. Una mejora pequeña por
iteración, verificada y commiteada por separado (sin push).

**Prioridad 1 (pedido explícito):** el manejo de macros y micros se siente
torpe. No queda claro qué contiene cada una ni cómo alternar entre ellas, y
faltaba arrastre o apoyo visual para reorganizarlas.

Verificación por iteración: `npm run build` (fuera del sandbox),
`node --test app/src/lib/*.test.js`, `check-visual-kit` sin fallas nuevas
contra la base (41 fallas previas conocidas) y QA en el navegador con `?demo`.

## Hecho

| # | Mejora | Archivos | Evidencia |
|---|--------|----------|-----------|
| 0 | Macro arrastrable a otra fase (sobre una macro: antes de ella; sobre la fase: al final, también vacía). Asa visible aunque sea la única macro de su fase. | `mutators.js` (`moverMacroAFase`), `Proyectos.jsx` | commit `daf2126`; 2 pruebas nuevas; QA con fase vacía «Planificación e insumos» |
| 1 | Micro arrastrable a otra macro (sobre una micro: antes de ella; sobre la fila de la macro: al final). Si la macro destino era hoja, su esfuerzo pasa a las micros, como en `addMicro`. Demo `?demo` enriquecido: SAT-2026 con dos fases y cinco micros para QA. | `mutators.js` (`moverMicroAMacro`), `Proyectos.jsx`, `demo-dataset.js` | 2 pruebas nuevas (420/420); QA: micro→micro de otra macro, micro→fila de macro, macro→otra fase |

## Candidatos siguientes

1. **Explicar qué es cada cosa.** Una micro dura 1 o 2 días y cuelga de una
   macro; una macro es una actividad con rango de fechas dentro de una fase. La
   interfaz lo dice solo con «Macro · actividad principal» / «Micro ·
   subactividad». Hace falta una pista breve y visible (duración y contenido).
2. **Indicador de inserción.** Al arrastrar se resalta el bloque completo;
   una línea entre filas mostraría dónde exactamente cae la actividad.
3. **Alternativa sin arrastre.** Acción «Mover a…» (otra fase u otra macro)
   en el menú de la actividad, para teclado y para listas largas.
4. **Convertir micro ↔ macro.** Requiere decisión de producto: qué pasa con
   las fechas (una micro es de 1–2 días) y con las micros de una macro que se
   convierte. **Pendiente del dueño.**
5. Animación breve de reubicación tras soltar (FLIP con `--dur-fast`), con
   `prefers-reduced-motion`.
6. Tabla de revisión del importador: a 1280px necesita scroll lateral y corta
   la columna del nombre.
