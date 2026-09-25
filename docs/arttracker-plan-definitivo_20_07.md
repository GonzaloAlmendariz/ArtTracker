# ArtTracker — Plan maestro definitivo

Navegación, coordinación de proyectos y diseño para la app de gestión de estudios de Pulso.

| Campo | Valor |
| --- | --- |
| Fecha | 20 de julio de 2026 |
| Estado | Versión definitiva. Consolida arquitectura, vocabulario real, sincronización, coordinación y diseño |
| Basado en | Auditoría conceptual del árbol actual + el sistema real que el equipo usa en Sheets |
| Estructura | 5 tabs, 23 destinos |
| Regla base | Una ruta propia se justifica por una decisión, un objeto o una escala estable, distinguible y frecuente |
| Regla de visibilidad | Las vistas operativas muestran solo proyectos activos; los finalizados se archivan, no se borran |

---

## Índice

1. Los 10 principios de arquitectura de navegación
2. Los principios de coordinación de proyectos (y dónde viven)
3. Vocabulario oficial y árbol completo
4. Detalle por destino
5. El modelo de sincronización
6. La regla de visibilidad (activos vs finalizados)
7. Principios de UI/UX para escritorio
8. Orden de implementación

---

# Parte 1 — Principios de arquitectura de navegación

La vara contra la que se justifica o rechaza cada destino. Los cinco primeros vienen
de la auditoría; los cinco últimos traducen la coordinación de proyectos a reglas de
navegación.

**P-01. Escala explícita y única por ruta.** Cada ruta declara y respeta una sola
escala: cartera, proyecto, persona, compromiso o sesión. Si una herramienta opera en
dos escalas (el Gantt), la escala es un control dentro de un solo hogar, no dos rutas
que se contaminan.

**P-02. Dueño único.** Cada entidad se edita en un solo lugar. Las demás vistas la
proyectan y actúan sobre ella con un clic, pero no guardan copia. El usuario siempre
sabe "dónde se cambia esto".

**P-03. Una regla de organización por tab.** Todos los subdestinos de un tab se
agrupan por el mismo criterio: todos objetos, o todos fases de un ciclo, o todos
proyecciones de un fenómeno. Nunca mezcla. Un tab no es "lo que no cupo".

**P-04. Navegación separada de controles de vista.** Cambiar qué tarea hago es
navegación (ruta). Cambiar cómo veo la misma tarea es un control (botón, segmento).
Mes/Semana/Día/Agenda, 4/8/12 semanas y los niveles de zoom son controles, no subtabs.

**P-05. Lenguaje literal.** El nombre describe todo lo que hace el destino, no una
parte. Se evitan nombres abstractos que exigen aprender el modelo interno.

**P-06. Un solo lugar de verdad para coordinar.** Existe una portada donde el
coordinador ve, sin reconstruir de memoria, qué proyecto necesita decisión, quién está
saturado y qué vence. Se diseña alrededor de pocas decisiones verificables, no como
colección de extractos.

**P-07. La carga del equipo tiene un hogar visible.** Ver quién se satura esta semana
y en el horizonte es central. La cadena quién es → qué hace → qué función cubre →
cuánto aporta → cuánta demanda recibe se recorre sin saltar entre tabs.

**P-08. Gramática de acción abierta consistente.** Una regla simple distingue: Alerta
(señal calculada que exige abrir una causa), Conflicto (incompatibilidad de agenda),
Riesgo (incertidumbre persistida y mitigable), Seguimiento (compromiso nacido de un
registro), Punto de decisión (reservado para una sesión).

**P-09. Jerarquía por frecuencia y audiencia, no por existencia.** Que una función sea
necesaria no la vuelve subtab de igual peso que la operación diaria. Las vistas de baja
frecuencia viven en una capa secundaria sin perder encontrabilidad.

**P-10. Un patrón único para cambiar de contexto.** Cambiar de proyecto (o persona, o
periodo) usa un solo gesto en toda la app.

---

# Parte 2 — Principios de coordinación de proyectos

La capa que hace de ArtTracker una herramienta de coordinación, no solo un gestor de tareas.
Aplicada a tu realidad: área cuantitativa de 4 personas, estudios por encuestas con
campo, control de calidad y metodología. Cada principio se enlaza con el destino que lo
materializa.

### 2.1 Carga del equipo

Con un equipo chico, la carga mal distribuida es el mayor riesgo: un solo cuello de
botella frena todo.

- **Capacidad real, no nominal** (planificar sobre 60–70%). → *Disponibilidad* fija el
  denominador; *Proyección de carga* lo usa.
