# Censo de jerga y relleno en la interfaz de ArtTracker

Unidad B2 de `docs/loops/loop-pulido.md`. Inventario de la interfaz leída en todas
las rutas con `npm run qa:jerga` (?demo, 25 de septiembre de 2026), con su
propuesta en lenguaje llano. Las unidades B3–B8 lo aplican por módulo y
mueven cada término retirado a la lista VETADAS del gate.

**Requieren decisión del dueño** (no se aplican hasta confirmarlas): «etapa»
frente a «fase» para los diez pasos del estudio; «Roles» frente a
«Funciones» para las responsabilidades por proyecto (y «Cargo» para el rol de
la persona); «compuerta» frente a «control» (término de la metodología
Pulso); y los nombres de secciones de la navegación («Cobertura», «Cobertura
de datos», «Coordinación», «Control y riesgos», «Cierres del año»). El resto
del glosario se aplica.

Fuente: `textos-unicos.json` (datos demo ignorados). Tipos: **jerga**, **metáfora**, **relleno**, **abstracto**, **inconsistencia**, **abreviatura**, **anglicismo**.
Vocabulario de dominio conservado: macro, micro, fase, entregable, insumo, compromiso, bitácora, acta, reunión, cronograma, cartera, Pulso, cierre, presupuesto, riesgo.

## 1. Glosario

| Concepto | Variantes vistas | Usar |
|---|---|---|
| Fecha en que termina el proyecto | Fecha final, fin, Fecha objetivo, Fechas objetivo, Deadline más próximo, Cierre próximo, cierre previsto, «Cierre · X» (calendario), Fecha final del proyecto | **Fecha final** (real: **Fecha de cierre real**). «Cierre» queda solo para el proceso y el acta de cierre |
| Certeza de la fecha final | Confianza del fin, · est., Estimada/Confirmada | **Fecha final: estimada / confirmada** |
| Los 10 pasos del estudio (Inicio, Planificación, Campo, Procesamiento…) | Fase del estudio, Etapa del estudio, Etapas de cartera, fase, etapa | **Etapa** (decisión a confirmar: hoy la navegación dice «Fase del estudio» pero la vista dice «diez etapas») |
| Agrupador de macros en el plan de trabajo | Fase, etapa («Plegar etapa Ejecución», «Sin etapa asignada») | **Fase** |
| Estado administrativo (Iniciado/Planificación/Ejecución/Finalizado) | Ciclo administrativo, estado del ciclo, Operativo | **Estado del proyecto** |
| Persona del equipo | Integrante, Persona, Miembro, responsable, asignado | **Integrante** (entidad); **Responsable** (a cargo de algo concreto) |
| Cargo de la persona (Practicante, Analista) | Rol | **Cargo** |
| Responsabilidad en un proyecto (Coordina, Ejecuta…) | Roles del proyecto, funciones, cobertura de funciones, vínculos, Conduce | **Función** (sección: **Funciones del proyecto**) |
| Macros y micros | actividades, tareas, macros/micros, trabajo | **Actividades** (o «macros y micros» cuando importe el tipo). No usar «tareas» |
| Trabajo medido en días | carga, esfuerzo, ocupación, días ponderados, unidades de esfuerzo, días-persona, días-actividad, u. | **Carga** (en días); **% de capacidad** para el porcentaje; **Esfuerzo** solo para el nivel declarado de una actividad (bajo/moderado/alto) |
| Capacidad | capacidad efectiva, capacidad declarada, jornada | **Capacidad** (horas o días disponibles) |
| Aviso que requiere atención | alerta, señal, cola, cola de atención, cola priorizada, asunto, observación | **Alerta** |
| Punto de control de Pulso por etapa | compuerta, secuencia de aseguramiento, compuerta de cierre | **Control** (cumplido / pendiente / bloqueado) |
| Nivel de un riesgo | exposición, P × I, puntaje | **Nivel de riesgo** (probabilidad × impacto) |
| Encuentro del equipo | reunión, sesión, ritual semanal, convocatoria | **Reunión** («Comité de cartera» se mantiene como nombre de un tipo de reunión) |
| Acuerdo con responsable y fecha | compromiso (también usado para entregables y eventos) | **Compromiso** solo para acuerdos; entregables se llaman **entregable**; ítems del calendario, **evento** |
| Entregable al cliente | Compromiso externo, Compromisos de salida, Entregas, resultados, R.1 | **Entregable** |
| Insumo que se recibe | Dependencias de entrada, dependencia, Insumos | **Insumo** |
| Nota en bitácora | entrada, registro, asunto, nota, memoria | **Entrada** (si requiere acción: **seguimiento**) |
| Indicador con datos | Medido / Parcial / Por instrumentar, instrumentación, completitud, preparación, madurez | **Con datos / Datos parciales / Sin datos**; porcentaje: **% con datos** |
| Fecha de los datos | Corte, Corte operativo, Primer corte, Guardar corte | **Datos al [fecha]**; acción: **Guardar registro de hoy** |
| Ocultar/mostrar filas | Plegar, Colapsar, Colapsar todo | **Contraer / Expandir** |
| Registrar formalmente | Formalizar, formalización, formalizadas | **Registrar / Asignar** según el caso |
| Oportunidades comerciales | Radar comercial, Radar, traza | **Oportunidades** |
| Vista de solo consulta | Lectura, Lectura ejecutiva, esta lectura | **Solo lectura**; resúmenes: **Resumen** |

