# ArtTracker — arquitectura actual de tabs y subtabs

| Campo | Valor |
| --- | --- |
| Fecha del levantamiento | 20 de julio de 2026 |
| Última verificación visual | 21 de julio de 2026 · temas claro/oscuro · 1440×1000 y 1280×800 |
| Estado | Descripción conceptual y funcional del árbol implementado |
| Contrato técnico | `app/src/app/navigation.js` |
| Alcance | 5 tabs, 23 subtabs, modos internos, datos, acciones, propietarios y relaciones |
| Universo | Cartera de proyectos de investigación y consultoría gestionada localmente |

## 1. Resultado ejecutivo

ArtTracker tiene actualmente **cinco tabs principales y veintitrés subtabs con ruta
propia**. La organización ya no intenta repartir las pantallas por tipo de
componente —tablero, tabla, formulario o calendario— sino por la escala y la
responsabilidad de la tarea:

1. **Panorama** responde qué ocurre en el conjunto de la cartera.
2. **Proyectos** concentra todo lo que se define, ejecuta y cierra dentro de un
   proyecto seleccionado.
3. **Equipo** responde quién puede hacer el trabajo, qué tiene asignado y dónde
   existen vacíos o tensión de capacidad.
4. **Calendario** muestra cuándo ocurren los compromisos y dónde se solapan.
5. **Gestión del área** conserva el registro transversal, prepara decisiones y
   mantiene la memoria operativa del año.

El árbol visible es:

```text
Panorama
├── Resumen
├── Coordinación
├── Estado y alertas
└── Indicadores

Proyectos / proyecto seleccionado
├── Ficha del proyecto
├── Fase del estudio
├── Roles del proyecto
├── Plan de trabajo
├── Cronograma
├── Insumos y entregables
├── Presupuesto
├── Control y riesgos
└── Cierre

Equipo
├── Integrantes
├── Carga actual
├── Cobertura
├── Disponibilidad
└── Proyección de carga

Calendario
├── Calendario
└── Cruces de agenda

Gestión del área
├── Bitácora
├── Decisiones
├── Cierres del año
└── Cobertura de datos
```

Los modos como **Por proyecto / Por urgencia**, **Mes / Semana / Día /
Agenda**, **4 / 8 / 12 semanas** o **Ver carga / Cómo aliviar** son controles
internos. No son subtabs porque cambian la proyección de una misma tarea y no
su propietario conceptual.

## 2. Convenciones de este documento

- **Tab:** módulo principal de la barra lateral.
- **Subtab:** destino estable, enlazable y recuperable con su propia ruta.
- **Modo:** forma alternativa de leer la misma información dentro de un
  subtab.
- **Filtro:** restricción temporal de los registros visibles; no cambia la
  fuente ni el dueño del dato.
- **Propietario:** única vista autorizada para editar un concepto. Otras vistas
  pueden proyectarlo y enlazar hacia ese propietario.
- **Proyecto operativo:** proyecto en Iniciado, Planificación o Ejecución. Los
  proyectos Finalizados quedan fuera de la operación diaria.
- **Estado del proyecto:** ciclo administrativo de cuatro valores: Iniciado,
  Planificación, Ejecución y Finalizado.
- **Fase del estudio:** progreso metodológico de diez etapas. Es independiente
  del estado administrativo.
- **Pausa:** condición ortogonal; no se representa inventando otro estado o
  fase.

## 3. Matriz maestra de navegación

| Tab | Subtab | Ruta canónica | Escala | Función dominante | Propietario de edición |
| --- | --- | --- | --- | --- | --- |
| Panorama | Resumen | `/panorama/resumen` | Cartera | Síntesis y comparación | No; deriva a los expedientes |
| Panorama | Coordinación | `/panorama/coordinacion` | Cartera/personas | Dashboard operativo: quién hace qué, qué se viene, tiempos de ciclo y revisiones | No; deriva al hogar de cada dato (añadida 21 jul 2026; el total pasa a 24 subtabs) |
| Panorama | Estado y alertas | `/panorama/estado-alertas` | Cartera | Excepción y priorización | No; deriva al origen de cada señal |
| Panorama | Indicadores | `/panorama/indicadores` | Cartera | Medición y entrada comercial | Indicadores: no; oportunidades: sí |
| Proyectos | Ficha del proyecto | `/proyectos/:id/ficha` | Proyecto | Identidad, contrato y ciclo | Sí |
| Proyectos | Fase del estudio | `/proyectos/:id/fase-estudio` | Proyecto | Progreso metodológico | Sí |
| Proyectos | Roles del proyecto | `/proyectos/:id/roles` | Proyecto | Responsabilidad explícita | Sí |
| Proyectos | Plan de trabajo | `/proyectos/:id/plan-trabajo` | Proyecto | Estructura y ejecución | Sí: estructura, responsable y estado |
| Proyectos | Cronograma | `/proyectos/:id/cronograma` | Proyecto | Tiempo, precedencias y línea base | Sí: fechas y dependencias |
| Proyectos | Insumos y entregables | `/proyectos/:id/insumos-entregables` | Proyecto | Entradas y resultados | Sí |
| Proyectos | Presupuesto | `/proyectos/:id/presupuesto` | Proyecto | Plan y ejecución económica | Sí |
| Proyectos | Control y riesgos | `/proyectos/:id/control-riesgos` | Proyecto | Compuertas, riesgos y desempeño | Sí |
| Proyectos | Cierre | `/proyectos/:id/cierre` | Proyecto | Formalización e historia de cierre | Sí |
| Equipo | Integrantes | `/equipo/integrantes` | Persona/grupo | Directorio y configuración | Sí |
| Equipo | Carga actual | `/equipo/carga-actual` | Persona/semana actual | Ejecución individual | Estado de tarea: sí; estructura: no |
| Equipo | Cobertura | `/equipo/cobertura` | Cartera × función | Auditoría de responsabilidades | No; deriva a Roles del proyecto |
| Equipo | Disponibilidad | `/equipo/disponibilidad` | Persona/semana | Capacidad declarada | Sí |
| Equipo | Proyección de carga | `/equipo/proyeccion-carga` | Persona × semana futura | Simulación y alivio | Sólo al confirmar un ajuste |
| Calendario | Calendario | `/calendario/calendario` | Tiempo | Agenda integrada | Eventos manuales: sí; derivados: no |
| Calendario | Cruces de agenda | `/calendario/cruces-agenda` | Tiempo/persona | Excepciones de solapamiento | No; deriva al hogar del evento |
| Gestión del área | Bitácora | `/gestion-area/bitacora` | Transversal/tiempo | Registro y seguimiento | Entradas manuales: sí |
| Gestión del área | Decisiones | `/gestion-area/decisiones` | Transversal/comité | Preparación y resolución | Sí |
| Gestión del área | Cierres del año | `/gestion-area/cierres-anio` | Cartera/año | Memoria de cierres | No; deriva al cierre del proyecto |
| Gestión del área | Cobertura de datos | `/gestion-area/cobertura-datos` | Sistema | Calidad de medición | No; diagnóstico |