- **Carga por persona y semana, no por proyecto.** → *Proyección de carga* (mapa de
  calor persona × semana).
- **Recurso crítico** (la persona única que hace bien R, muestreo, el instrumento). →
  *Cobertura* revela la concentración.
- **Nivelación de picos** (el campo genera picos; adelantar en los valles). →
  *Proyección de carga* modo "Cómo aliviar".
- **Trabajo invisible** (QC, revisión, dudas de campo, retrabajos). → Existe como
  actividad en *Plan de trabajo*.

### 2.2 Entregables

- **Definición de "terminado" explícita** por entregable, y quién valida. → *Insumos y
  entregables*.
- **Entregables intermedios visibles** (instrumento validado, base limpia, plan de
  tabulados). → *Insumos y entregables* + *Plan de trabajo*.
- **Control de versiones y trazabilidad** (qué versión del instrumento, qué base para
  qué tabla). → *Control y riesgos* + *Bitácora*.
- **Control de alcance (scope creep).** → *Plan de trabajo* muestra el costo;
  *Decisiones* aprueba los cambios grandes.

### 2.3 Cronograma

- **Trabajar hacia atrás desde la entrega.** → *Cronograma*.
- **Ruta crítica** (instrumento → programación → piloto → campo → limpieza → tabulados →
  informe). → *Cronograma* con dependencias.
- **Dependencias y buffers** donde hay incertidumbre. → *Cronograma* + *Insumos*.
- **Hitos con fecha clara.** → *Cronograma* + *Calendario*.
- **El campo manda** (variable más incierta; monitoreo diario). → *Fase del estudio* +
  *Estado y alertas*.

### 2.4 Coordinación como sistema

- **Un solo lugar de verdad.** → *Panorama › Resumen*.
- **Gestión de riesgos anticipada.** → *Control y riesgos* (matriz probabilidad ×
  impacto).
- **Proteger al equipo del cliente** (filtrar cambios, urgencias, ruido). → *Estado y
  alertas* canaliza; *Decisiones* formaliza.
- **Métricas de salud** (avance vs plan, % QC flagueado, cuotas pendientes). →
  *Indicadores* + *Estado y alertas*.
- **Post-mortem al cerrar.** → *Cierre* (resultado, desviaciones, aprendizajes).

### 2.5 Los dos riesgos propios de tu equipo de 4

1. **Visibilidad total es tu ventaja.** → *Panorama* + *Proyección de carga*.
2. **La concentración de conocimiento es tu mayor riesgo** (si alguien falta en semana
   de cierre, ¿se cae el estudio?). → *Cobertura* lo hace visible antes.

---

# Parte 3 — Vocabulario oficial y árbol completo

## 3.1 Vocabulario oficial (del sistema real en Sheets)

No se inventan términos: se formaliza el vocabulario existente del equipo.

**Los dos ejes que nunca se confunden (P-01, P-05):**

- **ESTADO del proyecto** (situación general, 4 valores): Iniciado · Planificación ·
  Ejecución · Finalizado. *Finalizado* dispara la regla de visibilidad (Parte 6).
- **ETAPA del estudio** (dónde va el trabajo, 10 valores operativos): Inicio ·
  Planificación · Precampo · Campo · Supervisión · Preprocesamiento · Procesamiento ·
  Entregables · Revisión · Cierre. Se descartan las etapas comerciales; ArtTracker se centra
  en lo operativo.

**Funciones del equipo:** Coordina · Ejecuta · Campo · Cuali · Informa, más las técnicas
**Recopilador** (ej. Kobo Toolbox) y **Procesamiento** (ej. Prosecnur). "–" = sin
asignar.

**Campos de la ficha:** Estudio · Tipo (interno / externo) · Cliente · Coordina ·
Ejecuta · Recopilador · Procesamiento · Carpeta Drive · Cronograma (enlace) · Gestión
del proyecto · Estado · Etapa.

**Tabla del plan de trabajo:** Etapa · Actividad · Responsable · Fecha · Entregable ·
Estado (hecho / pendiente).

**Journal del proyecto:** Fecha · Observaciones. Es la bitácora a nivel de proyecto;
alimenta la Bitácora transversal.

## 3.2 El árbol completo

**Cinco tabs, 23 destinos.** Cada tab: una regla, una escala.

