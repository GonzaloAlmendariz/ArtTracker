# ArtTracker — Núcleo de producto

| Campo | Valor |
| --- | --- |
| Versión del documento | 1.3.0 |
| Fecha | 19 de julio de 2026 |
| Estado | Núcleo vigente para decisiones de producto |
| Mantenimiento | **Documento vivo — actualizar ante cada cambio estructural** |

Este documento es la fuente de verdad para el propósito, la evolución funcional
y la arquitectura de información de ArtTracker. Debe revisarse cuando cambien el
usuario primario, el alcance del producto, la propiedad de una entidad, un
módulo de primer nivel o una ruta estable. Las decisiones visuales se rigen por
la identidad de la aplicación; las decisiones sobre qué existe, para quién y
dónde vive se validan primero aquí.

## Interpretación consolidada del producto

ArtTracker es un centro operativo local de escritorio para coordinar, de principio a
fin, una cartera de proyectos de investigación y consultoría que avanza en
paralelo. Su usuario primario es el analista o líder de cartera que planifica,
asigna, prioriza, registra decisiones y reporta; practicantes y consultores son
usuarios secundarios que consultan responsabilidades, tareas y avances. No es
solo un tablero de seguimiento ni un gestor genérico de tareas: conecta alcance,
plan, calendario, entregables, riesgos, personas, capacidad y memoria operativa
para sostener decisiones oportunas sobre la cartera.

## Principios de decisión

Toda decisión estructural futura debe superar estas comprobaciones:

1. **Sirve al control operativo.** Ayuda a decidir, ejecutar o reconstruir qué
   ocurrió; no añade una vista sin una tarea verificable.
2. **Declara su escala.** Distingue cartera, proyecto, persona y compromiso. Una
   misma pantalla no cambia de escala de forma implícita.
3. **Tiene un dueño único.** Cada entidad se edita en un solo hogar canónico.
   Las demás superficies la resumen, filtran o enlazan.
4. **Es encontrable y recuperable.** Un contexto estable tiene ruta, título y
   estado restaurable; atrás, adelante y recargar no destruyen la ubicación.
5. **Separa navegación de controles de vista.** Mes/Semana/Agenda y horizontes
   4/8/12 semanas son modos o filtros, no nuevas ramas del producto.
6. **Usa lenguaje de dominio.** La metáfora de ArtTracker puede vivir en la marca;
   las tareas operativas se nombran de forma literal.
7. **Preserva el modelo local-first.** Una integración o automatización debe
   reducir doble registro sin convertir por defecto a ArtTracker en una suite
   multiusuario genérica.

## 1. Objetivo

### Antes → después

| Fuente actual | Formulación | Lectura |
| --- | --- | --- |
| `app/package.json` (antes de 1.2) | “Seguimiento de proyectos de investigación cuantitativa en paralelo” | Era correcta pero demasiado estrecha; la descripción vigente ya adopta “Centro operativo local para decidir y coordinar una cartera de investigación y consultoría”. |
| `marca/identity.json` | Dar al analista una vista de mando única sobre proyectos, tareas, carga y bitácora | Describe bien al usuario y varias capacidades, pero reduce el producto a una “vista de mando” cuando también es un espacio de operación y edición. |
| `docs/producto/versiones-app.md` | Centro operativo para la cartera de proyectos de investigación y consultoría | Es la formulación más cercana al funcionamiento real, aunque no explicita la decisión que la aplicación debe habilitar. |

La formulación técnica y este núcleo ya están alineados. La identidad 1.2
conserva todavía el texto anterior hasta que una persona apruebe el refreeze de
la propuesta 1.3; esa diferencia es de gobernanza de marca, no de dirección de
producto.

**Objetivo real observado.** Mantener bajo control una cartera de proyectos en
paralelo conectando planificación, ejecución, responsables, capacidad,
compromisos, riesgos y registro histórico.

**Objetivo actualizado.** ArtTracker existe para que el analista o líder de cartera
detecte desviaciones y tome decisiones a tiempo sobre múltiples proyectos de
investigación y consultoría, concentrando su operación en un único sistema
local, trazable y específico del dominio.

El cambio reemplaza “seguir proyectos” por “tomar decisiones a tiempo”. El
seguimiento pasa a ser un medio; el control operativo de la cartera es el
resultado.

## 2. Misión

### Antes → después

**Antes.** No hay una misión formal separada del propósito de marca. Las
capacidades aparecen enumeradas como trabajos del analista.