## 4. Reglas transversales que explican el árbol

### 4.1 Un concepto, un hogar editable

La misma información puede aparecer en varias escalas, pero sólo una vista la
edita:

| Concepto | Hogar editable | Proyecciones de lectura |
| --- | --- | --- |
| Identidad, cliente, alcance y estado | Proyecto > Ficha | Panorama, reportes, filtros |
| Etapa metodológica | Proyecto > Fase del estudio | Panorama > Resumen por etapas |
| Funciones y responsables | Proyecto > Roles | Equipo > Cobertura, Panorama, Calendario |
| Estructura, responsable y estado de actividad | Proyecto > Plan de trabajo | Equipo > Carga actual, Calendario, Cronograma |
| Fechas, duración, precedencias y línea base | Proyecto > Cronograma | Panorama > Cronograma maestro, Calendario |
| Insumos y resultados | Proyecto > Insumos y entregables | Calendario y controles de actividad |
| Presupuesto y horas | Proyecto > Presupuesto | Panorama > Resumen e Indicadores |
| Disponibilidad semanal | Equipo > Disponibilidad | Carga actual y Proyección de carga |
| Eventos creados manualmente | Calendario > Calendario | Cruces y Bitácora cuando corresponda |
| Comité, conducción, convocatoria y acta | Gestión > Decisiones | Calendario como fecha y sesión |
| Cierre formal de un proyecto | Proyecto > Cierre | Gestión > Cierres del año |

Esta regla evita dos defectos anteriores: editar lo mismo desde lugares
distintos y no saber cuál versión prevalece.

### 4.2 Proyectos finalizados

Un proyecto finalizado sale de Panorama operativo, carga, proyección,
conflictos y la mayoría de subtabs de proyecto. Sólo permanece accesible desde
el rail en:

- Ficha, para consultar identidad y reabrir explícitamente;
- Presupuesto, para leer el resultado económico;
- Cierre, para consultar el acta y su historial.

Las demás vistas son de operación viva. No deben sugerir que un proyecto
cerrado todavía admite cambios cotidianos.

### 4.3 Navegación y contexto

- Panorama, Equipo, Calendario y Gestión abren una sección por ruta.
- Proyectos incorpora el identificador del proyecto en la ruta.
- El rail horizontal de Proyectos mantiene el mismo proyecto al cambiar de
  subtab y permite cambiar de expediente sin volver a la cartera.
- Las rutas antiguas se canonicalizan conservando búsqueda y contexto.
- Los modos secundarios que necesitan enlace directo se conservan como
  parámetros, por ejemplo `?vista=cronograma`, `?enfoque=etapas`,
  `?panel=oportunidades` o `?modo=aliviar`.

## 5. TAB 1 — Panorama

### 5.1 Utilidad conceptual del tab

Panorama es la mesa de mando de la cartera. Su unidad de lectura es el
**conjunto de proyectos operativos**, no un proyecto particular ni una persona.
Debe responder tres preguntas en este orden:

1. ¿Qué está ocurriendo ahora?
2. ¿Qué necesita atención?
3. ¿Qué tendencia o evidencia respalda la decisión?

Por eso contiene únicamente Resumen, Estado y alertas e Indicadores. Las
oportunidades, el cronograma maestro y el mapa por etapas son paneles internos
de esos tres propósitos, no nuevas ramas del árbol.

### 5.2 Resumen

**Pregunta que responde:** ¿cómo está la cartera viva de un vistazo?

**Información actual:**

