# Rumbo — Auditoría conceptual de tabs y subtabs

> **Documento histórico.** Este informe describe la arquitectura de seis tabs
> y 25 destinos anterior a la reorganización 5/23. La descripción vigente y
> detallada está en `docs/arquitectura-tabs-subtabs-actual.md`.

| Campo | Valor |
| --- | --- |
| Fecha del levantamiento | 20 de julio de 2026 |
| Estado | Diagnóstico del estado actual; no es todavía una propuesta de rediseño |
| Baseline | Árbol de trabajo local con cambios no consolidados |
| Alcance | Navegación principal, 25 destinos estables, modos locales, datos, acciones, relaciones y utilidad conceptual |
| Fuera de alcance | Cambiar nombres, mover vistas, fusionar destinos, modificar datos o implementar una arquitectura nueva |

## 1. Resultado ejecutivo

Rumbo tiene hoy **seis tabs principales** y **25 subtabs o destinos estables**:

1. Cartera — ocho destinos.
2. Proyectos — siete destinos ligados a un proyecto.
3. Calendario — dos destinos.
4. Equipo — cuatro destinos.
5. Capacidad — dos destinos.
6. Bitácora — dos destinos.

La arquitectura ya es mucho más explícita y recuperable que la estructura
anterior: cada intención estable tiene ruta, el proyecto activo se conserva,
existen aliases para el vocabulario anterior y los modos de vista más obvios
—Mes/Semana/Agenda y 4/8/12 semanas— permanecen dentro de su pantalla. El
contrato técnico de navegación es sólido y sus siete pruebas pasan.

Sin embargo, la incomodidad conceptual señalada por el usuario está respaldada
por la implementación actual. El problema no es simplemente que existan
demasiadas subtabs. El problema principal es que **las subtabs no usan un solo
criterio de organización**:

- algunas representan objetos: Oportunidades, Insumos y entregables, Personas;
- otras representan escalas: Cartera, un proyecto, una persona;
- otras representan una proyección: Resumen, Cronograma, Calendario, Salud;
- otras representan una excepción: Alertas, Conflictos, Ajustes propuestos;
- otras representan una rutina: Comité, Cierre, Registro;
- otras representan configuración: Datos y alcance, Disponibilidad, Directorio;
- y otras reúnen varias de estas intenciones a la vez: Control y riesgos,
  Datos y alcance, Cierre y aprendizaje.

Esa mezcla dificulta anticipar qué tipo de experiencia se abrirá al elegir una
subtab. Dos labels del mismo nivel pueden conducir respectivamente a un panel
de lectura, un editor de datos maestros, un tablero arrastrable, una cola de
excepciones o un proceso con confirmación.

Los hallazgos conceptuales más importantes son:

1. **Cartera funciona como un megamódulo.** Reúne entrada comercial, monitoreo,
   planificación, analítica, gobierno y navegación de proyectos. Sus ocho
   destinos son útiles de manera individual, pero no forman una secuencia ni
   una taxonomía homogénea.
2. **La escala declarada no siempre coincide con la escala real.** Cronograma
   maestro puede profundizar y operar un proyecto; el Cronograma de proyecto
   puede elevarse a “Todos los activos”; Cierre y aprendizaje contiene un libro
   anual transversal. La ruta promete una escala y el contenido permite otra.
3. **Hay tres patrones distintos para cambiar de proyecto.** La mayoría de
   subtabs usa un rail horizontal común; Cronograma usa su propio rail con
   cartera y proyectos; Cierre usa una lista anual. El usuario debe reaprender
   el mismo gesto según la sección.
4. **Varias vistas consultan el mismo fenómeno con distinta semántica.** La
   desviación aparece en Resumen, Alertas, Salud, Indicadores, Cronograma,
   Capacidad y Comité. La asignación aparece en Equipo y roles, Personas y
   tareas, Cobertura de roles, Disponibilidad y Capacidad. La acción abierta
   aparece en Alertas, Seguimiento, Control y Comité.
5. **Algunos nombres cubren solo una parte del contenido.** Control y riesgos
   contiene además compuertas, desempeño, contrato y trazabilidad; Datos y
   alcance contiene identidad, ciclo, enlaces, detección de estado y resúmenes;
   Cierre y aprendizaje contiene una cartera anual de cierres.
6. **Algunas vistas tienen una tarea única y clara.** Equipo y roles,
   Disponibilidad, Conflictos, Registro e Insumos y entregables son ejemplos
   fuertes de un hogar canónico bien definido.
7. **Hay controles locales que pueden percibirse como una tercera jerarquía.**
   Los segmentos de severidad, categoría, alcance, detalle, zoom, horizonte,
   estado y modo se presentan dentro de subtabs. Aunque técnicamente no son
   rutas, compiten visual y mentalmente con ellas.

La conclusión provisional no es “eliminar subtabs”. Es necesario, en una fase
posterior, escoger una regla de organización consistente y resolver primero
los cruces de escala y propiedad. Este documento deja el estado actual
completamente trazado para poder diseñar esa fase con evidencia.

## 2. Método y límites

El levantamiento combinó cuatro fuentes:

1. El manifiesto de navegación y sus tests:
   `app/src/app/navigation.js`, `navigation.test.js`, `App.jsx` y
   `AppSidebar.jsx`.
2. Los componentes de cada módulo y las librerías de dominio que calculan la
   información mostrada.
3. Un recorrido visual de las 25 rutas en Vite, con el estado local vigente,
   sin confirmar acciones mutantes.
4. La comparación con los principios declarados en
   `docs/nucleo-producto.md`: escala explícita, dueño único, rutas estables,
   separación entre navegación y controles de vista, y lenguaje literal.

Validaciones realizadas:

- `node --test app/src/app/navigation.test.js`: 7/7 pruebas aprobadas.
- Las 25 rutas canónicas se abrieron en el navegador de QA.
- Se comprobaron headings, controles, campos, estados vacíos y navegación
  contextual.
- La consola no registró errores ni advertencias durante el recorrido.

Este informe describe el **árbol de trabajo actual**, que ya contiene una
reestructuración extensa no consolidada. No debe leerse como descripción de
una release anterior ni como validación de que todas las decisiones actuales
deban conservarse.

## 3. Vocabulario usado en esta auditoría

Para evitar la ambigüedad entre tabs, subtabs y controles:

- **Tab principal:** módulo de primer nivel de la barra lateral: Cartera,
  Proyectos, Calendario, Equipo, Capacidad o Bitácora.
- **Subtab o destino estable:** sección con label y ruta propia, restaurable al
  recargar o volver con el historial.
- **Grupo visual:** encabezado que organiza subtabs pero no abre una ruta. Hoy
  solo existen Flujo y Desempeño dentro de Cartera.
- **Modo de vista:** cambia la proyección sin cambiar la tarea principal, por
  ejemplo Mes/Semana/Agenda.
- **Filtro:** limita qué registros se muestran, por ejemplo responsable,
  prioridad o tipo.
- **Estado de flujo:** modifica el ciclo de una entidad, por ejemplo Pendiente,
  En curso o Entregado. No es navegación.
- **Inspector:** panel de detalle del elemento seleccionado dentro de una
  vista. Tampoco es navegación, aunque a veces incorpora edición.

## 4. Arquitectura global actual

### 4.1 Árbol visible

```text
Cartera
├── Resumen
├── Alertas
├── (Flujo)
│   ├── Oportunidades
│   └── Proyectos por etapa
├── Cronograma maestro
├── (Desempeño)
│   ├── Salud de cartera
│   └── Indicadores y cobertura
└── Comité de cartera

Proyectos / proyecto activo
├── Datos y alcance
├── Equipo y roles
├── Plan de trabajo
├── Cronograma
├── Insumos y entregables
├── Control y riesgos
└── Cierre y aprendizaje

Calendario
├── Calendario
└── Conflictos

Equipo
├── Personas y tareas
├── Cobertura de roles
├── Disponibilidad
└── Directorio y grupos

Capacidad
├── Diagnóstico
└── Ajustes propuestos

Bitácora
├── Registro
└── Seguimiento
```

Flujo y Desempeño son solo rótulos de agrupación. No son seleccionables ni
tienen URL. El resto de elementos sí son destinos estables.

### 4.2 Rutas y destino por defecto

| Tab | Destino inicial | Ruta lógica | Escala declarada |
| --- | --- | --- | --- |
| Cartera | Resumen | `/cartera/resumen` | Toda la cartera |
| Proyectos | Datos y alcance | `/proyectos/:projectId/datos-alcance` | Un proyecto |
| Calendario | Calendario | `/calendario/principal` | Compromisos transversales |
| Equipo | Personas y tareas | `/equipo/personas` | Personas y trabajo transversal |
| Capacidad | Diagnóstico | `/capacidad/diagnostico` | Capacidad transversal |
| Bitácora | Registro | `/bitacora/registro` | Memoria transversal |

La URL visible usa `HashRouter`, de modo que la ruta aparece como
`#/cartera/resumen`. La aplicación recuerda por módulo la última subtab y,
para Proyectos, el último proyecto válido. Seleccionar otro proyecto conserva
la subtab actual.

### 4.3 Comportamiento de la barra lateral

- Con la barra expandida solo se muestran las subtabs del módulo activo.
- Con la barra colapsada las subtabs aparecen en un flyout.
- Proyectos requiere un proyecto activo para construir rutas profundas.
- Sin proyecto, la barra expandida oculta sus siete destinos; el flyout
  colapsado todavía muestra los labels, pero todos caen a `/proyectos`. Este
  comportamiento no es conceptualmente consistente.
- Cada tab principal recuerda su última sección visitada. Esto mejora
  continuidad, pero significa que hacer clic en “Cartera” no siempre lleva a
  Resumen: puede volver a Comité, Indicadores u otra sección.

### 4.4 Navegación global que no es tab

- Buscar / `⌘K`: abre la paleta global y usa labels y aliases.
- Más opciones: Catálogos, Historial de recuperación, Corte ejecutivo PDF,
  Importar y Exportar.
