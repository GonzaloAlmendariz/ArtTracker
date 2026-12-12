# Loop de pulido: pendientes, jerga y estética

Estado vivo del loop indefinido declarado el 2026-09-24. Cada vuelta lee este
archivo, toma **una** unidad del tablero, la cierra con sus gates y un commit
atómico, y anota el resultado en el registro del final. No hace push: el push
lo pide el usuario.

## Reglas de cada vuelta

1. **Elegir** la primera unidad `pendiente` del tablero, en orden de prioridad
   (P1 antes que P2). Si está bloqueada por una decisión del usuario, pasarla a
   «Decisiones abiertas» y tomar la siguiente.
2. **Acotar** (scope-lock breve): archivos, fuera de alcance, cómo se medirá.
3. **Medir antes**: correr el gate de su arista y guardar el hallazgo con
   número (px, contraste, conteo). Un hallazgo sin número no cuenta.
4. **Corregir** lo mínimo que lo resuelve, con tokens y componentes existentes.
5. **Mutante**: revertir el arreglo y comprobar que el gate vuelve a rojo; si
   no vuelve, el gate tiene un hueco y se corrige primero el gate.
6. **Gates completos**: `npm run build`, tests de `lib` y de Electron, agentic
   `--check`, kit visual sin fallos nuevos (línea base: 41 heredados) y
   `check:tokens`, `qa:choques`, `qa:dialogos`, `qa:jerga` y `qa:estetica`.
7. **QA visual** en tema claro con `?demo`, a 1440×900 y 1180×720; nunca datos
   reales ni acciones destructivas confirmadas.
8. **Commit** atómico en español y **registro** de una línea abajo.

Parar el loop solo si: el usuario lo pide, un gate falla por algo que no se
puede resolver sin una decisión suya, o el tablero queda vacío y la última
pasada completa de los tres gates sale limpia.

## Arista A · Pendientes heredados

| # | Unidad | Prioridad | Estado |
|---|--------|-----------|--------|
| A1 | Diálogos: el foco cae en el título, no en el primer campo. Llevarlo al primer campo editable en todos (AppDialogHeader / wrapper común). | P1 | hecho |
| A2 | Salud de cartera y Centro de atención: sus detalles son regiones, no inspector. Decidir y, si procede, pasar a ReadInspector con cerrar y Escape. | P2 | hecho |
| A3 | Proyección de carga: el mapa de esfuerzo muestra 3 personas antes de hacer scroll; revisar el reparto de alto entre mapa y tarjetas. | P2 | hecho |
| A4 | Por etapa (Vista general): «Etapa disponible» se ve más grande que las tarjetas; igualar jerarquía de las columnas vacías. | P2 | hecho |
| A5 | Botones Astryx de mayor cuerpo junto a botones propios («Revisar ajuste», «Nuevo grupo»): una sola escala de botón. | P2 | hecho |
| A8 | Calendario: los diálogos de comité (reprogramar, reconvocar, cancelar, lugar y enlace) y el dossier no se pueden abrir: sus manejadores no llegan al inspector. | P1 | hecho |
| A9 | Decisiones: «Programar comité» falla en silencio (el mutador rechaza ítems sin un responsable único) y aun así muestra el aviso de éxito. | P1 | hecho |
| A11 | Calendario: confirmar asistencia y elegir quién conduce no tienen control en la interfaz (la CSS los prevé; Decisiones no los ofrece). | P1 | hecho (con A8) |
| A10 | Calendario a 1180 px: la segunda línea de «Próximos eventos» queda recortada. | P2 | hecho |
| A12 | `qa:choques` no vio A10: el texto salía de su fila hacia el relleno de la siguiente sin pisar otra tinta. Regla nueva «desborda». | P1 | hecho |
| A13 | El `?demo` no trae comités: ningún gate medía la ficha del comité ni Decisiones con reunión programada. | P1 | hecho |
| A14 | `qa:estetica --tema dark` dio una vez 12 hallazgos de `grafico` y luego 4 pasadas limpias; no se guardó el detalle. Reproducir con `--json` y hallar la causa (¿medición durante una transición o recarga de HMR?). | P2 | hecho |
| A15 | Agenda: la fila con estado («Vigente») tenía 7 piezas en una grilla de 6; la flecha caía a otra línea y los avatares se salían de la tarjeta (y su pila no se superponía por un `margin-left` inválido). Hallado en las capturas; ningún gate lo veía. | P1 | hecho |
| A16 | Anillos: el texto del centro montaba sobre el trazo (lo vio el dueño en las capturas). `qa:choques` excluía `.anillo-centro` de «choque» y no lo medía de otro modo. | P1 | hecho |
| A7 | Roles del proyecto: ~~la tarjeta «Recopilador» pierde su borde~~ (hecho con A4) y las siete tarjetas vacías ocupan mucho alto con fondo ámbar; compactar el estado vacío. | P2 | hecho |
| A6 | Importación de Excel: un libro sin sharedStrings/styles rompe con «readFiles(...).then». Mensaje claro en vez del error de la librería. | P2 | hecho |

## Arista B · Jerga

ArtTracker es una herramienta para gestionar proyectos de investigación: la
interfaz habla como habla un equipo que planifica, asigna y entrega. Se
evitan la jerga de consultoría, las metáforas de producto y el «slop»
(frases de relleno que suenan a informe y no dicen qué hacer).

Criterios:
- Una etiqueta dice **qué es** o **qué pasa al pulsar**, no una metáfora
  («Radar comercial» → «Oportunidades»; «hogar» → «donde se edita»).
- Sin adjetivos de relleno: «gobernado», «transversal», «vivo», «canónico»,
  «operativo» solo si distinguen algo real.
- Un concepto, una palabra en toda la app (glosario abajo).
- Ayudas y vacíos: una oración que diga qué hacer, no por qué el sistema es
  sofisticado.
- Se conservan los términos del dominio: macro, micro, fase, entregable,
  insumo, compromiso, bitácora, acta, Pulso.