## 2. Hallazgos por módulo

### navigation.js (7)

| Texto actual | Tipo | Propuesta |
|---|---|---|
| Fase del estudio | inconsistencia | Etapa del estudio (la vista habla de «diez etapas»; «fase» ya es el agrupador del plan) |
| Roles del proyecto | inconsistencia | Funciones del proyecto |
| Cobertura (Equipo) | abstracto | Funciones por proyecto |
| Cobertura de datos | abstracto / inconsistencia | Datos de indicadores (hoy choca con «Cobertura» de Equipo) |
| Control y riesgos | jerga | Controles y riesgos |
| Cierres del año | inconsistencia | Actas de cierre del año |
| Coordinación | abstracto | Quién hace qué (o mantener «Coordinación» si se cambia su encabezado; ver Panorama) |

### panorama (81)

| Texto actual | Tipo | Propuesta |
|---|---|---|
| Radar comercial | metáfora | Oportunidades comerciales |
| El radar está listo. | metáfora / relleno | Aún no hay oportunidades registradas. |
| La primera solicitud abrirá una traza verificable, no un proyecto automático. | jerga | Registra una solicitud para evaluarla. El proyecto se crea solo si la ganas. |
| El radar conserva la evaluación técnica, el responsable, las fechas y el resultado antes de… | metáfora / relleno | Registra la evaluación, el responsable, las fechas y el resultado de cada oportunidad. |
| Una sola traza desde la señal inicial hasta la incorporación a cartera. | jerga | Cada oportunidad se sigue desde la solicitud hasta el proyecto. |
| Recorrido de una solicitud desde su evaluación hasta un proyecto trazable | jerga | Pasos de una oportunidad: solicitud, evaluación, propuesta y proyecto |
| Una oportunidad ganada abre su proyecto trazable. | jerga | Una oportunidad ganada se convierte en proyecto. |
| De solicitud a proyecto, con evidencia | relleno | De solicitud a proyecto |
| Flujo de decisión | abstracto | Pasos |
| Radar (etapa del flujo) | metáfora | Solicitud recibida |
| La cola explica cada señal aquí, sin salir de la vista; abrir su hogar sigue siendo una acc… | metáfora / relleno | Selecciona una alerta para ver su detalle. Usa «Abrir» para ir a corregirla. |
| Señales de coordinación | inconsistencia | Alertas |
| Señal seleccionada / Selecciona una señal / Detalle de la señal seleccionada | inconsistencia | Alerta seleccionada / Selecciona una alerta / Detalle de la alerta |
| Buscar señal / Proyecto, señal o asunto… | inconsistencia | Buscar alerta / Proyecto o alerta… |
| Cola priorizada / Cola priorizada de atención / Modo y filtros de la cola de atención | jerga | Alertas por prioridad / Filtros de alertas |
| Intervención inmediata — Bloqueos y compromisos ya incumplidos | jerga | Atender hoy — Vencidos o bloqueados |
| Resolver esta semana — Decisiones con impacto próximo o exposición alta | relleno | Resolver esta semana — Vencen pronto o tienen riesgo alto |
| Planificar y anticipar — Señales que conviene absorber antes de que escalen | relleno | Prevenir — Conviene revisarlas antes de que se agraven |
| X acumula trabajo pendiente fuera de su ventana planificada. | jerga | X tiene actividades pendientes con la fecha vencida. |
| Funciones por formalizar · X | jerga | Funciones sin responsable · X |
| El equipo histórico está identificado, pero coordinación, ejecución e información aún no c… | jerga | Asigna quién coordina, ejecuta e informa en Funciones del proyecto. |
| Gobernanza (filtro de fuente) | jerga | Funciones |
| Asunto abierto de bitácora | inconsistencia | Seguimiento abierto en bitácora |
| Compromiso externo sin macro vinculada | inconsistencia | Entregable sin macro vinculada |
| Cierre próximo · X / Quedan 5 días para el cierre previsto. | inconsistencia | Fecha final próxima · X / Faltan 5 días para la fecha final. |
| Deadline más próximo | anglicismo / inconsistencia | Próxima fecha final |
| Fecha objetivo (columna) | inconsistencia | Fecha final |
| · est. | abreviatura | (estimada) |
| Lectura ejecutiva / Lectura ejecutiva de coordinación | relleno | Resumen / Resumen de coordinación |
| Lectura transversal · abre un proyecto para cambiar su etapa | jerga | Solo lectura. Abre un proyecto para cambiar su etapa. |
| Exportar esta lectura del cronograma como PDF ejecutivo | relleno | Exportar la vista actual a PDF |
| Publicar esta lectura como documento de solo lectura para el equipo, con agenda por persona | abstracto | Compartir la vista actual con el equipo (solo lectura, con agenda por persona) |
| Interpretar un cronograma Excel y revisar los cambios antes de aplicarlos | jerga | Importar un cronograma de Excel y revisar los cambios antes de aplicarlos |
| WBS · Fases, macros, micros y entregables | anglicismo | Fases, macros, micros y entregables |
| Panorámica | inconsistencia | Línea de tiempo (igual que la navegación) |
| Plegar X / Plegar etapa Ejecución | inconsistencia | Contraer X / Contraer fase Ejecución |
| Sin etapa asignada (fila del cronograma) | inconsistencia | Sin fase asignada |
| Trabajo principal, subactividades y resultados verificables | jerga | Macros, micros y entregables |
| resultados · abrir detalle | abstracto | entregables · ver detalle |
| 1 macros/micros · 0% completado / Macros/micros en curso | inconsistencia | 1 actividad · 0% completado / Actividades en curso |
| Ventana del año en curso · 105 días visibles | jerga | Año en curso · 105 días visibles |
| Salud de cartera: 68 de 100, Comprometido | inconsistencia (ambiguo: «comprometido» = compromiso) | Salud de cartera: 68 de 100, en riesgo |
| Estables / Vigilados / Comprometidos / Críticos | jerga / ambiguo | Bien / En observación / En riesgo / Críticos |
| Pronóstico explicable · próximas 4 semanas | jerga | Pronóstico · próximas 4 semanas |
| Salud explicada / Salud explicada por proyecto | jerga | Por qué este puntaje / Salud por proyecto |
| Cada puntaje se explica con factores verificables y una acción siguiente; abrir el proyect… | relleno | Selecciona un proyecto para ver qué afecta su puntaje y qué hacer. |
| factores activos · | abstracto | factores en contra |
| celdas con sobrecarga / días-persona de exceso | jerga | días con sobrecarga / días de carga sobre la capacidad |
| Corte operativo / Corte / Primer corte · 25 set | jerga | Datos al 25 set / Primer registro · 25 set |
| Corte operativo: la cola se calcula con los datos de hoy | jerga | Alertas calculadas con los datos de hoy |
| Guardar corte | jerga | Guardar registro de hoy |
| Primera observación de salud de cartera: 68 de 100 el 25 set | abstracto | Primer registro de salud: 68 de 100 el 25 set |
| Estado ejecutivo de la cartera | relleno | Resumen de la cartera |
| Proyectos operativos | inconsistencia | Proyectos activos |
| Proyectos vivos por etapa del estudio | jerga | Proyectos activos por etapa |
| Mapa de ejecución · distribuidos en el flujo | metáfora / relleno | Proyectos por etapa |
| Etapas de cartera / Proyectos por etapa de cartera | inconsistencia | Etapas del estudio / Proyectos por etapa |
| Elementos en Inicio / 1 elemento / 0 elementos | abstracto | Proyectos en Inicio / 1 proyecto / 0 proyectos |
| X — abrir fase del estudio / Abrir la fase de X / Abrir mapa de etapas | inconsistencia | Abrir etapa del estudio de X / Abrir etapas |
| Equipo cuantitativo · 0 de 5 medibles en marcha | jerga | 0 de 5 integrantes con actividades en curso |
| El denominador es el equipo cuantitativo (medible) | jerga | Solo cuenta el Equipo cuantitativo |
| Realización confirmada / Aún sin realizaciones confirmadas | jerga | Hechas y confirmadas / Aún no hay actividades confirmadas como hechas |
| Cuando el Plan de trabajo confirme una actividad como realizada, aquí se comparará… | relleno | Cuando confirmes actividades como hechas, verás aquí si terminaron a tiempo o con atraso. |
| Cada cambio de estado de un entregable queda trazado. Con esos registros se medirá… | jerga | Desde hoy se registra cada cambio de estado de los entregables para medir cuántas revisiones necesitan. |
| Cuánto demoran · Se mide desde hoy | abstracto | Atraso de actividades · desde hoy |
| Permanencia por fase / tramo / Tiempo real por fase del estudio | jerga / inconsistencia | Tiempo en cada etapa / Tiempo real por etapa |
| Hace 63 d / En 5 d / Compromisos en 7 d / 0 en 7 d · 0 en 14 d · 0 en 30 d | abreviatura | Hace 63 días / En 5 días / Vencen en 7 días / 0 en 7 días · 0 en 14 · 0 en 30 |
| 30 set · 5 d | abreviatura | 30 set · faltan 5 días |
| S38, S39… | abreviatura | Sem. 38 (o tooltip «Semana 38») |
| Oportunidades / Contrato de medición | jerga | Indicadores: fuente de cada dato |
| 26 indicadores trazables | jerga | 26 indicadores |
| Medidos / parciales / por instrumentar | jerga | con datos / parciales / sin datos |
| Estado de medición de Comercial | jerga | Datos de Comercial |
| Preparación / Preparación de datos 15% | abstracto | Indicadores con datos: 15% |
| Cobertura por familia de indicadores / Cobertura media de los indicadores de la familia | jerga | Datos por grupo de indicadores / Promedio de datos del grupo |
| Indicadores del macroproceso | jerga | Indicadores de Pulso |
| Matriz completa | abstracto | Todos los indicadores |
| Segmentación prevista por la referencia | jerga | Cortes previstos (interno/externo, sector, enfoque) |
| Las métricas sin datos permanecen visibles para orientar la captura futura; nunca se sust… | relleno | Los indicadores sin datos se muestran vacíos para que sepas qué falta registrar. |
| N.º / Nº | inconsistencia | N.º (unificar) |
| Vista de Vista general / Modo de Vista general | relleno (aria redundante) | Vista general / Opciones de Vista general |