- Kit visual: solo está disponible en desarrollo.
- Los nombres anteriores Puerto, Ficha, Actividades, Insumos, Control,
  Responsabilidades, Gestión del equipo y Carga sobreviven como aliases o
  rutas legacy, no como una segunda navegación visible.

### 4.5 Matriz conceptual de los seis tabs principales

| Tab | Pregunta que debería responder | Contenido real actual | Claridad conceptual |
| --- | --- | --- | --- |
| Cartera | ¿Qué está ocurriendo en el conjunto y qué decisión requiere? | Resumen, alertas, comercial, pipeline, Gantt, salud, indicadores y comité | Media: imprescindible, pero excesivamente heterogéneo |
| Proyectos | ¿Cómo configuro, planifico, ejecuto, controlo y cierro este proyecto? | Siete hogares del ciclo completo | Media-alta: escala comprensible, pero varias secciones mezclan tareas y dos cruzan a cartera |
| Calendario | ¿Qué compromiso ocurre cuándo y qué se solapa? | Calendario por modos, inspector y conflictos | Alta: dos intenciones complementarias y una proyección temporal consistente |
| Equipo | ¿Quién es, qué hace, qué función cubre y cuándo está disponible? | Tareas, roles, disponibilidad y administración | Media-alta: buen objeto común, pero mezcla operación y configuración |
| Capacidad | ¿Dónde habrá sobrecarga y qué ajuste es seguro? | Diagnóstico y recomendaciones aplicables | Alta en intención; la relación con Equipo todavía requiere aprendizaje |
| Bitácora | ¿Qué ocurrió y qué asunto derivado sigue abierto? | Registro histórico y seguimiento | Alta en estructura; la frontera con Alertas y Control no es evidente por los labels |

## 5. Controles locales que no son subtabs

Esta distinción es importante porque parte de la sensación de complejidad
proviene de controles que se parecen a una navegación adicional.

| Superficie | Controles locales principales | Qué cambian |
| --- | --- | --- |
| Alertas | Todas, Crítica, Alta, Media; fuente; búsqueda | Prioridad y subconjunto de la cola |
| Oportunidades | Siete columnas de estado; inspector | Estado comercial y caso seleccionado |
| Cronogramas | alcance, nivel Proyectos/Fases/Detalle, responsable, vencidas, fechas críticas, zoom, hechas, baseline, ventana | Densidad, foco y rango del mismo Gantt |
| Indicadores | Todos, Comercial, Ejecución, Calidad, Financiero, Eficiencia; Solo con datos; búsqueda | Familia y disponibilidad de indicadores |
| Datos y alcance | Planificación, Activo, En pausa, Finalizado | Ciclo del proyecto, no subtabs |
| Plan de trabajo | inspector y formularios de fase/macro/micro | Elemento seleccionado y modo de edición |
| Insumos y entregables | dos lanes simultáneos; crear/editar/confirmar | Tipo de compromiso y modo de edición |
| Calendario | Mes, Semana, Agenda | Proyección temporal del mismo conjunto |
| Disponibilidad | semana anterior, fecha, semana siguiente | Semana editada |
| Capacidad | 4, 8 o 12 semanas | Horizonte del diagnóstico o propuesta |
| Registro | tipos de entrada y proyecto | Subconjunto del historial |
| Seguimiento | Abiertos / Resueltos | Estado del asunto derivado |

Los modos Mes/Semana/Agenda y 4/8/12 semanas están correctamente tratados como
controles. En cambio, Cronograma acumula tantos ejes locales —alcance, detalle,
foco, zoom, baseline y ventana— que funciona como una pequeña aplicación
dentro de la aplicación. Técnicamente no crea subtabs adicionales, pero sí
crea una jerarquía mental comparable.

## 6. Inventario detallado — Cartera

### 6.0 Utilidad del tab Cartera

**Propósito declarado:** dar una lectura y un espacio de decisión sobre el
conjunto de oportunidades y proyectos.

**Lo que realmente agrupa:**

- entrada comercial: Oportunidades;
- flujo productivo: Proyectos por etapa y Cronograma maestro;
- vigilancia: Resumen, Alertas y Salud;
- medición: Indicadores y cobertura;
- gobierno: Comité de cartera.

**Juicio conceptual:** la escala “cartera” sí une todos estos contenidos, pero
la escala por sí sola no basta como taxonomía. Un usuario que entra para actuar
debe elegir entre Alertas, Salud, Comité o incluso Indicadores; quien quiere
entender el estado puede elegir Resumen, Salud, Proyectos por etapa o
Cronograma. Hay varios caminos razonables para una misma pregunta inicial.

El header transversal muestra activos, personas sobrecargadas esta semana y el
deadline más cercano de un proyecto no cerrado. Ese “próximo hito” es en
realidad un deadline de proyecto, no el próximo hito entre entregables,
reuniones y actividades.

### 6.1 Resumen

**Ruta:** `/cartera/resumen`.

**Pregunta operativa actual:** ¿cómo está compuesta la cartera y cuál es su
estado agregado inmediato?

**Información mostrada:**

- cantidad de proyectos activos;
- macros/micros en curso;
- entregables dentro de 30 días;
- deadline más próximo;
- personas sobrecargadas esta semana;
- tabla de proyectos con nombre, código, cliente, ciclo, etapa de estudio,
  siguiente referencia temporal, progreso y equipo;
- comparación de avance por proyecto;
- distribución de proyectos vivos por etapa: Diseño, Campo, Procesamiento,
  Análisis, Informe y Cierre.

**Acciones:** cada fila abre el proyecto. No es un editor de cartera ni una cola
de decisiones.

**Fuentes y cálculos:** el progreso deriva de macros/micros y el pipeline de la
etapa de estudio. La tabla incluye todos los proyectos, la distribución usa
proyectos no cerrados y el KPI principal cuenta solo `estado === activo`.

**Estados y límites:** no dispone de filtros locales ni de un criterio visible
para reconciliar esos tres universos. Macros/micros y entregables no excluyen
necesariamente proyectos pausados o cerrados.

**Solapamientos:**

- la tabla por proyecto reaparece como kanban en Proyectos por etapa;
- el avance y las fechas reaparecen en Salud y Cronograma maestro;
- la distribución por etapa resume el mismo eje que Proyectos por etapa;
- la sobrecarga se explica de verdad en Capacidad.

**Evaluación conceptual:** utilidad alta como portada, diferenciación media.
Sirve para orientarse, pero todavía no establece con nitidez qué información
solo vive aquí. Corre el riesgo de ser una colección de extractos de las demás
subtabs en vez de una síntesis diseñada alrededor de tres o cuatro decisiones
prioritarias.

### 6.2 Alertas

**Ruta:** `/cartera/alertas`.

**Pregunta operativa actual:** ¿qué señal exige intervención ahora, esta semana
o de forma anticipada?

**Información mostrada:**

- total de señales y KPIs de críticas, altas, proyectos y responsables;
- grupos Intervención inmediata, Esta semana y Anticipar;
- prioridad, fuente, proyecto, explicación y acción sugerida;
- señales derivadas de cronograma, entregables, plan, control, riesgos,
  Bitácora, oportunidades, capacidad, agenda, comité, baseline y gobernanza.

**Controles:** prioridad Todas/Crítica/Alta/Media, filtro por fuente y búsqueda
por proyecto, señal o asunto.

**Acciones:** “Abrir” navega al hogar causal exacto: plan, entregable, riesgo,
control, seguimiento, calendario, capacidad, oportunidad u otra vista. La cola
no implementa un estado paralelo de alerta.

**Fortaleza:** es una proyección transversal con referencias causales. Evita
editar una copia del problema y respeta el hogar canónico.

**Límite actual:** detectar y abrir no equivale a resolver. No existe una
operación homogénea para asignar, diferir o marcar resuelta una alerta; la
acción depende completamente de la fuente. Por tanto, funciona mejor como
índice priorizado que como bandeja de trabajo cerrable.

**Solapamientos:**

- Salud explica varias causas que Alertas prioriza;
- Conflictos es una cola especializada de calendario;
- Seguimiento es una cola manual derivada de la bitácora;
- Comité construye otra agenda de decisiones;
- Capacidad muestra otra familia de excepciones.

**Evaluación conceptual:** tarea muy clara y valor alto; acción incompleta. El
label es bueno, pero el usuario necesita aprender la diferencia entre “una
alerta”, “un conflicto”, “un seguimiento” y “una decisión de comité”.

### 6.3 Grupo visual Flujo

Flujo no es un destino. Agrupa Oportunidades y Proyectos por etapa. Su lógica
es presentar dos tableros de estados: uno antes de que exista un proyecto y
otro durante la ejecución. Es la agrupación más coherente de Cartera, aunque el
salto de una oportunidad ganada a un proyecto no convierte ambas entidades en
el mismo flujo.

### 6.4 Oportunidades

**Ruta:** `/cartera/oportunidades`.

**Pregunta operativa actual:** ¿qué oportunidad comercial está en qué etapa y
qué falta para convertirla en proyecto?

**Información mostrada:**

- oportunidades activas, presentadas, ganadas, valor abierto y próxima fecha
  de propuesta;
- kanban con Identificada, Evaluación, Expediente, Presentada, Ganada, No
  continuar y No ganada;
- datos de identidad, responsable, fechas, segmento, enfoque, valor, motivos,
  riesgos y notas;
- vínculo con el proyecto creado, si existe.

**Acciones:** crear, editar, guardar, descartar, eliminar, arrastrar de etapa,
abrir proyecto vinculado y convertir una oportunidad ganada en proyecto.

**Estados y reglas:** las columnas sin casos pueden ocultarse. El inspector
valida campos condicionales al guardar, pero mover por drag a una etapa terminal
no aplica necesariamente la misma validación.

**Solapamientos:** comparte el patrón kanban y la noción de etapa con Proyectos
por etapa, pero la entidad y el ciclo son distintos. No debe confundirse etapa
comercial con etapa de estudio ni con fase del plan.