**Después.** Cada día, ArtTracker reúne y relaciona oportunidades, proyectos,
alcance, planes de trabajo, cronogramas, compromisos, responsables, capacidad,
riesgos, entregables y bitácora para que el analista o líder de cartera pueda
priorizar, asignar, reprogramar, resolver y reportar sin reconciliar varias
herramientas. Al equipo le ofrece una lectura clara de qué debe hacer, para qué
proyecto y en qué fecha.

La misión delimita tres medios concretos: un modelo de información compartido,
proyecciones por escala y una memoria trazable. No promete colaboración en
tiempo real ni automatización total porque hoy no son parte del contrato del
producto.

## 3. Visión

### Antes → después

**Antes.** No existe una visión temporal explícita. El plan de evolución
prioriza piezas e integraciones, pero no define el estado futuro que debe
ordenarlas.

**Después — horizonte 2027–2029.** ArtTracker debe convertirse en el sistema
operativo local-first y confiable de una cartera de investigación y consultoría:
un sistema que no solo muestre lo ocurrido, sino que anticipe conflictos de
fechas y capacidad, explique el efecto de reprogramar, mantenga cada decisión
vinculada con su contexto y acompañe el ciclo desde la oportunidad hasta el
cierre y el aprendizaje.

Ese estado futuro implica:

- encontrar cualquier tarea por su escala —cartera, proyecto, persona o
  compromiso— sin conocer la estructura interna de la aplicación;
- basar la planificación de carga en disponibilidad real y no en una semana
  uniforme supuesta;
- convertir alertas, cruces y recomendaciones en acciones trazables, no solo en
  señales visuales;
- incorporar información externa mediante flujos controlados, idempotentes y
  visibles, evitando mantener dos sistemas a mano;
- conservar la especialización en investigación cuantitativa y consultoría, la
  operación de escritorio y el control local de los datos.

La visión no exige crear un backend multiusuario, una red social de equipo ni
un clon de Jira/Asana. Esas direcciones solo se evaluarían ante un cambio
demostrado de audiencia y modelo operativo.

## 4. Diagnóstico al 19 de julio de 2026

### Corte de implementación del mismo día

La deuda D-01–D-10 se conserva debajo como línea base de la decisión, no como
lista de problemas todavía abiertos. Tras ejecutar el plan maestro, el estado
es el siguiente:

| Deuda de origen | Estado actual | Evidencia |
| --- | --- | --- |
| D-01 · Atención mezclaba cuatro intenciones | Resuelta | Cartera separa Alertas, Salud y Comité; Cobertura vive en Equipo. |
| D-02 · Responsabilidades sin dueño único | Resuelta | Equipo audita cobertura; Proyecto → Equipo y roles es el editor contextual. |
| D-03 · Entregables con dos editores | Resuelta | Datos y alcance resume y enlaza; Insumos y entregables conserva el editor. |
| D-04 · Cronograma de proyecto podía mostrar todos | Resuelta | Proyecto fija alcance; Cartera contiene Cronograma maestro. |
| D-05 · Ficha monolítica | Resuelta | Se dividió en siete destinos de proyecto con intención única, incluido Cierre y aprendizaje. |
| D-06 · Nombres que no cubrían contenido | Resuelta | Proyectos por etapa, Insumos y entregables, Capacidad y Ajustes propuestos son labels públicos. |
| D-07 · Registro y seguimiento competían | Resuelta | Bitácora expone dos rutas sobre los mismos datos. |
| D-08 · Contextos dependían de estado local | Resuelta | Los 25 destinos tienen contrato canónico, aliases y restauración de sección/proyecto. |
| D-09 · Disponibilidad uniforme | Resuelta técnicamente | Equipo registra horas por persona y semana; la migración v5 persiste excepciones y Capacidad calcula diagnóstico, exceso y reasignaciones con capacidad efectiva. |
| D-10 · Metáfora y descripción estrecha | Resuelta en producto; identidad pendiente de refreeze | Cartera/Capacidad son labels, package y versiones se alinearon; la evolución de identidad 1.3 permanece propuesta para no falsear aprobación. |

### Actualización posterior a la auditoría contractual

El corte H-01–H-10 de `plan-maestro-ejecucion.md` comprobó las entidades y
operaciones, no sólo su ubicación. Desde este corte, el núcleo se materializa
además en estas garantías:

- un cierre es una secuencia inmutable de actas; reabrir no autoriza a
  sobrescribir el aprendizaje anterior;
- una responsabilidad compartida conserva a todas las personas y sólo usa un
  responsable singular cuando existe propiedad explícita;
- retirar a una persona detiene su participación operativa sin borrar su
  identidad, autorías ni referencias históricas;