```text
Panorama — cómo va todo (escala: cartera · proyección de lectura)
├── Resumen              estado general y lo que requiere atención
├── Estado y alertas     diagnóstico por proyecto y cola de urgencias
└── Indicadores          cifras de negocio y ejecución

Proyectos — trabajar dentro de un proyecto (escala: proyecto · ciclo de vida)
│   [selector de proyecto idéntico en las 9 secciones]
├── Ficha del proyecto   identidad, estado y alcance
├── Fase del estudio     etapa de inicio a cierre (10 etapas operativas)
├── Roles del proyecto   funciones y personas asignadas
├── Plan de trabajo      estructura: qué existe y quién lo hace
├── Cronograma           fechas, dependencias y desviación
├── Insumos y entregables entradas esperadas y salidas comprometidas
├── Presupuesto          costos, horas y ejecución del gasto
├── Control y riesgos    puntos de control y matriz de riesgo
└── Cierre               acta de este proyecto

Equipo — las personas (escala: persona · ciclo de conocimiento)
├── Integrantes          personas, rol y grupo (configuración)
├── Carga actual         trabajo y carga de cada persona hoy
├── Cobertura            funciones por proyecto (mapa de calor)
├── Disponibilidad       horas por persona y semana
└── Proyección de carga  sobrecarga futura y cómo aliviarla

Calendario — qué pasa cada día (escala: compromiso)
├── Calendario           compromisos en el tiempo (Mes/Semana/Día/Agenda)
└── Cruces de agenda     solapamientos por persona

Gestión del área — rutinas transversales (escala: cartera · en el tiempo)
├── Bitácora             registro y pendientes
├── Decisiones           agenda y actas de sesión
├── Cierres del año      panorama anual de cierres
└── Cobertura de datos   madurez de la medición
```

---

# Parte 4 — Detalle por destino

Formato: **propósito · vista · gráficos · referencia · sincronización**.

## TAB 1 — Panorama

### 1.1 Resumen
- **Propósito:** orientarte al abrir; entender el conjunto y saltar a lo urgente.
- **Vista:** dashboard con fila de KPIs, dos o tres bloques visuales debajo.
- **Gráficos:** tarjetas de cifra grande con variación semanal (▲▼); barras
  horizontales de avance por proyecto (peor→mejor) con plan original en fantasma;
  embudo de proyectos por etapa. Incluye una cifra agregada de presupuesto ejecutado.
- **Referencia:** Linear (home), Vercel (dashboard).
- **Sincronización:** todo es lectura; cada cifra enlaza a su dueño. Realiza P-06. Solo
  proyectos activos (Parte 6).

### 1.2 Estado y alertas
- **Propósito:** responder "¿qué está fallando y qué atiendo primero?" sin separar
  diagnóstico de urgencia.
- **Vista:** interruptor "Por proyecto / Por urgencia".
- **Gráficos:** barras de estado con puntaje 0–100 + factores como chips (nunca el
  número solo); cola priorizada Atender ya / Esta semana / Anticipar; barra de semáforo.
- **Referencia:** Linear (Triage), Height.
- **Sincronización:** cada señal "Abre" su causa real, no una copia. Realiza P-08.

### 1.3 Indicadores
- **Propósito:** ver métricas de negocio y ejecución. Vista de reporte, no diaria.
- **Vista:** cuadrícula de tarjetas por familia (Comercial, Ejecución, Calidad,
  Financiero, Eficiencia).
- **Gráficos:** tarjetas con sparkline de tendencia; fuente del dato discreta.
- **Referencia:** Vercel Analytics.
- **Sincronización:** solo resultado; la madurez del dato vive en Cobertura de datos.

## TAB 2 — Proyectos

Ciclo: definir → clasificar → asignar → planificar → calendarizar → gestionar
compromisos → presupuestar → controlar → cerrar. Selector idéntico en las nueve (P-10).

### 2.1 Ficha del proyecto
- **Propósito:** ver o editar identidad, estado y alcance; resumen de gente, plan y
  entregas.
- **Campos reales:** Estudio, Tipo (interno/externo), Cliente, Coordina, Ejecuta,
  Recopilador, Procesamiento, Carpeta Drive, Cronograma (enlace externo), Gestión del
  proyecto, Estado, Etapa.
- **Vista:** ficha de dos columnas (datos editables / resúmenes clicables).
- **Gráficos:** barra de progreso, sello de estado de color, mini-resúmenes con conteos.
- **Referencia:** Linear (issue view).
- **Sincronización:** dueño de identidad y estado; se proyecta en todo Panorama y en los
  selectores. Estado = Finalizado lleva al acta y dispara la regla de visibilidad; no
  cierra de golpe. "Cronograma" aquí es un enlace externo, distinto de la subtab 2.5.