**Evaluación conceptual:** alta utilidad y objeto propio. La duda no está en su
contenido, sino en si “Cartera” es el hogar esperado para una función comercial
de preproyecto o si requiere una agrupación más explícita como Entrada o
Comercial.

### 6.5 Proyectos por etapa

**Ruta:** `/cartera/proyectos-por-etapa`.

**Pregunta operativa actual:** ¿en qué etapa de estudio está cada proyecto y
cuál requiere movimiento o atención?

**Información mostrada:**

- proyectos no cerrados distribuidos por Sin clasificar, Diseño, Campo,
  Procesamiento, Análisis, Informe y Cierre;
- código, cliente, ciclo, deadline, coordinación y progreso;
- orden de prioridad: vencidos, próximos 14 días, resto y sin deadline.

**Acciones:** abrir proyecto y mover su etapa mediante drag o menú.

**Solapamientos:**

- repite el conjunto de proyectos y su etapa ya resumidos en Resumen;
- el estado de ciclo del proyecto es distinto de la etapa de estudio visible;
- el Plan de trabajo contiene “fases”, un tercer vocabulario temporal cercano.

**Evaluación conceptual:** su diferencial real es **editar y comparar el
pipeline de estudio**. Si mover etapa es una tarea frecuente, el destino se
justifica. Si se usa principalmente para mirar, compite demasiado con Resumen.
El label largo es preciso, pero no evita la confusión entre etapa, fase y ciclo.

### 6.6 Cronograma maestro

**Ruta:** `/cartera/cronograma-maestro`.

**Pregunta operativa declarada:** ¿cómo se relacionan en el tiempo todos los
proyectos activos?

**Información mostrada:** Gantt de cartera con proyectos, fases, macros,
micros, entregables, deadlines, progreso, baseline, holgura, dependencias y
riesgo de fechas.

**Controles y modos:**

- alcance Todos los activos o un proyecto específico;
- nivel Proyectos, Fases o Macros/micros/entregables;
- responsable, fuera de fecha y fechas críticas;
- cinco niveles de zoom;
- mostrar/ocultar hechas y plan inicial;
- ventana temporal editable;
- plegado de proyectos y fases.

**Acciones:** seleccionar, ajustar fechas por drag o teclado, editar mediante
inspector, confirmar línea base, importar Excel, revertir importación, exportar
PDF y profundizar a un proyecto.

**Fortaleza:** es una herramienta temporal completa y no un simple gráfico.
Permite ver secuencia, dependencia y desviación de la cartera.

**Problema de escala:** aunque la ruta dice Cartera y el componente se abre con
alcance fijo `todos`, el rail ofrece proyectos individuales. Al elegir uno,
aparecen el detalle y las acciones propias del Cronograma de proyecto. De forma
simétrica, la ruta de proyecto contiene el modo Todos los activos. Las dos
subtabs no están realmente separadas por escala: son entradas diferentes al
mismo Gantt multiescala.

**Problema de densidad:** alcance, detalle, foco, zoom, visibilidad, baseline y
ventana compiten por atención. “Fechas críticas” aparece dentro de Foco, pero
activa un overlay; no filtra. “Ocultar riesgo” oculta esa superposición. En
alcance cartera, el cluster “Crear en…” puede continuar apuntando al último
proyecto seleccionado.

**Evaluación conceptual:** utilidad muy alta, coherencia de ubicación media.
Es el cruce de escala más importante de la arquitectura actual y debería ser
una decisión prioritaria de la siguiente fase.

### 6.7 Grupo visual Desempeño

Desempeño agrupa Salud de cartera e Indicadores y cobertura. La primera evalúa
proyectos y recomienda acción; la segunda evalúa la disponibilidad de métricas.
Ambas son analíticas, pero no responden a la misma pregunta: una mide el estado
operativo y la otra mide qué tan instrumentada está la medición.

### 6.8 Salud de cartera

**Ruta:** `/cartera/salud`.

**Pregunta operativa actual:** ¿qué proyectos están comprometidos y por qué?

**Información mostrada:**

- score promedio de 0 a 100;
- distribución Estable, Vigilado, Comprometido y Crítico;
- proyectos ordenados por peor score;
- factores explicativos y siguiente acción;
- confianza del diagnóstico y corte histórico.

**Cálculo:** descuenta por bloqueos, vencimientos, brecha de avance, plazo
vencido, riesgos altos, desviación de baseline, capacidad, controles vencidos y
falta de equipo.

**Acciones:** abrir proyecto, activar plan de recuperación y guardar o
actualizar un corte histórico.

**Solapamientos:** casi todos sus factores también generan Alertas. Cronograma
explica la desviación temporal; Control explica compuertas y riesgos; Capacidad
explica sobrecarga. Salud agrega esas fuentes en una puntuación comparativa.

**Evaluación conceptual:** útil como síntesis diagnóstica si el score es
confiable y explicable. La frontera con Alertas debería formularse de manera
explícita: Salud responde “qué tan comprometido está cada proyecto”; Alertas
responde “qué debo atender ahora”. Hoy esa diferencia existe en el contenido,
pero el árbol no la enseña.

### 6.9 Indicadores y cobertura

**Ruta:** `/cartera/indicadores`.

**Pregunta operativa actual:** ¿qué indicadores del negocio y la ejecución
pueden calcularse hoy, con qué valor y con qué fuente?

**Información mostrada:**

- catálogo de 26 indicadores comerciales, de ejecución, calidad, financiero y
  eficiencia;
- preparación media;
- cantidad medidos, parciales y por instrumentar;
- valor, cobertura y fuente;
- panel de brechas de instrumentación.

**Controles:** segmentos por grupo, búsqueda y Solo con datos.

**Acciones:** principalmente lectura y diagnóstico de cobertura; no es el hogar
para corregir cada fuente.

**Solapamientos:** los indicadores de ejecución y calidad pueden parecer otra
lectura de Salud. Sin embargo, su objeto real no es solo el desempeño, sino la
**capacidad de medición**. El label intenta comunicar ambos fines y por ello se
vuelve abstracto.

**Evaluación conceptual:** diferenciación media-baja para la operación diaria.
Puede ser muy valioso para reporting o madurez de datos, pero compite como par
del mismo nivel con Alertas y Cronograma pese a tener frecuencia y audiencia
probablemente distintas. Es candidato a validar empíricamente antes de
conservarlo como destino primario.

### 6.10 Comité de cartera

**Ruta:** `/cartera/comite`.

**Pregunta operativa actual:** ¿qué decisiones deben entrar en la próxima
sesión y cómo se registra su resultado?

**Información mostrada:**

- agenda priorizada de decisiones;
- siguiente sesión o propuesta de primer bloque común;
- asistentes, logística y estado de preparación;
- acta, resultado, acuerdo, responsable y seguimiento cuando llega la sesión;
- historial y publicación del cierre de sesión.

**Acciones:** programar, abrir en Calendario, conducir la sesión, registrar
resoluciones y confirmar cierre/publicación.

**Solapamientos:** la agenda se alimenta de señales que también aparecen en
Alertas; las decisiones y seguimientos también se relacionan con Bitácora. El
valor diferencial es la **rutina de gobierno con sesión**, no una cola genérica.

**Evaluación conceptual:** utilidad clara si el comité es una práctica central
y recurrente. Su ubicación en Cartera es coherente; su igualdad jerárquica con
las vistas diarias debe contrastarse con frecuencia de uso. El label es
preciso, pero la relación con Calendario y Registro requiere una narrativa
explícita.

## 7. Inventario detallado — Proyectos

### 7.0 Utilidad del tab Proyectos

**Propósito declarado:** operar un proyecto concreto desde su definición hasta
su cierre.

Es el tab con la secuencia de ciclo más reconocible:

```text
definir → asignar → planificar → calendarizar → gestionar compromisos
       → controlar → cerrar y aprender
```

No obstante, el árbol visible no expresa esa secuencia; presenta siete pares
del mismo nivel. Algunas subtabs son editores canónicos, otras son proyecciones
de los mismos datos y otras son expedientes de gobierno.

Reglas transversales actuales:

- una ruta de proyecto exige `projectId`;
- si falta o es inválido, Proyectos elige el primer proyecto y canonicaliza;
- la mayoría de subtabs muestra un rail horizontal común para cambiar de
  proyecto;
- Cronograma y Cierre sustituyen ese rail por selectores propios;
- Plan de trabajo limita el rail a proyectos activos;
- Datos y alcance y Cierre pueden incluir finalizados;
- un proyecto finalizado solo puede permanecer en Datos y alcance o Cierre y
  aprendizaje; cualquier otra subtab redirige a Datos y alcance;
- “Nuevo proyecto” está disponible desde todas las secciones;
- sin proyectos aparece “Traza tu primer rumbo”.

**Juicio conceptual:** el tab es imprescindible y su escala es fácil de
entender, pero el exceso de capacidad transversal dentro de Cronograma y
Cierre debilita esa escala. Además, existe una distinción insuficientemente
explicada entre Plan de trabajo y Cronograma: ambos permiten editar actividades,
responsables, dependencias y fechas.

### 7.1 Datos y alcance

**Ruta:** `/proyectos/:projectId/datos-alcance`.

**Pregunta operativa declarada:** ¿cuál es la identidad, el alcance y la
configuración principal del proyecto?

**Información mostrada:**

- icono, color, nombre, código, cliente y categoría;
- ciclo del proyecto y etapa del estudio;
- fecha final y confianza estimada/confirmada;
- progreso calculado;
- enlaces a Drive y a un cronograma externo;
- tipo de propuesta técnica y alcance en texto libre;
- detección de ciclo/etapa sugerida a partir de fechas y ejecución;
- resúmenes de personas, plan y entregables con enlaces a sus hogares.

**Acciones:**

- editar nombre y código mediante borrador, guardar o descartar;
- editar inmediatamente cliente, categoría, etapa, fecha, confianza, enlaces,
  tipo y texto de propuesta;