- una lectura dominante de salud de cartera, puntaje sobre 100, nivel semántico,
  factores activos, presión de capacidad y tendencia basada exclusivamente en
  cortes persistidos; cuando sólo existe el corte actual se presenta como
  primera observación y no como una tendencia simulada;
- seis indicadores ejecutivos: proyectos activos, macros/micros en curso,
  entregables próximos a 30 días, deadline más próximo, personas con
  sobrecarga esta semana y presupuesto ejecutado agregado;
- una fila densa por proyecto operativo con nombre, código, cliente, estado,
  fase del estudio, actividad temporal vigente, deadline, avance y equipo;
- comparación de avance entre proyectos;
- distribución de los proyectos en las diez fases oficiales del estudio.

**Acciones:** abrir la Ficha de cualquier proyecto. No edita datos de cartera
directamente.

**Paneles internos enlazables:**

- `vista=cronograma`: cronograma maestro de todos los proyectos operativos;
- `enfoque=etapas`: tablero transversal de fases. Es sólo lectura y lleva a
  Fase del estudio para efectuar el cambio.

**Fuentes:** proyectos operativos, macros, micros, entregables, responsables,
disponibilidad semanal y presupuestos de proyecto.

**Bordes conceptuales:** no es el lugar para resolver alertas, cambiar una fase
o editar fechas. Resume y conduce al propietario correspondiente.

**Valor actual:** alto. Es el único punto que permite comparar cartera,
avance, plazo, carga y presupuesto sin mezclar procesos de edición.

### 5.3 Estado y alertas

**Pregunta que responde:** ¿qué requiere intervención y por qué?

**Información actual:** una única cola de coordinación que integra vencimientos,
bloqueos, riesgos, desviaciones de línea base, presión de capacidad, vacíos de
gobernanza, oportunidades y compromisos de comité sin duplicar una señal por
cada origen técnico.

**Modos internos:**

- **Por urgencia:** prioriza señales críticas y altas independientemente del
  proyecto;
- **Por proyecto:** agrupa la lectura de salud y explica por qué cada proyecto
  está estable, en atención o necesita intervención.

**Acciones:** abrir el proyecto, el calendario, la proyección de carga, las
oportunidades o Decisiones según el origen. Las señales no se “corrigen” en
Panorama: se resuelven en su fuente.

**Fuentes:** motor de atención, salud de proyecto, línea base, riesgos,
calendario, capacidad y gobierno de roles.

**Bordes conceptuales:** no es una segunda Bitácora ni una lista de tareas. Una
alerta es una explicación calculada y accionable, no un registro manual.

**Valor actual:** alto. Reúne excepciones en un solo lugar sin convertir cada
tipo de alerta en una subtab distinta.

### 5.4 Indicadores

**Pregunta que responde:** ¿qué sabemos con evidencia sobre desempeño y
entrada futura de trabajo?

**Información actual:** cinco tarjetas de familia —Comercial, Ejecución,
Calidad, Financiero y Eficiencia— muestran completitud agregada, distribución
de estados y un perfil de cobertura entre sus métricas. Ese perfil no se
presenta como tendencia temporal. Debajo, la matriz conserva cada indicador
operativo o de cierre, valor, fuente, estado de medición y completitud. Las
métricas que aún no tienen datos se mantienen visibles como “por instrumentar”
en vez de inventar un resultado.

**Panel interno Oportunidades:** `panel=oportunidades` abre la entrada comercial
sin crear una sexta subtab. Permite registrar, editar, decidir continuar o no y
convertir explícitamente una oportunidad en proyecto.

**Acciones:** los indicadores son lectura; las oportunidades sí admiten alta,
edición, resultado y conversión confirmada.

**Fuentes:** datos contractuales de proyectos, cierres, presupuestos,
oportunidades y fuentes instrumentadas por el motor de indicadores.

**Bordes conceptuales:** Cobertura de datos no se duplica aquí. Indicadores
responde qué valor existe; Gestión > Cobertura de datos explica la calidad y
madurez de la fuente.

**Valor actual:** medio-alto. La convivencia con Oportunidades es deliberada:
ambas son lectura de desempeño y futuro de cartera, aunque el panel comercial
debe seguir siendo fácilmente descubrible desde búsqueda y alertas.

## 6. TAB 2 — Proyectos

### 6.1 Utilidad conceptual del tab

Proyectos es el expediente operativo de una unidad de trabajo. Las nueve
subtabs siguen un ciclo reconocible: definir, ubicar metodológicamente, asignar,
planificar, calendarizar, gestionar entradas y resultados, controlar recursos,
vigilar y cerrar.

Todas comparten el mismo rail de proyecto. La separación entre subtabs no se
basa sólo en presentar información diferente: cada una tiene un contrato de
edición distinto.

### 6.2 Ficha del proyecto

**Pregunta que responde:** ¿qué proyecto es, para quién, bajo qué alcance y en
qué estado administrativo se encuentra?

**Información actual:** nombre, código humano único, cliente, tipo de servicio,
modalidad de gestión, fecha objetivo, estado, pausa, propuesta técnica,
alcance, icono, color y enlaces externos a Drive y cronograma.

**Acciones:** editar identidad y contrato, cambiar estado, aplicar o retirar
pausa, personalizar icono/color y abrir enlaces. La fase metodológica se muestra
como acceso contextual, pero se cambia en Fase del estudio.