| # | Unidad | Prioridad | Estado |
|---|--------|-----------|--------|
| B1 | Gate `qa:jerga`: recorre todas las rutas (como `qa:choques`), extrae el texto visible, `aria-label` y `title`, y falla ante términos de una lista vetada; lista «a revisar» como aviso. Incluir conteo mínimo de textos medidos. | P1 | hecho |
| B2 | Censo: inventario de todas las etiquetas por módulo con su propuesta en lenguaje llano (en `docs/tecnico/censo-jerga.md`) antes de tocar código. | P1 | hecho |
| B3 | Panorama (Vista general, Indicadores, Oportunidades, Coordinación, Estado y alertas). | P1 | hecho |
| B4 | Proyectos (ficha, fase, roles, plan, cronograma, insumos, presupuesto, control, cierre). | P1 | hecho |
| B5 | Equipo y Proyección de carga. | P2 | hecho |
| B6 | Calendario y comités («Alistamiento gobernado», «Agenda congelada», «Decisión gobernada»…). | P2 | hecho |
| B7 | Gestión del área (Bitácora, Reuniones, Decisiones, Cierres, Cobertura de datos). | P2 | hecho |
| B8 | Toasts, confirmaciones y mensajes de error. | P2 | hecho |

Glosario (se completa en B2):

| Evitar | Usar |
|--------|------|
| Radar comercial | Oportunidades |
| hogar (del dato) | donde se edita |
| Lectura seleccionada | Día seleccionado |
| Alistamiento / Decisión gobernada | (describir la acción) |
| Superficie | (nombre concreto de la vista) |

## Arista C · Estética, UI y UX

Criterios medibles (los fija C1 y los hace cumplir C2–C3):
- **Radios**: escalera de cuatro peldaños por nivel de superficie:
  interior (chips, inputs pequeños), control, tarjeta/región, píldora.
  Hoy hay ocho peldaños (6, 8, 10, 12, 14, 16, 20 px y píldora) más valores
  sueltos (2px, 50%, 24%).
- **Sombras**: escalera por elevación (plano · levantado · flotante ·
  diálogo). Un nivel anidado no suma borde y sombra; las listas en filas no
  llevan sombra. Hoy hay 112 valores distintos de `box-shadow` y solo unos
  47 usos van por token.
- **Contraste**: texto ≥ 4,5:1 (≥ 3:1 en texto grande o de 14 px en negrita),
  medido en tema claro y oscuro, con capas translúcidas compuestas.
- **Geometría**: alturas de control de una sola escala; iconos del mismo
  trazo; gaps en la escala de espaciado; texto con aire de ≥ 8 px dentro de
  su región.
- **Jerarquía**: un título por región; cifras héroe solo en la banda de
  indicadores; el color de estado solo donde hay estado.

| # | Unidad | Prioridad | Estado |
|---|--------|-----------|--------|
| C1 | Contrato de geometría: fijar escaleras de radio, sombra y alto de control en `tokens.css`/`theme.css` y en la guía de UI. | P1 | hecho |
| C2 | Gate `qa:estetica` (estilo computado por ruta): radios y sombras fuera de escalera, borde+sombra anidados, alturas de control fuera de escala, contraste de texto (claro y oscuro). Con conteos mínimos. | P1 | hecho |
| C3 | Migrar sombras a la escalera (módulo por módulo, empezando por los de más valores sueltos). | P1 | hecho |
| C4 | Migrar radios a la escalera. | P2 | hecho |
| C5 | Contraste: corregir lo que C2 marque, empezando por textos `--text-faint` sobre superficies tintadas. | P1 | hecho |
| C6 | Tema oscuro: repasar las mismas rutas con el gate en oscuro. | P2 | hecho |
| C9 | Contraste no textual (≥ 3:1): íconos de proyecto, rombos y marcas de estado, sobre todo en oscuro. Medirlo en `qa:estetica`. | P2 | hecho |
| C8 | Alto de control en la escala 24 · 28 · 32 · 36 · 42. | P2 | hecho |
| C7 | Microinteracciones: hover, foco y presión coherentes en filas, tarjetas y botones (misma duración y curva). | P3 | hecho |

## Arista V · Revisión visual a ojo (2026-09-25)

El dueño vio en las capturas defectos que los gates no veían. Dos revisores
recorrieron todas las rutas a 1440×900 y 1180×720 (DPR 2) y reportaron 51
hallazgos con evidencia (`scratchpad/revision-a|b`). Cada arreglo de un P1
lleva regla de gate o comprobación medible.

| # | Hallazgo | Prioridad | Estado |
|---|----------|-----------|--------|
| V1 | Diálogos de formulario: en ventana baja el botón principal queda fuera de alcance (Nuevo evento a 1440 y 1180, Nuevo proyecto a 1180). | P1 | hecho |
| V2 | Cronograma y Línea de tiempo: el rombo de fecha final tapa el «0%» de la barra de proyecto. | P1 | hecho |
| V3 | Oportunidades: el pie del radar queda atravesado por el anillo exterior. | P1 | hecho |
| V4 | Indicadores a 1180: la tabla muestra fila y media (130 px). | P1 | hecho |
| V5 | Coordinación a 1180: seis tarjetas de 122 px cortan su texto. | P1 | hecho |
| V6 | Disponibilidad: la tabla sale de su tarjeta y esconde Acciones, sin pista de scroll. | P1 | hecho |
| V7 | Reuniones (vacío): la «@» cae sola en su línea. | P1 | hecho |
| V8 | Nombres de proyecto en mayúsculas pierden la tilde (Decisiones y otros). | P1 | hecho |
| V9 | Proyección de carga: la última fila del mapa se corta 14 px. | P1 | hecho |
| V10 | Controles y riesgos / Presupuesto a 1180: frases cortadas a media altura por el borde de su tarjeta. | P1 | hecho |
| V11 | Colores repetidos en leyendas: anillo de Etapas (Inicio = Procesamiento ≈ pista), Salud (En riesgo = Críticos), Proyección (Renzo = Ulises), Bitácora (Observación = Reunión); anillo de Carga que parece vacío. | P2 | hecho (U5 de `loop-usabilidad.md`) |
| V12 | Línea de hoy sobre el rótulo del entregable; rótulo de semana cortado sin elipsis; nombres mutilados en Línea de tiempo. | P2 | hecho |
| V13 | Columnas que no alinean: Proyectos activos (Etapa), plazos en alertas, fechas del Plan, barras de «% completo», Ejecución 4 px más abajo en Insumos. | P2 | hecho |
| V14 | Truncados que esconden lo clave: filtros «Todos lo…», títulos «Fecha final …» en el calendario, proyecto en Carga, «Gonz…» en Proyección, elipsis de 1 px en Coordinación. | P2 | hecho |
| V15 | Saltos de línea torpes: antetítulo del inspector del Plan, ficha del proyecto, «Acta completa al», Próximos eventos a 1180, «Mostrar hechas». | P2 | hecho |
| V16 | Calendario: cabecera de hoy descuadrada en Semana, franja blanca bajo las 17:00, avatares sin «+N» en la Agenda. | P2 | hecho |
| V17 | Ficha de la reunión en Calendario: «Conduce · sin asignar…» en rojo seis veces; los faltantes de preparación se leen como logros. | P2 | hecho |
| V18 | Diálogos: rótulos con dos estilos en la misma fila (Registrar entrada y Registrar reunión). | P2 | hecho |
| V19 | Integrantes: iniciales repetidas bajo el nombre y avatares de bajo contraste; Seguimiento angosto y «1 abiertos». | P2 | hecho |
| V20 | Pulido: abreviaturas «est.» y «d», doble borde de los KPI, cifras en cursiva, huecos vacíos grandes, fechas en formatos distintos, íconos que no corresponden en la ficha de evento. | P3 | hecho |