### proyectos (68)

| Texto actual | Tipo | Propuesta |
|---|---|---|
| Compuertas, riesgos y evidencia para sostener decisiones de ejecución y cierre · Macropr… | jerga / relleno | Controles por etapa y riesgos del proyecto, según la metodología Pulso. |
| Secuencia de aseguramiento | jerga | Controles por etapa |
| Compuertas de control / superadas / compuertas / Compuertas de control del proyecto | metáfora | Controles / cumplidos / controles |
| Compuerta de cierre | metáfora | Requisitos para cerrar |
| Avance de control | abstracto | Controles cumplidos |
| Exposición / Suma de probabilidad × impacto de los riesgos abiertos | jerga | Nivel de riesgo (suma de probabilidad × impacto de los riesgos abiertos) |
| La exposición combina probabilidad e impacto; el puntaje se calcula automáticamente. | jerga | El nivel de riesgo es probabilidad × impacto. Se calcula solo. |
| P × I | abreviatura | Probabilidad × impacto |
| Matriz viva | metáfora | Matriz de riesgos |
| No hay riesgos registrados. Añade el primero para activar la matriz. | relleno | No hay riesgos registrados. Registra el primero para verlo en la matriz. |
| Auditoría / Trazabilidad reciente / Trazabilidad reciente del control | jerga | Historial de cambios |
| El primer cambio de una compuerta aparecerá aquí. | metáfora | Aquí verás cada cambio de estado de los controles. |
| Modelo basado en transferencia, monitoreo, conformidad y cierre del Macroproceso Pulso. | jerga | Basado en la metodología Pulso. |
| Inferido de los datos | jerga | Sugerido por ArtTracker |
| ArtTracker infiere este estado desde la ficha y el cronograma; se vuelve explícito al editarlo. | jerga | ArtTracker sugiere este estado con la ficha y el cronograma. Cámbialo para fijarlo. |
| Indicadores 14–26 / Contrato y cierre | jerga | Datos de cierre para indicadores |
| Completa estos datos al cierre para alimentar el Observatorio sin cálculos manuales. | relleno / inconsistencia | Completa estos datos al cerrar el proyecto; se usan en Indicadores. |
| Datos de desempeño del proyecto | abstracto | Datos de cierre para indicadores |
| Required / Optional | anglicismo | Obligatorio / Opcional |
| 0/2 mínimos completos | jerga | 0 de 2 campos obligatorios |
| Formalizar cierre | jerga | Registrar cierre |
| La primera formalización iniciará el historial. | jerga | Aún no hay cierres registrados. |
| Resume qué se logró, qué se desvió y qué debe reutilizar el equipo. Al formalizar, el proy… | jerga | Resume qué se logró, qué cambió y qué aprendió el equipo. Al registrarla, el proyecto pasa a Finalizado. |
| Registra cambios materiales de alcance, plazo, presupuesto o calidad. | jerga | Registra cambios importantes de alcance, plazo, presupuesto o calidad. |
| Preparación del acta / Preparación del acta 0% | abstracto | Acta completa al 0% |
| Ciclo administrativo / Estados del ciclo administrativo | jerga / inconsistencia | Estado del proyecto |
| La pausa es una condición ortogonal: no cambia el estado del ciclo | jerga | Pausar no cambia el estado del proyecto. |
| Operativo · pausar | abstracto | Pausar proyecto |
| Sugerencia calculada con las fechas de las fases y el estado de sus macros y micros; solo… | jerga | Sugerencia según las fechas y el avance del plan. No se guarda hasta que pulses Aplicar. |
| Detectado: | abstracto | Sugerido: |
| Sale de las vistas operativas y conserva ficha, presupuesto, bitácora y actas. | jerga | Deja de aparecer en las vistas diarias; se conservan ficha, presupuesto, bitácora y actas. |
| Identidad y contrato | abstracto | Datos del proyecto |
| Descartar identidad / Guardar identidad | abstracto | Descartar cambios / Guardar cambios |
| Identidad del proyecto | abstracto | Icono y color |
| Confianza del fin | jerga / inconsistencia | Fecha final confirmada |
| Iniciado · 0% · fin 30 set | inconsistencia | Iniciado · 0% · fecha final 30 set |
| · Fecha objetivo | inconsistencia | · Fecha final |
| Gestión del proyecto / Modalidad, acuerdo o referencia de gestión | abstracto | Modalidad de contrato / Ej.: orden de servicio, convenio… |
| Lo conversado / Sin estado conversado | abstracto | Último estado en reunión / Sin estado registrado |
| Cuando una reunión o nota diga «Estado:», aparece aquí. | relleno | Escribe «Estado:» en una nota de reunión o bitácora para mostrarla aquí. |
| Equipo y roles | inconsistencia | Equipo y funciones |
| Cobertura de funciones / Cobertura pendiente: | jerga | Funciones sin responsable: |
| Funciones oficiales con responsable. Pendientes: 7 (100%) | jerga | Funciones con responsable. Sin asignar: 7 (100%) |
| Estas siete funciones son el único lugar donde se cambia quién —o qué recurso— cubre cada… | relleno | Asigna aquí quién o qué herramienta cubre cada función. Es el único lugar donde se cambia. |
| Las funciones alimentan el calendario, la ficha y los filtros de equipo. | jerga | Estas asignaciones se usan en el calendario, la ficha y los filtros de Equipo. |
| Macro · actividad principal. Micro · subactividad. Un entregable se sujeta a una macro-hoj… | jerga | Macro: actividad principal. Micro: subactividad. Vincula cada entregable a una macro sin micros o a una micro; se editan en Insumos y entregables. |
| Colapsar todo / Colapsar la fase Ejecución / Colapsar | inconsistencia | Contraer todo / Contraer fase Ejecución / Contraer |
| Esfuerzo moderado · pondera los días de carga ×1 | jerga | Esfuerzo moderado: cada día cuenta como 1 día de carga |
| Plan inicial del proyecto / Guardar las fechas actuales como referencia de control | jerga | Plan inicial / Guardar las fechas actuales para comparar atrasos |
| Conecta lo que debe llegar, el trabajo en curso y cada compromiso. | relleno | Lo que necesitas recibir y lo que debes entregar. |
| Dependencias de entrada / Sin dependencias / Aún no hay dependencias registradas | inconsistencia | Insumos por recibir / Sin insumos / Aún no hay insumos registrados |
| Compromisos de salida | inconsistencia | Entregables |
| Fechas, estado y seguimiento temporal en una sola lectura. | relleno | (eliminar) |
| Compromiso externo · Próximo · 38 días de atraso / Compromiso atrasado / Único compromiso | inconsistencia | Entregable · Próximo · 38 días de atraso / Entregable atrasado / Único entregable |
| Horizonte temporal | jerga | Fechas |
| Área operativa de insumos y entregables / Cadena operativa: de la dependencia a la entrega | jerga (aria) | Insumos y entregables / De los insumos a la entrega |
| El proyecto es dueño del detalle; Panorama consume solo el agregado. | jerga | El detalle se edita aquí; Panorama solo muestra los totales. |
| Sin partidas registradas; el plan permanece en cero explícito. | relleno | Aún no hay partidas. Agrega la primera para comparar lo planificado con lo gastado. |
| Aún no hay registros de horas; la comparación permanece en cero. / Sin registros de horas… | relleno | Registra horas para comparar lo real con lo planificado. |
| S/ 0 sin plan de referencia / 0 h sin plan de referencia | jerga | S/ 0 · sin monto planificado / 0 h · sin horas planificadas |
| Esfuerzo — Horas planificadas y reales | inconsistencia | Horas — planificadas y reales |
| Permanencia / Permanencia registrada / Línea de permanencias | jerga | Tiempo en la etapa |
| Umbral · / Revisar permanencia · supera / 86 días en la etapa actual frente a un umbral de 21 | jerga | Máximo previsto / Supera lo previsto / 86 días en esta etapa (máximo previsto: 21) |
| Recorrida / etapas recorridas / Recorrido del estudio | abstracto | Completada / etapas completadas / Etapas del estudio |
| La etapa que fijas aquí se refleja en la ficha del proyecto. Es el único lugar donde cambia. | relleno | Cambia aquí la etapa; la ficha se actualiza sola. |
| Avanza a la etapa recomendada o arrastra la tarjeta del proyecto a cualquier fase. | inconsistencia | … arrastra el proyecto a cualquier etapa. |
| Resumen de la estructura del proyecto | abstracto | Resumen del proyecto |
| Entregas | inconsistencia | Entregables |