- oportunidades e identidad de proyecto se editan mediante borradores válidos,
  no mediante estados transitorios persistidos por pulsación;
- Bitácora completa CRUD para entradas manuales y protege los registros
  derivados que sostienen causalidad y auditoría;
- insumos y entregables completan CRUD en su único hogar canónico;
- un proyecto finalizado queda en lectura, fuera de calendario, cronograma,
  importación y cualquier mutación operativa hasta una reapertura explícita;
- las operaciones destructivas confirman alcance y devuelven foco a un destino
  determinista;
- el kit visual cataloga componentes productivos reales y sus primitivas
  sustituyen los clones locales identificados.

La matriz completa, sus criterios de aceptación y la evidencia de cierre viven
en la sección 12 del plan maestro para no duplicar el backlog aquí.

### Qué resuelve bien hoy

- **Cartera y proyectos comparten información.** La lectura ejecutiva y el
  detalle de cada proyecto se apoyan en el mismo modelo, evitando archivos
  aislados por vista.
- **El dominio está representado.** Etapas de estudio, macros, micros, insumos,
  entregables, responsables y bitácora reflejan el trabajo real mejor que un
  gestor genérico de tareas.
- **La planificación tiene varias proyecciones útiles.** El Gantt expresa
  secuencia y dependencias; el calendario muestra compromisos y logística; la
  capacidad revela concentración futura de trabajo.
- **La memoria operativa es de primera clase.** Bitácora, decisiones, riesgos,
  compuertas y seguimiento permiten reconstruir contexto, no solo porcentaje
  de avance.
- **El diseño de escritorio ya ofrece continuidad.** Sidebar persistente,
  navegación por teclado, búsqueda global, rail de proyectos y enlaces entre
  módulos son bases adecuadas para una herramienta de uso intensivo.
- **La persistencia local es coherente con el usuario primario.** La aplicación
  puede trabajar sin cuenta ni servicio externo y conserva mecanismos de
  respaldo y restauración.

### Fricciones, vacíos y deuda de arquitectura de partida

| ID | Hallazgo | Efecto sobre el usuario | Severidad |
| --- | --- | --- | --- |
| D-01 | **Atención** mezcla pendientes, salud, responsabilidades y preparación de comité. | El usuario no puede predecir si encontrará una alerta, un diagnóstico o una función de gobierno. | Alta |
| D-02 | Las responsabilidades aparecen en Atención, Equipo y la Ficha del proyecto. | Hay varias respuestas válidas a “¿dónde cambio quién es responsable?” y riesgo de editores divergentes. | Alta |
| D-03 | Los entregables se editan tanto desde Ficha como desde Insumos. | Se rompe la expectativa de dueño único y aumenta el riesgo de inconsistencias. | Alta |
| D-04 | El Cronograma dentro de un proyecto abre o permite por defecto “Todos los proyectos”. | La ruta, el título y el contenido expresan escalas distintas; el contexto seleccionado pierde credibilidad. | Alta |
| D-05 | **Ficha** reúne datos, propuesta, entregables, equipo, roles y fases. | La pantalla mezcla configuración, planificación y ejecución; crece la carga de exploración y edición. | Alta |
| D-06 | **Insumos** también contiene entregables; **Carga** incluye capacidad y reprogramación; **Etapas** compite con las fases del proyecto. | Los nombres no cubren su contenido o usan términos próximos para objetos distintos. | Media |
| D-07 | Bitácora contiene registro histórico y seguimiento abierto sin hogares navegables separados. | Dos intenciones —reconstruir y actuar— compiten en una sola superficie. | Media |
| D-08 | Pendientes/Salud/Responsabilidades/Comité dependen de estado local, no de rutas. | Atrás, adelante, recargar y compartir un contexto no son fiables. | Alta |
| D-09 | La capacidad parte de una disponibilidad semanal uniforme. | Vacaciones, tiempo parcial u otras restricciones pueden producir recomendaciones formalmente correctas pero operativamente falsas. | Alta |
| D-10 | **Puerto** tiene valor de marca, pero no comunica por sí solo “cartera”; la descripción de paquete reduce la app a seguimiento cuantitativo. | Un usuario nuevo debe aprender una metáfora antes de reconocer el objeto principal y recibe una promesa menor que el producto real. | Media |

### Coherencia entre lo declarado y lo real

La aplicación es más amplia que su descripción técnica y más operativa que la
expresión “vista de mando”. El contenido de la versión 1.0.0 —centro operativo
de cartera— es el mejor punto de partida. La actualización propuesta no cambia
el producto de dirección: hace explícito que su resultado es decidir y actuar a
tiempo, y que investigación **y consultoría** forman parte de su alcance.