**Comportamiento especial:** el estado sugerido puede derivarse del plan, pero
sólo se vuelve dato persistido mediante una acción explícita. Un proyecto
finalizado es de lectura y se reabre con una transición específica.

**Fuentes:** registro maestro del proyecto y resúmenes derivados de su plan.

**Bordes conceptuales:** no administra responsables, actividades, presupuesto
ni cierre. Es el hogar de identidad, contrato y ciclo.

**Valor actual:** muy alto; es la portada y fuente de verdad del expediente.

### 6.3 Fase del estudio

**Pregunta que responde:** ¿en qué momento metodológico está el estudio?

**Información actual:** una vía compacta permite ver simultáneamente las diez
fases oficiales, las ya recorridas, la actual y las siguientes; debajo se
conserva el tablero interactivo de diez carriles para efectuar el cambio. La
vista muestra además permanencia registrada e historial de cambios. Una barra
compara la permanencia con un umbral explícito —21 días en Campo, 30 en las
demás fases— y marca la etapa estancada para revisión. Una importación ambigua
se marca para revisión en lugar de inferirse silenciosamente.

**Acciones:** arrastrar la tarjeta o usar el botón accesible para mover el
proyecto a otra fase. Cada transición se registra con fecha.

**Comportamiento especial:** en un proyecto finalizado es lectura histórica.

**Fuentes:** `etapaEstudio` e historial de etapas del proyecto.

**Bordes conceptuales:** fase no es estado administrativo ni fase temporal del
Gantt. No cambia fechas, actividad o cierre.

**Valor actual:** alto. Elimina una ambigüedad central del modelo anterior.

### 6.4 Roles del proyecto

**Pregunta que responde:** ¿quién cubre cada responsabilidad necesaria del
proyecto?

**Información actual:** las siete funciones oficiales aparecen siempre como
tarjetas comparables: Coordina, Ejecuta, Campo, Cuali, Informa, Recopilador y
Procesamiento. Cada tarjeta muestra color funcional, cantidad de asignaciones,
personas o recursos y control de alta. Un vacío se expresa literalmente como
“Cobertura pendiente” con tratamiento ámbar, no como una celda neutra.

**Acciones:** preparar un borrador de distribución y guardar todas las
asignaciones en una sola transición trazable. Recopilación y Procesamiento
admiten personas o recursos técnicos cuando el trabajo lo requiere.

**Fuentes:** integrantes activos, recursos técnicos y asignaciones formales del
proyecto.

**Comportamiento especial:** no trata el equipo histórico como una asignación
formal. En finalizados es lectura.

**Bordes conceptuales:** no cambia disponibilidad ni responsables de una
actividad concreta. Es gobierno funcional del proyecto.

**Valor actual:** muy alto; da semántica verificable a “equipo” y alimenta
Cobertura, controles y coordinación.

### 6.5 Plan de trabajo

**Pregunta que responde:** ¿qué trabajo existe, cómo se descompone, quién lo
hace y en qué estado está?

**Información actual:** jerarquía de fases temporales, macros y micros;
responsable por actividad; estado Pendiente, En curso o Hecha; progreso y
resultados vinculados.

**Acciones:** crear, renombrar, reubicar y eliminar fases/macros/micros; asignar
responsables; cambiar estado; confirmar quién realizó una actividad y reabrirla
si corresponde; abrir resultados o el cronograma.

**Contrato de edición:** Plan es propietario de estructura, nombre,
parentesco, responsable y estado. Cuando abre sus diálogos conserva fechas y
dependencias existentes sin exponerlas como campos editables.

**Fuentes:** fases temporales, macros, micros, responsables y entregables.

**Bordes conceptuales:** no es un Gantt ni define la línea base. La programación
temporal se edita en Cronograma.

**Valor actual:** muy alto. Es el mapa de ejecución y fuente de carga laboral.

### 6.6 Cronograma

**Pregunta que responde:** ¿cuándo sucede el plan, qué depende de qué y cuánto
se ha desviado?

**Información actual:** Gantt diario con meses, semanas y días; fases, macros,
micros y entregables; deadline; responsables en lectura; ruta crítica,
holguras, precedencias, línea base y variaciones.

**Controles internos:** nivel de detalle, zoom, responsable, hechas visibles u
ocultas, sólo fuera de fecha, línea base, rango temporal y desplazamiento por
teclado.

**Acciones:** editar fechas, duración y precedencia; importar Excel con
previsualización; exportar cronograma; fijar o actualizar línea base; confirmar
variaciones; abrir Plan de trabajo para cambiar estructura o responsable.

**Contrato de edición:** Cronograma no crea otra jerarquía. Los diálogos
temporales ocultan nombre estructural, padre y responsable.

**Escala:** dentro de Proyectos el alcance queda fijado al proyecto actual. La
lectura de todos los proyectos vive en Panorama > Resumen > Cronograma maestro.

**Fuentes:** plan de trabajo, fechas, precedencias, entregables, deadline y
baseline del proyecto.

**Valor actual:** muy alto; separa correctamente estructura de programación.

### 6.7 Insumos y entregables

**Pregunta que responde:** ¿qué necesita el proyecto para avanzar y qué
resultado comprometido debe producir?