### equipo (44)

| Texto actual | Tipo | Propuesta |
|---|---|---|
| Auditoría transversal | jerga | Funciones por proyecto |
| 0 funciones explícitas · 0 vínculos por formalizar · 4 proyectos sin coordinación | jerga | 0 funciones asignadas · 4 proyectos sin coordinador |
| CO / EJ / CA / CU / IN / AP | abreviatura | Coordina / Ejecuta / Campo / Cualitativo / Informa / Apoya (o tooltip con el nombre completo) |
| Hist. = equipo histórico por formalizar | abreviatura / jerga | Hist.: participó en el proyecto, sin función asignada |
| Lectura (badge) | abstracto | Solo lectura |
| El retiro exige cero vínculos operativos; las referencias históricas permanecen consultab… | jerga | Para retirar a alguien, reasigna antes sus actividades y funciones. Su historial se conserva y puedes reactivarlo. |
| 4 vínculos activos / Reasigna los vínculos operativos antes de retirar | jerga | 4 asignaciones activas / Reasigna sus actividades y funciones antes de retirarlo |
| 0 referencias históricas no bloquean el retiro | relleno | (eliminar) o «Se puede retirar» |
| Directorio operativo | jerga | Integrantes |
| Estructura editable | abstracto | Grupos |
| Cuantitativo · medible / Equipo cuantitativo · medible | jerga | Cuantitativo · carga medida |
| Rol / Rol por confirmar | inconsistencia | Cargo / Cargo por confirmar |
| Miembro / Persona (columnas) | inconsistencia | Integrante |
| tareas abiertas / 9 tareas abiertas / Sin tareas / 1 tarea abierta | inconsistencia | actividades abiertas / Sin actividades |
| · 18 d ponderados | jerga / abreviatura | · 18 días de carga |
| Los días ponderan por esfuerzo declarado (×0.5 / ×1 / ×1.5) y las métricas de carga se ca… | jerga | Cada día cuenta según el esfuerzo (bajo ×0.5, moderado ×1, alto ×1.5). Solo se mide la carga del Equipo cuantitativo. |
| Suma de días ponderados por esfuerzo (×0.5 / ×1 / ×1.5) entre el 21 set y el 25 set. La c… | jerga | Días de carga del 21 al 25 set. Capacidad: 5 días; se supera si hay actividades al mismo tiempo. |
| Macros y micros de proyectos activos con asignados del Equipo cuantitativo (medible); la p… | jerga / metáfora («vive en») | Actividades del Equipo cuantitativo en proyectos activos. Para semanas futuras, abre Proyección de carga. |
| La capacidad declarada alimenta Carga actual y Proyección de carga. | jerga | Estas horas se usan en Carga actual y Proyección de carga. |
| Capacidad declarada / capacidad efectiva | inconsistencia | Capacidad |
| 25 d de capacidad efectiva · 0 excepciones | abreviatura / jerga | Capacidad: 25 días · 0 cambios de horario |
| Excepciones / Excepciones registradas / Resumen y excepciones | jerga | Cambios de horario / Resumen y cambios |
| Sin excepciones esta semana: cada persona conserva su jornada predeterminada. | jerga | Esta semana todos tienen su jornada regular. |
| Sin una excepción registrada se aplican … h · … días. | jerga | Si no registras un cambio, se usan … h (… días). |
| Table | anglicismo | Tabla |
| 0 de 25 días esta semana · ocupación 0% · 0 cruces con sobrecarga | inconsistencia | 0 de 25 días esta semana · 0% de capacidad · 0 sobrecargas |
| Mapa de esfuerzo laboral / Escala del mapa de esfuerzo | inconsistencia / metáfora | Carga diaria por integrante / Escala de carga |
| 1 unidad = 1 actividad activa por día hábil / u. / unidades de esfuerzo | jerga / abreviatura | Cada punto = 1 actividad en ese día hábil / act. / actividades |
| Nivel de esfuerzo · Sin asignación / Sostenido / Alto | inconsistencia | Carga: sin asignación / normal / alta |
| Lectura seleccionada / Lectura de Renzo el 21 set 2026 | abstracto | Día seleccionado / Carga de Renzo el 21 set 2026 |
| Actividades concurrentes | jerga | Actividades del día |
| Sin trabajo calendarizado / El día permanece disponible en el plan vigente. | relleno | Sin actividades este día. |
| Criterio de medición. | abstracto | Cómo se calcula: |
| Las macros se distribuyen por todo su rango laboral. Las micros se contabilizan como esfue… | jerga | Las macros cuentan en todos sus días hábiles; las micros suman carga en sus propios días. |
| Síntesis individual del horizonte / Horizonte de planificación / Lectura de la proyección | jerga | Resumen por integrante / Periodo / Resumen de la proyección |
| X: sin asignación, ocupación media 0% de su capacidad diaria. 0 días-actividad. | jerga | X: sin actividades; 0% de su capacidad. |
| Serie categórica por integrante / Mapa de calor desplazable | jerga (aria) | Carga por integrante / Carga diaria por integrante |
| Trayectoria semanal / Resolución diaria | metáfora / jerga | Carga por semana / Por día |
| 0 d por absorber · 0 cruces por resolver · 0 ajustes seguros | jerga | 0 días de sobrecarga · 0 cruces · 0 ajustes sugeridos |
| Recalculados desde el plan actual · no se persisten | jerga | Calculados con el plan actual; no se guardan |
| No hay esfuerzo del equipo cuantitativo que simular en este horizonte. | jerga | No hay actividades del Equipo cuantitativo en este periodo. |
| No hay días-persona que reprogramar. ArtTracker volverá a simular el plan cuando… | jerga | No hay sobrecarga que resolver en este periodo. |
| Cómo aliviar | abstracto | Cómo reducir la sobrecarga |
| Grupo operativo / operativos | jerga | Grupo / activos |

