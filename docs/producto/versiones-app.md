# Versiones de ArtTracker

## Próxima versión · en desarrollo

Esta sección documenta cambios implementados y verificados localmente. No
representa todavía un paquete publicado.

### Novedades destacadas

- **Cartera más encontrable.** El módulo antes llamado Puerto pasa a Cartera y
  separa Resumen, Alertas, Flujo, Cronograma maestro, Desempeño y Comité en
  destinos recuperables; los nombres anteriores siguen funcionando como
  aliases durante la transición.
- **Proyecto dividido por intención.** Datos y alcance, Equipo y roles, Plan de
  trabajo, Cronograma, Insumos y entregables, y Control y riesgos tienen un
  hogar propio. Las asignaciones y los entregables conservan un único editor.
- **Escala temporal inequívoca.** Cronograma maestro y Cronograma de proyecto
  comparan solo proyectos activos; desde la ficha se puede alternar entre el
  proyecto seleccionado y “Todos los activos”. La escala panorámica conserva
  todos los números diarios y reduce el peso visual de mes y semana. Las
  etiquetas de actividad se mantienen dentro hasta dos líneas y pasan al
  exterior cuando el texto real todavía no cabe, sin recortes ambiguos.
- **Conflictos y capacidad accionables.** Calendario incorpora una cola derivada
  de cruces por persona y horario; Capacidad separa Diagnóstico de Ajustes
  propuestos y muestra todas las alternativas seguras calculadas sobre el plan.
- **Equipo y memoria mejor organizados.** Equipo distingue Personas y tareas,
  Cobertura de roles y Directorio y grupos; Bitácora separa Registro de
  Seguimiento sin duplicar datos.
- **Continuidad de navegación.** Las rutas antiguas preservan filtros, el
  sidebar recuerda proyecto y sección, y la búsqueda reconoce tanto los
  nombres nuevos como el vocabulario aprendido.
- **Capacidad basada en disponibilidad real.** Equipo permite declarar horas,
  motivo y nota por persona y semana; Diagnóstico, Ajustes y Alertas consumen
  esa capacidad efectiva con un fallback explícito de 40 horas.
- **Cierre con memoria, no solo estado.** Finalizar abre un acta con resultado,
  desviaciones y aprendizajes; cada formalización agrega una revisión
  inmutable y la reapertura exige confirmación. Los proyectos finalizados
  quedan en lectura y salen de toda operación hasta reabrirse explícitamente.
- **Edición atómica y expedientes válidos.** Oportunidades e identidad de
  proyecto usan borradores con Guardar/Descartar; nombres, códigos, fechas y
  montos se validan antes de persistir, incluido el código único de proyecto.
- **CRUD completo y gobernado.** Bitácora permite crear, editar y eliminar
  entradas manuales sin alterar registros causales; Insumos y entregables
  incorpora edición, borrado confirmado y retorno de foco determinista.
- **Personas con memoria histórica.** Retirar a una persona la excluye de
  asignadores y capacidad sin borrar su identidad ni autorías, y permite
  reactivarla de forma explícita.
- **Responsabilidad compartida fiel.** Los compromisos conservan todas las
  personas responsables y sólo proyectan un dueño singular cuando la propiedad
  es realmente única o se designa un conductor.
- **Kit visual conectado al producto.** Calendario, proyectos, Gantt e
  importación reutilizan primitivas productivas; se retiraron clones, API y CSS
  sin consumidores.
- **Importaciones controladas.** Repetir la misma importación ya no duplica
  historia y la última operación nueva puede revertirse al cronograma anterior.
  La revisión de Excel identifica cada campo editable por tipo y fila de origen,
  y anuncia nombres, fases o intervalos inválidos antes de confirmar.
- **Medición local mínima.** Bitácora registra de forma agregada el tiempo entre
  abrir y guardar una entrada, sin almacenar texto ni IDs de dominio; las
  pruebas humanas de encontrabilidad siguen documentadas por separado.

## 1.0.0 · 18 de julio de 2026

Primer corte distribuible de ArtTracker como centro operativo para la cartera de
proyectos de investigación y consultoría.

### Novedades destacadas

- **Cartera y proyectos en un solo sistema.** Puerto ofrece una lectura
  ejecutiva de avances, etapas, alertas y carga; cada proyecto conserva su
  ficha, responsables, control, cronograma, macros, micros, insumos y
  entregables sobre el mismo modelo de información.
- **Cronograma maestro profesional.** La vista abre con todos los proyectos
  activos, permite alternar entre proyectos, fases y macros/micros, definir la
  ventana visible, revisar líneas base, dependencias y fechas críticas, y
  recorrer horizontes amplios con scroll propio. Al seleccionar una actividad
  primero se muestra su detalle; la edición queda como acción explícita.
- **Importación y salida ejecutiva.** Es posible revisar un cronograma Excel
  antes de incorporarlo, integrar o reemplazar el plan de un proyecto con una
  decisión trazable y exportar la ventana visible para compartirla.
- **Calendario operativo y comités trazables.** Las vistas de mes, semana y
  agenda reúnen compromisos, recurrencias, cruces por responsable,
  reprogramaciones, logística y continuidad de comités. Seleccionar un evento
  abre su contexto antes de editarlo.
- **Responsabilidad y seguimiento accionables.** Equipo, matriz de funciones,
  bitácora, compuertas, riesgos y planes de recuperación conectan responsables,
  decisiones y fechas sin duplicar información entre módulos.
- **Carga y capacidad con decisiones seguras.** ArtTracker anticipa picos de trabajo,
  propone reasignaciones que respetan los plazos y deja registro de cada ajuste
  aplicado a la planificación.
- **Experiencia de escritorio refinada.** La interfaz usa navegación estable,
  jerarquías consistentes, controles claros y una escala de lectura validada
  para MacBook Air de 15 pulgadas, tanto en la ventana normal como en pantalla
  completa.

### Confiabilidad

- Persistencia local atómica, respaldos rotativos y restauración reversible.
- Exportaciones inertes y límites explícitos para archivos importados.
- Aplicación de escritorio preparada para trabajar localmente sin depender de
  una cuenta o servicio externo.

### Distribución para macOS

El paquete de esta versión se entrega como ZIP para Apple Silicon. Es una
compilación local sin firma ni notarización de Apple; macOS puede solicitar una
confirmación adicional al abrirla por primera vez.