La promesa de marca “Todo el paralelismo del equipo, legible en una pantalla”
sigue siendo válida como promesa de experiencia, pero no sustituye el objetivo
de producto: la legibilidad es condición para la decisión, no el fin último.

### Riesgos y limitaciones actuales

- **Adopción semántica.** Los hogares únicos ya existen, pero el cambio de
  Puerto/Ficha/Carga a Cartera/Datos y alcance/Capacidad puede reducir velocidad
  temporalmente; los aliases deben mantenerse durante la adopción.
- **Regresión de escala.** Cartera y proyecto ya están separados en navegación;
  futuras vistas no deben reintroducir selectores transversales dentro de una
  ruta de proyecto ni editores contextuales en una vista de cartera.
- **Calidad del dato de disponibilidad.** El cálculo ya consume horas por
  persona y semana, pero una excepción omitida conserva el fallback explícito
  de 40 horas. La precisión depende de mantener esas excepciones al día.
- **Validación empírica pendiente.** Las rutas son recuperables y el contrato
  está probado, pero la encontrabilidad del vocabulario nuevo todavía requiere
  tree testing con usuarios representativos.
- **Dependencia de una instancia local.** Es adecuada para el usuario primario,
  pero limita consulta simultánea y coordinación distribuida si la audiencia
  cambia. No es un defecto que deba corregirse sin evidencia.
- **Importaciones anteriores sin preimagen.** Las nuevas importaciones son
  idempotentes y permiten revertir la última operación; historiales creados
  antes de 1.2 conservan trazabilidad, pero no pueden adquirir retroactivamente
  una preimagen reversible.
- **Gobernanza dividida durante la transición.** El núcleo y el código ya usan
  la IA nueva; la identidad 1.2 congelada conserva el contrato anterior hasta
  que una persona apruebe y refreece la propuesta 1.3.

## 5. Objetivos a trazar

### Corto plazo — 0 a 3 meses

| Prioridad | Objetivo | Qué se busca | Por qué importa | Criterio de éxito |
| --- | --- | --- | --- | --- |
| P0 · O-01 | Unificar el contrato de producto | Adoptar el objetivo, la misión, la audiencia y el vocabulario de este documento en las fuentes públicas y técnicas. | Evita que diseño, desarrollo y comunicación optimicen para productos distintos. | `package.json`, documentación de versión, brief de identidad y ayuda usan una formulación compatible; no queda una descripción que reduzca ArtTracker solo a seguimiento. |
| P0 · O-02 | Establecer propiedad funcional única | Asignar un hogar canónico a responsabilidades, entregables, alertas, salud, comité, capacidad y registro. | La confianza depende de saber dónde consultar y dónde editar. | El 100% de las entidades operativas tiene un único editor canónico documentado; cualquier otra aparición es resumen o enlace y no existe una tarea con dos rutas de edición equivalentes. |
| P0 · O-03 | Separar escala de cartera y proyecto | Crear un Cronograma maestro de cartera y mantener el Cronograma del proyecto limitado al proyecto activo; dividir la Ficha por intención. | Evita acciones sobre un alcance distinto del que comunica la ruta. | La ruta de proyecto abre siempre el proyecto seleccionado; “Todos los proyectos” vive en Cartera; título, filtros y contenido coinciden en todas las pruebas de navegación. |
| P0 · O-04 | Hacer navegables los contextos estables | Convertir Atención y Bitácora en destinos con rutas explícitas, historial y restauración. | Un escritorio complejo necesita continuidad entre sesiones y saltos contextuales fiables. | Cada subtab estable tiene URL; atrás/adelante, recarga, búsqueda global y reapertura restauran el mismo contexto y proyecto. |
| P1 · O-05 | Reducir ambigüedad nominal sin romper reconocimiento | Adoptar nombres literales y conservar temporalmente alias conocidos. | Mejora la encontrabilidad sin imponer reaprendizaje innecesario. | En una prueba de árbol con el usuario primario y perfiles representativos, al menos 80% de las tareas críticas se ubica en el primer destino elegido; Puerto, Ficha y Macros/micros conservan alias durante la transición. |

### Medio y largo plazo — 3 a 36 meses