### calendario (12)

| Texto actual | Tipo | Propuesta |
|---|---|---|
| Cierre · Diagnóstico de clima laboral (evento) | inconsistencia | Fecha final · Diagnóstico de clima laboral |
| Entregables y cierres (filtro) | inconsistencia | Entregables y fechas finales |
| Compromisos del periodo / Compromisos del mes / Próximos compromisos | inconsistencia | Eventos del periodo / del mes / Próximos eventos |
| Selecciona un día o un compromiso para ver su detalle. Este resumen cubre … con los filtro… | inconsistencia | Selecciona un día o un evento para ver su detalle. |
| Ver 2 compromisos más del 30 set 2026 | inconsistencia | Ver 2 eventos más del 30 set 2026 |
| Agenda operativa | jerga | Agenda |
| Agenda inmediata | abstracto | Próximos 7 días |
| Lienzo del calendario · septiembre 2026 | metáfora (aria) | Calendario de septiembre 2026 |
| Cola de conflictos / Cola de cruces de agenda | jerga | Cruces de agenda |
| Las ocurrencias vigentes no se solapan para una misma persona. | jerga | Nadie tiene dos eventos a la misma hora. |
| Alcance del diagnóstico / Alcance actual: | jerga | Qué se revisa: / Solo revisa… |
| septiembre 2026 vs «Setiembre 2026» (Panorama) | inconsistencia | Unificar (en Perú es común «setiembre»; elegir una forma) |