- personalizar icono y color;
- aplicar la sugerencia Detectado;
- cambiar entre Planificación, Activo, En pausa y Finalizado;
- abrir Equipo y roles, Plan de trabajo, Insumos y entregables o Cierre.

**Regla de cierre:** elegir Finalizado no finaliza en ese momento; navega al
acta. La mutación real ocurre al Formalizar cierre. En un proyecto finalizado,
la ficha queda protegida y solo permite revisar cierre y reabrir.

**Solapamientos y ambigüedad:**

- “Datos y alcance” cubre solo una parte de la pantalla; también gestiona
  identidad visual, ciclo, etapa, enlaces, detección automática y navegación
  estructural;
- presenta dos ejes cercanos: Ciclo del proyecto y Etapa del estudio. Un chip
  Detectado puede proponer cambios en ambos;
- el botón y campo “Cronograma” se refieren a un enlace externo, mientras existe
  una subtab interna con el mismo nombre;
- los resúmenes de equipo, plan y entregables son útiles como orientación, pero
  convierten la pantalla en una portada secundaria del proyecto.

**Evaluación conceptual:** hogar necesario, nombre incompleto. Su función real
es “identidad, estado y alcance”. La pantalla mezcla datos maestros, estado de
ciclo y resumen de estructura, tres intenciones relacionadas pero distintas.

### 7.2 Equipo y roles

**Ruta:** `/proyectos/:projectId/equipo-roles`.

**Pregunta operativa actual:** ¿quién cumple cada función de gobierno y
ejecución en este proyecto?

**Información mostrada:**

- seis funciones: Coordina, Ejecuta, Campo, Cualitativo, Informa y Apoya;
- personas asignadas por función;
- cantidad de personas únicas y funciones cubiertas;
- posibles personas activas para completar cada función.

**Acciones:** agregar o quitar asignaciones en un borrador, descartar, revisar
el diff y confirmar/registrar el cambio.

**Estados:** cada función puede mostrar Sin asignar. Los selectores se
deshabilitan si no hay personas disponibles. La sección no tiene un estado
vacío global cuando toda la matriz está sin asignar.

**Relaciones:** alimenta Calendario, filtros de Equipo, gobernanza, alertas,
capacidad y bitácora. Equipo → Cobertura de roles consulta esta información,
pero la edición canónica ocurre aquí.

**Evaluación conceptual:** uno de los destinos más sólidos. Tiene entidad,
escala, acción y dueño únicos. El único trabajo conceptual pendiente es
diferenciar con claridad estas **funciones de proyecto** del rol laboral de una
persona en el Directorio y del responsable de una actividad.

### 7.3 Plan de trabajo

**Ruta:** `/proyectos/:projectId/plan-trabajo`.

**Pregunta operativa actual:** ¿qué fases, actividades y resultados componen el
trabajo del proyecto?

**Información mostrada:**

- totales de fases, macros, micros y entregables;
- tarjetas de fase con rango temporal;
- macros como actividades principales;
- micros como subactividades;
- resultados/entregables asociados a una macro;
- estado, responsable, contenido y dependencias;
- inspector de fase, macro o micro.

**Acciones:**

- crear, editar y eliminar fases, macros y micros;
- asignar responsables y predecesoras;
- mover una actividad entre Pendiente, En curso y Realizada;
- registrar si la realizó Equipo Pulso o Cliente y las personas autoras;
- reabrir o editar autoría;
- abrir el entregable en su hogar canónico.

**Reglas:** evita autoreferencias y ciclos de dependencia, pero una dependencia
no mueve fechas automáticamente. Una macro no puede cerrarse mientras conserve
entregables pendientes.

**Estados vacíos:** fase sin macros, proyecto sin fases y modal sin integrantes
activos tienen mensajes propios.

**Solapamientos:**

- internamente se titula “Actividades y resultados”, mientras el label es Plan
  de trabajo y Actividades persiste como alias;
- contiene fechas y dependencias que también se editan desde Cronograma;
- contiene resultados vinculados que se gestionan en Insumos y entregables;
- una actividad tiene responsable, mientras Equipo y roles gestiona funciones
  de gobierno. Ambas usan personas, pero no el mismo concepto.

**Evaluación conceptual:** utilidad alta y estructura de dominio fuerte. La
distinción deseable sería: Plan de trabajo define **qué existe, cómo se
descompone y quién lo ejecuta**; Cronograma decide **cuándo ocurre y cómo se
desplaza en el tiempo**. Hoy esa frontera no es estricta porque ambos pueden
editar una parte considerable del mismo objeto.

### 7.4 Cronograma

**Ruta:** `/proyectos/:projectId/cronograma`.

**Pregunta operativa declarada:** ¿cuándo se ejecuta el plan de este proyecto,
con qué dependencia, variación y riesgo de fecha?

**Contenido y capacidades:** comparte el Gantt descrito en Cronograma maestro:
proyectos, fases, macros, micros, entregables, deadline, baseline, holgura,
dependencias, filtros, zoom, ventana e inspector.

Cuando abre un proyecto, el nivel por defecto es Detalle, el zoom Semanal y la
jerarquía aparece desplegada. Puede crear macro/micro, arrastrar o redimensionar
barras, cambiar responsables, confirmar ejecución, abrir Plan de trabajo,
importar Excel y exportar PDF.

**Problema de escala:** el rail incluye “Todos los activos”. Por tanto, una
ruta que declara un proyecto puede convertirse en vista de cartera sin cambiar
al destino Cronograma maestro. La misma herramienta existe en dos ramas del
árbol, pero no está realmente limitada por ellas.

**Problema de propiedad:** Cronograma no es una proyección de solo lectura.
Edita fechas, responsables, fases y actividades; en algunas operaciones se
superpone con Plan de trabajo. También crea/actualiza entregables durante una
importación.

**Problema nominal:** Cronograma también denomina el enlace externo guardado en
Datos y alcance. El usuario puede no saber si “abrir Cronograma” significa
abrir el Gantt local o un documento externo.

**Evaluación conceptual:** muy alta utilidad, frontera deficiente. La sección
se justifica, pero requiere una regla explícita y aplicada sobre escala y sobre
qué atributos son editables aquí frente a Plan de trabajo.

### 7.5 Insumos y entregables

**Ruta:** `/proyectos/:projectId/insumos-entregables`.

**Pregunta operativa actual:** ¿qué dependencia de entrada falta y qué
compromiso de salida debe entregarse?

La pantalla no contiene dos subtabs. Presenta dos lanes simultáneos dentro de
un mismo workbench:

1. Insumos — dependencias de entrada Pendiente/Recibido.
2. Entregables — compromisos de salida Pendiente/En curso/Entregado.

**Información mostrada:**

- cadena Insumos → Ejecución → Entregables;
- recibidos/total, progreso del proyecto y entregados/total;
- próximo compromiso, fecha y atraso;
- nombre, estado, macro productora o carácter externo de cada entregable;
- advertencia cuando persisten dependencias pendientes.

**Acciones:** crear, editar, alternar estado y eliminar insumos; crear, editar,
ciclar estado y eliminar entregables; vincular un entregable a una macro; ir al
próximo compromiso.

**Reglas:** vincular una macro fija la fecha al fin de la macro. Solo puede
existir un modo de creación o edición activo; el otro se pausa y conserva su
borrador.

**Estados vacíos:** “Aún no hay dependencias registradas” y “Define el primer
compromiso”.

**Solapamientos:** los entregables aparecen como resultados en Plan, hitos en
Cronograma, compromisos en Calendario, señales en Alertas y resúmenes en Datos.
La edición canónica permanece aquí.

**Evaluación conceptual:** hogar fuerte y combinación defendible. Insumos y
entregables son objetos distintos, pero forman los dos extremos del mismo
flujo de compromisos. El label es literal; una alternativa conceptual futura
podría usar “Compromisos” como categoría superior, siempre que no borre la
diferencia entre entrada y salida.

### 7.6 Control y riesgos

**Ruta:** `/proyectos/:projectId/control-riesgos`.

**Pregunta operativa aparente:** ¿está el proyecto bajo control, qué compuerta
falla y qué riesgo debe mitigarse?

**Información mostrada:**

- KPIs de compuertas aprobadas/no aplica, bloqueos y exposición de riesgos;
- seis compuertas: Transferencia y asignación, Planificación inicial,
  Instrumentos y muestra, Piloto y trabajo de campo, Productos y observaciones,
  Conformidad y cierre;
- estados Pendiente, En revisión, Aprobado, Bloqueado y No aplica;
- responsable, fecha objetivo y nota/evidencia por compuerta;
- riesgos con probabilidad, impacto, exposición, mitigación, responsable y
  estado;
- datos de desempeño;
- contrato y cierre;
- trazabilidad de cambios recientes.

**Cálculos:** si una compuerta no tiene registro explícito, su estado puede
inferirse a partir de asignaciones, código, fases, macros, insumos, etapa,
entregables y ciclo del proyecto.

**Acciones:** actualizar compuertas, crear/editar riesgos y eliminar con
confirmación. Los cambios alimentan historial.

**Estados vacíos:** ausencia de riesgos y ausencia de trazabilidad tienen
mensajes propios.

**Solapamientos:**

- Salud usa bloqueos, riesgos y controles para calcular el score;
- Alertas deriva señales de estos mismos registros;
- Comité puede llevarlos a agenda;
- Bitácora y la propia trazabilidad conservan memoria de cambios;
- Cierre aparece tanto como compuerta/contrato como subtab independiente.

**Evaluación conceptual:** valor alto, nombre insuficiente y alcance excesivo.
“Control y riesgos” no anticipa desempeño, contrato, cierre ni auditoría. La
pantalla opera como una **sala de gobernanza del proyecto**, no solo como un
registro de riesgos.

### 7.7 Cierre y aprendizaje

**Ruta:** `/proyectos/:projectId/cierre-aprendizaje`.

**Pregunta operativa declarada:** ¿cómo formalizo el cierre de este proyecto y
preservo lo aprendido?

**Información mostrada:**