### 2.2 Fase del estudio
- **Propósito:** ver y mover la etapa a lo largo del flujo operativo real: Inicio →
  Planificación → Precampo → Campo → Supervisión → Preprocesamiento → Procesamiento →
  Entregables → Revisión → Cierre.
- **Vista:** kanban de etapas + línea de tiempo de permanencia por etapa.
- **Gráficos:** tablero arrastrable; barra de tiempo que detecta etapas estancadas
  (sobre todo Campo, la más incierta).
- **Referencia:** Linear (board).
- **Sincronización:** dueño de la etapa; se proyecta en Resumen y Cronograma. Se
  distingue del ESTADO del proyecto y de las fases del plan: tres ejes que no se mezclan.

### 2.3 Roles del proyecto
- **Propósito:** asignar las funciones reales: Coordina, Ejecuta, Campo, Cuali, Informa,
  más Recopilador y Procesamiento.
- **Vista:** matriz de funciones con personas asignadas ("–" = sin asignar).
- **Gráficos:** tarjetas de función con avatares; contador de cobertura; huecos en ámbar.
- **Referencia:** Notion (people property).
- **Sincronización:** dueño único de funciones; Cobertura (Tab 3) solo las lee. Edición
  en borrador con diff. Realiza el principio de recurso crítico (2.1).

### 2.4 Plan de trabajo
- **Propósito:** definir estructura (etapas, actividades, entregables) y responsables.
  Decide *qué existe y quién lo hace*.
- **Columnas reales:** Etapa · Actividad · Responsable · Fecha · Entregable · Estado.
- **Vista:** árbol jerárquico expandible + panel de detalle lateral.
- **Gráficos:** lista anidada con estados por color; contadores arriba.
- **Referencia:** Height, Linear (sub-issues).
- **Sincronización:** dueño de estructura, contenido, responsable y estado. Las fechas NO
  se arrastran aquí (link a Cronograma). Aquí vive el trabajo invisible (QC) como
  actividad (2.1).

### 2.5 Cronograma
- **Propósito:** poner y mover fechas, ver dependencias, comparar contra plan original,
  detectar atrasos. Solo este proyecto.
- **Vista:** Gantt bloqueado a la escala del proyecto.
- **Gráficos:** barras con esquinas suaves, dependencias como curvas finas, línea de
  "hoy", plan original en fantasma. Zoom y detalle como controles.
- **Referencia:** TeamGantt, Notion Timeline.
- **Sincronización:** dueño de fechas, dependencias y plan original. Botón "Ver todos los
  proyectos" salta a la escala cartera en vez de mezclar (P-01). Materializa ruta crítica
  y buffers (2.3).

### 2.6 Insumos y entregables
- **Propósito:** controlar qué falta recibir y qué falta entregar.
- **Vista:** dos carriles lado a lado (Recibimos / Entregamos).
- **Gráficos:** cadena Insumos→Ejecución→Entregables con contadores vivos; línea que
  conecta un insumo faltante con la entrega que bloquea.
- **Referencia:** dos columnas tipo Trello.
- **Sincronización:** dueño único; se proyecta en Plan, Cronograma, Calendario, Alertas.
  Realiza "definición de terminado" y entregables intermedios (2.2).

### 2.7 Presupuesto
- **Propósito:** ver y controlar el costo del estudio: presupuesto asignado, horas
  planificadas vs consumidas, gastos de campo, y ejecución del gasto.
- **Vista:** resumen arriba (asignado / ejecutado / disponible) + desglose por rubro.
- **Gráficos:** barra de ejecución presupuestal (ejecutado vs asignado, roja si se pasa);
  desglose por rubro (campo, procesamiento, personal); horas planificadas vs reales.
- **Referencia:** dashboards financieros simples (barras de ejecución).
- **Sincronización:** dueño del presupuesto de *este* proyecto (escala proyecto). Se
  proyecta agregado en Panorama › Resumen e Indicadores (Financiero). Las horas se cruzan
  con Disponibilidad y Carga para el costo real de personal.

### 2.8 Control y riesgos
- **Propósito:** revisar puntos de control (aprobaciones) y gestionar riesgos.
- **Vista:** puntos de control como lista de estados arriba; riesgos abajo.
- **Gráficos:** matriz de riesgo 5×5 (probabilidad × impacto), mapa de calor; lista de
  puntos de control con estado; registro de cambios (trazabilidad).
- **Referencia:** estándar PMI.
- **Sincronización:** dueño de control y riesgos de *este* proyecto (escala proyecto).
  Alimenta Estado y alertas, Decisiones. Realiza gestión de riesgos anticipada y
  trazabilidad de versiones (2.2, 2.4).