| Prioridad | Objetivo | Qué se busca | Por qué importa | Criterio de éxito |
| --- | --- | --- | --- | --- |
| P0 · O-06 | Planificar con capacidad real | Modelar disponibilidad por persona, ausencias y dedicaciones; separar diagnóstico de escenarios y ajustes. | Sin una base real, la carga puede orientar decisiones incorrectas. | Cada semana muestra capacidad efectiva, demanda y diferencia por persona; una ausencia modifica el cálculo; toda propuesta explica impacto en fechas, carga y responsable antes de aplicarse. |
| P1 · O-07 | Pasar de detección a resolución anticipada | Consolidar alertas y conflictos con causa, responsable, fecha y acción posible. | Ver un riesgo sin poder resolverlo añade vigilancia, no control. | Todo conflicto relevante puede asignarse, resolverse, diferirse o enlazarse a su contexto; disminuyen los conflictos vencidos sin acción y no se duplican entre Calendario, Cartera y Control. |
| P1 · O-08 | Cerrar el ciclo oportunidad → aprendizaje | Mantener continuidad entre oportunidad, proyecto, ejecución, cierre y lecciones reutilizables. | La cartera aprende solo si el cierre conserva decisiones y resultados, no si termina en un estado “cerrado”. | Un proyecto puede originarse sin doble captura desde una oportunidad y cerrarse con resultado, entregables, desviaciones y aprendizajes; la información queda consultable sin editar el histórico. |
| P1 · O-09 | Reducir doble mantenimiento con integraciones controladas | Evolucionar la importación hacia operaciones repetibles, previsualizadas e idempotentes. | La automatización solo crea valor si no introduce una segunda verdad opaca. | Reimportar la misma fuente no duplica registros; cada cambio muestra origen, fecha y resultado; el usuario puede revisar y revertir antes de consolidar. |
| P2 · O-10 | Medir utilidad operativa, no volumen de funciones | Evaluar ArtTracker con tareas y resultados observables. | Sin evidencia, la IA puede crecer por preferencias internas. | Se revisan trimestralmente: lectura de cartera en menos de 10 s, registro de bitácora en menos de 30 s, tasa de primera elección de destino y conflictos vencidos sin acción; cada cambio estructural cita al menos una métrica objetivo. |

### Estado de ejecución de los objetivos

| Objetivo | Estado al 19 de julio de 2026 | Próxima evidencia necesaria |
| --- | --- | --- |
| O-01 | Implementado en fuentes editables; identidad 1.3 propuesta | Aprobación humana y refreeze de identidad |
| O-02–O-04 | Implementados | Vigilar regresiones de ownership y rutas |
| O-05 | Contrato, aliases y QA técnico implementados | Tree testing con al menos cinco participantes representativos |
| O-06 | Implementado de extremo a extremo | Mantener excepciones semanales reales y observar decisiones de capacidad |
| O-07 | Parcial: cada señal conserva referencia causal y abre su hogar exacto | Diseñar operaciones canónicas de asignar, diferir y resolver por tipo de fuente |
| O-08 | Implementado: cierre formal versionado, actas inmutables y reapertura explícita | Validar el expediente mínimo con uso real |
| O-09 | Implementado para nuevas importaciones: preview, fingerprint, idempotencia y reversión de la última operación | Validar comprensión del resumen y la reversión |
| O-10 | Parcial: protocolo y tiempo local abrir→guardar en Bitácora | Ejecutar sesiones humanas y revisión trimestral; no inferir comprensión desde navegación |

## 6. Nuevas pestañas y subtabs candidatas

No se recomienda crear nuevos módulos de primer nivel en esta etapa. Las
capacidades necesarias caben en los módulos existentes si se aclaran escala y
propiedad. “Necesaria ahora” significa que la arquitectura requiere un hogar
estable para una función ya existente; “evolutiva” implica ampliar el modelo o
el flujo y debe implementarse solo con validación propia.

### Implementadas ahora — capacidades existentes ordenadas