**Información actual:** dos carriles coordinados: insumos con origen/estado y
entregables ordenados por compromiso, estado y macro productora opcional. La
vista destaca el siguiente compromiso, vencimientos, bloqueos y horizonte del
último entregable.

**Acciones:** crear, editar, pausar edición, guardar o descartar borradores,
eliminar con confirmación y cambiar estados. Un entregable vinculado a una
macro adopta la fecha final de esa macro.

**Comportamiento especial:** una macro no puede cerrarse si alguno de sus
entregables asociados sigue abierto. Los estados y campos aceptados son
canónicos.

**Fuentes:** colecciones de insumos y entregables del proyecto y macros
productoras.

**Bordes conceptuales:** no duplica el plan; representa entradas y resultados,
no actividades.

**Valor actual:** alto. El vínculo explícito entre trabajo y resultado evita
que “entregable” sea sólo una fecha suelta.

### 6.8 Presupuesto

**Pregunta que responde:** ¿qué se planificó, qué se ejecutó y qué capacidad
económica queda?

**Información actual:** moneda, monto planificado, monto ejecutado, disponible,
porcentaje de ejecución y sobre-ejecución; comparación visual plan/ejecución
por categoría; comparación agregada de horas planificadas y reales; líneas
presupuestarias; horas por persona y actividad. Los estados sin registros
permanecen explícitamente en cero y no se rellenan con estimaciones.

**Acciones:** editar la versión presupuestaria y sus líneas mediante una
transición especializada.

**Fuentes:** presupuesto versionado del proyecto y compatibilidad migrada desde
campos históricos de desempeño.

**Comportamiento especial:** los totales derivados no se copian; se recalculan
desde plan y ejecución. En finalizados es lectura.

**Bordes conceptuales:** no mide salud ni cierre; aporta evidencia a Panorama e
Indicadores.

**Valor actual:** alto. Introduce una dimensión económica que antes quedaba
dispersa o ausente.

### 6.9 Control y riesgos

**Pregunta que responde:** ¿qué compuertas están cubiertas, qué puede fallar y
qué evidencia de desempeño existe?

**Información actual:** compuertas de transferencia, monitoreo, conformidad y
cierre; estado explícito o sugerido; responsable vinculado a la función
pertinente; riesgos con probabilidad, impacto, exposición, mitigación y estado;
datos de desempeño; historial de cambios.

**Acciones:** confirmar estados de compuerta, asignar responsable sugerido,
registrar/editar/eliminar riesgos y actualizar evidencia de desempeño.

**Fuentes:** plan, roles, entregables, cierre, riesgos, desempeño e historial
del proyecto.

**Bordes conceptuales:** una sugerencia calculada no se presenta como dato
confirmado. El cierre formal pertenece a la subtab Cierre.

**Valor actual:** alto, aunque deliberadamente denso. Su coherencia depende de
mantener el foco en gobierno y excepción, no convertirlo en otra Ficha.

### 6.10 Cierre

**Pregunta que responde:** ¿puede formalizarse el final del proyecto y qué se
aprendió?

**Información actual:** resultado entregado, aceptación, desviaciones,
aprendizajes, evidencia, acta formalizada e historial de versiones de cierre.
Durante la preparación, una compuerta lateral muestra porcentaje, mínimos
obligatorios completos, campo opcional e inicio del historial; el formulario
mantiene una sola columna para sostener lectura larga y deliberada.

**Acciones:** preparar el acta, formalizarla, finalizar el proyecto y reabrirlo
explícitamente cuando exista causa. Una reapertura no sobrescribe el cierre
anterior; una nueva formalización añade revisión.

**Fuentes:** desempeño y colección versionada de cierres del proyecto.

**Comportamiento especial:** formalizar y aplicar la transición de ciclo son
acciones diferenciadas y trazables.

**Bordes conceptuales:** sólo trabaja el proyecto seleccionado. El libro anual
transversal vive en Gestión > Cierres del año.

**Valor actual:** muy alto; convierte “terminado” en una decisión con evidencia
y memoria, no en un simple cambio de estado.

## 7. TAB 3 — Equipo

### 7.1 Utilidad conceptual del tab

Equipo cambia la unidad de lectura de proyecto a persona, grupo y capacidad.
Sus subtabs recorren cinco preguntas distintas: quién pertenece, qué hace hoy,
qué funciones faltan, cuántas horas tiene disponibles y qué ocurrirá en las
próximas semanas.

### 7.2 Integrantes

**Pregunta que responde:** ¿quién forma parte del equipo y cómo está organizado?

**Información actual:** integrantes activos y retirados, nombre, rol laboral,
iniciales, grupo y obligaciones que impiden un retiro seguro; grupos con su
composición y personas sin grupo.

**Acciones:** agregar, editar, retirar, reactivar integrantes; crear, renombrar
y eliminar grupos. Retirar se bloquea cuando existen obligaciones operativas y
explica cuáles son.

**Fuentes:** directorio de responsables y grupos de equipo.

**Bordes conceptuales:** rol laboral no equivale a función en un proyecto. Las
funciones se asignan en Proyecto > Roles.

**Valor actual:** muy alto; es el único hogar de la identidad del equipo.

### 7.3 Carga actual

**Pregunta que responde:** ¿qué tiene cada integrante esta semana y en qué
estado se encuentra?