### 2.9 Cierre
- **Propósito:** completar el acta (resultado, desviaciones, aprendizajes) y reabrir si
  hace falta.
- **Vista:** formulario de acta de una columna + historial de versiones.
- **Gráficos:** formulario con mínimos obligatorios; historial lateral.
- **Referencia:** formulario limpio.
- **Sincronización:** dueño del acta de *este* proyecto (una escala). La lista anual vive
  en Gestión del área. Materializa el post-mortem (2.4).

## TAB 3 — Equipo

Cadena: quién es → qué hace → qué función cubre → cuánto aporta → cuánta demanda.

### 3.1 Integrantes
- **Propósito:** administrar el equipo (agregar, rol, grupo, baja). Configuración, baja
  frecuencia.
- **Vista:** directorio agrupado por grupo.
- **Gráficos:** lista con conteos (activos, dados de baja, sin grupo).
- **Referencia:** Notion (database).
- **Sincronización:** dueño de la persona; alimenta todos los selectores. Menor peso
  visual (P-09). Dar de baja conserva historial.

### 3.2 Carga actual
- **Propósito:** ver qué tiene cada persona a cargo hoy y su carga inmediata.
- **Vista:** personas en filas, tareas debajo, carga de la semana al lado.
- **Gráficos:** barra de carga semanal (asignado vs disponible), roja sobre 100%; chips
  de estado por tarea.
- **Referencia:** Float (people view).
- **Sincronización:** proyecta tareas del Plan; cambiar estado es acción rápida, no
  segundo editor (P-02).

### 3.3 Cobertura
- **Propósito:** auditar qué proyectos no tienen una función y dónde se concentra alguien.
- **Vista:** matriz persona × proyecto.
- **Gráficos:** mapa de calor; huecos (columnas vacías) y concentración (filas rojas)
  evidentes.
- **Referencia:** heatmap.
- **Sincronización:** solo lectura; clic lleva a Roles del proyecto. Realiza el riesgo de
  concentración de conocimiento (2.5).

### 3.4 Disponibilidad
- **Propósito:** registrar horas reales por persona y semana (vacaciones, licencias).
- **Vista:** tabla semana × persona.
- **Gráficos:** tabla editable de horas (0–40) con equivalente en días; excepciones con
  color y motivo.
- **Referencia:** Resource Guru.
- **Sincronización:** dueño del denominador de capacidad; lo consume Proyección de carga.
  Realiza "capacidad real, no nominal" (2.1).

### 3.5 Proyección de carga
- **Propósito:** anticipar sobrecargas futuras y decidir cómo aliviarlas.
- **Vista:** interruptor "Ver carga / Cómo aliviar".
- **Gráficos:** mapa de calor de esfuerzo persona × semana (Sin carga/Sostenido/Alto/
  Crítico) como pieza central; líneas carga vs capacidad; tarjetas de sugerencia con
  beneficio y riesgo. Horizonte 4/8/12 como control.
- **Referencia:** Float, Runn.
- **Sincronización:** absorbe el antiguo tab Capacidad. Aplicar una sugerencia viaja a
  Cronograma→Calendario→Bitácora. Corazón de la carga del equipo (2.1) y la nivelación de
  picos.

## TAB 4 — Calendario

### 4.1 Calendario
- **Propósito:** ver qué cae cada día y crear eventos.
- **Vista:** calendario con Mes/Semana/Día/Agenda como control segmentado + panel lateral
  de detalle.
- **Gráficos:** cuadrícula con eventos por color (tipo o proyecto); dos capas visuales
  (bloques de trabajo translúcidos + reuniones sólidas); superposición de disponibilidad
  del equipo; "Pulso del periodo".
- **Referencia:** Notion Calendar, Amie, Motion.
- **Sincronización:** proyecta actividades del Cronograma; cada evento derivado enlaza a
  su hogar. Detección de cruces en vivo al arrastrar. Realiza hitos (2.3).

### 4.2 Cruces de agenda
- **Propósito:** encontrar y resolver dónde una persona tiene dos cosas a la vez.
- **Vista:** lista de cruces por persona y fecha.
- **Gráficos:** conflictos lado a lado; contador de personas y fechas afectadas.
- **Referencia:** cola de excepciones.
- **Sincronización:** mismo cruce que aparece en Estado y alertas; abre el inspector del
  Calendario para reprogramar. Realiza P-08 (Conflicto).

## TAB 5 — Gestión del área

### 5.1 Bitácora
- **Propósito:** memoria operativa (avances, dificultades, decisiones, reuniones) y
  pendientes abiertos.