### gestion-area (39)

| Texto actual | Tipo | Propuesta |
|---|---|---|
| Agenda congelada / Por congelar / Se congela al programar el comité | metáfora | Agenda cerrada / Por cerrar / Se cierra al programar el comité |
| Flujo de preparación de la sesión: candidatos, agenda congelada, sesión y acta | metáfora / jerga | Pasos del comité: temas, agenda, reunión y acta |
| Pulso de actividad · 14 días | metáfora (choca con «Pulso», la empresa) | Actividad · últimos 14 días |
| Lectura ejecutiva del ritual semanal / Resumen del ritual semanal | relleno / metáfora | Resumen de la reunión semanal |
| Lectura ejecutiva del cierre anual / Lectura ejecutiva de cobertura | relleno | Resumen del año / Resumen de indicadores |
| Contrato de medición por indicador | jerga | Fuente de datos de cada indicador |
| Por instrumentar / Medidos / Parciales | jerga | Sin datos / Con datos / Datos parciales |
| Madurez de medición / Estado de instrumentación / Indicadores por estado de medición | jerga | Datos de los indicadores / Indicadores según sus datos |
| Preparación general / Preparación general del dato 15% | abstracto | Indicadores con datos: 15% |
| Promedio de completitud sobre … indicadores. / Completitud | jerga | Promedio de datos completos en … indicadores / % completo |
| Evidencia disponible / Fuente y completitud | jerga | Datos disponibles / Fuente y % completo |
| Memoria del área | metáfora | Bitácora del área |
| Diario cronológico / Diario cronológico de la bitácora | relleno | Entradas por fecha |
| Distribución histórica / Distribución histórica por tipo | abstracto | Entradas por tipo |
| Control de asuntos / Seguimiento abierto | inconsistencia | Seguimientos / Seguimientos abiertos |
| Cartera activa cubierta por la última reunión | jerga | Proyectos activos revisados en la última reunión |
| Sin cubrir / Cubiertos | jerga | No revisados / Revisados |
| La primera reunión fijará la línea base de cobertura. | jerga | Registra la primera reunión para empezar el seguimiento. |
| Última sesión / Sesiones / Sesiones registradas / Sin nota en la última sesión | inconsistencia | Última reunión / Reuniones / Reuniones registradas / Sin nota en la última reunión |
| 0 sesiones · esta semana pendiente | inconsistencia | 0 reuniones · falta la de esta semana |
| Cada nota se guarda en la bitácora de su proyecto: la sesión se lee aquí, la memoria vive… | metáfora / relleno | Cada nota se guarda en la bitácora de su proyecto; aquí ves la reunión completa. |
| … podrás arrastrar lo que siga abierto. | metáfora | … podrás pasar a la siguiente reunión lo que siga abierto. |
| Candidatos | abstracto | Temas propuestos |
| Borrador priorizado / Agenda priorizada del comité | jerga | Temas por prioridad / Agenda del comité |
| Resolución requerida | jerga | Qué hay que decidir |
| Redistribuir conducción o formalizar funciones y respaldos. | jerga | Reasignar la coordinación o asignar funciones y suplentes. |
| Conduce | inconsistencia | Coordina |
| Primer bloque común disponible | jerga | Primer horario libre para todos |
| responsables convocados | jerga | responsables invitados |
| Programa la convocatoria desde la agenda | jerga | Programa el comité para fijar la fecha |
| Se cierra al terminar la sesión | inconsistencia | Se completa al terminar la reunión |
| Preparación del libro / Preparación del libro anual 0% | metáfora / abstracto | Actas del año registradas: 0% |
| Libro anual / Libro de cierres 2026 / Actas del libro anual 2026 | metáfora | Actas de cierre 2026 |
| Actas formalizadas / Por formalizar / Actas formalizadas frente a pendientes | jerga | Actas registradas / Pendientes / Actas registradas y pendientes |
| proyectos con memoria de cierre. | metáfora | proyectos con acta de cierre. |
| Fechas objetivo | inconsistencia | Fechas finales |
| T1 / T2 / T3 / T4 | abreviatura | Mantener, con tooltip «Trimestre 1…» |
| Nº | inconsistencia | N.º |
| Registro (tab) vs Registrar entrada | inconsistencia | Entradas |