**Información actual:** filas densas por persona y grupo; reparto de tareas
hechas, en curso y pendientes; carga semanal frente a capacidad efectiva;
macros y micros con fecha, proyecto y estado.

**Controles internos:** mostrar u ocultar tareas hechas.

**Acciones:** avanzar cíclicamente el estado de una macro o micro y abrir el
proyecto. No cambia responsable, estructura ni fechas.

**Fuentes:** plan de proyectos operativos, responsables activos y
disponibilidad de la semana actual.

**Bordes conceptuales:** es ejecución inmediata, no simulación futura. La
replanificación vive en Proyección de carga.

**Valor actual:** alto; ofrece una vista individual sin duplicar Plan de trabajo.

### 7.4 Cobertura

**Pregunta que responde:** ¿qué funciones de los proyectos vivos tienen dueño
y dónde hay vacíos o concentración?

**Información actual:** matriz proyecto × función con asignaciones explícitas,
vínculos históricos por formalizar, recursos técnicos válidos, falta de
coordinación y señales de concentración.

**Acciones:** abrir Roles del proyecto exacto que debe corregirse.

**Fuentes:** siete funciones oficiales, asignaciones de proyectos operativos,
integrantes activos y recursos técnicos.

**Bordes conceptuales:** es auditoría transversal y sólo lectura. No permite
editar responsabilidades desde la matriz.

**Valor actual:** muy alto; hace visibles los vacíos organizativos sin crear
una segunda matriz editable.

### 7.5 Disponibilidad

**Pregunta que responde:** ¿cuántas horas puede aportar cada integrante en una
semana concreta?

**Información actual:** semana seleccionada, disponibilidad por persona,
equivalencia a días y excepciones respecto del valor por defecto de 40 horas.

**Acciones:** navegar semanas, registrar una excepción y restablecer el valor
por defecto.

**Fuentes:** integrantes activos y registros semanales normalizados.

**Bordes conceptuales:** disponibilidad es capacidad ofrecida; no es trabajo ya
asignado. La comparación ocurre en Carga actual y Proyección.

**Valor actual:** alto; da una fuente explícita a ausencias o semanas parciales.

### 7.6 Proyección de carga

**Pregunta que responde:** ¿cabrá el plan futuro en la capacidad disponible y
cómo puede aliviarse sin romper compromisos?

**Información actual:** matriz semana × integrante, días asignados, capacidad
efectiva, ocupación, cruces con sobrecarga, exceso total y propuestas seguras.

**Modos internos:**

- **Ver carga:** lectura de la matriz futura;
- **Cómo aliviar:** simulaciones de reasignación o reprogramación.

**Horizontes internos:** 4, 8 o 12 semanas.

**Acciones:** revisar una propuesta, comparar antes/después y confirmarla. La
aplicación actualiza el cronograma y deja decisión trazable en Bitácora. Las
propuestas obsoletas se rechazan.

**Fuentes:** todos los integrantes activos, proyectos operativos, esfuerzo de
macros/micros y disponibilidad semanal.

**Bordes conceptuales:** no usa un roster fijo ni inventa capacidad. No es otra
subtab por horizonte o por tipo de propuesta.

**Valor actual:** muy alto; convierte sobrecarga en una decisión verificable.

## 8. TAB 4 — Calendario

### 8.1 Utilidad conceptual del tab

Calendario es la proyección temporal integrada. Reúne eventos manuales y
compromisos derivados sin apropiarse de sus fuentes. Su segunda subtab existe
porque resolver solapamientos es una tarea de excepción distinta de explorar
el tiempo.

### 8.2 Calendario

**Pregunta que responde:** ¿qué compromisos ocurren en el periodo seleccionado?

**Información actual:** eventos manuales, fases/macros/micros derivados,
entregables, deadlines y sesiones de comité; fecha, hora, recurrencia,
responsables, proyecto, fuente, estado, aviso, ubicación y enlace.

**Modos internos:** Mes, Semana, Día y Agenda.

**Filtros:** búsqueda, proyecto, persona, tipo operativo/reuniones/cronograma/
entregables e inclusión de historial cancelado.

**Acciones:** crear, editar y eliminar eventos manuales; exportar el periodo
filtrado como iCalendar; abrir proyecto, bitácora, entregables o Cronograma.
Los elementos derivados nunca se editan en Calendario: el botón contextual
navega a su hogar. Las sesiones de comité abren Gestión > Decisiones.

**Fuentes:** eventos persistidos y proyección canónica del plan, entregables,
deadlines y comités de proyectos operativos.

**Bordes conceptuales:** Calendario posee la fecha de un evento manual, no la
fecha de una macro ni el acta de comité.

**Valor actual:** muy alto; conserva una agenda única sin duplicar editores.

### 8.3 Cruces de agenda

**Pregunta que responde:** ¿dónde coinciden compromisos de una misma persona?

**Información actual:** cola de solapamientos por persona y ocurrencia, número
de personas y fechas afectadas, eventos involucrados y contexto del proyecto.
Ignora adyacencias, eventos cancelados, hitos sin hora y proyectos finalizados.

**Acciones:** seleccionar el compromiso, inspeccionarlo y abrir su propietario
para reprogramar.

**Fuentes:** ocurrencias expandidas del Calendario y responsables explícitos.