- **Vista:** interruptor "Diario / Pendientes".
- **Gráficos:** feed cronológico con tipo por color; mini-pulso de 14 días; lista de
  pendientes con responsable y próxima revisión.
- **Referencia:** Linear (activity feed).
- **Sincronización:** dueño de entradas y pendientes; se proyecta en Alertas.
  **Journal por proyecto:** cada proyecto tiene su bitácora (Fecha · Observaciones), como
  en el Sheets; esas entradas suben a la Bitácora transversal filtradas por proyecto. Es
  la misma memoria (un dato, un dueño).

### 5.2 Decisiones
- **Propósito:** preparar la agenda de la próxima sesión y registrar acuerdos.
- **Vista:** agenda arriba, historial de sesiones abajo.
- **Gráficos:** lista de agenda priorizada; ficha de sesión (asistentes, acuerdos,
  responsables); historial de actas.
- **Referencia:** agenda estructurada.
- **Sincronización:** la agenda se alimenta de señales graves de Estado y alertas;
  programar crea evento en Calendario. Realiza "proteger al equipo del cliente" (2.4).

### 5.3 Cierres del año
- **Propósito:** panorama anual de cierres (formalizados, por cerrar, reabiertos).
- **Vista:** lista anual con estado de cierre por proyecto.
- **Gráficos:** tabla resumen del año + cifras arriba.
- **Referencia:** tabla resumen.
- **Sincronización:** el libro anual (escala cartera); el acta individual vive en
  Proyectos › Cierre y se salta desde aquí (P-01).

### 5.4 Cobertura de datos
- **Propósito:** ver qué indicadores se pueden calcular hoy y cuáles no tienen datos
  suficientes.
- **Vista:** lista de métricas con nivel de disponibilidad.
- **Gráficos:** barra de completitud general; métricas Medible/Parcial/Falta con la
  fuente que falta.
- **Referencia:** barra de completitud.
- **Sincronización:** distinto de Indicadores (resultado); aquí, salud del dato.

---

# Parte 5 — El modelo de sincronización

La regla férrea que hace que la app se sienta como un sistema:

> **Un dato, un dueño, muchas proyecciones vivas.** Cada dato se edita en un solo lugar;
> los demás lo leen en vivo y actúan sobre él con un clic, sin copia.

## 5.1 Tabla maestra de dueños

| Dato | Dueño (se edita aquí) | Se proyecta en |
| --- | --- | --- |
| Identidad del proyecto | Proyectos › Ficha | Resumen, Calendario, Cierres del año |
| Etapa del estudio | Proyectos › Fase del estudio | Resumen, Cronograma |
| Estado del proyecto | Proyectos › Ficha | Todo Panorama, selectores |
| Funciones/roles | Proyectos › Roles | Cobertura, Estado y alertas |
| Estructura del plan | Proyectos › Plan de trabajo | Cronograma, Calendario, Carga actual |
| Responsable de actividad | Proyectos › Plan de trabajo | Cronograma, Carga actual |
| Estado de actividad | Proyectos › Plan de trabajo | Carga actual, Calendario |
| Fechas y dependencias | Proyectos › Cronograma | Plan, Calendario, Estado y alertas |
| Plan original | Proyectos › Cronograma | Estado y alertas, Resumen |
| Insumos y entregables | Proyectos › Insumos y entregables | Plan, Cronograma, Calendario, Alertas |
| Presupuesto | Proyectos › Presupuesto | Resumen, Indicadores (Financiero) |
| Puntos de control y riesgos | Proyectos › Control y riesgos | Estado y alertas, Decisiones |
| Acta de cierre | Proyectos › Cierre | Cierres del año, Panorama |
| Persona (rol, grupo) | Equipo › Integrantes | Todos los selectores |
| Disponibilidad semanal | Equipo › Disponibilidad | Proyección de carga, Carga actual |
| Eventos de calendario | Calendario | Decisiones, Alertas, Panorama |
| Entradas y pendientes | Gestión › Bitácora | Estado y alertas, proyecto |

## 5.2 Flujos vivos

**A — Un atraso se propaga.** Cronograma (fecha vencida) → Estado y alertas (señal) →
Resumen (cifra "en riesgo") → Estado del proyecto (puntaje baja) → Decisiones (si es
grave, entra a agenda).

**B — Se asigna una persona.** Roles (asigno a Campo) → Cobertura (hueco desaparece) →
Carga actual (nueva tarea, barra sube) → Proyección de carga (recalcula saturación) →
Alertas (si se satura).