- resumen anual de proyectos, formalizados, por cerrar y reabiertos;
- lista de proyectos del año con estado Formalizado, Reabierto, Sin acta o Por
  cerrar;
- código, cliente, mínimos del acta y fecha;
- formulario Resultado, Desviaciones y Aprendizajes;
- histórico de actas, timestamps, contrato y revisiones.

**Modos:** borrador sin acta, finalizado de solo lectura, reabierto con histórico
y revisión, y finalizado sin acta válida con advertencia.

**Acciones:** seleccionar otro proyecto, formalizar cierre, reabrir mediante
confirmación y volver a formalizar sin sobrescribir el histórico.

**Fortaleza:** completa el ciclo y protege la memoria. Resultado y Aprendizajes
son mínimos obligatorios; reabrir conserva el acta anterior.

**Problema de escala:** la ruta y el heading superior expresan un proyecto, pero
la pantalla contiene un “libro anual” y un selector de todos los proyectos. Es
una operación contextual dentro de una proyección de cartera. El patrón de
selección también difiere del rail usado en las demás subtabs.

**Evaluación conceptual:** tarea esencial y modelo sólido; ubicación híbrida.
El acta pertenece al proyecto, pero el tablero anual de cierres pertenece a
Cartera o a una rutina transversal. La pantalla actual resuelve ambas cosas a
la vez y por eso la subtab no mantiene una escala única.

## 8. Inventario detallado — Calendario

### 8.0 Utilidad del tab Calendario

**Propósito declarado:** proyectar compromisos en el tiempo y detectar cruces
de agenda.

Calendario combina eventos manuales y recurrentes con fases, macros, micros,
entregables y deadlines de proyectos no cerrados. No intenta ser un segundo
hogar de todas esas entidades: el inspector explica su fuente y, salvo algunos
casos de actividad, enlaza al hogar canónico.

**Juicio conceptual:** es el tab más coherente del conjunto. Sus dos subtabs
comparten entidad y escala: Calendario muestra el sistema temporal; Conflictos
muestra una excepción derivada del mismo sistema. Los modos Mes/Semana/Agenda
están correctamente dentro de Calendario porque cambian la proyección, no la
tarea.

### 8.1 Calendario

**Ruta:** `/calendario/principal`.

**Pregunta operativa actual:** ¿qué compromiso ocurre en este periodo, para qué
proyecto y con qué persona?

**Información compartida:**

- periodo visible y total de compromisos;
- eventos manuales, recurrencias, reuniones, recordatorios y comités;
- fases, macros, micros, entregables y cierres derivados;
- fuente, tipo, estado, proyecto, responsables, horario o todo el día;
- Pulso del periodo: compromisos, cierres, personas, cruces y próximos cuatro
  compromisos.

**Controles:** Hoy, periodo anterior/siguiente, búsqueda, filtros por familia,
proyecto y responsable, historial condicional, Exportar iCalendar y Nuevo
evento.

**Modos:**

- Mes: cuadrícula de 42 días, máximo de tres carriles visibles y `+N más` que
  salta a Agenda en la fecha;
- Semana: siete columnas con todos los carriles y acción Añadir por día;
- Agenda: ventana móvil de 60 días agrupada por fecha.

**Inspector:**

- sin selección muestra el pulso y la acción Programar evento;
- seleccionado muestra fecha, fuente, estado, hogar de edición, recurrencia,
  aviso, proyecto, responsables, detalle, ubicación/enlace y cruces;
- un evento manual permite editar/eliminar;
- fase/macro/micro puede editar el mismo registro del Cronograma;
- comité despliega agenda o acta, asistencia, logística, resoluciones e
  historial, con acciones según su estado.

**Acciones adicionales:** crear evento recurrente, configurar recordatorio y
participantes, detectar cruces antes de guardar, reprogramar o reconvocar en un
bloque libre, cancelar con motivo y registrar logística.

**Solapamientos:** Cronograma también proyecta fases, actividades y entregables.
La diferencia conceptual es válida: Calendario responde **qué compromiso cae
en una fecha o franja**; Cronograma responde **cómo se secuencia el plan y de
qué depende**. Esta frontera se debilita cuando Calendario edita directamente
fase/macro/micro.

**Inconsistencias observadas:**

- el formulario permite asociar eventos a proyectos cerrados, pero la
  derivación oculta los eventos ligados a proyectos cerrados;
- “Reuniones y recordatorios” incluye todos los eventos manuales, también
  hitos y bloques de trabajo;
- el contador general de cruces no respeta el periodo/filtros, mientras el
  Pulso del periodo sí;
- participantes y responsables pueden incluir personas retiradas.

**Evaluación conceptual:** muy alta. La mayor oportunidad no es reorganizar la
subtab, sino reforzar la regla sobre dónde se edita una actividad y corregir la
semántica de filtros y universos.

### 8.2 Conflictos

**Ruta:** `/calendario/conflictos`.

**Pregunta operativa actual:** ¿qué persona tiene compromisos con horario que
se solapan?

**Información mostrada:** cantidad de cruces, personas y fechas afectadas;
cola por fecha/persona/franja con ambos compromisos implicados.

**Cálculo:** expande recurrencias, excluye eventos cancelados o completados y
compara intervalos por persona. No detecta salas ni relaciones de dependencia
del Cronograma.

**Acciones:** seleccionar cualquiera de los compromisos y reutilizar el mismo
inspector de Calendario para abrir, editar o reprogramar según el tipo.

**Estado vacío:** “Sin cruces de persona y horario”, manteniendo el Pulso del
periodo como contexto.

**Solapamientos:** una colisión puede generar además una Alerta. Aquí se explica
el par concreto y se ofrece el inspector temporal; Alertas solo la prioriza
dentro de una cola transversal.

**Evaluación conceptual:** destino claro y defendible. Es una excepción
derivada con una operación específica; no es solo un filtro de Calendario.

## 9. Inventario detallado — Equipo

### 9.0 Utilidad del tab Equipo

**Propósito declarado:** mostrar y administrar personas, trabajo, funciones y
disponibilidad de manera transversal.

Las cuatro subtabs comparten el objeto Persona, pero representan cuatro
intenciones distintas:

1. operación diaria: Personas y tareas;
2. gobernanza transversal: Cobertura de roles;
3. insumo de planificación: Disponibilidad;
4. administración: Directorio y grupos.

**Juicio conceptual:** la agrupación por objeto es razonable, pero mezcla
frecuencias y permisos mentales. Personas y tareas es una vista de trabajo;
Directorio y grupos es configuración; Disponibilidad es un editor de capacidad;
Cobertura es auditoría de proyectos. Se entiende que todas hablan de personas,
pero no que deban ser pares de igual peso.

### 9.1 Personas y tareas

**Ruta:** `/equipo/personas`.

**Pregunta operativa actual:** ¿qué tiene cada integrante a cargo y cómo está su
carga inmediata?

**Información mostrada:**

- responsables activos;
- tareas abiertas, en curso y pendientes;
- personas agrupadas por grupo y Sin grupo;
- rol laboral, carga semanal frente a disponibilidad efectiva;
- distribución de estados;
- tareas y proyecto relacionado.

**Acciones:** avanzar el estado de una tarea, abrir el proyecto y mostrar
tareas realizadas.

**Estados:** si no existe ninguna persona, ofrece CTA hacia Directorio. Si solo
existen retirados, no aparece ese vacío global y la sección puede quedar sin
contenido explicativo.

**Solapamientos:**

- Plan de trabajo es el hogar de la actividad;
- Disponibilidad aporta el denominador de horas;
- Capacidad proyecta la carga en 4/8/12 semanas;
- Equipo y roles define funciones, no tareas;
- Cobertura compara las funciones entre proyectos.

**Inconsistencia:** el header trata la sección como solo lectura, pero las
tarjetas cambian el estado de tareas.

**Evaluación conceptual:** utilidad alta como vista “mi equipo hoy”. El label
es preciso, pero la acción de modificar una tarea crea un segundo punto de
operación respecto al Plan. Debe definirse si es una acción contextual válida
del mismo dominio o un editor paralelo.

### 9.2 Cobertura de roles

**Ruta:** `/equipo/cobertura-roles`.

**Pregunta operativa actual:** ¿qué proyectos carecen de una función explícita
y dónde se concentra una persona?

**Información mostrada:**

- funciones explícitas, vínculos históricos y proyectos sin coordinación;
- matriz persona × proyecto;
- códigos CO, EJ, CA, CU e IN;
- concentración y vínculos históricos.

**Acciones:** abrir el proyecto exacto en Equipo y roles para editar.

**Alcance:** proyectos no cerrados; distingue referencias históricas sin
convertirlas en asignaciones activas.

**Solapamientos:** consulta el mismo modelo que Equipo y roles y alimenta
Alertas de gobernanza. Existe además una vista histórica de gobernanza de
Cartera que el adaptador actual mantiene oculta/inaccesible.

**Evaluación conceptual:** muy sólida si se conserva como auditoría de solo
lectura y Equipo y roles sigue siendo el único editor. El label comunica mejor
su función que el antiguo Responsabilidades.

### 9.3 Disponibilidad

**Ruta:** `/equipo/disponibilidad`.

**Pregunta operativa actual:** ¿cuántas horas puede aportar cada persona en una
semana concreta y por qué existe una excepción?

**Información mostrada:**

- semana seleccionada;
- capacidad efectiva total;
- número de excepciones e integrantes;
- horas por persona de 0 a 40;
- equivalencia en días;
- motivo y nota.

**Acciones:** navegar semanas, editar horas/motivo/nota y restablecer 40 h.

**Regla:** 40 horas equivalen a cinco días y funcionan como disponibilidad por
defecto. Capacidad consume estas excepciones para calcular ocupación y ajustes.

**Estados:** disponibilidad inválida y ausencia de personas activas tienen
mensajes propios.

**Inconsistencia:** el KPI Excepciones cuenta todos los registros de la semana,
incluidas personas retiradas/no visibles, mientras la tabla y Capacidad usan
solo activas.