## Arista F · Foco del dueño (2026-09-25)

Lo que más le importa al dueño: **estar al tanto de las fechas importantes,
las decisiones importantes y los responsables de cada proyecto**, sobre
todo **después de aprobado**; algunas cosas son de su equipo y le toca
seguirlas o revisarlas; **cada proyecto tiene una propuesta técnica y otra
económica**. Un análisis de solo lectura (`scratchpad/foco/`) encontró que
las piezas existen pero repartidas en 6–7 pantallas.

| # | Unidad | Prioridad | Estado |
|---|--------|-----------|--------|
| F1 | «Fechas clave» en la ficha (solo lectura): fecha final, entregables al cliente y controles Pulso con fecha límite (decisión: «cliente + controles»); «Próximo hito» dice «vencido» cuando lo está. | P1 | hecho |
| F2 | «Qué se viene» (Coordinación) incluye fecha final y controles; hoy marca «0 en 30 d» con 4 proyectos que terminan el 30 set. | P1 | hecho |
| F3 | Decisiones consultables: registro histórico (va en F4a) y últimas decisiones en la ficha (tras F1). | P1 | en curso |
| F4 | Fusión aprobada: Reuniones es el único lugar de reuniones; evento semanal de los lunes con participantes; se retiran la agenda de 6 alertas, la preparación con puntaje y la conducción por tema; las actas cerradas siguen legibles. El dueño quiere definir personas, fechas y entregables tecleando con `@`, `$` y `/` (el editor ya lo hace; falta `/Decisión`). | P1 | hecho |
| F4a | `/Decisión` en el editor + «Registro de decisiones» (líneas de notas, bitácora tipo decisión y actas antiguas) en lugar de la agenda (incluye F3). | P1 | hecho |
| F4b | Reunión de estatus: solo proyectos aprobados; en cada proyecto sus fechas clave y sus alertas como temas sugeridos con botón «Añadir a la nota»; evento semanal los lunes. | P1 | hecho |
| F4c | Reunión particular: título, fecha y proyectos; pegar la transcripción de la IA; ArtTracker ofrece acuerdos, compromisos y fechas línea por línea con botón. | P1 | hecho |
| F4d | Retirar programación, preparación y conducción del comité (lectura de actas antiguas intacta). | P2 | hecho |
| F5 | Decisión: **tú + un grupo**. Ajuste «Soy… / Mi equipo»; filtro «Mi equipo» en alertas, seguimiento y coordinación; bloque «Por revisar». | P1 | hecho |
| F6 | Propuesta económica: el monto ofertado y las fechas de propuesta pasan al proyecto; Ofertado → Asignado → Ejecutado → Facturado en una línea. | P2 | hecho |
| F7 | Decisión: **fecha de aprobación** («Aprobado el…», orden de servicio o contrato) en el proyecto; filtro «Solo aprobados». Base de F1, F2 y F5. | P1 | hecho |
| F8 | Ficha: lectura y edición separadas (hoy es un formulario; un clic cambia el estado sin confirmar); leyenda de funciones incompleta. | P2 | hecho |

## Decisiones abiertas

Resueltas por el dueño el 2026-09-25 («Aplica todos»):

- A2: detalle en el inspector común con cerrar y Escape; sin selección, la
  región con su vacío. Hecho.
- Glosario: etapa (estudio) / fase (plan), funciones / cargo, control,
  nombres de navegación, «asignar/registrar», «Informe de cartera». Hecho.
- C5: aprobado Vaho `#637370`; el dueño habilitó el cambio de identidad
  (D21). Hecho.

## Registro