**Estado vacío:** declara que no existen cruces de persona y horario en las
ocurrencias vigentes.

**Bordes conceptuales:** detecta conflicto de agenda, no sobrecarga de esfuerzo.
Esa tensión pertenece a Equipo > Proyección de carga.

**Valor actual:** alto; separa dos fenómenos que antes podían confundirse:
estar doblemente reservado y tener demasiados días asignados.

## 9. TAB 5 — Gestión del área

### 9.1 Utilidad conceptual del tab

Gestión del área contiene los procesos transversales que no pertenecen a un
solo proyecto ni a una sola persona: memoria, decisión colectiva, cierre anual
y calidad del sistema de información.

### 9.2 Bitácora

**Pregunta que responde:** ¿qué ocurrió, qué decisión quedó registrada y qué
seguimiento continúa abierto?

**Información actual:** entradas manuales y derivadas, agrupadas por día, con
tipo, proyecto, autor, fecha, contenido formateado y procedencia. El encabezado
combina un pulso de los últimos 14 días con la distribución histórica por tipo,
de modo que una ventana reciente vacía no oculte la memoria anterior. Los
registros derivados se distinguen y no pueden reescribirse como si fueran
manuales.

**Modos internos:**

- **Diario/Registro:** historia cronológica con filtros y pulso reciente;
- **Pendientes/Seguimiento:** acciones abiertas derivadas de la operación.

**Acciones:** crear, editar y eliminar sólo entradas manuales; filtrar por tipo
y proyecto; abrir proyecto o fuente. Las reuniones pueden iniciar con una
plantilla estructurada.

**Fuentes:** bitácora persistida, acciones de recuperación, ajustes de carga,
decisiones y transiciones que generan evidencia.

**Bordes conceptuales:** no reemplaza Estado y alertas. La Bitácora conserva
memoria; Panorama calcula prioridad actual.

**Valor actual:** muy alto; es la capa de trazabilidad humana y automática.

### 9.3 Decisiones

**Pregunta que responde:** ¿qué debe decidir el área, cuándo se reunirá y qué
resolución quedó?

**Información actual:** puntos candidatos provenientes de señales reales,
agenda congelada, conductor, participantes, confirmaciones, logística,
disponibilidad, sesión, acta, resoluciones, seguimientos, transferencias,
cancelación y reconvocatoria.

**Acciones:** preparar y programar comité, confirmar convocatoria y
participación, completar logística, reasignar conducción, reprogramar,
cancelar, reconvocar, cerrar acta y exportar dossier.

**Fuentes:** centro de atención, agenda, disponibilidad, proyectos, riesgos,
línea base y decisiones anteriores.

**Bordes conceptuales:** es el único propietario del proceso de comité.
Calendario sólo proyecta su fecha y abre esta vista.

**Valor actual:** muy alto; agrupa coordinación y decisión sin convertirlas en
acciones dispersas por alerta.

### 9.4 Cierres del año

**Pregunta que responde:** ¿qué proyectos del año tienen acta formalizada y
cuáles siguen pendientes?

**Información actual:** porcentaje de preparación del libro anual,
distribución real de fechas objetivo por trimestre, total de proyectos
relacionados, actas formalizadas, pendientes, nombre, código, cliente, fecha
objetivo y estado del acta.

**Acciones:** abrir Cierre del proyecto exacto.

**Fuentes:** proyectos cuya fecha objetivo pertenece al año o que ya conservan
un cierre formalizado.

**Bordes conceptuales:** es un libro transversal de lectura. No permite cerrar
proyectos desde la tabla.

**Valor actual:** alto; evita ocultar la memoria anual dentro del cierre de un
solo expediente.

### 9.5 Cobertura de datos

**Pregunta que responde:** ¿qué indicadores tienen evidencia suficiente y qué
falta instrumentar?

**Información actual:** preparación agregada con barra de madurez,
distribución proporcional entre métricas medidas, parciales y por instrumentar;
para cada indicador muestra fuente, completitud y estado del contrato de
medición.

**Acciones:** ninguna mutación de dominio. Es una auditoría legible del sistema
de información.

**Fuentes:** catálogo y cálculo de indicadores con metadatos de procedencia y
completitud.

**Bordes conceptuales:** no vuelve a presentar el valor ejecutivo de cada KPI;
eso vive en Panorama > Indicadores. Aquí se juzga la confianza de la fuente.

**Valor actual:** medio-alto. Es esencial para no confundir “sin dato” con un
resultado cero, aunque su audiencia es más de gobierno que de operación diaria.

## 10. Cómo se conectan las vistas en los flujos reales

### 10.1 Crear y poner en marcha un proyecto

1. Una oportunidad puede convertirse explícitamente desde Panorama >
   Indicadores.
2. Ficha completa identidad, contrato y estado.
3. Fase del estudio ubica el progreso metodológico.
4. Roles formaliza las siete responsabilidades.
5. Plan construye fases, macros, micros y responsables.
6. Cronograma asigna fechas y precedencias y fija línea base.
7. Insumos y entregables registra entradas y resultados esperados.
8. Presupuesto define recursos económicos y horas.

### 10.2 Ejecutar y coordinar

1. Equipo > Carga actual permite leer y actualizar el estado inmediato de las
   tareas.
