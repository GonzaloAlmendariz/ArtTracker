# Loop de usabilidad: patrones de gestión de proyectos

Estado vivo del loop indefinido declarado el 2026-09-25 a pedido del dueño,
tomando como referencia el artículo de ONES «UI patterns that improve project
management web app usability»
(<https://ones.com/blog/ui-patterns-that-improve-project-management-web-app-usability/>).

> Nota de fuente: el proxy de red del entorno donde se declaró el loop bloquea
> `ones.com`, así que el tablero parte de los patrones que ese tipo de guía
> recomienda para aplicaciones de gestión de proyectos. Si el dueño pega el
> texto del artículo, la primera vuelta disponible lo contrasta con la tabla
> «Patrones» y agrega o corrige filas (unidad U0b).

Este loop no reemplaza a `loop-pulido.md` (geometría, jerga, contraste) ni a
`loop-fluidez.md` (macros, micros, arrastre): mide si ArtTracker ofrece los
patrones que hacen fácil **orientarse, encontrar, actuar y recuperarse** en
una herramienta de proyectos, y los adapta a sus reglas de producto.

## Reglas de cada vuelta

1. **Leer** este archivo y `git status --short`; preservar cambios ajenos.
2. **Elegir** la primera unidad `pendiente` del tablero en orden de prioridad
   (P1 antes que P2). Si depende de una decisión del dueño, moverla a
   «Decisiones abiertas» y tomar la siguiente.
3. **Acotar** con `scope-lock` breve: archivos, fuera de alcance, medida.
4. **Medir antes** en `?demo` con un número: clics o teclas hasta la tarea,
   rutas sin el patrón, elementos sin nombre accesible, segundos hasta ver el
   dato. Un hallazgo sin número no cuenta.
5. **Corregir** lo mínimo, con componentes y tokens existentes (Astryx +
   identidad ArtTracker). No crear una segunda navegación.
6. **Mutante**: si el arreglo lleva regla de gate, revertirlo y comprobar que
   el gate vuelve a rojo.
7. **Gates**: `cd app && npm run build`, `node --test app/src/lib/*.test.js`,
   `node --test app/electron/*.test.cjs`, `node agentic/sync-agentic-os.mjs
   --check`, y los de UI que toque la unidad (`check:tokens`, `qa:choques`,
   `qa:dialogos`, `qa:jerga`, `qa:estetica`).
8. **QA visual** con `ver-ui` en `?demo`, tema claro, 1440×900 y 1180×720.
   Nunca datos reales; acciones destructivas se cancelan antes de confirmar.
9. **Commit** atómico en español y una línea en «Registro». Sin push salvo
   pedido del dueño.

Parar solo si el dueño lo pide, si un gate falla por algo que exige una
decisión suya, o si el tablero queda vacío y una pasada de diagnóstico (U0)
completa no encuentra patrones en estado «ausente» o «parcial».

## Límites que vienen del producto

Los patrones se adaptan; no se copian:

- **Edición en línea**: la regla es «seleccionar muestra detalle; editar
  requiere una acción explícita». Se acepta editar *en el lugar* tras un
  botón o tecla explícita (Editar, Enter, F2), nunca al primer clic.
- **Tablero kanban y vistas**: macros y micros siguen siendo el vocabulario
  del cronograma; una vista nueva no renombra ni duplica esa jerarquía.
- **Panel personalizable**: nada que oculte datos Pulso, trazabilidad,
  responsables históricos ni bitácora.
- **Notificaciones**: la app es local-first; los avisos salen de los datos
  locales (vencimientos, pendientes, revisiones), no de un servicio externo.

## Patrones

Estado medido por U0 (`npm run qa:usabilidad`, 37 rutas y escenarios, 1440×900, `?demo`):
`presente`, `parcial`, `ausente`, `por medir`.

| # | Patrón | Qué pide | En ArtTracker hoy | Estado |
|---|--------|----------|-------------------|--------|
| P1 | Vista general de un vistazo | Estado de la cartera, riesgos y próximos hitos sin navegar | Panorama, Estado y alertas, Coordinación, «Qué se viene» | presente |
| P2 | Vistas múltiples del mismo dato | Lista, tablero, cronograma y calendario sobre los mismos proyectos | Plan, Cronograma, Línea de tiempo, Calendario, `KanbanBoard` | por medir |
| P3 | Arrastrar y soltar con retorno | Indicador de destino, confirmación visual, Deshacer | Plan (fluidez 0–8, 43–48) | presente |
| P4 | Búsqueda global y paleta de comandos | Encontrar y actuar desde el teclado | ⌘K con 41 opciones (módulos, destinos, proyectos, 6 acciones); «Trabajo de campo» (macro), «Piloto de campo» (micro), «Informe de trabajo de campo» (entregable), «Nuevo proyecto» y «Registrar reunión»: 0 resultados cada uno | parcial |
| P5 | Filtros y vistas guardadas | Filtrar por persona, estado o fecha y recuperar el filtro | `FiltroEnfoque` (Todo / Mi equipo / Yo, Solo aprobados); 2 listas de ≥ 8 filas sin filtro en su región (Línea de tiempo 30, Etapa del estudio 9); no se guardan vistas | parcial |
| P6 | Acciones en lote | Seleccionar varios y cambiar responsable, estado o fecha | 10 listas de objetos en 9 de 37 rutas sin selección múltiple (Línea de tiempo 30 filas, Cronograma 15, Etapa del estudio 9, Carga actual 7+6, Integrantes, Disponibilidad, Proyección, Entregables, Estado y alertas); el Plan tampoco la tiene. Solo el importador asigna en lote | ausente |
| P7 | Divulgación progresiva | Lo esencial primero, el detalle a pedido | Inspector de lectura, grupos contraíbles | presente |
| P8 | Edición en el lugar explícita | Editar sin salir del contexto, tras acción explícita | Ficha (F8) sí; filas del plan abren diálogo | parcial |
| P9 | Orientación: dónde estoy | Migas o encabezado de contexto, estado de la navegación | 37/37 rutas con h1; las 9 de proyecto muestran «código · nombre» sobre el título | presente |
| P10 | Indicadores de estado consistentes | Mismo color, forma y palabra para el mismo estado en toda la app | Glosario del loop de pulido; V11 abierto (colores repetidos) | parcial |
| P11 | Retorno inmediato y recuperación | Toast con Deshacer, carga visible, errores que dicen qué hacer | Deshacer en plan y reuniones; ⌘Z en plan (fluidez 38, 47, 55) | parcial |
| P12 | Atajos de teclado descubribles | Atajos coherentes y una hoja de ayuda | Atajos reales: ⌘K (global), ⌘Z y ↑↓ (Plan), Escape; anunciados con `aria-keyshortcuts` solo ↑↓ en 1 de 37 rutas; «?» no abre nada | parcial |
| P13 | Estados vacíos que guían | Qué falta y el siguiente paso con botón | 11 vacíos sin botón en 10 rutas: 8 son pistas de selección o buenas noticias («Sin cruces de agenda»); a revisar 2 en Control y riesgos («No hay riesgos registrados. Registra el primero…» y el historial de controles) | presente |
| P14 | Primer uso y ayuda contextual | Recorrido breve o pistas en el primer ingreso | Textos de introducción del plan; sin primer uso | por medir |
| P15 | Avisos y bandeja de pendientes | Lo que me toca, vencido o por revisar, en un solo lugar | «Por revisar», alertas con filtro «Yo» | parcial |
| P16 | Colaboración en contexto | Menciones, comentarios e historial junto al objeto | `@` en notas, bitácora, historial de entregables | por medir |
| P17 | Densidad y ventana | Densidad ajustable; nada se corta a 1180×720 | `Personalizar`, ventana baja en varias vistas; cambio de ruta ≤ 854 ms hasta el reposo (piso: 700 ms de espera fija) | parcial |
| P18 | Accesibilidad | Foco visible, nombres accesibles, contraste, reduced-motion | 0 botones sin nombre accesible en 37 rutas; gates `qa:estetica`, `qa:dialogos` | presente |

## Tablero

| # | Unidad | Patrón | Prioridad | Estado |
|---|--------|--------|-----------|--------|
| U0 | Diagnóstico medido: recorrer las 34 rutas de `qa-rutas.mjs` y, por patrón, contar rutas donde falta (p. ej. filas seleccionables sin acción en lote, tablas sin filtro, módulos sin atajo). Actualizar la columna «Estado» con números y reordenar el tablero. | todos | P1 | hecho |
| U0b | Contrastar el artículo de ONES (cuando el dueño pegue su texto) con la tabla de patrones. | todos | P2 | bloqueada (fuente) |
| U1 | Paleta de comandos: además de navegar, ejecutar acciones frecuentes (Nuevo proyecto, Registrar reunión de estatus, Nueva entrada de bitácora, ir a «Por revisar») y buscar macros, micros y entregables por nombre. Medir: teclas hasta cada acción antes y después. | P4 | P1 | pendiente |
| U2 | Hoja de atajos: `?` (fuera de campos de texto) abre un diálogo con los atajos reales de la app; cada botón con atajo lo declara en `aria-keyshortcuts` y en su ayuda. Medir: atajos existentes vs. atajos anunciados. | P12 | P1 | pendiente |
| U3 | Orientación: encabezado de contexto «Proyecto › Sección» en las rutas de proyecto, con retorno a la lista. Medir: rutas profundas sin forma visible de saber el proyecto activo. | P9 | P1 | descartada (U0: 0 de 9 rutas de proyecto sin el proyecto a la vista) |
| U4 | Bandeja «Lo mío»: vencido, por revisar y próximo de la persona de «Mi perfil» en un solo lugar existente (sin navegación nueva: dentro de Estado y alertas o Coordinación). Decidir ubicación con el dueño si cambia la navegación. | P15 | P1 | pendiente |
| U5 | Estados consistentes: tabla única estado → color, forma y palabra; resolver V11 de `loop-pulido.md` y agregar regla de gate que detecte dos estados distintos con el mismo color en una leyenda. | P10 | P2 | pendiente |
| U6 | Recuperación uniforme: toda acción que cambia datos y no pide confirmación ofrece Deshacer (censo por mutador; empezar por cambios de estado, responsable y fechas). | P11 | P2 | pendiente |
| U7 | Vistas guardadas: recordar por módulo el último filtro, la pestaña y el enfoque (Todo / Mi equipo / Yo) entre sesiones, en los ajustes locales. | P5 | P2 | pendiente |
| U8 | Acciones en lote en el plan: seleccionar varias micros o macros (casillas o Mayús+clic) y cambiar responsable, esfuerzo o mover fechas N días, con resumen y Deshacer. Requiere decisión del dueño sobre el modo de selección. | P6 | P2 | pendiente |
| U9 | Edición en el lugar explícita en filas del plan (Enter o botón Editar abre la fila editable; Escape cancela) sin romper «seleccionar muestra detalle». | P8 | P2 | pendiente |
| U10 | Vistas múltiples: medir si `KanbanBoard` y la Línea de tiempo muestran el mismo conjunto que el plan (conteos por proyecto) y alinear filtros entre vistas. | P2 | P2 | pendiente |
| U11 | Colaboración en contexto: historial de cambios y menciones visibles en el inspector de macro, micro y entregable (desde la bitácora existente). | P16 | P3 | pendiente |
| U12 | Primer uso: pistas descartables en el primer ingreso a Plan, Cronograma y Reuniones (una frase y un botón), recordadas en ajustes locales. | P14 | P3 | pendiente |
| U14 | Control y riesgos: los vacíos «No hay riesgos registrados. Registra el primero…» e historial de controles no traen el botón que nombran; verificar si la acción está a la vista y, si no, ponerla en el vacío. | P13 | P3 | pendiente |
| U13 | Carga percibida: estados de carga o esqueleto en importación, respaldos y rutas pesadas; medir tareas largas (> 50 ms) al navegar. | P11 | P3 | pendiente |

Cada unidad hecha puede abrir unidades nuevas (se numeran U14, U15…). El
diagnóstico U0 se repite cada diez unidades cerradas para que el loop no se
quede sin trabajo ni avance a ciegas.

## Decisiones abiertas

- U4: ¿«Lo mío» vive dentro de Estado y alertas o en Coordinación?
- U8: modo de selección múltiple (casillas visibles o Mayús/⌘+clic).

## Registro

| Fecha | Unidad | Resultado | Commit |
|-------|--------|-----------|--------|
| 2026-09-25 | Plan | Loop declarado: 18 patrones, 15 unidades, reglas y límites de producto. | 13f75bf |
| 2026-09-25 | U0 | Censo `qa:usabilidad` (37 rutas, 92 filas de objetos). Orientación 0 faltas (U3 descartada); nombres accesibles 0; paleta: 0/5 búsquedas de macro, micro, entregable y acciones de crear (control «Registrar entrada»: 1); atajos anunciados 1 ruta, «?» sin ayuda; lote: 10 listas en 9 rutas sin selección múltiple; filtro: 2 listas; vacíos a revisar: 2 (U14). Siguen U1 y U2. | (este commit) |