| Fecha | Unidad | Resultado | Commit |
|-------|--------|-----------|--------|
| 2026-09-24 | Plan | Tablero y reglas del loop declarados. | 6bb6dd2 |
| 2026-09-24 | A1 | Foco en el primer campo: 0/6 → 6/6 diálogos; la confirmación queda en su título. Nuevo gate `qa:dialogos`; mutante en rojo (6 fallos). | ea0cc1b |
| 2026-09-25 | B1 | Gate `qa:jerga`: 3254 textos en 31 rutas + navegación; censo de 15 términos (58 apariciones: «lectura» 13, «señal» 9, «compuerta» 6…). VETADAS arranca vacía y crece con B3–B8; mutante (vetar «radar») en rojo. Rutas y navegador compartidos en `qa-rutas.mjs`. | 8d4c54d |
| 2026-09-25 | C1 | Escaleras en la guía §5.8 y tokens `--radius-inner`/`--radius-surface`. Medido en pantalla (31 rutas): 20 combinaciones de radio (fuera de escalera: 2, 3,5, 4, 8, 12, 14 px y 24/26 %), 42 sombras distintas (elevación negra de Astryx en 59 botones) y altos de control sueltos (21, 26, 34, 43, 53…). | 7b5648c |
| 2026-09-25 | C2 | Gate `qa:estetica`: reglas en censo hasta migrar. Partida: contraste 434 (299 × 3,12:1 = `--text-faint` sobre blanco), radio 164 (8 px 49, 4 px 46, 24 % 31, 14 px 20), anidada 21, sombra 18, alto 10. Mutante (exigir contraste) en rojo con 45. | a52ab1c |
| 2026-09-25 | B2 | Censo en `docs/tecnico/censo-jerga.md`: glosario de 25 conceptos, 251 hallazgos por módulo y ~50 patrones a vetar. Cuatro puntos del glosario quedan como decisión. C5 pasa a decisión (color de marca). | 2848bdc |
| 2026-09-25 | C3 | Sombras en la escalera: fuera de escalera 5 → 0 y superficies anidadas con borde + sombra 15 → 0 (tarjetas de carril, filas de Roles, lista de alertas, marcador de etapa, radar de oportunidades). `--shadow-soft/med` sin usos en la app; el hover de lo arrastrable queda en `--shadow-low`. Reglas sombra y anidada exigidas; mutante (sombra en filas de Roles) en rojo con 6. | b2356db |
| 2026-09-25 | C4 | Radios en la escalera 6 · 10 · 14 · 16 · 20 (se suma la tarjeta de 14, que es de la marca): fuera de escalera 164 → 0. Tokens del tema 8 → 10 y 12 → 14; segmentados 4 → 6; el botón de ícono de la ficha, cuadrado. Excepciones con razón: glifos < 16 px e íconos de identidad en porcentaje. Regla exigida; mutante (token de 8 px) en rojo con 20. | 6e2f5ae |
| 2026-09-25 | C8 | Altos de control fuera de escala 10 → 0: chip de proyecto de Carga 26 → 24; enlaces de la ficha 46 y conteos de Seguimiento 40 → 42 (`--h-control-doble`, también el riel). Excepción con razón: barras de las grillas temporales. Regla exigida; mutante (padding del chip) en rojo con 4. | caaee64 |
| 2026-09-25 | A4 | La causa era un token inexistente (`--text-small`). Barrido estático: 8 tokens usados sin definir (tamaño, color e interlineado heredados, el borde de «Recopilador», el degradado de brechas, el ícono de oportunidades, un fondo del cronograma); todos resueltos con tokens existentes. Nuevo `check:tokens` (389 usados, todos definidos); mutante en rojo. | 90c7dae |
| 2026-09-25 | A7 | Roles: las tarjetas miden lo que contienen (≈230 → ≈125 px vacías) y el vacío pasa de fondo ámbar a borde discontinuo neutro; el aviso queda en el rótulo «Cobertura pendiente». | 6e7829d |
| 2026-09-25 | A6 | Reproducido con un .xlsx mínimo sin estilos ni textos compartidos: «readFiles(...).then is not a function». Ahora: «No se pudo leer el archivo como un libro de Excel. Ábrelo en Excel y guárdalo de nuevo como .xlsx.» (la causa queda en `cause`). 3 tests nuevos. | fe89b7c |
| 2026-09-25 | B3 | Panorama en lenguaje llano (≈90 textos: alertas en vez de señales y cola, salud «Bien / En observación / En riesgo / Crítico», indicadores «Con datos / Parcial / Sin datos», «Oportunidades comerciales», «Resumen», «Fecha final»…). Censo app 57 → 34 apariciones; Panorama 26 → 2. 22 patrones pasan a VETADAS. Pendientes en estados ocultos de otros módulos (hogar, señales, traza, expediente en Calendario y Proyectos) quedan para B4–B6. | 8c3561c |
| 2026-09-25 | A3 | Proyección de carga a 1440×900: la síntesis por persona pasa a una franja compacta (177 → 91 px) y el mapa gana alto (209 → 295 px): de 2 a 4 personas completas de 5. | 8086865 |
| 2026-09-25 | A5 | Botones de Astryx (19 archivos) de 15 px a 13 px, el cuerpo de `.btn-cta`/`.btn-ghost`; alto y radio ya coincidían (28/36, 10 px). Un solo punto: `astryx-bridge.css`. | 1461b8b |
| 2026-09-25 | C6 | Oscuro: radio, sombra, anidada y alto ya en 0; contraste 49 → 0 (tinta terciaria #758A85 → #8A9D98, textos teñidos por proyecto, estado, evento o rol mezclados con la tinta clara, chips de catálogo con `--asignable-tinta`, y el botón primario de Astryx que quedaba blanco sobre turquesa a 1,48:1). Contraste exigido en oscuro; mutante en rojo. | ce82f99 |
| 2026-09-25 | C9 | Regla `grafico` (≥ 3:1) para botones de solo ícono e íconos de proyecto: claro 14 → 0 (chevrones del cronograma y botones de ícono pasan a tinta secundaria; el historial de entregables deja de atenuarse por opacidad), oscuro 36 → 0 (ícono de proyecto aclarado con la tinta). Exigida; mutante (ícono en tinta tenue) en rojo. | 62b6ef0 |
| 2026-09-25 | C7 | Duraciones y curvas ya iban por token (0 valores sueltos). Presión: 6 escalas distintas (0,96–0,997) → 3 peldaños por tamaño (`--press-control/-tarjeta/-fila`). `check:tokens` rechaza una escala de presión suelta; mutante en rojo. | 60af9a5 |
| 2026-09-25 | B4 | Proyectos en lenguaje llano (ficha, fase, roles, plan, insumos y entregables, presupuesto, control, cierre, diálogos e importación): «Estado del proyecto», «Por recibir / Por entregar», «Matriz de riesgos», «Historial», «Registrar cierre», etiquetas de Astryx en inglés («Required/Optional») fuera. Censo 34 → 24; 13 patrones más en VETADAS. «Lo conversado» se conserva. | 5eb6a3b |
| 2026-09-25 | B5 | Equipo y Proyección de carga en lenguaje llano: «Integrante» para la persona, «días de carga» y «capacidad» en lugar de días ponderados, días-persona o capacidad efectiva, «asignaciones activas» en lugar de vínculos operativos, «Reducir sobrecarga», «Día seleccionado». Censo de Equipo 9 → 0; 16 patrones más en VETADAS. | de3c244 |
| 2026-09-25 | B6 | Calendario y comités en lenguaje llano: «evento» para lo que se agenda (compromiso queda para acuerdos), «reunión» en lugar de sesión y convocatoria, «Agenda fija», «Preparación», «Lugar y enlace», «Fecha final · X» en lugar de «Cierre · X», «setiembre». 12 tipos de frase / 45 textos → 0; 8 patrones más en VETADAS. Hallados A8–A10. | b69c286 |
| 2026-09-25 | A9 | En `?demo` 4 de 6 decisiones no tenían conductor único y una ninguno: el mutador rechazaba la agenda entera y la pantalla anunciaba éxito. Ahora entran sin conductor (la preparación ya lo marca y `reasignarConductorComite` lo resuelve) y un rechazo por horario muestra error. Test nuevo; mutante (volver a exigir conductor) en rojo. | 7203198 |
| 2026-09-25 | A8 · A11 | Ficha del comité en Calendario: Reprogramar, Lugar y enlace, Cancelar reunión, Convocar nueva reunión / Ver nueva reunión, Exportar dossier (0 → 7 acciones alcanzables), más los selectores de asistencia (4) y conducción (6) que su CSS preveía. Foco al campo y retorno al disparador con Escape; dossier descargado; 0 errores. Hallado y corregido: «Abrir en calendario» pasaba el clic como id (`?evento=[object Object]`). | 81bd9da |
| 2026-09-25 | B7 | Gestión, Bitácora y Reuniones en lenguaje llano («Agenda fija», «Actas de cierre», «Sin datos», «Preparación», «reunión», «Resumen»). Censo de Gestión 7 → 0; 13 patrones más en VETADAS (mutante «ritual» en rojo). Fuera: textos de ComiteCartera/committee-planning («Resolución requerida», «Conduce») y GobernanzaCartera («formalizar»), para B8 o decisión. | ef9d60d |
| 2026-09-25 | A10 | «Próximos eventos» a 1180 px: la línea «proyecto · fecha» se partía y salía 10 px de su fila, tapando la fecha. Fecha primero y sin corte; el proyecto cede con elipsis. Recortes 4 → 0. | 56ef015 |
| 2026-09-25 | A12 | `qa:choques` gana la regla «desborda» (tinta de texto fuera de la fila o botón compuesto que no la recorta). Mutante (revertir A10) en rojo con 3 hallazgos; pasada completa en 31 rutas × 2 anchos sin hallazgos. | 0375752 |
| 2026-09-25 | A13 | `qa-rutas.mjs` gana `recorrer()` con un escenario que programa el comité desde la interfaz y mide Decisiones (programado), la ficha del comité y sus acciones: 31 → 34 rutas en choques, jerga y estética. Destapó 10 hallazgos, hoy 0: «Responsables» pisaba el primer avatar (la lista de detalles pasa a subgrid), título y encabezado de la agenda estrujados a 1180 (título un peldaño menor en marco angosto; fuera la píldora de estado, que repetía el rótulo), y sección con borde + sombra dentro del inspector y un halo fuera de escalera en su marca. | 5c86619 |
| 2026-09-25 | B8 | Avisos, confirmaciones y errores en lenguaje llano en 25 archivos: 9 de 28 toasts (8 fuera del calendario y 1 aviso del Gantt) más los 7 que se retocaron en el calendario, textos de 9 de 19 confirmaciones y 17 mensajes de error, que ahora dicen qué hacer («Revisa tu conexión…», «Quita hojas o imágenes…»). «Dossier» → «Informe del comité», «Corte» → «Respaldo» al restaurar, «Resolución requerida» → «Qué hay que decidir», el aviso de error general ya no culpa siempre al archivo. 10 patrones más en VETADAS (y «iCalendar»). Contrato del kit ajustado a «+/− días». Fuera: «Corte ejecutivo» (nombre de producto), «formalizar» (86 usos) y lo que depende del glosario. | 2685f90 |
| 2026-09-25 | A14 | Causa: los gates medían a los 700 ms fijos y una ruta pesada arranca tarde su animación de entrada (`route-back` seguía en curso en Línea de tiempo). Con la CPU ralentizada 6× por CDP: 22 animaciones en curso al medir y páginas a opacidad 0; con `esperarReposo()` (espera animaciones finitas, tope 3 s) en `recorrer()`: 0. Choques 57 s, jerga, estética clara y oscura ~28 s, todos limpios. | aca4656 |
| 2026-09-25 | A15 | Fila de la Agenda: columnas propias para estado, avatares y flecha (1 línea, 48 px; antes flecha en 2.ª línea y avatares 8–36 px fuera) y `margin-left: -var(…)` → `calc(-1 * …)`. `qa:choques`: «desborda» mide también avatares e íconos (mutante: 8 hallazgos). `qa:estetica`: «alto» excluye de verdad las filas de dos líneas, como ya declaraba; mutante (botones de 30 px) sigue en rojo. | bbda768 |
| 2026-09-25 | Glosario | Decisiones del dueño aplicadas: etapa (estudio) / fase (plan), funciones / cargo, control, «asignar/registrar», «Informe de cartera», respaldos; 6 secciones renombradas con alias. ~114 textos; 9 patrones más en VETADAS (mutante «Cobertura» en rojo). | 997b134 |
| 2026-09-25 | A16 | Regla «anillo» en `qa:choques` (texto del centro a ≥ 3 px del trazo, midiendo las esquinas de cada línea contra el radio interior de los tres tipos de anillo). Antes: 6 anillos fuera — «indicadores» 11 px, «actividades» 10, «proyectos» 5 (×2), Salud «68/100» 4 px y «15%» 1 px sobre el trazo. Ahora: holgura 3–17 px. Rótulo del anillo en minúsculas al tamaño de rótulo de cifra; Salud con «/100» debajo; anillo de Indicadores 40 → 48 px con «%» pequeño. Mutante (CSS anterior) en rojo. | ac5ac82 |
| 2026-09-25 | A2 | Salud por proyecto y Centro de atención: con selección, el detalle es el inspector de lectura común (título, «Cerrar detalle», Escape) y el foco vuelve a la fila; sin selección, la región con su vacío. Verificado a 1440 y 1180: abrir, Escape y botón cierran, foco en la fila, 0 errores. Antetítulo del detalle de salud = su estado. | e8b29b4 |
| 2026-09-25 | V1 | Cuerpo de los diálogos con `min-height: 0` y scroll propio; acciones pegadas al pie. Nuevo evento: botón en y=812/790 (fuera) → 734/576. `qa:dialogos` mide también el botón principal (clic en su centro) a 1440 y 1180; mutante: 3 fallos (Nuevo evento ×2, Nuevo proyecto a 1180). | fb5b39c |
| 2026-09-25 | V2 · V12 | Porcentaje de la barra de proyecto corrido media columna + rombo: pisados 5 → 0 (cronograma y 4 barras de Línea de tiempo, ambos anchos). `qa:choques` cuenta los rombos (`.gantt-deadline`, `.gantt-deliverable-node`) como piezas gráficas: mutante en rojo, y destapó el rombo de cabecera pisando 3 px el «30» (ahora centrado sobre el eje). Rótulo del entregable por encima de la línea de hoy con halo de superficie; semana con elipsis. | 223d97b |
| 2026-09-25 | Reunión de estatus | Decisión del dueño: el «Comité de cartera» es su Reunión de estatus de proyectos de los lunes (Gestión › Reuniones son otras reuniones, particulares). Renombrado en interfaz, calendario, alertas, informes y nombre de archivo; la propuesta prueba los próximos 3 lunes (sin feriados) y solo después el primer horario libre. 3 tests nuevos; «comité» vetado en qa:jerga. Eventos ya guardados conservan su título. | ee013d1 |
| 2026-09-25 | V3 | Pie del radar fuera de la tarjeta (antes: anillo en y 773–785 sobre el texto; ahora 24 px de aire) y figura 20 px más angosta para no crear scroll (515/515 a 1180, como antes). Sin regla de gate: un anillo medido por su caja marcaría todo lo que contiene. | 4fdb47b |
| 2026-09-25 | V4 | Ventana baja (≤ 800 px de alto): las familias pierden el anillo que repetía la barra y el % con datos, la leyenda va en línea y la nota se compacta. Tabla a 1180×720: 130 → 189 px (1,5 → 2,5 filas); familia 197 → 169 px. A 1440×900 no cambia. | 0d8c3e6 |
| 2026-09-25 | V5 | Coordinación conserva la grilla 3×2 hasta 1000 px de marco (antes pasaba a 2×3 desde 1240). Cuerpos a 1180×720: 122 → 209 px; 4 de 6 regiones caben enteras (antes 0) y solo las dos listas largas desplazan. | da00159 |
| 2026-09-25 | V6 | Causa: `proportional()` de Astryx pone 120 px de mínimo a cada columna y la tabla exige max(min × total ÷ peso) = 1154 px. Mínimos por contenido y pesos rebalanceados: mínimo 784 px; a 1180 la tabla mide 816/816 (antes 1154 en 816) y a 1440 1076/1076; cabecera «Horas», campos al cuerpo de la celda. `qa:choques` gana «tabla-ancha» (excepto grillas con primera columna fija, hechas para desplazarse): mutante 78/338 px. | a3dc398 |
| 2026-09-25 | V7 | El paso era una grilla y cada nodo de texto iba a su fila: el cuerpo de cada paso va en un solo `<span>` y la «@» en `<code>`, como preveía el CSS. Paso 2: la «@» vuelve a su frase (2 líneas de cuerpo en vez de 3 renglones partidos). | e739011 |
| 2026-09-25 | V8 | Regla «tilde» en `qa:choques`: en cajas que recortan, compara la altura real de las mayúsculas acentuadas (measureText) con el espacio sobre la línea base. Antes: 16 hallazgos (4 nombres × 2 rutas × 2 anchos, 1,1 px cortados). Nombre del proyecto a interlineado 1,3: 0. | e3f13bb |
| 2026-09-25 | C5 | D21 en `identity.json`, identidad recompilada, `validate-identity` exige ink-tertiary ≥ 4,5:1 (mutante: 3,12:1 INVÁLIDO), Harmony 1.2.19 (hash). Contraste en claro 466 → 50 con el color y → 0 con: iniciales de avatar hacia la tinta, colores de prioridad/estado mezclados con tinta (número de tema, «Alta», controles, id de indicador, plazos), tenue → secundario sobre fondos teñidos, y un selector de Integrantes que pintaba el avatar de gris. `qa:estetica` exige contraste en claro (mutante con el Vaho anterior: 122 en Panorama). Oscuro sigue en 0. | 7f3a8fc |
| 2026-09-25 | V9 · V10 | Regla «casi-cabe» en `qa:choques` (región con scroll a la que le sobran ≤ 24 px): detectó el mapa de Proyección (14 px a 1440) y los totales de Presupuesto (19 px a 1180). Mapa: reparto 0,66/1,34 → 0,6/1,4 (315/315). Presupuesto: barras un peldaño más juntas en ventana baja. Controles y riesgos desplaza 342 px: scroll legítimo. | 0bd624f |
| 2026-09-25 | V17 | Rojo solo para un conductor asignado que no confirmó; sin conductor, «por definir» neutro (antes 6 alertas rojas por reunión en demo, ahora 0). Preparación: «Falta: conductores confirmados · …». | cec07d5 |
| 2026-09-25 | F7 | `fechaAprobacion` y `aprobacionReferencia` en el proyecto (vacíos por defecto; Pulso intacto), validados en la ficha (ISO válida, ≤ 80 caracteres); `proyectoAprobado()`; campos «Aprobado el» y «Documento de aprobación» y «aprobado el … / sin aprobar» en el encabezado. 2 tests; ?demo con 3 aprobados y 1 sin aprobar. | 870e2fe |
| 2026-09-25 | F2 | «Qué se viene» suma fecha final (con quien coordina) y fecha límite de controles Pulso abiertos; conmutador «Fechas clave / Todo» (por defecto clave), que también gobierna la banda superior. ?demo: «0 en 30 d» → «4 en 30 d»; fuera de fecha 11 → 2 en modo clave. En fecha final, el proyecto es el título. 1 test nuevo; teclado verificado. | 686c756 |
| 2026-09-25 | F1 | `fechas-clave.js` (fuente única, también para Coordinación: salida idéntica en 3 fechas) y región «Seguimiento · Fechas clave» en la ficha: aprobación (cumplida), entregables con responsable, controles Pulso, fecha final; chip de plazo; clic abre su sección. «Próximo hito» → «Hito vencido … vencido hace 64 d». 7 tests. | 260a922 |
| 2026-09-25 | F4a · F3 | Tipo de línea `/Decisión` (se guarda `**Decisión:**`; «Acuerdo» queda para la forma de trabajar). `decisiones.js` junta líneas de notas, entradas tipo decisión y actas cerradas sin duplicar (6 tests + 3 de formato). Gestión › Decisiones pasa a «Registro de decisiones»: filtros por proyecto, responsable y búsqueda; origen «Reunión de estatus · 25 set» / «Nota del …» / «Acta del …»; abre la nota resaltada en la bitácora. Escenario de gates: escribe una decisión con el menú del editor y mide registro y nota. | de6fcf8 |
| 2026-09-25 | F4b | «Registrar reunión de estatus»: recorre los aprobados (no aprobados en grupo plegado); cada proyecto muestra fechas clave abiertas y hasta 5 temas sugeridos con «Añadir a la nota» (casilla para control, riesgo y funciones; en la línea Estado para el resto; nada se guarda hasta registrar). «Programar reunión de estatus semanal»: una serie los lunes 09:00 con participantes; si existe, enlace al Calendario. Cobertura cuenta solo aprobados. 14 tests. `qa:dialogos` mide los dos diálogos (16/16). | 78465b9 |
| 2026-09-25 | F5 · F7 | `data.ajustes` con «Mi perfil» (`miResponsableId`, `miGrupoId`), `actualizarMiPerfil` validado; «Soy yo» / «Mi equipo» en Equipo › Integrantes con Deshacer. `enfoque.js`: «Todo / Mi equipo / Yo» y «Solo aprobados» en Estado y alertas (16 → 8 → 2; aprobados 16 → 13), Seguimiento y Coordinación; bloque «Por revisar» (entregables y controles en revisión, compromisos, decisiones en seguimiento). Barra de alertas: proyecto y fuente en «Más filtros» para no truncar a 1180. 6 tests; rutas nuevas en `qa-rutas`. | 4e05acf |
| 2026-09-25 | E2E · editor | Recorrido de punta a punta (fechas clave, aprobar, Mi equipo, Por revisar, Solo aprobados, reunión de estatus con «/Decisión», registro, evento semanal): «/Decisión» dentro de una casilla quedaba «- [ ] **Decisión:**» y el registro no la leía. `darTipoALinea` saca la línea de la lista en un paso aparte (encadenado tras `deleteRange`, `liftListItem` no actuaba). Reproducido antes (casilla) y después (párrafo). | f0f83f5 |
| 2026-09-25 | F4c | Reunión particular: título, fecha, proyectos y la transcripción pegada; `transcripcion.js` propone Estado, Decisión, Enviado, Reunión acordada y Pendiente con persona y fecha leídas en español, confianza y «Lo que se dijo»; cada línea se añade, corrige o descarta y solo lo añadido llega a la nota (una por proyecto, con título y fuente). El registro de decisiones muestra el origen «Reunión particular · título». 30 tests; caso nuevo en `qa-dialogos`. | 5cd9ce5 |
| 2026-09-25 | E2E · plantilla | La casilla de ejemplo «Próximo paso — responsable — fecha» era texto real: un clic y unas palabras guardaban «Decisión: …Próximo paso — responsable — fecha» en el registro. Ahora es un campo de plantilla (`CasillaDeEjemplo`): al entrar queda seleccionada y lo escrito la reemplaza; no muestra los huecos repetidos. `sinCompromisoDeRelleno` retira también la casilla vacía. 4 casos de teclado verificados; e2e 12/12 en 1440 claro, 1180 claro y 1440 oscuro. | beeca1c |
| 2026-09-25 | F4d | Fuera la reunión de estatus con agenda de alertas: `ComiteCartera` y su pestaña (sin ruta desde F4a), el bloque «Preparación» de Centro de atención, la alerta «Reunión de estatus por preparar · %», y en el Calendario el puntaje, la asistencia, «quién conduce» y «Convocar nueva reunión»; `committee-readiness.js`, `prepararComiteCartera` y 5 mutadores con sus pruebas (−23 tests), CSS huérfano (`.comite-*`, `.gestion-flujo*`, `.gestion-decisiones*`, `.atencion-readiness*`, `.cal-readiness`, `.cal-attendance`). Se conserva la lectura: agenda, acta con acuerdos y responsables, cancelación, historial, informe exportado, y Reprogramar / Lugar y enlace / Cancelar para una reunión antigua aún programada. QA con tres reuniones del formato anterior inyectadas solo en la página de prueba: antes %, 5 selectores, «Convocar» y 1 alerta; ahora 0; e2e 12/12. | 0d18c26 |
| 2026-09-25 | F6 | `proyecto.propuestaEconomica` (monto ofertado, presentación, límite): pasa desde la oportunidad al convertirla y, en proyectos convertidos antes, se lee de la oportunidad enlazada campo por campo. `actualizarPropuestaEconomica` valida monto ≥ 0 y fechas ISO. Ficha: tarjeta de solo lectura «Propuesta económica» con Ofertado → Asignado → Ejecutado → Facturado (y % entre pasos, cobrado); a cuatro columnas no cabía en la columna de 250 px (etiquetas montadas, «S/ 185 K» ambiguo), así que es un paso por fila con montos completos. Presupuesto: «Monto ofertado» y «Presentada el» junto a la moneda. Conversión probada en la interfaz (S/ 120,000 y 5 jun llegan a la ficha). 5 tests + 1 de mutador; mutantes detectados. | d2a8ca6 |
| 2026-09-25 | F8 | Ficha: «Datos del proyecto» se lee como lista (vacíos «Sin registrar», enlaces clicables) y se edita tras «Editar datos» sobre un borrador con Guardar / Cancelar (`DatosProyectoFicha`); antes 14 campos guardaban al teclear. «Propuesta técnica» igual (`PropuestaTecnicaFicha`). Las tarjetas de estado piden confirmación (Finalizar sigue yendo al acta). «Registrar en Aprobado el» de Fechas clave abre la edición con el foco en el campo. Leyendas: la barra de funciones de la ficha dice «Con responsable 0 · Sin asignar 7»; la matriz de Equipo › Funciones por proyecto lista las 7 funciones (faltaban Recopilador y Procesamiento, sobraba «Apoya»). QA 9/9 en 1440 claro, 1180 claro y 1440 oscuro; con el código anterior 9/9 fallan. Caso nuevo en `qa-dialogos`; e2e actualizado. | (este commit) |
| 2026-09-26 | V14 · V12 | Censo nuevo `qa:truncados` (textos con elipsis o recorte y selectores que no caben, por ruta): 57 → 23 a 1440 y 72 → 50 a 1180. La píldora de estado ya no va junto al nombre del proyecto (Línea de tiempo, Cronograma: pasa al subtítulo como texto; Vista general: al renglón del código), y el nombre llega a dos líneas; la fase va bajo la etapa; «1 actividades» → «1 actividad» y fuera «· ver detalle». Proyección: el nivel pasa junto a la cifra («Gonz…» → «Gonzalo»). Carga actual: el chip del proyecto usa `--column-inspector-wide`. Coordinación › En qué van: el nombre manda (1,4fr y dos líneas). Calendario: filtro de proyecto entero y, en el mes, el rombo de fecha final muestra solo el nombre del proyecto (`tituloCorto`). Lo que queda son columnas angostas con ayuda al pasar el mouse. | 5c0a88a |
| 2026-09-26 | V13 | Censo nuevo `qa:columnas` (filas hermanas cuyas celdas se corren a la vez por izquierda y derecha): 4 → 0 a 1440 y 1180; lo que V13 listaba de Proyectos activos, Plan e Insumos ya lo había resuelto el loop de usabilidad. Carga actual: la fila pasa de flex a columnas fijas (esfuerzo, estado y proyecto se corrían 52 px; el proyecto toma hasta un tercio). Alertas: personas en columna fija (el plazo se corría 25 px) y rótulo y plazo sin partirse. Datos de indicadores: la cifra del «% completo» en columna fija (las barras de 100 % eran más cortas) y leyenda del anillo con los valores alineados. Reuniones: código y nombre en subgrid (4 px). | 2a77a23 |
| 2026-09-26 | V15 | Censo nuevo `qa:saltos` (título o rótulo corto en 2–3 líneas cuya última mide < 60 % de la primera): 11 → 4 a 1440 y 15 → 3 a 1180, con `text-wrap: balance` en títulos, rótulos, botones y `strong`, y `pretty` en párrafos (`theme.css`). Inspector del Plan: el antetítulo ya no lleva el código (partía «SAT-» / «2026»; está en el encabezado). Cierre: «Acta completa al … 0%» → «Avance del acta». Carga actual: «Mostrar hechas» se queda en la fila del integrante a 1180 (la barra se angosta). Próximos eventos a 1180 ya lo había resuelto U26. | 6297ea9 |
| 2026-09-26 | V16 | Semana: el nombre del día de hoy subía 6 px (el círculo del número era más alto que los demás números); ahora todos reservan ese alto: 6 → 0 px a 1440 y 1180. Agenda: las filas mostraban hasta 3 avatares sin decir cuántos faltaban; usan `PeopleGroup` («R K U +2», verificado con un evento de 5 personas inyectado solo en la página de prueba). La franja blanca bajo las 17:00 ya no existe: la cuadrícula llena la tarjeta a 900 y a 1100 px de alto (lo resolvió cafc832). | 3f0a408 |
| 2026-09-26 | V18 | Medido en 8 diálogos: 4 mezclaban rótulos de la app (11 px, 600, mayúsculas) con los de Astryx (15 px, 500, normal) —Registrar entrada, Registrar reunión de estatus, Registrar reunión particular y Nuevo proyecto— y Nueva oportunidad usaba una tercera variante (750, tracking .035em). Ahora 8/8 usan el mismo rótulo: `label.astryx-field-label` comparte la regla de `.field > label` en theme.css, y el tamaño y peso de Astryx se ajustan con sus tokens en el rótulo mismo (`astryx-bridge.css`; en el campo achicaban también el valor del Selector). Sale la regla local de entregables; el contrato del kit apunta a la global. | 82a98a1 |
| 2026-09-26 | V19 | Integrantes ya lo había rehecho U28: sin iniciales bajo el nombre, «1 abierta» en singular y avatares con contraste ≥ 4,75:1 (medido). Queda generalizar «1 abiertos»: helper `contar(n, uno, varios)` en domain.js (test + mutante) y 11 frases que decían «1 proyectos», «1 actividades», «1 días», «Aceptar 1 cambios en 1 proyectos activos», «1 de 1 proyectos aprobados recibieron», «1 activos»… (Equipo › Retirar, Gantt, Reuniones, Etapa del estudio, inspector del cronograma, Carga). «Seguimiento angosto» ya no existe como vista. | b7823c6 |
| 2026-09-26 | V20 · abreviaturas | Censo en las 37 rutas de textos con «N d», «N h» o «est.»: 16 formas / ~70 apariciones → 0 («Usar 40 h» pasa a «Jornada regular»). «En 3 d» → «En 3 días», «Hace 39 d», «Venció hace 80 d», «5 en 7 d · 5 en 30 d», «0 d esperando», «87 d», «+2 d»… con `contar`; el chip de fecha final dice «30 set · en 4 días» y lo estimado queda en el borde punteado, la ayuda y un texto para lector de pantalla («· est.» fuera). Quedan con «d» solo las cifras dentro de barras del Gantt y de la línea de etapas, sin espacio. | 25d4fff |
| 2026-09-26 | V20 · resto | Fechas (censo en 37 rutas): 230 «30 set», 9 «18 ago 2026» y dos desvíos corregidos: Disponibilidad «21 set. 2026» (Intl) → `fmtLargo`, y el periodo del Calendario «21 Set — 27 Set» (capitalize) → mayúscula solo inicial. Cifras en cursiva: 6 números de pasos en Etapa del estudio (heredaban la cursiva de `<i>`) → 0. Doble borde de los KPI: 0 (U38 los pasó a cifras en línea). Ficha de evento: «Estado» con triángulo de alerta → punto, «Se edita en» y «Serie» con campana → lápiz y calendario. Huecos vacíos grandes (regiones de alto completo con pocas filas, p. ej. Disponibilidad) quedan como decisión de diseño, no como defecto medible. | 1e06698 |
| 2026-09-26 | Cinta de compromisos | Línea de tiempo y Cronograma con scroll horizontal: el margen reservado para la barra de desplazamiento (16 px) dejaba ver pasar las filas bajo la cinta fija (17 px a 1440 y 1180). La cinta baja hasta el borde y rellena ese margen con su propio fondo (`padding`; una sombra no pasaba el gate de estética): 17 → 1 px, y su contenido sigue por encima de la barra en macOS. | (este commit) |
| 2026-09-26 | Ficha de evento | Una acción por destino: la fecha final mostraba «Abrir ficha» y «Abrir ficha del proyecto». La acción principal declara su `destino` (ficha, insumos, cronograma, decisiones) y la fila rápida omite la que coincide; la fila se reparte según cuántas acciones quedan. Recorrido de los tipos en la Agenda (fecha final, fase, macro, micro, entregable) a 1440 y 1180: 1 repetición → 0 (mutante: vuelve a 1). Compromiso y evento propio tienen como principal una acción («Marcar como cumplido», «Editar evento»), no un destino. | (este commit) |
