# Notas rápidas en reuniones

Pedido del dueño (2026-09-25): durante una reunión se escribe rápido y se
capturan las decisiones sin fricción; al terminar se afinan con calma. Nada
toca la programación mientras se escribe, y solo cambia si el dueño lo
confirma al cerrar.

## Las cuatro teclas

| Tecla | Para qué | Pieza guardada |
|---|---|---|
| `@` | Personas, «Equipo», «Sin asignar» | `persona`, `responsable` |
| `$` | Fechas y plazos («viernes», «30 set», «Esta semana», «Sin fecha») | `fecha`, `plazo` |
| `/` | En cualquier parte de la línea: acciones (Revisar, Preparar, Enviar, Aprobar, Coordinar, Finalizar), tipo de línea (Estado, Decisión, Acuerdo…) y cierres (Listo, Bloqueado…) | `accion`, etiqueta en negrita, `estado` |
| `#` | Algo del plan: macros, micros y entregables del proyecto | `macro`, `micro`, `entregable` |

Todas las piezas se guardan con el mismo formato de siempre
(`@[etiqueta](clase:valor)`): cambiar las teclas no altera notas existentes.

Ejemplo: `Estado: /revisar instrumento @Kamila $viernes #Trabajo de campo`.

## Fases

1. **Teclas** — hecho: cada tecla abre solo su menú; «/» funciona a mitad de
   línea (antes solo al inicio, por eso «no funcionaba»); los huecos de un
   compromiso abren `@` (responsable) o `$` (plazo).
2. **Plantilla y temas** — hecho. «Estado» y «Acuerdos» no se pegan al
   borrar en el borde y lo escrito tras la etiqueta sale en letra normal; temas sugeridos concretos (qué está vencido, por nombre),
   compactos (un «+» en la fila) y marcados cuando ya se agregaron.
3. **Revisar lo acordado** — antes de registrar, lista de líneas con acción,
   persona o fecha; cada una propone micro (1–2 días) o macro (rango), macro
   o fase de destino y responsable, editable. Nada viene marcado: solo se
   crea en el plan lo que el dueño marque. Al registrar, aviso con
   «Deshacer» unos segundos. Hecho: cada fila se ajusta (nombre,
   responsable, fase, fechas) antes de marcarla.
4. **Reunión particular** — hecho: lee el resumen y ofrece el mismo
   «Revisar lo acordado» con «Deshacer». El texto pegado no siempre es transcripción: un
   resumen escrito con `@`, `$`, `/` y `#` debe leerse igual y ofrecer las
   mismas piezas y propuestas.