| Nombre | Propósito | Ubicación | Problema que resuelve | Prioridad | Impacto / esfuerzo |
| --- | --- | --- | --- | --- | --- |
| **Alertas** | Reunir asuntos que requieren decisión o acción, priorizados y enlazados a su contexto. | Cartera | Extrae “Pendientes” de Atención y evita mezclar cola de acción con diagnóstico o gobierno. | Ahora · P0 | Alto / Bajo–medio |
| **Salud de cartera** | Comparar estado, desviaciones y señales de riesgo entre proyectos. | Cartera → Desempeño | Da un hogar explícito al diagnóstico hoy oculto dentro de Atención. | Ahora · P0 | Alto / Bajo–medio |
| **Comité de cartera** | Preparar agenda, acuerdos y seguimiento transversal de comité. | Cartera | Separa una rutina de gobierno de la cola general de atención. | Ahora · P1 | Medio–alto / Bajo–medio |
| **Cronograma maestro** | Ver secuencia, dependencias, hitos y línea base de todos los proyectos. | Cartera | Elimina el alcance “Todos” del Cronograma de un proyecto sin perder la proyección transversal. | Ahora · P0 | Alto / Medio |
| **Equipo y roles** | Asignar y revisar el equipo del proyecto activo y sus funciones. | Proyectos → proyecto activo | Saca de Ficha una tarea con intención propia y conserva la edición contextual. | Ahora · P0 | Alto / Medio |
| **Cobertura de roles** | Auditar responsables y vacíos de cobertura en toda la cartera. | Equipo | Fusiona las matrices transversales duplicadas de Atención y Equipo; enlaza a la edición del proyecto. | Ahora · P0 | Alto / Medio |
| **Seguimiento** | Gestionar asuntos abiertos derivados de entradas, decisiones, riesgos o compromisos. | Bitácora | Distingue actuar sobre pendientes de consultar el registro histórico. | Ahora · P0 | Alto / Bajo–medio |
| **Conflictos** | Concentrar cruces de compromisos por persona y horario y abrir el compromiso implicado. | Calendario | Convierte señales dispersas en una cola derivada sin persistir estados obsoletos. | Ahora · P1 | Medio–alto / Medio |
| **Ajustes propuestos** | Revisar reasignaciones o reprogramaciones seguras antes de aplicarlas. | Capacidad | Separa el diagnóstico de la decisión y reutiliza el motor existente. | Ahora · P1 | Medio–alto / Medio |
| **Disponibilidad** | Registrar horas disponibles, motivo y nota por persona y semana. | Equipo | Sustituye la semana uniforme por la base real del cálculo de capacidad. | Implementada · P0 | Alto / Alto |
| **Cierre y aprendizaje** | Formalizar resultado, desviaciones y aprendizajes; conservar cada revisión y reabrir explícitamente. | Proyectos → proyecto activo | Completa el ciclo de vida y evita que “Finalizado” sea un estado sin memoria o que un cierre nuevo reescriba el anterior. | Implementada · P1 | Alto / Medio–alto |

### Evolutivas — capacidades que todavía requieren ampliar el modelo

| Nombre | Propósito | Ubicación | Problema que resuelve | Prioridad | Impacto / esfuerzo |
| --- | --- | --- | --- | --- | --- |
| **Acciones de resolución de alertas** | Asignar, diferir y resolver desde cada entidad canónica, además del enlace causal ya implementado. | Cartera → Alertas y hogares de origen | Completa O-07 sin crear un estado paralelo de alerta. | Evolutiva prioritaria | Alto / Alto |
| **Resultados de investigación UX** | Versionar hallazgos reales de tree testing y tiempos observados con usuarios representativos. | Documentación de producto | Valida vocabulario y primera elección sin inferir comprensión desde telemetría. | Evolutiva externa | Alto / Medio |

### Arquitectura de referencia

Los rótulos entre paréntesis son grupos visuales, no destinos obligatorios. Los
modos de vista permanecen dentro del contenido.

```text
Cartera                              [RENOMBRAR gradualmente: Puerto → Cartera]
├── Resumen
├── Alertas                          [DIVIDIR desde Atención]
├── (Flujo)
│   ├── Oportunidades
│   └── Proyectos por etapa          [RENOMBRAR: Etapas]
├── Cronograma maestro               [SEPARAR del alcance Proyecto]
├── (Desempeño)
│   ├── Salud de cartera             [MOVER desde Atención]
│   └── Indicadores y cobertura      [RENOMBRAR: Indicadores]
└── Comité de cartera                [MOVER desde Atención]

Proyectos
└── Proyecto activo
    ├── Datos y alcance              [RENOMBRAR y DIVIDIR: Ficha]
    ├── Equipo y roles               [MOVER desde Ficha]
    ├── Plan de trabajo              [RENOMBRAR: Macros y micros]
    ├── Cronograma                   [LIMITAR al proyecto activo]
    ├── Insumos y entregables        [RENOMBRAR: Insumos; editor canónico]
    ├── Control y riesgos            [RENOMBRAR: Control]
    └── Cierre y aprendizaje         [IMPLEMENTADA]

Calendario
├── Mes / Semana / Agenda            [MODOS; no subtabs]
└── Conflictos                       [IMPLEMENTADA]

Equipo
├── Personas y tareas
├── Cobertura de roles               [FUSIONAR responsabilidades transversales]
├── Disponibilidad                   [IMPLEMENTADA]
└── Directorio y grupos              [RENOMBRAR: Gestión del equipo]

Capacidad                            [RENOMBRAR: Carga; mantener primer nivel]
├── Diagnóstico
└── Ajustes propuestos               [IMPLEMENTADA]

Bitácora
├── Registro
└── Seguimiento                      [SEPARAR la función existente]
```

