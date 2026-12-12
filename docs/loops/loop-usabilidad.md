# Loop de usabilidad: patrones de gestión de proyectos

Estado vivo del loop indefinido declarado el 2026-09-25 a pedido del dueño,
tomando como referencia el artículo de ONES «UI patterns that improve project
management web app usability»
(<https://ones.com/blog/ui-patterns-that-improve-project-management-web-app-usability/>).

> Fuente: artículo de Evan Brooks (ONES, 21 set 2026), leído del PDF que
> entregó el dueño. Propone **seis patrones** (divulgación progresiva,
> arrastrar y soltar, edición en línea y acciones rápidas, indicadores de
> estado, paneles y vistas personalizables, ayuda contextual y microtexto) y
> advierte contra cinco trampas. La sección «Contraste con el artículo» dice
> dónde cae cada uno en este tablero; los patrones que no vienen del artículo
> (paleta, atajos, lote, bandeja) se conservan como complemento, detrás.

Este loop no reemplaza a `loop-pulido.md` (geometría, jerga, contraste) ni a
`loop-fluidez.md` (macros, micros, arrastre): mide si ArtTracker ofrece los
patrones que hacen fácil **orientarse, encontrar, actuar y recuperarse** en
una herramienta de proyectos, y los adapta a sus reglas de producto.

## Reglas de cada vuelta

1. **Leer** este archivo y `git status --short`; preservar cambios ajenos.
2. **Elegir** la primera unidad `pendiente` del tablero en orden de prioridad
   (P1 antes que P2; dentro de cada prioridad, en el orden de la tabla). Si depende de una decisión del dueño, moverla a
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
   `node --test app/electron/*.test.cjs`, `node herramientas/agentic/sync-agentic-os.mjs
   --check`, y los de UI que toque la unidad (`check:tokens`, `qa:choques`,
   `qa:dialogos`, `qa:jerga`, `qa:estetica`; `qa:carga` sobre `vite preview`
   del build si la unidad toca una ruta pesada).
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

Estado medido por U0 (`npm run qa:usabilidad`, 37 rutas y escenarios, 1440×900, `?demo`; actualizado en el diagnóstico 4):
`presente`, `parcial`, `ausente`, `por medir`.

| # | Patrón | Qué pide | En ArtTracker hoy (diagnóstico 4, 26 set) | Estado |
|---|--------|----------|-------------------------------------------|--------|
| P1 | Vista general de un vistazo | Estado de la cartera, riesgos y próximos hitos sin navegar | Inicio con fechas clave, avance por proyecto y del equipo (U18) | presente |
| P2 | Vistas múltiples del mismo dato | Lista, tablero, cronograma y calendario sobre los mismos proyectos | Mismos conteos en Plan, Cronograma y Línea de tiempo; «Solo aprobados» alineado (U10) | presente |
| P3 | Arrastrar y soltar con retorno | Indicador de destino, confirmación visual, Deshacer | Plan, Cronograma y etapa con aviso y Deshacer (U17) | presente |
| P4 | Búsqueda global y paleta de comandos | Encontrar y actuar desde el teclado | ⌘K: fijados, macros, micros, entregables y acciones; 5/5 búsquedas (U1, U23) | presente |
| P5 | Filtros y vistas guardadas | Filtrar por persona, estado o fecha y recuperar el filtro | Enfoque y filtros recordados por sección (U7); tablas ordenables (U24) | presente |
| P6 | Acciones en lote | Seleccionar varios y cambiar responsable, estado o fecha | Plan con «Seleccionar», Mayús + clic y barra de lote (U8); las demás listas son de lectura | presente |
| P7 | Divulgación progresiva | Lo esencial primero, el detalle a pedido | Inspector de lectura, grupos contraíbles, columnas esenciales (U19) | presente |
| P8 | Edición en el lugar explícita | Editar sin salir del contexto, tras acción explícita | F2 / doble clic / lápiz en la fila; duplicar y ver en el cronograma (U9, U20) | presente |
| P9 | Orientación: dónde estoy | Migas o encabezado de contexto | 37/37 rutas con h1; proyecto a la vista en las 9 de proyecto | presente |
| P10 | Indicadores de estado consistentes | Mismo color, forma y palabra para el mismo estado | 0 de 28 leyendas repetidas, 0 de 121 marcas sin palabra (U5, U15) | presente |
| P11 | Retorno inmediato y recuperación | Aviso con Deshacer, carga visible, errores que dicen qué hacer | 0 cambios de un clic sin Deshacer ni confirmación (U6, U27, U29); carga medida (U13); **3 botones deshabilitados sin motivo en rutas y ≥ 10 en formularios**, resueltos en U30 | presente |
| P12 | Atajos de teclado descubribles | Atajos coherentes y una hoja de ayuda | «?» abre la hoja; 4 atajos anunciados (U2) | presente |
| P13 | Estados vacíos que guían | Qué falta y el siguiente paso con botón | 10 vacíos sin botón, todos lecturas (U14) | presente |
| P14 | Ayuda contextual, microtexto y primer uso | Ayuda junto al campo, ejemplos, pistas en el primer ingreso | Campos con regla (U16), pistas descartables en Plan y Cronograma (U12) | presente |
| P15 | Avisos y bandeja de pendientes | Lo que me toca, vencido o por revisar, en un solo lugar | Bandeja en Estado y alertas, urgente destacado en el riel (U4) | presente |
| P16 | Colaboración en contexto | Menciones, comentarios e historial junto al objeto | Menciones de la bitácora (U11) y cambios recientes por actividad (U31) en el detalle | presente |
| P17 | Densidad y ventana | Nada se corta a 1180×720 | `qa:choques` y `qa:estetica` en verde a 1440 y 1180; todo texto cortado se lee completo al pasar el mouse (U39) | presente |
| P19 | Jerarquía de acciones | Un primario por región; destructivas distinguibles | 0 borrar sin distinguir (U22) | presente |
| P18 | Accesibilidad | Foco visible, nombres accesibles, contraste | 0 botones sin nombre en 37 rutas; gates en verde | presente |

## Contraste con el artículo

| Artículo | Qué pide, en concreto | Patrón | Unidad |
|----------|----------------------|--------|--------|
| 1. Divulgación progresiva | Una lista muestra por defecto nombre, responsable y fecha; lo demás, en un panel que se abre con un clic. Un campo que no usa ≥ 80 % del equipo se oculta por defecto. | P7 | U19 |
| 2. Arrastrar y soltar | Cambiar de estado, reordenar y asignar arrastrando, sin diálogos. | P3 | U17 |
| 3. Edición en línea y acciones rápidas | Cambiar un nombre, fecha, prioridad o responsable sin abrir un diálogo; acciones de contexto (duplicar) donde está el cursor. | P8 | U9, U20 |
| 4. Indicadores de estado | Color, anillos e íconos de salud; **el mismo color significa lo mismo en toda la app**; los íconos van con texto o leyenda al pasar el mouse. | P10 | U5, U15 |
| 5. Paneles y vistas personalizables | Poner arriba lo crítico; **máximo cinco bloques clave**; «valores por defecto adaptables»: plantillas que dejan el 80 % hecho y se ajustan. | P1, P5 | U18, U7 |
| 6. Ayuda contextual y microtexto | Ayuda junto al campo confuso, ejemplos en el marcador de posición («p. ej., 15 may, sin fines de semana»), una línea sobre el botón. | P14 | U16, U12 |
| Trampa: interacciones mezcladas | La misma acción no puede ser arrastre en una vista y varios clics en otra. | P3 | U17 |
| Trampa: indicadores sin texto | Todo ícono o color de estado lleva palabra o leyenda. | P10 | U15 |
| Trampa: vocabulario desalineado | Una acción, una palabra («Cerrar» o «Resolver», no ambas). | — | cubierto por `qa:jerga` (loop de pulido) |
| Trampa: pantallas pequeñas | Diseño que se reacomoda. ArtTracker es de escritorio: se aplica a ventanas angostas y bajas (1180×720). | P17 | gates de pulido |
| Trampa: sobrecarga de campos | Regla del 80 % de uso. | P7 | U19 |

El artículo no trata paleta de comandos, atajos, acciones en lote, bandeja de
pendientes ni vistas guardadas; esas unidades bajan a P2 detrás de las suyas.

## Contraste con Ramotion

Segunda fuente: «Web App UI Design: Principles, Patterns & Best Practices»
(Alex Mika, Ramotion, 31 ago 2026), leída del PDF que entregó el dueño.
Coincide con ONES en consistencia, jerarquía, edición en línea, paneles sin
sobrecarga y estados vacíos; **agrega** lo siguiente:

| Ramotion | Qué pide, en concreto | Patrón | Unidad |
|----------|----------------------|--------|--------|
| Acceso rápido a acciones clave | Botones de acción rápida, atajos, menú de comandos, menús contextuales y **acciones o elementos fijados (favoritos)**. | P4, P12 | U1, U2, U23 |
| Botones por jerarquía | Una acción primaria por pantalla; secundarias discretas; **las destructivas se distinguen** (color y texto). | nuevo P19 | U22 |
| Retorno y prevención de errores | Confirmar cada acción con un aviso; pedir confirmación antes de lo que tiene consecuencias (borrar, cambiar permisos); errores con qué pasó, por qué y cómo resolverlo. | P11 | U6, U22 |
| Formularios | Validación en el campo, ayudas, **autocompletar** donde aplique, errores accionables. | P14 | U16 |
| Tablas y vistas de datos | Búsqueda, filtros y **orden**, estado, acciones en lote, vistas personalizables. | P5, P6 | U7, U8, U24 |
| Avisos y actividad | Priorizados por relevancia y urgencia: lo importante se nota, lo rutinario no interrumpe. | P15 | U4 |
| Estados de carga y error | Indicador durante el proceso, tranquilizar en operaciones largas, pasos de recuperación. | P11 | U13 |

## Diagnóstico 2 (2026-09-26, tras 11 unidades)

`npm run qa:usabilidad` en 37 rutas, comparado con U0:

| Medida | U0 (25 set) | Ahora | Unidad |
|--------|-------------|-------|--------|
| Paleta: búsquedas de macro, micro, entregable y acciones | 0 de 5 | 5 de 5 (61 opciones) | U1 |
| Atajos anunciados / ayuda con «?» | 1 / no | 2 (↑↓, F2) / no | U9 · pendiente U2 |
| Leyendas con colores repetidos | 23 pares | 0 de 28 (exigida) | U5 |
| Marcas de estado sin palabra | sin medir | 0 de 121 (exigida) | U15 |
| Botones de borrar sin distinguir | sin medir | 0 (exigida) | U22 |
| Campos de fecha con regla sin ayuda | sin medir | 0 de 6 (exigida en `qa:dialogos`) | U16 |
| Arrastres sin aviso ni Deshacer | sin medir | 0 (Plan, Cronograma, etapa) | U17 |
| Listas sin selección múltiple | 10 en 9 rutas | 11 en 10 (se sumó Avance de mi equipo) | U8 · decisión |
| Listas largas sin filtro | 2 | 2 (Línea de tiempo, Etapa del estudio) | U19/U7 |
| Vacíos sin acción | 11 (2 a revisar) | 11 (2 a revisar) | U14 |
| Nombres accesibles faltantes | 0 | 0 | — |
| Gates de interfaz | 2 en rojo | todos en verde | U21, U26 |

Patrones ya presentes: P1, P3, P4, P7, P8, P9, P10, P13, P18, P19. Parciales:
P5 (filtros sin guardar), P11 (Deshacer aún no en todo cambio sin
confirmación), P12 (sin hoja de atajos), P14 (sin primer uso), P15 (sin
bandeja «Lo mío»), P17. Ausente: P6 (lote). Por medir: P2, P16.

## Diagnóstico 3 (2026-09-26, tras 10 unidades más)

`npm run qa:usabilidad` en 37 rutas y censo de cambios de un clic, comparado
con el diagnóstico 2:

| Medida | Diagnóstico 2 | Ahora | Unidad |
|--------|---------------|-------|--------|
| Atajos anunciados / ayuda con «?» | 2 / no | 4 (⌘K, ↑↓, F2, Alt+flechas) / sí, y Enter en la paleta | U2 |
| Tablas de ≥ 5 filas sin orden | sin medir | 0 (exigida) | U24 |
| Cambios de un clic sin confirmación ni Deshacer | 15 (realización) + feriados, riesgos, oportunidades, insumos | 1: «Aplicar» el estado sugerido del proyecto (el cambio manual del mismo estado sí pide confirmación) | U29 |
| Listas sin selección múltiple | 11 en 10 rutas | 11 en 10 | U8 · decisión |
| Listas largas sin filtro | 2 | 2 (Línea de tiempo: el filtro existe en la barra, pero el censo mira la lista; Etapa del estudio: 9 pasos fijos) | — |
| Vacíos sin acción | 11 (2 a revisar) | 11; 9 son lecturas correctas («Selecciona…», «Sin cruces…»), 2 de Control y riesgos siguen sin su botón | U14 |
| Filas del Plan con acciones rápidas | 1 (lápiz) | 3 (lápiz, duplicar, ver en el cronograma) | U20 |
| Nombres accesibles faltantes · marcas sin palabra · leyendas repetidas · borrar sin distinguir | 0 · 0 · 0 · 0 | 0 · 0 de 121 · 0 de 28 · 0 | — |
| Carga por ruta | sin medir | no medible con el censo (espera fija de 700 ms) | U13 |

Presentes: P1–P5, P7–P13, P18, P19. Parciales: P11 (U29), P14 (U12), P16
(U11), P17. Ausente: P6 (lote, espera decisión). Las filas «filtro» que
quedan son falsos positivos del censo, no faltas.

## Diagnóstico 4 (2026-09-26, adelantado: el tablero quedó solo con unidades que esperan decisión)

Con U8 y U28 esperando al dueño, se buscó trabajo nuevo contra lo que
Ramotion pide y no se había medido: «errores que dicen qué pasó y cómo
resolverlo». Censo de botones deshabilitados visibles en las 37 rutas y
escenarios, sin `title`, `aria-describedby` ni ayuda al lado:

| Dónde | Botón | Por qué está deshabilitado (no se dice) |
|-------|-------|------------------------------------------|
| Roles del proyecto | «Añadir recurso técnico» (2) | sin explicar |
| Control y riesgos | «Registrar riesgo» | falta el título |
| Formularios y diálogos (código) | ≥ 10 primarios con `disabled` sin motivo (entre ellos «Registrar entrada» de la bitácora con el editor vacío, Calendario, ficha, importador, edición en fila) | a medir en `qa:dialogos` |

El resto de los patrones queda presente salvo P6 (lote, espera decisión),
P11 (esta falta) y P16 (no hay historial de cambios por actividad en el
modelo; agregarlo es una decisión de datos, no de interfaz). Nueva U30 (P2).

## Diagnóstico 5 (2026-09-26, tras 10 unidades más; tablero vacío)

`npm run qa:usabilidad` igual al diagnóstico 4 (reglas exigidas en 0; «lote»,
«filtro» y «vacío» restantes son lecturas o falsos positivos ya revisados).
Censo nuevo, a partir de la queja del dueño sobre contenedores poco
profesionales (U34, U35):

| Medida | Resultado | Unidad |
|--------|-----------|--------|
| Cajas con borde dentro de dos cajas con borde | 1 ruta de 35, y es el radar de Oportunidades (anillos intencionales) | — |
| Grupos de 3–4 «mini tarjetas de cifras» (el patrón de la cabecera vieja del Plan) | 11 rutas en 9 pantallas: Control y riesgos (idéntico a la cabecera vieja del Plan), Reuniones (4 tarjetas anchas con un solo número), Seguimiento de la bitácora, Coordinación, Presupuesto, Cierres del año, Cobertura de datos, Calendario y Cruces de agenda (en el resumen lateral) | U38 |

## Diagnóstico 6 (2026-09-26, tras U38 y la vuelta V12–V20 del loop de pulido; tablero vacío)

`npm run qa:usabilidad` igual al diagnóstico 5 (reglas exigidas en 0; «lote»,
«filtro» y «vacío» restantes ya revisados). Censo nuevo a partir de
`qa:truncados` (loop de pulido, V14): de los textos que se ven cortados con
elipsis, cuántos no se pueden leer completos en ningún lado (sin `title`,
nombre accesible ni ayuda al pasar el mouse en el elemento o sus ancestros
cercanos). El lector de pantalla lee el texto entero; quien usa el mouse, no.

| Medida | 1440×900 | 1180×720 | Unidad |
|--------|----------|----------|--------|
| Textos cortados | 24 | 69 | — |
| Cortados sin forma de leerlos completos | 9 en 5 rutas | 26 en 8 rutas: códigos y clientes de Vista general, datos de proyecto en Línea de tiempo y Cronograma, actividad y proyecto en Coordinación, nombre y motivo en Estado y alertas por proyecto, cargo y el botón «Jornada regular» en Disponibilidad | U39 |

P17 (densidad y ventana) pasa a parcial hasta U39.

## Tablero

| # | Unidad | Patrón | Prioridad | Estado |
|---|--------|--------|-----------|--------|
| U0 | Diagnóstico medido: recorrer las 34 rutas de `qa-rutas.mjs` y, por patrón, contar rutas donde falta (p. ej. filas seleccionables sin acción en lote, tablas sin filtro, módulos sin atajo). Actualizar la columna «Estado» con números y reordenar el tablero. | todos | P1 | hecho |
| U0b | Contrastar el artículo de ONES con la tabla de patrones. | todos | P1 | hecho |
| U21 | Gates en rojo heredados (no de este loop): `qa:estetica` «alto» 9 (botón de completar del Plan a 38 px) y `qa:choques` 6 (rótulo «COMPROMISOS» de la cinta del Gantt pisando filas en Línea de tiempo y Cronograma; «casi-cabe» de 17 px en el Plan). Confirmado con el árbol sin U5. | P18 | P1 | hecho |
| U26 | `qa:choques` en rojo desde el 26 set (depende del día, no de un cambio): «casi-cabe» a 1180 en el detalle del Calendario, «Próximos eventos» corta la última línea 8 px (Calendario) y 20 px (Cruces de agenda). | P18 | P1 | hecho |
| U18 | Inicio del dueño (decisión 2026-09-25): Vista general abre con, en este orden, **fechas clave** de los proyectos, **avance por proyecto** y **avance del equipo a mi cargo** (Mi perfil › Mi equipo); máximo cinco bloques, el resto contraído o más abajo. Medir: bloques y posición de cada uno antes/después. | P1 | P1 | hecho |
| U9 | Edición en el lugar explícita (decisión 2026-09-25): en las filas del plan, Enter, doble clic o el lápiz abren la edición del nombre, fechas y responsable en la misma fila; Escape cancela y Enter guarda; un clic sigue mostrando el detalle. | P8 | P1 | hecho |
| U23 | Proyectos fijados (decisión 2026-09-25: «abrir un proyecto» es acción diaria): fijar proyectos; salen primero en la paleta ⌘K y en la lista de proyectos; se recuerdan en los ajustes locales. | P4 | P1 | hecho |
| U1 | Paleta de comandos: además de navegar, ejecutar acciones frecuentes (Nuevo proyecto, Registrar reunión de estatus, Nueva entrada de bitácora, ir a «Por revisar») y buscar macros, micros y entregables por nombre. Medir: teclas hasta cada acción antes y después. | P4 | P1 | hecho |
| U0c | Contrastar el artículo de Ramotion con la tabla de patrones. | todos | P1 | hecho |
| U5 | Estados consistentes: tabla única estado → color, forma y palabra; resolver V11 de `loop-pulido.md` y agregar regla de gate que detecte dos estados distintos con el mismo color en una leyenda. | P10 | P1 | hecho |
| U15 | Indicadores sin palabra: censo de marcas de estado solo con color o ícono (puntos, rombos, anillos, chips sin texto) sin nombre accesible ni `title`/leyenda al pasar; dejarlo en cero y volverlo regla. | P10 | P1 | hecho |
| U16 | Microtexto en campos: censo de campos de diálogo sin ejemplo ni ayuda (fecha, monto, esfuerzo, código); cada uno con marcador «p. ej.» o una línea que diga la regla (días hábiles, formato, escala 1–10). | P14 | P1 | hecho |
| U17 | Una acción, una interacción: tabla de acciones (reordenar, mover de fase/macro, cambiar fechas, cambiar estado, asignar) × vistas (Plan, Cronograma, Kanban, Calendario); marcar dónde es arrastre y dónde varios clics y alinear lo que difiera. | P3 | P1 | hecho |
| U4 | Bandeja de pendientes **dentro de la app** (decisión 2026-09-25: sin notificaciones de macOS): vencido, por revisar y próximo de «Mi perfil» / «Mi equipo», con lo urgente destacado y lo rutinario discreto. Ubicación: Estado y alertas. | P15 | P2 | hecho |
| U2 | Hoja de atajos: `?` (fuera de campos de texto) abre un diálogo con los atajos reales de la app; cada botón con atajo lo declara en `aria-keyshortcuts` y en su ayuda. Medir: atajos existentes vs. atajos anunciados. | P12 | P2 | hecho |
| U25 | Plan: la fila de «Micros sin macro» corre el esfuerzo y el responsable 45 px a la derecha y no trae el ícono de entregable; alinear sus columnas con las micros de una macro. | P10 | P2 | hecho |
| U6 | Recuperación uniforme: toda acción que cambia datos y no pide confirmación ofrece Deshacer (censo por mutador; empezar por cambios de estado, responsable y fechas). | P11 | P2 | hecho |
| U19 | Lo esencial por fila: en cada lista, qué columnas se ven por defecto; nombre, responsable y fecha arriba, el resto al abrir el detalle. | P7 | P2 | hecho |
| U27 | Resto del censo de U6 (cambios de un clic sin confirmación ni Deshacer): marcar o quitar feriado en el Calendario, ediciones en línea de la matriz de riesgos y de subtareas, cambios de estado de oportunidades. Un aviso con Deshacer por cada uno. | P11 | P3 | hecho |
| U29 | Estado del proyecto: «Aplicar» el estado sugerido cambia el ciclo del proyecto con un clic, sin confirmación ni Deshacer, mientras el cambio manual al mismo estado pide confirmación. Alinear: aviso con Deshacer (o la misma confirmación). | P11 | P2 | hecho |
| U28 | Integrantes (decisión 2026-09-26: A): quitar la columna «Estado de retiro»; el motivo va a la ayuda del botón Retirar (cuántas actividades y qué hacer). La tabla queda con nombre, cargo, grupo, proyectos y actividades. | P7 | P1 | hecho |
| U8 | Acciones en lote en el plan (decisión 2026-09-26: C completa): «Seleccionar» en la barra muestra casillas por fila de macro y micro; Mayús+clic extiende; barra de lote con cambiar responsable, cambiar esfuerzo y mover fechas N días; resumen y un solo Deshacer. Un clic sin modo selección sigue abriendo el detalle. | P6 | P1 | hecho |
| U34 | Cabecera del Plan poco profesional (dueño, 2026-09-26, con captura): pista en caja dentro de la caja, 5 botones del mismo peso en 2 filas y 4 tarjetas de cifras flotando. Una sola barra como la del Cronograma. | P7 | P1 | hecho |
| U35 | Tarjetas de macro del Plan (dueño, 2026-09-26: «revisa también las tarjetas de las macros»): fechas y avisos escalonados según el largo de cada nombre, «Micro» repetido en cada fila, guía lateral cortada y tarjeta tintada de radio grande. | P7 | P1 | hecho |
| U33 | Jerarquía de equipos (dueño, 2026-09-26): en un menú de configuración, un árbol que se arma arrastrando: cada grupo tiene jefe(a) directo(a) y cada persona puede tener jefe(a); la jefatura de un jefe es jefatura indirecta de su equipo. Caso real: Jefa de proyectos → jefa directa del equipo cualitativo y del analista (el dueño); el analista → jefe del equipo cuantitativo; por eso la jefa es jefa indirecta del cuantitativo. «Mi equipo» y los filtros deben seguir el árbol (directos e indirectos); la reunión de estatus del lunes es jefa + equipo cuantitativo (la del cualitativo existe pero no le compete al dueño). Arrastrar con aviso y Deshacer; alternativa de teclado. | P5 | P1 | hecho |
| U31 | Historial de cambios por actividad (decisión 2026-09-26: A): cada cambio de fechas, responsable, esfuerzo, estado o nombre de una macro o micro guarda qué, de → a, cuándo y quién (Mi perfil); se ve en «Cambios recientes» del detalle. Sin romper datos existentes ni respaldos; tope por actividad a definir con medida. | P16 | P1 | hecho |
| U32 | Cargos reales del equipo (dueño, 2026-09-26): Practicante, Analista, Consultor, Jefe(a) de proyectos y Especialista (planilla permanente); practicantes y consultores rotan más (`ROLES_DE_ROTACION`). | — | P1 | hecho |
| U38 | Cifras en línea, no en mini tarjetas (sigue a U34 por la queja del dueño): donde una cabecera o banda muestra 3–4 recuadros con un número cada uno, pasar a cifras en línea dentro de la barra o encabezado de la vista. Empezar por Control y riesgos (mismo patrón que el Plan) y Reuniones; revisar Seguimiento, Coordinación, Cierres del año y Cobertura de datos; Presupuesto (montos) y el resumen lateral del Calendario se miran caso por caso. Medir: alto de la cabecera y recuadros por pantalla antes y después. | P7 | P1 | hecho |
| U39 | Texto cortado legible: todo texto que se corta con elipsis muestra el texto completo al pasar el mouse (`title` puesto solo cuando de verdad se corta, sin pisar ayudas existentes), y el botón «Jornada regular» de Disponibilidad cabe en su columna a 1180. Medir con `qa:truncados` la cuenta de cortados sin forma de leerlos completos: 9 a 1440 y 26 a 1180 → 0. | P17 | P1 | hecho |
| U36 | Reunión de estatus según la estructura (dueño, 2026-09-26): la del lunes es entre la jefa de proyectos y el equipo cuantitativo; la reunión debe proponer como participantes a quien preside y a quienes le responden (U33), sin mostrar reuniones que no le competen al dueño. | P15 | P2 | hecho |
| U37 | Plan a 1180 con el detalle abierto: 3 nombres de micro se cortan (medido en U31; ya pasaba antes de U35). Dar más ancho al nombre (p. ej. avisos más cortos o detalle más angosto) sin perder la alineación. | P17 | P2 | hecho |
| U30 | Botones deshabilitados que dicen por qué: todo primario deshabilitado (rutas y diálogos) explica el motivo junto al botón o en su ayuda («Escribe el título del riesgo», «Escribe la entrada»). Medir en rutas y en `qa:dialogos`; volverlo regla exigida. | P11 | P2 | hecho |
| U24 | Ordenar tablas: censo de tablas de ≥ 5 filas sin orden por columna (encabezado que ordena y dice el sentido con `aria-sort`). | P5 | P2 | hecho |
| U7 | Vistas guardadas: recordar por módulo el último filtro, la pestaña y el enfoque (Todo / Mi equipo / Yo) entre sesiones, en los ajustes locales. | P5 | P2 | hecho |
| U10 | Vistas múltiples: medir si `KanbanBoard` y la Línea de tiempo muestran el mismo conjunto que el plan (conteos por proyecto) y alinear filtros entre vistas. | P2 | P2 | hecho |
| U20 | Acciones rápidas en la fila del plan (duplicar macro o micro, «abrir en cronograma») al pasar el mouse o con el foco, sin abrir el diálogo. Duplicar pide confirmación antes de crear la copia (2026-09-27). | P8 | P3 | hecho |
| U22 | Jerarquía de acciones: censo por región de botones primarios (máx. uno) y de acciones destructivas (Eliminar, Quitar, Archivar, Finalizar) sin estilo de peligro o sin confirmación; dejarlo en cero y volverlo regla. | P19 | P1 | hecho |
| U3 | Orientación: encabezado de contexto «Proyecto › Sección» en las rutas de proyecto, con retorno a la lista. Medir: rutas profundas sin forma visible de saber el proyecto activo. | P9 | P1 | descartada (U0: 0 de 9 rutas de proyecto sin el proyecto a la vista) |
| U14 | Control y riesgos: los vacíos «No hay riesgos registrados. Registra el primero…» e historial de controles no traen el botón que nombran; verificar si la acción está a la vista y, si no, ponerla en el vacío. | P13 | P3 | hecho |
| U11 | Colaboración en contexto: historial de cambios y menciones visibles en el inspector de macro, micro y entregable (desde la bitácora existente). | P16 | P3 | hecho |
| U12 | Primer uso: pistas descartables en el primer ingreso a Plan, Cronograma y Reuniones (una frase y un botón), recordadas en ajustes locales. | P14 | P3 | hecho |
| U13 | Carga percibida: estados de carga o esqueleto en importación, respaldos y rutas pesadas; medir tareas largas (> 50 ms) al navegar. | P11 | P3 | hecho |

Cada unidad hecha puede abrir unidades nuevas (se numeran U14, U15…). El
diagnóstico U0 se repite cada diez unidades cerradas para que el loop no se
quede sin trabajo ni avance a ciegas.

## Decisiones abiertas

Ninguna. Respondidas por el dueño el 2026-09-26:

- U8: **opción C, completa**: botón «Seleccionar» en la barra del Plan que
  muestra casillas por fila; Mayús+clic extiende la selección; barra con
  cambiar responsable, cambiar esfuerzo y mover fechas N días, con resumen y
  Deshacer.
- U28: **A**: la columna «Estado de retiro» sale de Integrantes; el motivo
  pasa a la ayuda del botón Retirar.
- Historial por actividad: **A, completo** (fechas, responsable, esfuerzo,
  estado y nombre: qué, de → a, cuándo y quién según Mi perfil) → U31.

Respondidas por el dueño el 2026-09-25 (preguntas derivadas de Ramotion):

- Acciones más frecuentes: **abrir un proyecto, tocar el plan y revisar
  alertas** → U23 y U1 (abrir y buscar), U9 (plan), U4 (alertas) suben.
- Inicio: **fechas clave, avance de los proyectos y avance del equipo a su
  cargo** → U18.
- Edición: **explícita pero en el lugar** (Enter, doble clic o lápiz; un clic
  sigue mostrando el detalle) → U9. La regla de producto se mantiene.
- Avisos: **solo dentro de la app**, sin notificaciones del sistema → U4 en
  Estado y alertas.

## Registro

| Fecha | Unidad | Resultado | Commit |
|-------|--------|-----------|--------|
| 2026-09-25 | Plan | Loop declarado: 18 patrones, 15 unidades, reglas y límites de producto. | 13f75bf |
| 2026-09-25 | U0 | Censo `qa:usabilidad` (37 rutas, 92 filas de objetos). Orientación 0 faltas (U3 descartada); nombres accesibles 0; paleta: 0/5 búsquedas de macro, micro, entregable y acciones de crear (control «Registrar entrada»: 1); atajos anunciados 1 ruta, «?» sin ayuda; lote: 10 listas en 9 rutas sin selección múltiple; filtro: 2 listas; vacíos a revisar: 2 (U14). Siguen U1 y U2. | b7b17d8 |
| 2026-09-25 | U0b | Artículo leído del PDF: 6 patrones y 5 trampas contrastados. Nuevas U15–U20; U5 sube a P1; U1, U2 y U4 bajan a P2 (no vienen del artículo). Orden siguiente: U5, U15, U16, U17. | fe1ca7b |
| 2026-09-25 | U5 | Regla «leyenda» exigida en `qa:usabilidad` (ΔE76 < 10 entre partes; < 6 contra la pista; < 4 en rampas ordinales; forma o borde distintos cuentan): 23 pares en 9 rutas → 0 en 29 leyendas y anillos. Etapas en rampa seq-2→seq-4 (antes 6 colores ciclando: Inicio = Procesamiento); «Pendientes» con `--border-strong` como «Sin datos» (antes = pista, anillo de Carga «vacío»); Reunión de bitácora `--data-neutral` (= Observación); Proyección sin la serie accent (Renzo = Ulises); «Normal» de la escala con el borde de su celda. Mutante (Reunión = accent) en rojo con 2. Cierra V11 de `loop-pulido.md`. Hallada U21 (gates heredados en rojo). | fb057fa |
| 2026-09-25 | U0c | Artículo de Ramotion leído del PDF: 5 principios, 5 patrones, 6 errores. Nuevos P19 (jerarquía de acciones) y U22–U24; U1/U2 ganan una segunda fuente. Preguntas al dueño sobre acciones frecuentes, pantalla de inicio, edición en línea y avisos. | 5dfc379 |
| 2026-09-25 | Decisiones | Respuestas del dueño: frecuentes = abrir proyecto, tocar el plan, revisar alertas; inicio = fechas clave + avance de proyectos + avance de su equipo; edición explícita en el lugar; avisos solo en la app. Suben a P1 y al frente U18, U9, U23 y U1 (tras U21, gates en rojo). | c7b9e85 |
| 2026-09-25 | U21 | Gates en verde: `qa:estetica` alto 9 → 0 (botón de completar compacto 38 → 36 px, relleno 2 → 1 px); `qa:choques` 6 → 0: la cinta de compromisos es una franja fija opaca y lo que pasa por debajo queda tapado, no choca (el gate recorta cada pieza por las franjas `sticky` opacas; mutante con la cinta translúcida: 4 en rojo) y el Plan cabe entero a 1440×900 (relleno vertical de fase 12 → 8 px; 633/616 → 616/616). Hallada U25. | 25736b6 |
| 2026-09-25 | U18 | La app abre en Vista general (antes Línea de tiempo; `/`, `/panorama` y el módulo Panorama; Vista general pasa a primera sección). Antes: 5 bloques y ninguno de los 3 pedidos (fechas clave y equipo vivían en Coordinación). Ahora 5 bloques en el orden pedido: Fechas clave (30 días, vencidas primero; misma lectura y fila que Coordinación) · Avance de mi equipo (nuevo `avancePorPersona`: hechas/en curso/pendientes/vencidas por integrante de Mi equipo, +1 test) · Proyectos activos · Salud de cartera · 4 cifras en lista. Salen «Ejecución por proyecto» (repetía la columna Avance) y «Etapas del estudio» (queda en Por etapa); 2 cifras redundantes con el encabezado. Choques 0 (casi-cabe 14 y 6 px resueltos), estética clara/oscura, diálogos, jerga, usabilidad, kit 38 = 38, 451 tests. | b6ca946 |
| 2026-09-25 | U9 | Edición en la fila del plan (macros y micros, en sus 5 lugares): F2, doble clic o el lápiz (aparece al pasar o con foco) abren nombre, fechas (micro: fecha y 1 o 2 días) y responsable en la misma fila; Enter guarda, Escape cancela, «Más opciones» abre el formulario completo; un clic sigue abriendo el detalle. Guardado con aviso y Deshacer (`cambioDeshacible` + inverso), foco de vuelta a la fila, «Falta: …» si no se puede guardar; con varias personas el responsable queda para el formulario. Renombrar: antes 3 clics + diálogo (fila → Editar → Guardar), ahora F2 + Enter. `edicion-en-fila.js` (+4 tests). Atajos anunciados 1 → 2 (F2). Recorrido verificado a 1440 y 1180, 0 errores. | 0e178f3 |
| 2026-09-25 | U23 | Proyectos fijados: botón «Fijar / Fijado» (aria-pressed) en el encabezado de cada proyecto; se guardan en `data.ajustes.proyectosFijados` (con los datos y respaldos; el campo solo existe si hay alguno). Grupo «Fijados» primero en el selector de proyectos del riel (sin repetirse en Recientes ni en su estado; al buscar agrupa por estado) y «Proyectos fijados» primero en ⌘K. Abrir un proyecto fijado: selector 1 clic + ubicarlo en su grupo → primera opción. Hallado y corregido: la paleta decía «Panorama — undefined» y «Gestión del área — undefined» (ids de módulo viejos); regla exigida «paleta» en `qa:usabilidad` (mutante en rojo). +2 tests (selector y mutador). | 31f81bd |
| 2026-09-25 | U1 | ⌘K busca macros, micros y entregables de los proyectos en marcha (por su nombre o el del proyecto; la etiqueta dice tipo, código y fecha) y ofrece «Nuevo proyecto», «Registrar reunión de estatus» y «Ver lo que está por revisar». Destinos nuevos por URL: `?actividad=macro:ID|micro:ID` en el Plan (despliega, abre el detalle y enfoca la fila) y `?registrar=estatus` en Reuniones. Búsquedas de U0: 0/5 → 5/5, cada una con Enter a su destino verificado (0 errores). Regla exigida en `qa:usabilidad` que pide el tipo correcto de resultado (el primer mutante pasaba porque «Trabajo de campo» también halla el entregable; afinada, en rojo). | a584c73 |
| 2026-09-25 | U15 | Regla exigida «marca» en `qa:usabilidad`: toda pieza ≤ 20 px sin texto teñida con color de estado debe tener nombre, `title` o una palabra en su propia pieza o celda (el texto del resto de la fila no cuenta). Censo: 121 marcas en 37 rutas; con la versión laxa (3 niveles) 0 hallazgos pero el mutante pasaba; estricta (2 niveles) aparece 1: el punto de estado de cada paso de Etapa del estudio (la palabra estaba en un hermano) → ahora dice «Campo: etapa actual» al pasar el mouse. Resto: todas junto a su palabra («Pendiente», «Por cerrar», «Bien», nombre del entregable). Mutante (quitar «Pendiente» en Cierres del año) en rojo con 4. | be13dc1 |
| 2026-09-26 | U16 | Censo de 10 diálogos: 15 de 17 campos de fecha u hora sin ejemplo ni ayuda. Criterio del artículo: ayuda donde la fecha obedece a una regla que no se ve. `AppDateField` gana `ayuda` (línea bajo el campo + aria-describedby) y 6 campos la llevan: Inicio de la macro («Dentro de la fase: 20 jul → 11 set»), Fin de la macro («No antes del inicio; sus entregables toman esta fecha», + `min`), Fecha de la micro (rango de su macro), Fin de la fase (+ `min`), Fecha final del proyecto y Límite de propuesta (nueva y en edición). El resto (horas, fecha de una nota, «Primera reunión», ya explicada por su párrafo) se entiende solo. `qa:dialogos` suma macro, micro y fase y exige esa ayuda (mutante: 2 fallos). Hallada U26 (gate de choques en rojo por la fecha). | a73f87f |
| 2026-09-26 | U26 | «Próximos eventos» del Calendario: 4 filas de 48 px en 184 px (última cortada 8 px; 20 px en Cruces de agenda) → filas de alto estándar (40 px mín., 179/179, cabe entero a 1180 y 1440). Además, en la fecha final el proyecto es el título y «Fecha final · 30 set» va abajo (antes «Fecha final · Diagnóstico…» + «30 set · Diagnóstico de clim…»: el proyecto se truncaba dos veces), como en Coordinación. `qa:choques` 2 → 0. | ca5cc3f |
| 2026-09-26 | U17 | Matriz acción × vista: reordenar y mover entre fase/macro solo existen en el Plan (arrastre + ↑↓ + Deshacer); cambiar fechas = arrastre en el Cronograma y F2/diálogo en el Plan; etapa del estudio = arrastre o menú en «Por etapa» y arrastre o botón en Etapa del estudio; estado de actividad = el mismo control en todas; responsables = formulario en todas. Inconsistencia hallada: el Plan dejaba aviso con Deshacer tras arrastrar y el Cronograma y la etapa del estudio cambiaban datos en silencio. Ahora todo arrastre (y los botones y el menú de etapa) usan `aplicarConDeshacer`: «“Trabajo de campo” ahora va del 23 jul al 17 ago · Deshacer», «“Encuesta…” pasó a Supervisión · Deshacer»; Deshacer vuelve exacto (historial de etapas 1 → 1). `cambioDeshacible` gana `colecciones` (+1 test). Sin choques; 0 errores en los recorridos. | 9d74445 |
| 2026-09-26 | U22 | Censo en 37 rutas: primarios por región 0 casos reales (solo las píldoras de eventos del Calendario, falso positivo). Destructivos: 3 estilos para lo mismo (rojo fijo en Equipo, rojo al pasar en el resto, «Retirar a …» rojo y neutro en la misma vista) → uno: `IconButton danger` (neutro en reposo, rojo al pasar y ahora también con foco de teclado); Equipo 6 botones sin distinguir → 0, regla exigida «destructivo» en `qa:usabilidad` (mutante en rojo con 6). Confirmación proporcional: entregable, insumo, riesgo, entrada de bitácora, grupo e integrante ya confirmaban; «Eliminar partida» y «Eliminar categoría» borraban al instante sin volver atrás → ahora con Deshacer. Hallado: dentro de un diálogo modal el aviso flotante queda detrás y no se puede pulsar; en Catálogos el aviso con Deshacer va dentro del diálogo. | 6fdc672 |
| 2026-09-26 | U0 (2.ª) | Diagnóstico repetido tras 11 unidades (tabla «Diagnóstico 2»): 4 reglas nuevas exigidas en 0, paleta 5/5, gates en verde; pendientes reales: lote (U8, espera decisión), atajos con «?» (U2), bandeja de alertas (U4), 2 filtros y 2 vacíos. Orden P2 según las acciones frecuentes del dueño: U4, U2, U25, U6, U19, U24, U7, U10, U8. | 6739d97 |
| 2026-09-26 | U4 | La bandeja ya existía (F5: «Por revisar» + alertas por urgencia con Yo / Mi equipo), pero no había marca en la navegación, que es lo que el dueño eligió («bandeja y marcas en la navegación, sin interrumpir»). Ahora: `urgentesDeMiEquipo` (+1 test) cuenta solo lo crítico de Mi equipo (o de la cartera sin perfil); el ícono de Panorama lleva la cifra («Panorama · 4 para atender hoy») y «Estado y alertas» en su panel también, y abre la bandeja ya filtrada (`?alcance=mi-equipo`). Antes: 3 pasos desde otra pantalla (Panorama → Estado y alertas → Mi equipo) y ninguna señal; ahora la cifra se ve desde cualquier pantalla y 1 clic lleva a la bandeja. Contraste de la marca 6,3:1 en claro y oscuro. | d9356db |
| 2026-09-26 | U2 | Hoja «Atajos de teclado»: se abre con «?» (no mientras se escribe ni con otro diálogo abierto), desde «Más opciones» del riel y con ⌘K › «Ver atajos de teclado». Lista solo atajos verificados en el código (`lib/atajos.js`, +2 tests): ⌘K, ?, Esc; F2, Enter/Esc, ↑↓ y ⌘Z en el Plan; Enter y Alt(+Mayús)+←/→ en el Cronograma; @ $ / # en las notas; flechas del selector; ⌘ o Ctrl según el sistema. `aria-keyshortcuts` en el botón Buscar y en las barras del Cronograma (anunciados 2 → 4). Hallado y corregido: Enter en ⌘K no hacía nada cuando el filtro dejaba pocas opciones (la paleta de Astryx conservaba un índice activo inexistente); ahora elige la primera visible. Regla exigida «atajos» en `qa:usabilidad` («?» y Enter en la paleta; mutante en rojo). | a914e0e |
| 2026-09-26 | U25 | Causa: las micros de una macro viven en su tarjeta (borde + relleno) y las sueltas no. Ahora «Micros sin macro» usa la misma tarjeta y gana lo que le faltaba (ícono para vincular un entregable y sus entregables debajo). Medido (x en px, normal / suelta): marca 158/149 → 158/158, esfuerzo 1266/1311 → 1266/1266, responsables 1326/1371 → 1326/1326, vincular 1362/— → 1362/1362. La tarjeta sumaba 18 px y el Plan volvía a desplazarse 11 px (casi-cabe): relleno vertical de la tarjeta de sueltas 8 → 4 px y título más cerca; cabe entero. | 5372725 |
| 2026-09-26 | U6 | Censo: 55 mutadores llamados desde la interfaz. Ya tenían Deshacer o confirmación: movimientos y edición en fila del Plan, arrastres del Cronograma, etapa del estudio, partidas, categorías, registro de reuniones, borrados (confirmación), estado del proyecto (confirmación), Mi perfil. Faltaba lo más frecuente del plan: marcar realizada, reabrir y cambiar el estado de una macro o micro (15 llamadas en 5 lugares: 4 del Plan y el detalle del Cronograma). Ahora `accionesRealizacion` deja «“Capacitación de encuestadores” quedó realizada · Deshacer» (y «se reabrió», «pasó a en curso»); Deshacer vuelve exacto (verificado, 0 errores). Lo que queda (feriados, riesgos y subtareas en línea, oportunidades) → U27 (P3). | 4e7399a |
| 2026-09-26 | U19 | Censo de columnas de las listas de objetos en 37 rutas (nombre / responsable / fecha): Proyectos activos, Plan, alertas, Coordinación, Decisiones y Disponibilidad ya los tenían. Faltaba el responsable en dos: filas de Entregables (ahora avatares de quién lo entrega junto a su fecha, «Sin responsable» si no hay) y Actas de cierre del año (columna «Coordina», de la función Coordina del proyecto; en `?demo` los 4 dicen «Sin coordinación», dato real). Integrantes queda como U28 (columna de retiro repetida). Verificado a 1440 y 1180, 0 errores. | 6c1f6b6 |
| 2026-09-26 | U24 | Ninguna tabla se podía ordenar. Pieza común: `ordenarFilas` (español sin tildes ni mayúsculas, números, vacíos al final, estable; +2 tests), `ColumnaOrdenable` (botón en el encabezado con flecha y `aria-sort`) y `useOrdenTabla`. Aplicada a las tablas largas de objetos: Integrantes (nombre, cargo, grupo, proyectos, actividades), Cobertura de datos e Indicadores (N.º, nombre, % completo / valor, estado / fuente) y Registro de decisiones (fecha, proyecto, decisión, responsable). Integrantes: las cifras + flecha no cabían (97 px en 72) → columnas de cifras más anchas y Grupo 17→15 %, Estado de retiro 19→16 %; nombres sin cortar a 1440. Regla exigida «orden» en `qa:usabilidad` (tablas de ≥ 5 filas; fuera las de lector de pantalla, edición en celda y grillas de tiempo); el primer mutante pasaba porque la exclusión «grilla» miraba el encabezado fijo; corregida, en rojo. | 84f9d90 |
| 2026-09-26 | U7 | La app recordaba la última sección de cada módulo pero no su vista: los filtros (`alcance`, `aprobados`) y modos (`modo`, `enfoque`, `panel`) se perdían al volver por el riel o al recargar. `vistas-recordadas.js` (+3 tests) guarda por sección solo los parámetros de vista (nunca los de un solo uso: `nuevo`, `actividad`, `registrar`, `entregable`…) y los repone al entrar a la sección sin parámetros; un enlace a un objeto concreto manda sobre lo recordado (un filtro podría esconderlo); elegir «Todo» se respeta. Verificado: Mi equipo → otro módulo → volver = Mi equipo; también tras recargar. Efecto en QA: el escenario de Bitácora pide su vista explícita (`?modo=diario`). | 93576f6 |
| 2026-09-26 | U10 | Mismo conjunto en todas las vistas: por proyecto, Plan = Cronograma (3/6, 1/0, 2/0, 2/1 macros/micros); la Línea de tiempo suma 8 macros y 7 micros = total; Vista general, Por etapa, Línea de tiempo y Coordinación listan los mismos 4 proyectos. Filtros no alineados: «Solo aprobados» existía en Estado y alertas, Coordinación y Bitácora pero no en la Línea de tiempo (el foco del dueño son los aprobados). Ahora sí: `proyectosCronogramaVisibles({ soloAprobados })` (+1 test) y un botón junto a «Fuera de fecha» que usa el mismo `?aprobados=1` (y se recuerda, U7). Verificado: 4 → 3 proyectos, se mantiene al volver. | 0bfc912 |
| 2026-09-26 | U27 | Resto del censo de U6, con aviso y Deshacer (`aplicarConDeshacer`): estado de un insumo (Pendiente ↔ Recibido), avance de estado del entregable desde su chip en el Plan, selectores de un riesgo (probabilidad, impacto, responsable, estado; título y mitigación se escriben y no lo necesitan), cambio de estado de una oportunidad al arrastrarla, y «Quitar» feriado (marcarlo ya pasa por un formulario; su aviso además tapaba «Quitar»). Los feriados no tienen id: deshacer tras otros cambios vuelve a marcar solo ese día con su nombre. El ciclo de estado del entregable en Insumos y entregables ya pedía confirmación. No hay subtareas en la interfaz (el censo se refería a insumos y entregables). Verificado en `?demo`: insumo, estado e impacto del riesgo y feriado vuelven exactos, 0 errores; el chip del Plan no aparece en la demo (ningún entregable vinculado) y usa el mismo camino. | 02e007a |
| 2026-09-26 | U20 | La fila del Plan solo ofrecía el lápiz (U9); duplicar obligaba a crear desde cero y ubicar una actividad en el Cronograma, a buscarla. Ahora, junto al lápiz y con la misma regla (a la vista al pasar o con foco): «Duplicar» (micros y macros sin micros; `duplicarActividad`, +2 tests: copia pendiente, sin predecesora ni entregables, justo debajo; aviso con Deshacer y foco en la copia) y «Ver en el cronograma» (`?actividad=kind:ID`: el Cronograma quita filtros que la esconderían, abre su detalle y deja la barra a la vista con foco; el parámetro se retira). Verificado a 1440 y 1180, 0 errores. | 01df5db |
| 2026-09-26 | U0 (3.ª) | Diagnóstico tras 10 unidades (tabla «Diagnóstico 3»): gates en verde, 4 atajos anunciados y «?» con ayuda, 0 tablas sin orden, cambios de un clic sin Deshacer de ~20 a 1 (nueva U29, P2: «Aplicar» el estado sugerido); los 2 «filtro» restantes son falsos positivos; U14 sube por ser falta medida. Esperan decisión: U8 y U28. Orden: U29, U14, U11, U12, U13. | 301b2a7 |
| 2026-09-26 | U29 | Antes: «Aplicar» el estado sugerido guardaba con 1 clic, sin confirmación ni Deshacer; elegir el mismo estado en las tarjetas pedía confirmación (2 clics). Ahora «Aplicar» abre la misma confirmación («Pasar a Ejecución», estado actual → nuevo) y la ayuda lo dice; la sugerencia solo puede ser Ejecución (`detectarProyecto`), así que el cierre no se salta. Caso nuevo en `qa:dialogos` (Aplicar → título del diálogo); mutante: sin el arreglo, 2 fallos. Verificado en `?demo`: Iniciado → confirmar → Ejecución, 0 errores. | 2d4374f |
| 2026-09-26 | U14 | Antes: a 1180 el vacío «No hay riesgos registrados. Registra el primero…» nombraba un formulario que quedaba bajo el desplazamiento de la tarjeta (campo «Nuevo riesgo» fuera de la vista; a 1440 sí se veía). Ahora el vacío trae «Registrar el primer riesgo», que lleva el formulario a la vista y enfoca el título: 1 clic y el campo queda visible y con foco a 1440 y 1180, 0 errores. El vacío del historial («Aquí verás cada cambio de estado de los controles») es una lectura: su acción (cambiar el estado de un control) está a la vista al lado; queda como está. Censo de vacíos: 11 → 10, todos lecturas. | 209a202 |
| 2026-09-26 | U11 | Antes: lo dicho en la bitácora sobre una macro, micro o entregable (referencias «#» del editor) no se veía en su detalle: 0 de 3 lugares. `mencionesDe` (+2 tests) junta las líneas que nombran la pieza, en texto legible, con fecha y autor, la más reciente primero; `MencionesBitacora` muestra las 3 últimas y «y N más». Va en el detalle de macro y micro del Plan y en el despliegue de historial del entregable (su ayuda ahora dice «historial de estados y menciones»). Sin mención: una línea que explica que «#» la vincula. Verificado de punta a punta en `?demo` (nota con #Trabajo de campo y #Informe… → aparece en ambos) a 1440 y 1180, 0 errores. El historial de cambios por actividad no existe en el modelo (solo realización y el historial de estados del entregable, ya visibles); queda fuera. | 193a64b |
| 2026-09-26 | U12 | Antes: el Plan mostraba siempre un párrafo de 58 palabras (4 líneas a 1180) y el Cronograma no explicaba ni el clic, ni el arrastre, ni Alt + flechas; Reuniones ya tenía su guía de 3 pasos mientras no hay reuniones (se deja). Ahora `PistaPrimerUso`: una frase y «Entendido», recordada por equipo en el almacenamiento local (`pistas.js`, +2 tests; tolera JSON roto y almacenamiento lleno). Plan: «Fase → macro → micro… ⠿ para mover, F2 o doble clic edita» (reemplaza el párrafo fijo); Cronograma: «Clic abre el detalle; arrastrar o Alt + flechas mueve; cada cambio deja Deshacer». Verificado a 1440 y 1180: pista de 50–53 px, desaparece con 1 clic y no vuelve al recargar; 0 errores. El kit visual pidió 2 px en el borde (3 px no está gobernado). | d772ceb |
| 2026-09-26 | U13 | Medida real: el «cargaMax» del censo era la espera fija (700 ms). Nuevo `qa:carga` (build de producción en `vite preview`, cartera de demostración sembrada en una página nueva, tareas largas por ruta en el 2.º recorrido): 2 de 35 rutas con alguna tarea > 50 ms — Cronograma ~65 ms y Línea de tiempo ~60 ms —, el resto 0. En desarrollo daban 326 y 346 ms, pero el perfil mostró que es costo de React en desarrollo (`jsxDEV`). Estados de carga ya presentes: módulos («Cargando…»), importación («Interpretando…»), respaldos (lista y «Procesando…» al restaurar). Probé adelantar el ajuste de escala del Gantt (`useLayoutEffect`): no bajó la tarea ni había salto pintado (18 px desde el primer cuadro), así que se descartó. Regla exigida: ninguna tarea > 150 ms (ruido observado hasta ~115); mutante de 200 ms en Calendario → 2 rutas en rojo. | bc5e4f7 |
| 2026-09-26 | U0 (4.ª) | Diagnóstico adelantado (solo quedaban U8 y U28, ambas esperando decisión). Tabla de patrones puesta al día: 16 presentes, P11 y P16 parciales, P6 ausente. Censo nuevo de botones deshabilitados sin motivo: 3 en rutas (Roles ×2, «Registrar riesgo») y ≥ 10 en formularios por código → U30 (P2). P16: el historial de cambios por actividad no existe en el modelo; queda como decisión de datos. | ff6442a |
| 2026-09-26 | U30 | Antes: 3 botones deshabilitados sin motivo en rutas (Roles ×2, «Registrar riesgo») y 10 de 17 diálogos de `qa:dialogos` con el primario apagado sin decir por qué (evento, integrante, grupo, oportunidad, reunión de estatus y particular, proyecto, fase, macro, micro; los 4 últimos ya mostraban «Para … falta: …» pero sin enlazarlo al botón). Ahora `AvisoFaltante` es común (con `id`) y `motivoFaltante` enlaza el botón (aria-describedby + ayuda «Falta: …»); las reuniones enlazan su resumen, que ya decía qué falta; «Buscar datos clave», riesgo y recurso técnico dicen el motivo en su ayuda. Bitácora «Registrar entrada» entra como caso nuevo. Reglas exigidas: `qa:usabilidad` «deshabilitado» (0 en 37 rutas) y `qa:dialogos` «deshabilitado sin motivo» (0 en 18 diálogos × 2 tamaños); mutantes: sin la ayuda del riesgo → FALLA deshabilitado 1; sin enlace en la macro → 2 diálogos en rojo. Verificado a 1440 y 1180, 0 errores. | 57812ee |
| 2026-09-26 | U28 | Decisión del dueño (A). Antes: 7 columnas, «Estado de retiro» con «Reasígnalas antes de retirar» en 5 de 5 filas del `?demo`. Ahora 5 columnas de datos (integrante, cargo, grupo, proyectos, actividades) + acciones; el motivo va en la ayuda del botón Retirar deshabilitado («Tiene 7 actividades: reasígnalas antes de retirar») y un integrante retirado lleva la marca «Retirado» junto al nombre (su historial en la ayuda). Cargo 13→15 %, grupo 15→18 %; 0 nombres cortados a 1440 y 1180. La regla de retiro, los responsables históricos y la bitácora no cambian. | 4aac979 |
| 2026-09-26 | U32 | Pedido del dueño: los cargos son Practicante, Analista, Consultor, Jefe(a) de proyectos y Especialista (planilla permanente). Antes existían 3 + «Cargo por confirmar». Ahora `ROL_LABEL` tiene los 5 (el selector de Integrantes sale de ahí), `ROLES_DE_ROTACION` marca practicante y consultor para usos futuros (retiro y reasignación), avatar de jefatura relleno con el color de marca y de especialista neutro con borde de tinta (en `arttracker.css`: theme.css está congelado). +1 test (se guardan; un cargo desconocido queda por confirmar). Verificado en claro y oscuro, 0 errores. Se abre U33 (jerarquía de equipos). | a840a4f |
| 2026-09-26 | U8 | Decisión del dueño (C completa). Antes: asignar 3 micros a otra persona = 3 ediciones (abrir, cambiar, guardar ×3); ninguna selección múltiple. Ahora «Seleccionar» en la barra del Plan muestra una casilla por fila; Mayús + clic marca un tramo (y, fuera del modo, entra al modo con esa fila); en el modo, un clic en la fila marca en vez de abrir el detalle; Esc termina. Barra fija con Asignar responsable, Aplicar esfuerzo (1–10) y Mover fechas ± N días, cada botón apagado dice qué falta (U30). `lote.js` (+4 tests): mover una macro arrastra sus micros no marcadas y nada se mueve dos veces; la macro con micros no toma esfuerzo y el resumen lo dice. Un solo aviso con resumen y Deshacer («3 micros pasan a Kamila»). Medido: 3 micros → 1 casilla + Mayús + clic + Asignar. Hoja de atajos con Mayús + clic y Esc. Verificado a 1440 y 1180, 0 errores. | b6f8648 |
| 2026-09-26 | U34 | Revamp de la cabecera del Plan (pedido del dueño). Antes: 167 px con la pista y 106 sin ella, botones en 2 filas a 1440 y 1180, cifras en 4 tarjetas con la mitad derecha vacía, «2 fases» repetido en el título de la jerarquía. Ahora una barra (`role=toolbar`) como la del Cronograma: Nueva fase │ Contraer todo · Seleccionar · Ordenar fases │ Programar fechas y dependencias, y a la derecha «2 fases 3 macros 6 micros 1 entregable» en línea; la pista es una línea bajo la barra, sin caja propia. 87 px con pista y 46 sin ella, 1 fila de botones a 1440 y 1180, claro y oscuro; en marco angosto las cifras bajan a su línea. Gates en verde. | 7df1287 |
| 2026-09-26 | U35 | Revamp de las tarjetas de macro (pedido del dueño). Antes: la fecha de cada fila empezaba donde terminaba su nombre (x de 283 a 405 px en la misma tarjeta) y el aviso «Vencida» igual; «Micro» encima de cada micro aunque ya cuelga de «Macro · 3 micros»; guía lateral con cortes entre micros; tarjeta con fondo tintado y radio de 14 px. Ahora nombre, fechas y avisos en columnas fijas (320 · 112 · 120 px): fechas de macro y micro a 2 px entre sí a 1440 y 1180, la fecha de la macro en la línea de su nombre; micros en una sola línea; guía continua; tarjeta en superficie plana con radio de control. «Micros sin macro» igual. 0 nombres cortados; gates en verde. | be577dd |
| 2026-09-26 | U33 | Pedido del dueño: jerarquía del equipo. Datos: `jefeId` en integrantes y en grupos; a quién responde una persona = el suyo o, si no, el de su grupo; hacia arriba se obtiene la cadena (la jefa → el analista → equipo cuantitativo). `jerarquia.js` (+4 tests con el caso real) y `asignarJefe` / `asignarJefeDeGrupo` (+1 test: sin ciclos, sin retirados, `null` quita); la migración conserva el `jefeId` de los grupos. «Mi equipo» suma a quienes le responden a uno, directos e indirectos (+1 test: la jefa ve cuali y cuanti; el analista, su cuanti). Interfaz, tras dos correcciones del dueño: no es una sección propia sino una ventana «Estructura del equipo» que se abre desde Integrantes, y el verbo es «responder» («Equipo cuantitativo responde a Gonzalo»). Árbol que se arma arrastrando personas sobre personas y grupos sobre personas; panel de la derecha para hacerlo sin arrastrar; un ciclo se rechaza con motivo («No se puede: Diana Rivas responde a Gonzalo»); aviso con Deshacer dentro de la ventana. Verificado a 1440 y 1180, 0 errores. Pendiente para después: que la reunión de estatus del lunes tome sus participantes de esta estructura (jefa + equipo cuantitativo). | 1dd8dd0 |
| 2026-09-26 | U31 | Decisión del dueño (A, completo). Antes: 0 registros de quién cambió fechas, responsable, esfuerzo, estado o nombre de una actividad. Ahora cada macro y micro guarda `historial` (qué, de → a, cuándo y quién según Mi perfil; tope 40 por actividad), anotado dentro de `updMacro`, `updMicro` y los mutadores de realización: cubre formulario, edición en fila, arrastres del Plan y del Cronograma, lote y realización; Deshacer retira la entrada con el cambio (el registro va dentro del mismo mutador). `historial-actividad.js` (+4 tests). «Cambios recientes» (5 últimos y «y N más») en el detalle del Plan y del Cronograma. Verificado: mover + asignar en lote + renombrar en fila → 3 entradas con autor. De paso: a 1180 con el detalle abierto las columnas de U35 cortaban también las macros; con el Plan angosto se ajustan a su contenido (mismos 3 nombres cortados que antes de U35). Gates en verde. | bced24f |
| 2026-09-26 | U36 | Antes: la reunión de estatus recorría todos los proyectos operativos, no decía quién participa y proponía como invitados a los coordinadores de todos los proyectos aprobados. Ahora, con perfil y estructura (U33): `equipoDeLaReunion` (preside la persona a quien uno responde; participan uno y quienes le responden), el recorrido se limita a los proyectos donde el equipo tiene función o actividades y los demás quedan plegados en «De otros equipos (N)»; el diálogo lo dice arriba («Preside Laura Paz · Participan …»); quien registra por defecto es uno mismo; programar la reunión semanal propone a quien preside y al equipo. Sin perfil ni estructura, todo sigue como antes. +2 tests (caso del dueño: el cualitativo queda fuera). Verificado en `?demo` armando la estructura, a 1440 y 1180, 0 errores. | df6b46f |
| 2026-09-26 | U37 | Antes: a 1180 con el detalle abierto, 3 nombres de micro cortados («Capacitación de …»). Con el Plan angosto (contenedor ≤ 820 px) el nombre ocupa toda la línea y la fecha y los avisos bajan a una segunda línea debajo; con el Plan ancho sigue la alineación en columnas de U35. 0 nombres cortados a 1440 y 1180, con y sin detalle. Gates en verde. | 52ef534 |

| 2026-09-26 | U0 (5.ª) | Tablero vacío tras 10 unidades (U30, U28, U32, U8, U34, U35, U33, U31, U36, U37). Censo de usabilidad igual al anterior. Censos nuevos de contenedores: anidación de 3 niveles solo en el radar de Oportunidades (intencional); «mini tarjetas de cifras» en 11 rutas de 9 pantallas → U38 (P1), empezando por Control y riesgos y Reuniones. | 885dd80 |
| 2026-09-26 | U38 | Cifras en línea en vez de mini tarjetas (sigue a la queja del dueño sobre la cabecera del Plan). Estilo común `.cifras-en-linea` («número + palabra»), que ahora usa también el Plan. Control y riesgos: la franja con 3 recuadros pasa a una barra como la del Plan («17% de controles cumplidos ▬ · 0 controles bloqueados · 0 de nivel de riesgo · 0 riesgos abiertos»), 36 px a 1440. Reuniones, Cierres del año y Cobertura de datos: 3–4 tarjetas anchas con un número cada una → una franja de 38 px. Seguimiento de la bitácora: 3 recuadros que repetían el «Abiertos 2» del título → una línea, sin la burbuja duplicada. Coordinación: tarjetas apretadas → cifras en línea. Presupuesto: los montos conservan su tamaño (son el dato de la vista) pero en una banda con divisores, sin tarjeta dentro de tarjeta. Resumen lateral del Calendario: se deja (2×2 en un panel angosto se lee bien). De paso, en Control y riesgos el panel «Datos de cierre» quedaba a 21 px de caber (casi-cabe); la columna derecha reparte ahora el alto por mitades. Gates en verde. | f584ed6 |
| 2026-09-26 | U0 (6.ª) | Tablero vacío tras U38. Censo de usabilidad igual al diagnóstico 5. Censo nuevo sobre `qa:truncados`: textos cortados sin forma de leerlos completos, 9 a 1440 y 26 a 1180 → U39 (P1); P17 pasa a parcial. | 426b150 |
| 2026-09-26 | U39 | Antes: 9 textos cortados a 1440 y 26 a 1180 sin forma de leerlos completos (códigos y clientes en Vista general, datos de proyecto en Línea de tiempo y Cronograma, Coordinación, Estado y alertas por proyecto, Disponibilidad). `texto-cortado.js` (+3 tests), instalado una vez en la app: al pasar el mouse sobre un texto con elipsis que de verdad se corta, pone el completo en `title`; lo quita si vuelve a caber y no pisa un `title`, nombre accesible o Tooltip de Astryx existentes. `qa:truncados` cuenta ahora los cortados sin leerse completos: 0 a 1440 y 1180 (mutante sin instalarlo: 21). Disponibilidad: «Acciones» con ancho fijo de 144 px; el botón «Jornada regular» ya no se corta (5 → 0) y la tabla sigue dentro de la tarjeta (816 de 828 px). Gates en verde. | 7ee1522 |