2. Calendario muestra los compromisos temporales sin duplicar el editor fuente.
3. Panorama > Estado y alertas prioriza desviaciones y vacíos.
4. Gestión > Bitácora conserva los hechos y decisiones.
5. Gestión > Decisiones reúne los asuntos que requieren coordinación colectiva.

### 10.3 Anticipar capacidad

1. Equipo > Disponibilidad declara excepciones semanales.
2. Plan y Cronograma aportan esfuerzo y fechas.
3. Proyección de carga detecta el pico futuro y simula alternativas.
4. Una alternativa confirmada actualiza el plan temporal y deja trazabilidad.

### 10.4 Cerrar y aprender

1. Control y riesgos comprueba evidencia y compuertas.
2. Cierre formaliza resultado, desviaciones y aprendizaje.
3. El proyecto pasa a Finalizado y sale de la operación viva.
4. Gestión > Cierres del año conserva la lectura transversal.
5. Ficha, Presupuesto y Cierre mantienen acceso histórico y permiten una
   reapertura explícita.

## 11. Solapamientos intencionales y diferencias que deben conservarse

| Pareja que puede parecer duplicada | Diferencia real |
| --- | --- |
| Resumen / Estado y alertas | Resumen compara; Estado prioriza excepciones y explica causas. |
| Indicadores / Cobertura de datos | Indicadores muestra el valor; Cobertura juzga la evidencia disponible. |
| Fase del estudio / fases del Plan | La primera es metodológica; las segundas son contenedores temporales del trabajo. |
| Roles / responsables del Plan | Roles asigna funciones de gobierno; Plan asigna ejecución de una actividad. |
| Plan / Cronograma | Plan posee estructura, responsable y estado; Cronograma posee tiempo, dependencia y baseline. |
| Carga actual / Proyección de carga | Carga actual opera esta semana; Proyección simula semanas futuras. |
| Cruces de agenda / sobrecarga | Cruce es coincidencia horaria; sobrecarga es exceso de esfuerzo semanal. |
| Bitácora / Estado y alertas | Bitácora conserva memoria; Estado calcula prioridad actual. |
| Cierre / Cierres del año | Cierre formaliza un expediente; Cierres del año agrega la memoria transversal. |
| Calendario / Decisiones | Calendario posee el tiempo; Decisiones posee el proceso de comité y su acta. |

## 12. Tensiones conceptuales que aún merecen observación

La arquitectura actual es coherente, pero conviene vigilar cinco puntos durante
uso real:

1. **Descubribilidad de paneles de Panorama.** Cronograma maestro, mapa por
   etapas y Oportunidades ya no ocupan subtabs. Esto reduce ruido, pero exige
   accesos contextuales y búsqueda suficientemente visibles.
2. **Densidad de Control y riesgos.** Compuertas, riesgos, desempeño e historial
   comparten una sola tarea de gobierno, aunque la pantalla puede sentirse más
   pesada que otras subtabs. Si se divide en el futuro debe hacerse por una
   nueva intención real, no sólo por volumen visual.
3. **Cambio de estado desde Carga actual.** Es útil para ejecución individual,
   pero debe conservar exactamente el mismo contrato de estado y confirmación
   que Plan para no crear dos verdades.
4. **Indicadores y Oportunidades.** Conceptualmente comparten la lectura de
   desempeño/futuro; si las oportunidades crecen hasta convertirse en un flujo
   comercial completo podrían justificar otro módulo. Hoy todavía no.
5. **Cobertura de datos.** Su valor es de gobierno y puede tener frecuencia de
   uso baja. Debe evaluarse por la confianza que produce, no por clics diarios.

## 13. Evaluación conceptual final

| Tab | Coherencia actual | Motivo |
| --- | --- | --- |
| Panorama | Alta | Tres preguntas de cartera, con paneles internos para proyecciones secundarias. |
| Proyectos | Alta | Nueve propietarios bien separados a lo largo del ciclo del expediente. |
| Equipo | Alta | Distingue directorio, ejecución, gobierno, oferta y simulación de capacidad. |
| Calendario | Muy alta | Sólo tiempo y conflicto; deriva cualquier edición ajena a la fuente. |
| Gestión del área | Alta | Agrupa memoria, decisión y gobierno transversal sin invadir proyectos. |

La utilidad de una subtab no se mide por la cantidad de información que
contiene, sino por si mantiene una **pregunta estable, un universo claro y un
propietario inequívoco**. Bajo ese criterio, las veintitrés vistas actuales
tienen una razón diferenciada para existir. Las tensiones restantes ya no son
cruces estructurales graves; son asuntos de descubribilidad, densidad y
frecuencia que deben validarse con uso real.

## 14. Evidencia técnica del levantamiento

- El manifiesto fija exactamente 5 tabs y 23 subtabs.
- Las rutas antiguas se convierten a destinos canónicos sin perder parámetros.
- El dominio separa Estado, Fase del estudio y Pausa.
- Los agregados operativos excluyen proyectos finalizados.
- Los mutadores especializados protegen Ficha, Roles, Plan, Cronograma,
  Presupuesto, Cierre y Disponibilidad.
- Build productivo y suites de dominio, Electron y navegación pasan en el árbol
  descrito.
- El gate del kit visual protege tokens, geometría, propietarios y fronteras de
  las vistas principales.