La Ficha puede conservar resúmenes de equipo y entregables, pero sus acciones
de edición deben llevar a **Equipo y roles** e **Insumos y entregables**. Del
mismo modo, Cartera y Equipo pueden mostrar cobertura, pero solo el proyecto
activo edita sus asignaciones.

### Mapa de propiedad funcional

| Objeto o decisión | Hogar canónico | Proyecciones permitidas |
| --- | --- | --- |
| Datos, cliente, alcance y propuesta del proyecto | Proyectos → Datos y alcance | Resumen de Cartera, búsqueda y exportaciones |
| Asignación de personas y roles a un proyecto | Proyectos → Equipo y roles | Equipo → Cobertura de roles; Alertas |
| Personas, grupos y catálogo de funciones | Equipo → Directorio y grupos | Selectores de asignación y filtros |
| Macros, micros y fases | Proyectos → Plan de trabajo | Cronogramas, Calendario, Personas y tareas |
| Fechas, dependencias y línea base del proyecto | Proyectos → Cronograma | Cartera → Cronograma maestro |
| Compromisos, reuniones y recurrencias | Calendario | Resumen, Alertas, Comité y proyecto relacionado |
| Insumos y entregables | Proyectos → Insumos y entregables | Datos y alcance como resumen; Cronograma como hitos |
| Riesgos, compuertas y recuperación | Proyectos → Control y riesgos | Salud de cartera, Alertas y Comité |
| Entradas históricas y decisiones | Bitácora → Registro | Proyecto y Comité mediante vistas prefiltradas |
| Asuntos abiertos derivados del registro | Bitácora → Seguimiento | Alertas y proyecto relacionado |
| Disponibilidad de una persona | Equipo → Disponibilidad | Capacidad y alertas de sobrecarga |
| Diagnóstico y escenarios de capacidad | Capacidad | Resumen de Cartera y Equipo, sin editor paralelo |
| Cierre formal y aprendizaje | Proyectos → Cierre y aprendizaje | Datos y alcance muestra el estado; el acta histórica no se edita desde otra ruta |

Una proyección puede permitir una acción contextual —por ejemplo, “Abrir
entregable” o “Reasignar rol”—, pero debe dirigir al hogar canónico o invocar la
misma operación de dominio; no debe implementar un segundo formulario con
reglas propias.

## 7. Guardas de evolución: riesgos y qué no tocar

- **No duplicar datos durante la migración.** Reordenar rutas o pantallas no
  autoriza crear nuevos registros paralelos. Debe cambiar el acceso, no la
  fuente canónica.
- **No romper enlaces existentes.** Mantener redirecciones o alias para
  `/puerto/*`, `/proyectos/:id/*` y `/equipo/*`; preservar proyecto activo y
  última sección visitada cuando el destino siga existiendo.
- **No eliminar de inmediato vocabulario aprendido.** “Puerto”, “Ficha” y
  “Macros y micros” pueden mantenerse como alias, subtítulo o término de
  búsqueda durante al menos un ciclo de adopción.
- **No convertir modos en navegación.** Mes/Semana/Agenda y 4/8/12 semanas
  deben seguir siendo controles locales porque modifican la proyección, no la
  tarea principal.
- **No fusionar Calendario con Cronograma.** Calendario responde “qué
  compromiso ocurre y cuándo”; Cronograma responde “en qué secuencia se
  ejecuta el plan y de qué depende”.
- **No fusionar Plan de trabajo con Cronograma.** Macros y micros describen qué
  se hará; el Gantt proyecta cuándo y con qué dependencias.
- **No esconder Capacidad bajo Equipo sin evidencia.** Es una decisión
  transversal de cartera y merece seguir en primer nivel, adyacente a Equipo.
- **No degradar patrones de escritorio consolidados.** Conservar sidebar
  persistente y colapsable, semántica de árbol, navegación por teclado, búsqueda
  global, rail de proyectos y saltos contextuales.
- **No abrir colaboración multiusuario por inercia.** Requiere demostrar un
  cambio de audiencia, reabrir el contrato local-first y diseñar autoridad,
  concurrencia, privacidad y resolución de conflictos.