**Evaluación conceptual:** hogar canónico fuerte. La duda no es su existencia,
sino su jerarquía: es un dato de configuración periódica que condiciona
Capacidad. Puede requerir un acceso muy visible si se actualiza con frecuencia
o un lugar secundario si solo se registran excepciones ocasionales.

### 9.4 Directorio y grupos

**Ruta:** `/equipo/directorio-grupos`.

**Pregunta operativa actual:** ¿quién pertenece al equipo, cuál es su rol
laboral, en qué grupo está y puede retirarse?

**Información mostrada:** activos, retirados, grupos y personas sin grupo;
grupos editables; rol, grupo, proyectos, tareas abiertas y estado de retiro por
persona.

**Acciones:** agregar integrante, crear/renombrar/eliminar grupo, editar
persona, retirar con validación de vínculos y reactivar.

**Reglas:** retirar conserva identidad y referencias históricas. Se bloquea si
hay proyectos, actividades, agenda, oportunidades o seguimientos activos.

**Solapamientos:** es la fuente de los selectores usados en Proyectos,
Calendario, Bitácora y Capacidad. No es una vista de ejecución.

**Evaluación conceptual:** función necesaria, peso primario discutible. Es una
pantalla administrativa junto a tres vistas operativas. Su presencia como
subtab hace que Equipo sea simultáneamente espacio de trabajo y catálogo de
configuración.

## 10. Inventario detallado — Capacidad

### 10.0 Utilidad del tab Capacidad

**Propósito declarado:** diagnosticar carga futura y proponer ajustes seguros.

Las dos subtabs expresan una secuencia clara:

```text
Diagnóstico → Ajustes propuestos → Revisión → Aplicación
```

Comparten un horizonte de 4, 8 o 12 semanas. Diagnóstico explica el problema;
Ajustes intenta resolverlo sin crear otra sobrecarga ni violar el deadline.

**Juicio conceptual:** la intención está bien diferenciada de Equipo: Equipo
administra personas y disponibilidad; Capacidad toma decisiones transversales
sobre demanda frente a disponibilidad. El problema es que la implementación
reserva el análisis a un “Equipo cuantitativo” hard-coded, no al grupo editable
que el usuario ve en Equipo.

### 10.1 Diagnóstico

**Ruta:** `/capacidad/diagnostico`.

**Pregunta operativa actual:** ¿quién estará sobrecargado, en qué semana y qué
actividades coinciden?

**Información mostrada:**

- días asignados, capacidad y ocupación de la semana actual;
- cruces sobrecargados dentro del horizonte;
- trayectoria semanal de carga/capacidad por persona;
- mapa diario de esfuerzo;
- leyenda Sin asignación/Sostenido/Alto/Crítico;
- resumen por persona;
- inspector diario con esfuerzo, macros, micros y actividades concurrentes.

**Cálculo:** una macro activa aporta una unidad diaria y una micro concurrente
otra. La severidad compara con la capacidad diaria efectiva derivada de
Disponibilidad.

**Acciones:** seleccionar una celda, inspeccionar actividades y abrir el
proyecto relacionado.

**Estados:** equipo reservado sin integrantes activos y ausencia de carga.

**Inconsistencias:**

- el “Equipo cuantitativo” se reconoce mediante IDs/nombres hard-coded en vez
  del grupo editable;
- el mapa usa capacidad efectiva, pero el inspector puede clasificar con
  capacidad diaria por defecto;
- la Ocupación media divide esfuerzo por días, no por capacidad efectiva, por
  lo que no es directamente comparable con la trayectoria semanal.

**Evaluación conceptual:** destino fuerte. Ofrece una pregunta y una respuesta
propias que Personas y tareas no cubre: no solo qué hace cada persona, sino
cuándo la demanda excede su disponibilidad futura.

### 10.2 Ajustes propuestos

**Ruta:** `/capacidad/ajustes`.

**Pregunta operativa actual:** ¿qué reasignación o desplazamiento puede aliviar
la sobrecarga sin empeorar el plan?

**Información mostrada:** exceso, cruces, movimientos seguros, beneficio,
carga del destino, exceso residual y relación con línea base.

**Tipos de propuesta:**

- reasignar a otra persona compatible por equipo/rol/proyecto;
- desplazar una tarea pendiente una o dos semanas;
- descartar movimientos que excedan el deadline o creen otra sobrecarga.

**Acciones:** revisar comparación actual/propuesta y confirmar. La aplicación
muta el cronograma y registra la decisión en Bitácora.

**Estados:** cartera equilibrada, exceso sin movimiento seguro y lista de
sugerencias tienen mensajes distintos.

**Límites:** no ofrece abrir el proyecto antes de aplicar, aunque Diagnóstico
sí. Algunos cálculos pueden mezclar la carga máxima del horizonte con la
capacidad de la semana origen cuando la disponibilidad cambia.

**Evaluación conceptual:** utilidad condicional alta. Se justifica como destino
estable si las propuestas se revisan como una cola con continuidad. Si siempre
se llega desde un conflicto puntual de Diagnóstico, podría comportarse como un
paso del flujo y no como una subtab par. Esta decisión requiere evidencia de
uso, no puede resolverse solo desde el código.

## 11. Inventario detallado — Bitácora

### 11.0 Utilidad del tab Bitácora

**Propósito declarado:** conservar memoria operativa y convertir ciertos
registros en asuntos con seguimiento.

Las dos subtabs comparten datos, pero tienen intenciones distintas y
comprensibles:

- Registro responde “¿qué ocurrió?”;
- Seguimiento responde “¿qué asunto derivado sigue abierto?”.

**Juicio conceptual:** la separación es buena. La ambigüedad aparece al
compararla con Alertas, Control y Comité, que también contienen acción,
decisiones o trazabilidad.

### 11.1 Registro

**Ruta:** `/bitacora/registro`.

**Pregunta operativa actual:** ¿qué se registró, cuándo, por quién, para qué
proyecto y con qué tipo de evidencia?

**Información mostrada:**

- pulso de 14 días por Avance, Dificultad, Observación, Decisión y Reunión;
- entradas y días activos;
- filtros por tipo y proyecto;
- diario agrupado por fecha descendente;
- tipo, fecha, autor, proyecto y origen Excel;
- contenido con títulos, citas, listas, tareas y énfasis;
- plegado de entradas extensas.

**Acciones:** registrar, editar y eliminar entradas manuales; abrir proyecto.
Los registros generados no son editables. Un registro ligado a un proyecto
finalizado queda protegido.

**Editor:** modo Vista previa/Editar, toolbar de formato, plantilla de reunión,
proyecto operativo, autor activo, fecha y límite de 3000 caracteres.

**Solapamientos:**

- Control conserva trazabilidad de compuertas;
- Cierre conserva actas históricas;
- Comité conserva sesiones y resoluciones;
- Ajustes de capacidad registran automáticamente decisiones;
- Registro funciona como memoria transversal y no reemplaza esos expedientes
  específicos.

**Inconsistencias:** desde un filtro de proyecto cerrado, el diálogo puede
inicializar un ID que no aparece en el selector; guardar no valida autor de
forma explícita.

**Evaluación conceptual:** hogar canónico sólido. Su valor depende de mantener
la distinción entre registros manuales y eventos derivados, y de no duplicar
expedientes especializados.

### 11.2 Seguimiento

**Ruta:** `/bitacora/seguimiento`.

**Pregunta operativa actual:** ¿qué dificultad o asunto de bitácora requiere
responsable y próxima revisión?

**Información mostrada:** abiertos, vencidos y resueltos; estado, responsable,
próxima revisión, entrada origen y proyecto.

**Reglas:** las Dificultades nacen como Requiere acción; otros tipos nacen como
Registrado. La lista incluye Requiere acción, En seguimiento y, al alternar,
Resuelto. Una entrada no-dificultad en Registrado no aparece y no existe desde
esta vista una operación para incorporarla.

**Acciones:** cambiar estado, asignar responsable, fijar próxima revisión y
abrir proyecto. Los deep links enfocan una tarjeta e incluso cambian a
Resueltos si corresponde.

**Estados vacíos:** diferenciados para abiertos y resueltos.

**Solapamientos:**

- Alertas puede mostrar asuntos de seguimiento junto a señales de otras
  fuentes;
- Comité puede convertir una decisión en acuerdo/seguimiento;
- Control tiene riesgos con responsable, estado y mitigación;
- la diferencia real es que Seguimiento administra **asuntos nacidos de una
  entrada de bitácora**, no cualquier desviación.

**Inconsistencias:**

- el filtro de proyecto de Registro también afecta Seguimiento, pero aquí queda
  invisible y no se puede limpiar;
- responsables retirados pueden seguir apareciendo;
- el label genérico “Seguimiento” no comunica que el universo es la Bitácora y
  no la cartera completa.

**Evaluación conceptual:** tarea válida y útil; nombre demasiado amplio. La
frontera con Alertas se entiende al leer la implementación, no al mirar el
árbol.

## 12. Matriz completa de utilidad conceptual

La siguiente matriz no mide calidad visual ni corrección técnica. Evalúa si el
destino tiene hoy una tarea distinguible y si su ubicación/nombre la
representan.