**C — Se resuelve una sobrecarga.** Proyección de carga (aplico "mover 1 semana") →
Cronograma (barra se desplaza) → Calendario (evento cambia) → Bitácora (se registra).

**D — Disponibilidad condiciona todo.** Disponibilidad (registro vacaciones) →
Proyección de carga (capacidad baja, puede volverse rojo) → Carga actual (% sube).

## 5.3 Reglas que deben verse en la UI

- **Actualización en vivo** sin recargar.
- **Rastro de origen:** toda proyección dice de dónde viene y enlaza a su dueño.
- **Una acción, no una copia:** desde una alerta se "Abre" la causa.
- **Confirmación de propagación:** al aplicar un cambio con efectos, un aviso corto dice
  qué más se movió.

---

# Parte 6 — La regla de visibilidad (activos vs finalizados)

Regla transversal, tan importante como la de sincronización:

> **Las vistas operativas muestran por defecto solo proyectos activos. Los finalizados se
> archivan, no se borran: quedan bajo un filtro explícito y solo son protagonistas en las
> vistas de consulta histórica. Reabrir devuelve un proyecto al conjunto activo sin
> perder su historial.**

El motivo es de coordinación: un proyecto cerrado (Estado = Finalizado) no necesita
decisión ahora, así que no debe competir por atención con los activos ni distorsionar los
números (carga, alertas, puntajes, presupuesto).

## 6.1 Comportamiento por vista

| Vista | Trato de los finalizados | Por qué |
| --- | --- | --- |
| Panorama › Resumen | Ocultos | Un cerrado no requiere decisión |
| Panorama › Estado y alertas | Ocultos | No genera alertas ni baja puntajes |
| Panorama › Indicadores | Bajo filtro (apagado por defecto) | Solo para tendencias históricas |
| Proyectos › selector | Activos primero; finalizados en sección aparte colapsada | Nunca mezclados sin distinción |
| Proyectos › Fase del estudio | Ocultos del kanban | Salió del flujo |
| Proyectos › Presupuesto | Visible en solo lectura | El costo final es histórico |
| Proyectos › Ficha y Cierre | Visibles, solo lectura | Se puede revisar y reabrir |
| Equipo › Carga / Proyección / Cobertura | Ocultos | No consume horas ni deja huecos |
| Calendario y Cruces | Ocultos | Sus eventos ya no se proyectan |
| Gestión › Cierres del año | Protagonistas | Es el libro de los finalizados |
| Gestión › Bitácora | Visibles, protegidos | La memoria es transversal al tiempo |

## 6.2 Reglas de comportamiento

- **Archivar, no borrar.** Toda la información persiste; solo cambia la visibilidad por
  defecto.
- **Solo lectura al finalizar**, salvo Ficha y Cierre (revisar cierre y reabrir).
- **Reabrir es la puerta de vuelta**: devuelve el proyecto a las vistas activas y conserva
  el acta anterior sin sobrescribir.
- **Universo consistente**: la regla se aplica igual en todas las vistas —activo =
  protagonista, finalizado = archivado— sin excepciones que rompan la confianza en los
  números.

---

# Parte 7 — Principios de UI/UX para escritorio profesional

Alineados con la dirección minimal, pixel-precise y Apple-influenced. Referencia
transversal: Linear.

## 7.1 Jerarquía y densidad
- La jerarquía la hace el tamaño y el espacio, no el color ni el peso. Un solo color de
  acento; el resto neutro. El color se reserva para estado (verde/ámbar/rojo).
- Densidad calmada: mucha información, con aire. Espaciado generoso entre bloques, denso
  dentro de una tabla.
- Máximo dos pesos tipográficos (regular y medium); los títulos se distinguen por tamaño.
- Escala tipográfica corta y consistente (11 / 13 / 16 / 18 / 22).

## 7.2 Espacio y grilla
- Escala de espaciado en múltiplos de 4px (4, 8, 12, 16, 24, 32). Nada de valores sueltos.
- Alineación óptica, no solo matemática.
- Ley de proximidad (Gestalt): lo relacionado va junto; los grupos se separan con espacio,
  no con líneas por defecto.

## 7.3 Color y estado
- Un acento, el resto neutro. El acento marca lo interactivo primario y lo seleccionado.
- Semáforo con significado fijo: verde = bien/sostenido, ámbar = atención/alto, rojo =
  crítico/vencido. Nunca cambia entre pantallas.
- Texto sobre color usa el tono más oscuro de esa familia, nunca negro puro.
- Modo claro y oscuro desde el inicio; cada color funciona en los dos.

## 7.4 Bordes, esquinas y superficies
- Bordes de 1px (0.5px en retina), sutiles. Las superficies se separan por elevación leve
  y fondo, no por bordes gruesos.