### Contrato reabierto el 15 de diciembre de 2026: ArtTracker para el equipo

El cambio de audiencia ya ocurrió: el dueño decidió llevar ArtTracker a su
equipo (`docs/producto/equipo-plan-v1.md`, `docs/producto/decisiones.md`).
Las cuatro preguntas de arriba quedan respondidas así:

- **Autoridad.** El servidor es la única fuente de los datos, también para la
  app de escritorio (decidido el 14 dic). La Mac guarda una copia de lectura
  para consultar sin internet y respaldos descargables. Dos roles:
  coordinación y equipo; quien da la aprobación final se elige por proyecto.
- **Identidad.** Cada persona del equipo tiene un correo, y cada sesión (enlace
  personal o «Entrar con Google», comprobado dentro del Worker, decidido el
  15 dic) se une a su persona por ese correo. El autor de cada cambio sale de
  la sesión, nunca del ajuste compartido «Mi perfil».
- **Concurrencia.** Los cambios viajan como operaciones pequeñas que el
  servidor aplica sobre la versión vigente y reintenta si otro guardó antes.
  El guardado del archivo completo queda solo para la app del dueño mientras
  dure la transición (tanda 0).
- **Privacidad.** El filtro de lo que ve el equipo se aplica en el servidor: el
  equipo no ve la gestión del equipo, la proyección de carga, el cierre de
  servicios, presupuesto, riesgos, oportunidades ni notas privadas.
- **Trazabilidad.** Un solo registro de actividad escrito por el servidor
  (quién, qué, sobre qué, cuándo y por qué canal). De ahí salen el historial
  de cada entregable, la bandeja y más tarde el chat.
- **Generalidad.** La app es general y configurable: nombres de personas,
  clientes y herramientas van en los datos o en los ajustes, nunca en el
  código ni en los textos de la app.

El principio 7 («Preserva el modelo local-first») se lee desde ahora así: la
app sigue funcionando sin integraciones y sin internet para consultar, pero la
colaboración del equipo pasa por el servidor.

## 8. Tabla de trazabilidad

| Objetivo trazado | Pestañas o cambios que lo soportan |
| --- | --- |
| O-01 · Unificar el contrato de producto | Renombrado gradual Puerto → Cartera; objetivo/misión/visión canónicos; alineación de `package.json`, identidad, versiones y ayuda. |
| O-02 · Propiedad funcional única | Proyectos → Equipo y roles; Proyectos → Insumos y entregables; Equipo → Cobertura de roles; Bitácora → Registro/Seguimiento; resúmenes no editables con enlace al dueño. |
| O-03 · Separar cartera y proyecto | Cartera → Cronograma maestro; Proyecto → Cronograma limitado; Ficha dividida en Datos y alcance, Equipo y roles y Plan de trabajo. |
| O-04 · Contextos estables y recuperables | Rutas propias para Alertas, Salud de cartera, Comité de cartera, Cobertura de roles, Registro y Seguimiento; persistencia del proyecto activo. |
| O-05 · Reducir ambigüedad nominal | Cartera, Alertas, Proyectos por etapa, Datos y alcance, Plan de trabajo, Insumos y entregables, Control y riesgos, Capacidad y Directorio y grupos. |
| O-06 · Capacidad real | Equipo → Disponibilidad; Capacidad → Diagnóstico; Capacidad → Ajustes propuestos. |
| O-07 · Resolución anticipada | Cartera → Alertas conserva referencia causal y abre el control, riesgo, plan, entregable, seguimiento, calendario o ajuste exacto; las operaciones asignar/diferir/resolver siguen en evolución por fuente. |
| O-08 · Oportunidad a aprendizaje | Cartera → Oportunidades y Proyectos por etapa; Proyecto → Cierre y aprendizaje; Bitácora → Registro. |
| O-09 · Integraciones controladas | Importación con previsualización, fingerprint estable, reimportación idempotente, trazabilidad y reversión de la última operación con preimagen; sin crear un módulo nuevo por integración. |
| O-10 · Medir utilidad operativa | Bitácora mide localmente abrir→guardar sin contenido ni IDs de dominio; el protocolo de tree testing conserva las métricas humanas que no pueden inferirse automáticamente. |

---

### Regla de actualización

Todo cambio estructural debe registrar: objetivo soportado, escala afectada,
hogar canónico, ruta anterior y nueva, estrategia de migración, criterio de
éxito y evidencia posterior. Si no puede vincularse con un objetivo de esta
tabla, debe justificarse como corrección obligatoria o esperar una revisión de
este núcleo.