| Tab | Subtab | Tipo dominante | Trabajo único | Evaluación | Motivo principal |
| --- | --- | --- | --- | --- | --- |
| Cartera | Resumen | Síntesis | Orientar sobre composición y estado agregado | Revisar jerarquía | Repite fragmentos de etapa, salud, cronograma y capacidad sin una decisión central explícita |
| Cartera | Alertas | Excepción/triage | Priorizar señales multifuente y abrir su causa | Útil con frontera | No resuelve; se solapa nominalmente con Conflictos, Seguimiento y Comité |
| Cartera | Oportunidades | Objeto/flujo | Gestionar preproyectos comerciales | Sólido | Entidad y ciclo propios; falta validar si Cartera es el agrupador esperado |
| Cartera | Proyectos por etapa | Flujo/editor | Comparar y mover la etapa de estudio | Útil con frontera | Si solo se consulta, duplica Resumen; etapa compite con fase y ciclo |
| Cartera | Cronograma maestro | Proyección/editor | Secuenciar todos los proyectos | Revisar escala | Puede convertirse en cronograma de un proyecto y comparte casi toda la herramienta |
| Cartera | Salud de cartera | Diagnóstico | Comparar compromiso y causas por proyecto | Útil con frontera | Necesita una narrativa clara frente a Alertas e Indicadores |
| Cartera | Indicadores y cobertura | Medición/meta-medición | Ver métricas y madurez de instrumentación | Revisar jerarquía | Frecuencia y audiencia probablemente distintas de la operación diaria |
| Cartera | Comité de cartera | Rutina de gobierno | Preparar, conducir y cerrar una sesión | Útil con frontera | Convive con Alertas, Calendario y Registro; validar frecuencia y prioridad |
| Proyectos | Datos y alcance | Configuración/portada | Mantener identidad, estado y alcance | Útil con frontera | El label no cubre ciclo, enlaces, detección y resúmenes |
| Proyectos | Equipo y roles | Editor canónico | Asignar funciones del proyecto | Sólido | Objeto, escala y propietario claros |
| Proyectos | Plan de trabajo | Estructura/editor | Definir fases, actividades y resultados | Útil con frontera | Comparte fechas, dependencias y edición con Cronograma |
| Proyectos | Cronograma | Proyección/editor | Manipular la secuencia temporal | Revisar escala | Incluye Todos los activos y edita objetos compartidos con Plan |
| Proyectos | Insumos y entregables | Editor canónico | Gestionar entradas y salidas comprometidas | Sólido | Dos objetos distintos dentro de una cadena operativa coherente |
| Proyectos | Control y riesgos | Gobierno/editor | Gestionar compuertas, riesgos y recuperación | Revisar jerarquía | Contiene además desempeño, contrato, cierre y trazabilidad |
| Proyectos | Cierre y aprendizaje | Cierre/expediente | Formalizar, versionar y reabrir | Revisar escala | Acta de proyecto combinada con libro anual de cartera |
| Calendario | Calendario | Proyección/editor | Gestionar compromisos en el tiempo | Sólido | Modos bien contenidos; revisar edición directa de actividades derivadas |
| Calendario | Conflictos | Excepción | Resolver solapamientos por persona/horario | Sólido | Derivación específica y reutiliza inspector canónico |
| Equipo | Personas y tareas | Proyección/acción | Leer carga y trabajo por persona | Útil con frontera | Cambia estados que también se operan desde Plan |
| Equipo | Cobertura de roles | Auditoría | Detectar funciones faltantes entre proyectos | Sólido | Editor canónico permanece en el proyecto |
| Equipo | Disponibilidad | Configuración periódica | Registrar capacidad efectiva semanal | Sólido | Dato con dueño y consumidor claros |
| Equipo | Directorio y grupos | Administración | Mantener personas y agrupaciones | Revisar jerarquía | Necesario, pero de frecuencia y naturaleza distinta a las vistas operativas |
| Capacidad | Diagnóstico | Diagnóstico | Explicar sobrecarga futura | Sólido | Pregunta propia y distinta de tareas actuales |
| Capacidad | Ajustes propuestos | Recomendación/flujo | Revisar y aplicar movimientos seguros | Útil con frontera | Puede ser cola estable o paso del diagnóstico; requiere evidencia de uso |
| Bitácora | Registro | Memoria/editor | Registrar y reconstruir hechos | Sólido | Hogar transversal claro y registros derivados protegidos |
| Bitácora | Seguimiento | Acción derivada | Gestionar asuntos nacidos de la bitácora | Útil con frontera | El label no declara el origen y compite con Alertas |

Resumen de la matriz:

- 9 destinos se consideran conceptualmente sólidos.
- 9 son útiles pero requieren una frontera mejor explicada o aplicada.
- 4 requieren revisar su jerarquía o amplitud.
- 3 requieren revisar de forma prioritaria la escala que prometen.

## 13. Mapa de propiedad y proyecciones actuales

La arquitectura será predecible solo si el usuario puede distinguir entre
**dónde se edita** y **dónde se consulta o actúa contextualmente**.

| Entidad o decisión | Editor/hogar actual | Proyecciones y acciones contextuales actuales | Fricción observada |
| --- | --- | --- | --- |
| Identidad, cliente, ciclo y alcance | Proyectos → Datos y alcance | Resumen, búsqueda, cierres, oportunidades | El hogar mezcla demasiadas familias de datos |
| Funciones de un proyecto | Proyectos → Equipo y roles | Cobertura, Alertas, Resumen | Frontera correcta; existe UI histórica de gobernanza oculta |
| Persona, rol laboral y grupo | Equipo → Directorio y grupos | Todos los selectores y filtros | Algunas vistas todavía ofrecen personas retiradas |
| Disponibilidad semanal | Equipo → Disponibilidad | Personas y tareas, Capacidad, Resumen/Alertas | Conteos no siempre usan el mismo universo de activos |
| Fase, macro y micro | Proyectos → Plan de trabajo | Cronogramas, Calendario, Personas y tareas | Cronograma, Calendario y Equipo también mutan parte del objeto |
| Fechas, dependencia y baseline | Cronograma y Plan de trabajo comparten operación | Calendario, Alertas, Salud, Resumen | Dueño no completamente único |
| Evento manual y recurrencia | Calendario | Comité, Alertas, Pulso del periodo | Correcto, salvo eventos ligados a cerrados que pueden desaparecer |
| Insumo y entregable | Proyectos → Insumos y entregables | Plan, Gantt, Calendario, Alertas, Resumen | Propiedad clara; muchas proyecciones requieren labels consistentes |
| Compuerta y riesgo | Proyectos → Control y riesgos | Salud, Alertas, Comité | Correcto, pero Control absorbe demasiadas funciones adicionales |
| Entrada histórica | Bitácora → Registro | Proyecto, Comité, informes | Correcto; convive con historiales específicos |
| Asunto de una entrada | Bitácora → Seguimiento | Alertas y proyecto | El origen no se ve en el label |
| Diagnóstico y ajuste de capacidad | Capacidad | Equipo, Alertas, Resumen | Equipo reservado hard-coded rompe el contrato visible de grupos |
| Acta de cierre y reapertura | Proyectos → Cierre y aprendizaje | Datos y alcance, Resumen, Comité | El editor incorpora una cartera anual dentro de ruta de proyecto |

## 14. Solapamientos que explican la sensación de desorden

### 14.1 Una desviación puede aparecer en siete lugares

1. Resumen muestra deadline, avance y sobrecarga.
2. Alertas la prioriza como señal.
3. Salud la convierte en factor y score.
4. Indicadores la agrega como métrica/cobertura.
5. Cronograma la muestra como atraso, baseline o fecha crítica.
6. Capacidad la explica como exceso de demanda.
7. Comité puede incorporarla como decisión.

Estas proyecciones no son duplicados exactos, pero el árbol no comunica su
secuencia. Una narrativa operativa posible sería: **Resumen orienta, Salud
diagnostica, Alertas prioriza, el hogar causal corrige y Comité gobierna las
decisiones que necesitan sesión**. Esa narrativa todavía debe hacerse visible
o simplificarse.

### 14.2 La persona aparece bajo cinco lentes

- Equipo y roles: función dentro de un proyecto.
- Personas y tareas: trabajo asignado y estado actual.
- Cobertura de roles: ausencia o concentración de funciones entre proyectos.
- Disponibilidad: horas posibles por semana.
- Capacidad: demanda futura frente a esas horas.

Las cinco lentes tienen valor distinto. La confusión proviene de labels que no
explican la transición entre **quién es**, **qué función cumple**, **qué tarea
tiene**, **cuánto tiempo dispone** y **cuánta demanda recibe**.

### 14.3 Hay cuatro sistemas de acción abierta

- Alertas: señal derivada multifuente; no tiene estado propio de resolución.
- Conflictos: solapamiento temporal derivado; se corrige en el compromiso.
- Seguimiento: asunto persistido desde una entrada de bitácora.
- Comité: decisión que debe resolverse en una sesión de gobierno.

Control y riesgos añade un quinto patrón con estados y responsables propios.
El usuario necesita una regla simple para decidir qué constituye alerta,
conflicto, seguimiento, riesgo o punto de comité.

### 14.4 El plan tiene varios editores contextuales

- Plan de trabajo crea y estructura fases/macros/micros.
- Cronograma mueve fechas, edita responsables y abre formularios compartidos.
- Calendario edita fases/macros/micros desde el inspector.
- Personas y tareas cambia estado de actividad.
- Importar Excel puede crear o reemplazar actividades y entregables.

El modelo de dominio puede ser único, pero desde la experiencia existen varios
puntos donde se modifica. La regla “un solo hogar canónico” se cumple para
algunas entidades y se flexibiliza ampliamente para el plan.

### 14.5 La navegación de proyecto no es uniforme

| Sección | Selector usado | Escala disponible |
| --- | --- | --- |
| Datos, Equipo, Plan, Insumos, Control | Rail horizontal común | Proyecto seleccionado |
| Cronograma | Rail interno del Gantt | Todos los activos o un proyecto |
| Cierre | Libro/lista anual | Varios proyectos y acta seleccionada |

El usuario cambia de proyecto en tres superficies visuales y con tres conjuntos
de reglas. Esto reduce continuidad incluso si las URLs son correctas.

## 15. Problemas de lenguaje y taxonomía

### 15.1 Ciclo, etapa, fase y estado

Rumbo usa varios ejes legítimos pero cercanos:

- ciclo del proyecto: Planificación, Activo, En pausa, Finalizado;
- etapa del estudio: Diseño, Campo, Procesamiento, Análisis, Informe, Cierre;
- fase del plan: agrupación definida por el proyecto;
- estado de actividad: Pendiente, En curso, Realizada;
- estado de entregable: Pendiente, En curso, Entregado;
- estado de compuerta: Pendiente, En revisión, Aprobado, Bloqueado, No aplica;
- estado de oportunidad: siete etapas comerciales.