- Radio de esquina pequeño y consistente (6–8px controles, 12px tarjetas).
- Nada de sombras dramáticas, gradientes ni glow. Superficies planas.

## 7.5 Movimiento
- Animaciones breves (150–200ms) y con propósito: dar continuidad, no decorar.
- Sin rebotes ni efectos llamativos.
- Respuesta inmediata al input; si algo tarda, un estado de carga discreto.

## 7.6 Patrones de escritorio (no de móvil)
- Aprovecha el ancho: paneles laterales persistentes, no modales que tapan todo. El modal
  es la excepción, para confirmaciones destructivas.
- Atajos de teclado para todo lo frecuente (cambiar vista, crear, buscar ⌘K, navegar).
- Menú contextual (clic derecho) en tablas y tarjetas.
- Estados de hover informativos: las acciones aparecen al pasar el cursor.
- Multi-selección con shift/cmd.
- Densidad ajustable (compacto vs cómodo) si el usuario quiere.

## 7.7 Claridad de contenido
- Sentence case en todo: "Guardar cambios", no "Guardar Cambios". Nunca mayúsculas
  sostenidas.
- Verbo primero en botones, 1–3 palabras: "Crear proyecto", no "OK".
- Errores que dicen qué pasó y qué hacer, en una frase, sin jerga cruda.
- Estados vacíos que invitan, no que se disculpan ("Registra tu primer proyecto").
- Placeholders con un ejemplo real de entrada válida.

## 7.8 Consistencia y confianza
- Un mismo elemento se ve y se comporta igual en toda la app.
- El rastro de origen genera confianza: el usuario siempre sabe de dónde viene un dato y
  dónde editarlo.
- Predecibilidad sobre sorpresa: los gestos se aprenden una vez y sirven en todas partes
  (P-10).

## 7.9 Accesibilidad como base
- Contraste AA mínimo (WCAG 2.1). No confiar solo en el color: un estado crítico lleva
  también ícono o etiqueta.
- Todo operable por teclado, con foco visible.
- Áreas de clic cómodas aunque la densidad sea alta.

## 7.10 La prueba de "se siente profesional"
1. **¿Podrías quitarle algo?** Si sí, quítalo. "Demasiado cargado" es la nota más común.
2. **¿El color dice algo?** Si es decorativo, va fuera. El color codifica estado.
3. **¿Sabes siempre dónde estás y dónde se edita lo que ves?** Si sí, la arquitectura y
   la sincronización funcionan.

---

# Parte 8 — Orden de implementación

1. Congelar las cinco escalas y la gramática de acción abierta (P-08) como definiciones
   escritas, junto al vocabulario oficial (ESTADO, ETAPA, funciones).
2. Fijar el sistema de diseño base: color de acento, semáforo, escala tipográfica, escala
   de espaciado (múltiplos de 4), radios, modo claro/oscuro.
3. Construir el modelo de sincronización (un dato, un dueño) como base técnica antes de
   las vistas que dependen de él.
4. Correcciones de escala de bajo riesgo: Fase del estudio y Control y riesgos dentro de
   Proyectos.
5. Fusionar Capacidad dentro de Equipo como Proyección de carga; confirmar que
   Disponibilidad conserva su hogar.
6. Unificar Estado y alertas en Panorama; separar Indicadores de Cobertura de datos.
7. Volver Mes/Semana/Día/Agenda a control y recuperar Cruces de agenda.
8. Añadir Presupuesto como subtab de Proyectos; conectar la lectura agregada en Panorama.
9. Construir Gestión del área y mover ahí el libro anual de cierres.
10. Aplicar la regla de visibilidad (activos vs finalizados) de forma uniforme.
11. Renombrar (Ficha, Cierre) solo después de fijar la estructura.
12. Probar árbol y tareas representativas con el equipo antes de tocar la navegación
    productiva.

---

## Resumen de una página

**5 tabs, 23 destinos.** Panorama (3) · Proyectos (9) · Equipo (5) · Calendario (2) ·
Gestión del área (4).

**Dos ejes que no se confunden:** ESTADO (Iniciado/Planificación/Ejecución/Finalizado) y
ETAPA (10 etapas operativas, de Inicio a Cierre).

**Dos reglas transversales:** un dato → un dueño → proyecciones vivas; y activos =
protagonistas, finalizados = archivados.

**El norte de diseño:** un color de acento, color solo para estado, tipografía como
jerarquía, todo dato clicable a su hogar. Si puedes quitarle algo, quítaselo.
