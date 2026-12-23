# Ir y volver: enlaces a otra sección

Pedido del dueño (28 sep 2026). Todo botón que lleva a un **lugar concreto de otra sección** debe:
- dejar volver: aparece la píldora «Volver a …», con ✕, y funciona ⌘[;
- señalar el elemento del que se hablaba: se centra, toma el foco y levita un momento.

Cambiar de sección por cuenta propia no es un salto: no muestra la píldora y vacía la pila. Cuenta como cambio propio usar el riel, el menú, las pestañas o subtabs, el selector de proyecto, las secciones de ⌘K o los modos de vista.

## Cómo funciona

| Pieza | Dónde |
|---|---|
| Pila de retorno (tope 5, paso a paso), etiqueta del lugar, regla de vaciado | `app/src/lib/retorno.js` |
| Qué señalar, leído de la dirección (`?entregable=`, `?control=`, `?riesgo=`, `?entrada=`, `?evento=`, `?persona=`, `?oportunidad=`, `?actividad=kind:id`) | `destacarDeRuta` en `lib/retorno.js` |
| `useIrA()` (única vía de los enlaces contextuales), `useRetornoEnShell()`, píldora `VolverA` | `app/src/app/ir-a.jsx` |
| `useAbrirContextual()` para los adaptadores de ruta | `app/src/app/App.jsx` |
| Señal al llegar: `useLlegada()`, `senalar(el)`; espera 3 s y avisa «No encontré…» | `app/src/app/llegada.js` |
| Efecto «levita» (tinte + halo; final en un solo tramo suave; tinte fijo con movimiento reducido) | `[data-llegada]` en `app/src/app/theme.css` |
| Elementos señalables | `data-destacable="<tipo>:<id>"` |

Regla para enlaces nuevos:
- Un enlace a un lugar concreto de otra sección usa `irA(ruta)`, o `abrir*`/`navegar` de `useAbrirContextual`.
- Si lleva a un elemento, su dirección lo nombra, o se pasa `{ destacar }`.
- El elemento de destino lleva `data-destacable`.
- No uses `irA` en un subcomponente sin llamar ahí a `useIrA()`. Compila bien, pero revienta en el clic.

## Enlaces (origen → destino → qué se señala)

| Origen | Enlace | Destino | Se señala |
|---|---|---|---|
| Panorama › Resumen operativo | «Ir a …» de «Qué necesita» | sección de la alerta | actividad más atrasada, entregable, control, riesgo o entrada |
| Panorama › Resumen operativo | «Ver proyecto» | Ficha | — |
| Panorama › Estado y alertas | «Abrir …» de una alerta | `item.target.path` de `attention.js` | según `destacarDeAtencion` |
| Panorama › Estado y alertas | «Por revisar» | entregable, control o entrada | el elemento |
| Panorama › Vista general | fecha clave | Insumos y entregables o Controles y riesgos | entregable o control |
| Panorama › Vista general | persona del equipo | Carga actual `?persona=` | fila de la persona |
| Panorama › Vista general | proyecto, «Abrir coordinación», «Abrir carga del equipo» | ficha o sección | — |
| Panorama › Coordinación | actividad o compromiso | Plan de trabajo `?actividad=` | macro o micro |
| Panorama › Coordinación | entregable o control | su sección | el elemento |
| Panorama › Línea de tiempo | detalle → «Abrir plan de trabajo» | Plan de trabajo `?actividad=` | macro o micro |
| Proyecto › Ficha | «Ver en cronograma», «Abrir plan…», «Abrir funciones», fechas clave | sección del proyecto | entregable o control si lo nombra |
| Proyecto › Cronograma | detalle → Plan o entregable | Plan `?actividad=` o entregable | el elemento |
| Proyecto › Plan de trabajo | → Cronograma o entregable | `?actividad=` o `?entregable=` | el elemento |
| Calendario | evento derivado → Cronograma | `?actividad=` | macro o micro |
| Calendario | evento → Insumos, ficha o decisiones | su lugar | entregable o evento |
| Gestión › Reuniones | «Preparar la reunión» | Resumen operativo | — |
| Notas › Bitácora | "Ver la nota" desde una decisión o un pendiente | Bitácora `?modo=diario&entrada=` | entrada |
| Equipo y Carga | actividad del día, proyecto | Plan `?actividad=` o ficha | macro o micro |
| Equipo › Tu espacio, Trabajo del equipo, Mis proyectos | pendiente, entregable, «Ver el cronograma» | Plan, Entregables o ficha | el elemento si lo nombra |
| Equipo › Personas | «Ver su espacio» | Tu espacio `?persona=` | — |
| Chat | proyecto, entregable o nota citados; «Ver en la bandeja de Hoy» | su lugar | entregable o entrada |
| Panorama › Estado semanal | responder a una persona (sin chat flotante libre) | Chat `?canal=` | — |

Si el destino corrige la sección al llegar (un frente interno sin Funciones, un
proyecto terminado), la corrige con `replace` y el mismo `state`: el salto se
conserva y su destino pasa a ser la sección corregida (`pilaAlLlegar`).

## Verificación

`cd app && npm run qa:llegada` recorre en `?demo` las alertas de Estado y alertas, «Por revisar» y los enlaces del Resumen operativo. En cada uno comprueba que:
- llega a otra ruta;
- aparece «Volver a …»;
- el elemento se señala sin «No encontré»;
- la señal se apaga hasta cero, sin corte;
- «Volver» regresa al origen.

Además comprueba que un cambio voluntario de sección no muestra la píldora.

La lógica se prueba en `lib/retorno.test.js` y `lib/resumen-operativo.test.js`.