## 3. Términos a vetar

Expresiones regulares (sin distinción de mayúsculas; `\b` = límite de palabra). Revisar coincidencias antes de reemplazar, porque algunas son legítimas dentro de datos.

```
\bradar\b
\bhogar\b
\bpuerto\b                      # como metáfora de UI
compuerta
matriz viva
congela(da|do|r)?|por congelar
\btraza(s|do|da|ble|bles|bilidad)?\b
aseguramiento
alistamiento
macroproceso
auditor[ií]a transversal
contrato de medici[oó]n
(por )?instrumentar|instrumentaci[oó]n
madurez de medici[oó]n
completitud
lectura (ejecutiva|transversal|seleccionada|de la proyecci[oó]n)|esta lectura|en una sola lectura
\bse[ñn]al(es)?\b
\bcola (priorizada|de atenci[oó]n|de conflictos|de cruces)
ritual
ortogonal
can[oó]nic[oa]
(se|no se) persisten?
\bdeadline\b
\bWBS\b
\b(Required|Optional|Table)\b
v[ií]nculos? operativos?|vínculos por formalizar
formaliz(ar|ada|adas|aci[oó]n)
d[ií]as ponderados|pondera
d[ií]as-(persona|actividad)
unidades de esfuerzo
capacidad (efectiva|declarada)
\bhorizonte\b
absorber
aliment(a|an|ar)\b
sin c[aá]lculos manuales
cero expl[ií]cito
sostener decisiones
memoria (del [aá]rea|de cierre)|la memoria vive
libro anual|libro de cierres
proyectos vivos
pulso de actividad
observatorio
explicable|salud explicada
corte operativo|guardar corte|primer corte
estado ejecutivo|pdf ejecutivo
\bmiembros?\b
\btareas?\b
P × I
\bu\.\b
\bsesi[oó]n(es)?\b              # para reuniones del área
\bcomprometid[oa]s?\b           # como nivel de salud
\b(fin|fecha objetivo)\b        # como fecha final del proyecto
plegar|colapsar
```