La interfaz muestra varios de estos ejes cerca unos de otros y a veces usa la
palabra etapa de forma implícita. No basta con labels correctos por separado;
necesitan una gramática consistente en títulos, badges, filtros y ayuda.

### 15.2 Nombres que subrepresentan el contenido

- Datos y alcance también es identidad, ciclo, enlaces y portada estructural.
- Control y riesgos también es gobernanza, desempeño, contrato y auditoría.
- Cierre y aprendizaje también es libro anual de cierres.
- Seguimiento omite “de bitácora”.
- Próximo hito en Cartera significa próximo deadline de proyecto.
- Cronograma significa tanto Gantt local como enlace externo.

### 15.3 Nombres demasiado abstractos

- Salud requiere aprender qué compone el score.
- Indicadores y cobertura combina resultado y madurez del dato.
- Resumen no declara qué decisión prioriza.
- Capacidad es correcto, pero su relación con Disponibilidad y Personas y
  tareas depende del conocimiento del modelo.

## 16. Diferencia entre rutas correctas y arquitectura útil

El contrato actual resolvió un problema técnico importante: los contextos son
recuperables y las subtabs tienen rutas. Eso no demuestra por sí solo que la
jerarquía sea la mejor.

Esta auditoría reabre conceptualmente varios puntos que
`docs/nucleo-producto.md` daba por resueltos:

1. **Escala de Cronograma:** existe una ruta maestra y una de proyecto, pero el
   componente permite alternar escala dentro de ambas. La separación nominal
   no está aplicada en la interacción.
2. **Ficha monolítica:** Datos y alcance ya no contiene editores completos de
   equipo y entregables, pero sigue operando como identidad, ciclo, alcance,
   enlaces, detección y portada.
3. **Dueño único del plan:** Plan es el hogar principal, pero Cronograma,
   Calendario y Personas y tareas mutan atributos del mismo objeto.
4. **Atención separada:** Alertas, Salud y Comité ya tienen rutas distintas,
   pero el usuario todavía enfrenta varias superficies para decidir qué
   requiere acción.
5. **Responsabilidades:** el editor canónico es claro, pero persisten
   proyecciones de gobernanza latentes y múltiples universos de personas.
6. **Cierre:** el expediente es robusto, pero la pantalla mezcla escala de
   proyecto y cartera anual.

La conclusión no invalida el trabajo anterior. Muestra que **separar código y
rutas fue necesario, pero no suficiente** para resolver la arquitectura
conceptual.

## 17. Decisiones que debe resolver la siguiente fase

Estas son preguntas de diseño; este documento no las responde de forma
prematura.

### D-01. ¿Qué criterio organiza Cartera?

Opciones a evaluar:

- por ciclo: Entrada → Ejecución → Desempeño → Gobierno;
- por tarea: Entender → Priorizar → Planificar → Decidir;
- por objeto: Oportunidades → Proyectos → Indicadores → Sesiones;
- o un tab de decisión más compacto con vistas secundarias.

La arquitectura actual mezcla los cuatro criterios.

### D-02. ¿El Gantt es una herramienta multiescala o dos destinos?

Si es multiescala, debería existir una sola entrada conceptual y la escala ser
un control explícito. Si son dos destinos, cada ruta debe bloquear su escala y
ofrecer un salto claro al otro nivel.

### D-03. ¿Dónde vive el libro anual de cierres?

El acta pertenece al proyecto. El tablero de todos los cierres pertenece a una
escala transversal. Debe decidirse si se separan, si uno se convierte en
inspector del otro o si la ruta cambia de manera explícita al cambiar escala.

### D-04. ¿Cuál es la gramática de acción abierta?

Definir con ejemplos:

- Alerta = señal calculada que exige abrir una causa.
- Conflicto = incompatibilidad de agenda calculada.
- Riesgo = incertidumbre persistida y mitigable.
- Seguimiento = compromiso nacido de un registro.
- Punto de comité = decisión reservada para una sesión.

Después se podrá decidir qué se fusiona, enlaza o renombra.

### D-05. ¿Dónde termina Plan y empieza Cronograma?

Es necesario listar atributo por atributo —estructura, contenido, responsable,
estado, fechas, dependencia, baseline, autoría— y decidir el editor primario y
las acciones contextuales permitidas.

### D-06. ¿Qué vistas operativas merecen navegación primaria?

Validar frecuencia y audiencia de:

- Indicadores y cobertura;
- Directorio y grupos;
- Disponibilidad;
- Comité de cartera;
- Ajustes propuestos.

Que una función sea necesaria no obliga a que sea una subtab del mismo peso que
la operación diaria.

### D-07. ¿Cómo se cambia de proyecto de forma uniforme?

Definir un solo patrón para rail, búsqueda, proyectos finalizados, escala
cartera y retorno al contexto anterior.

### D-08. ¿Qué debe hacer Resumen que ninguna otra vista hace?

Escoger pocas decisiones verificables. Por ejemplo: entender el estado en
menos de diez segundos, localizar el siguiente riesgo y abrir el proyecto. Si
no puede formularse esa tarea, Resumen seguirá acumulando extractos.

## 18. Hipótesis para validar con usuarios

No deben convertirse aún en cambios de código.

1. El usuario confunde Salud con Alertas cuando busca “qué está mal”.
2. El usuario no anticipa que Indicadores y cobertura evalúa también la
   instrumentación del dato.
3. El usuario espera encontrar disponibilidad y capacidad en la misma rama o
   no entiende cuál editar primero.
4. El usuario entra a Plan de trabajo y Cronograma de forma intercambiable para
   editar actividades.
5. El usuario interpreta Cierre y aprendizaje como expediente del proyecto y
   no espera una lista anual.
6. El usuario espera que Cronograma de proyecto permanezca limitado al
   proyecto de la URL.
7. El usuario no distingue Seguimiento de una alerta manual.
8. Directorio y grupos se usa con poca frecuencia y podría vivir en una capa
   administrativa sin perder encontrabilidad.
9. Comité es una rutina suficientemente central para conservar un destino
   propio.
10. Resumen y Proyectos por etapa son percibidos como dos presentaciones del
    mismo conjunto, salvo cuando se necesita mover etapa.

Estas hipótesis complementan, no sustituyen, el protocolo de tree testing. El
tree testing valida dónde buscar; una prueba de tareas debe validar además qué
información espera el usuario y qué acción considera terminada.

## 19. Orden recomendado para continuar la revisión

Sin implementar todavía, el trabajo conceptual debería continuar en este
orden:

1. Congelar definiciones de escala: cartera, proyecto, persona, compromiso y
   sesión.
2. Resolver Cronograma y Cierre, porque hoy violan esa escala de manera
   observable.
3. Definir la gramática de acción abierta entre Alertas, Conflictos, Riesgos,
   Seguimiento y Comité.
4. Definir propiedad atributo por atributo entre Plan, Cronograma, Calendario y
   Personas y tareas.
5. Reorganizar Cartera alrededor de una sola regla.
6. Revisar la jerarquía de vistas administrativas o de baja frecuencia.
7. Ajustar labels solo después de fijar la estructura; renombrar antes podría
   maquillar solapamientos sin resolverlos.
8. Probar el árbol y tareas representativas con usuarios antes de editar la
   navegación productiva.

## 20. Evidencia técnica principal

### Navegación

- `app/src/app/navigation.js`
- `app/src/app/navigation.test.js`
- `app/src/app/App.jsx`
- `app/src/components/AppSidebar.jsx`

### Cartera

- `app/src/modules/puerto/Puerto.jsx`
- `app/src/components/CentroAtencion.jsx`
- `app/src/components/OportunidadesCartera.jsx`
- `app/src/components/ComiteCartera.jsx`
- `app/src/lib/attention.js`
- `app/src/lib/project-health.js`
- `app/src/lib/indicators.js`

### Proyectos y cronogramas

- `app/src/modules/proyectos/Proyectos.jsx`
- `app/src/modules/proyectos/Gantt.jsx`
- `app/src/modules/proyectos/GanttInspector.jsx`
- `app/src/modules/proyectos/ProjectRail.jsx`
- `app/src/modules/proyectos/ProjectClosurePanel.jsx`
- `app/src/modules/proyectos/InsumosEntregables.jsx`
- `app/src/modules/proyectos/InsumosLane.jsx`
- `app/src/modules/proyectos/EntregablesLane.jsx`
- `app/src/modules/proyectos/ActivityCompletionControl.jsx`
- `app/src/components/AsignacionesProyecto.jsx`
- `app/src/components/ControlProyecto.jsx`

### Calendario, Equipo, Capacidad y Bitácora

- `app/src/modules/calendario/Calendario.jsx`
- `app/src/modules/equipo/Equipo.jsx`
- `app/src/modules/equipo/AvailabilityPanel.jsx`
- `app/src/modules/carga/Carga.jsx`
- `app/src/modules/carga/CapacityDiagnosis.jsx`
- `app/src/modules/bitacora/Bitacora.jsx`
- `app/src/components/SeguimientoBitacora.jsx`
- `app/src/lib/capacity-planning.js`
- `app/src/lib/availability.js`

## 21. Cierre del diagnóstico

La arquitectura actual contiene funciones valiosas y, en muchos casos,
hogares canónicos bien resueltos. El problema central no es falta de
funcionalidad: es que la navegación exige comprender demasiadas distinciones
internas antes de poder predecir la utilidad de cada destino.

La siguiente fase no debería comenzar preguntando “¿qué tab eliminamos?”, sino:

> ¿Cuál es la decisión, objeto o escala que justifica que este contenido tenga
> una ruta propia y sea par de los demás?

Una subtab merece existir cuando su tarea es estable, recuperable, distinguible
y suficientemente frecuente; no solo cuando el componente ya existe. Con el
estado actual documentado, esa evaluación puede hacerse sin perder funciones
útiles ni confundir un problema de label con un problema de estructura.
