# ArtTracker — QA visual y contrato gráfico de tabs

| Campo | Resultado |
| --- | --- |
| Fecha | 21 de julio de 2026 |
| Alcance | 5 tabs, 23 subtabs, modos internos e inspectores representativos |
| Viewports | 1440×1000 y 1280×800 |
| Temas | Claro y oscuro, activados desde la interfaz |
| Matriz ejecutada | 92 comprobaciones de ruta: 23 × 2 tamaños × 2 temas |
| Resultado | 92/92 con contenido, tema correcto y sin desborde horizontal de página |
| Datos | Estado local real; no se crearon proyectos, eventos, cortes ni entradas para el QA |

Este documento complementa
`docs/historial/arquitectura-tabs-subtabs-actual.md`. El inventario explica con detalle
qué hace cada destino; esta matriz registra qué respuesta visual dominante debe
ofrecer, qué dato usa y qué se comprobó en la implementación.

## 1. Dirección aplicada

La referencia visual no se copió como una nueva identidad. Se tradujo a ArtTracker
con cuatro reglas:

1. la identidad teal/oliva, el color de cada proyecto y los estados semánticos
   siguen siendo la fuente de color;
2. una vista densa usa filas para datos repetibles y tarjetas sólo para objetos
   discretos o lecturas ejecutivas;
3. cada subtab ofrece una respuesta dominante sobre el pliegue antes de exponer
   detalle, edición o historia;
4. ninguna pendiente, tendencia o comparación se rellena con valores ficticios.

Los patrones tomados de `referencias/Ideas_Frontend` fueron el shell estable de
escritorio, la densidad media, las filas de metadatos, la comparación de un
mismo dato mediante tabla/tablero/calendario, los inspectores laterales y la
semántica pastel. El azul de las referencias no sustituyó la marca de ArtTracker.

## 2. Contrato visual por tab y subtab

| Tab | Subtab | Respuesta dominante y visualización actual | Estado de QA |
| --- | --- | --- | --- |
| Panorama | Resumen | Salud de cartera sobre 100 con serie de cortes reales, variación registrada, seis KPI, tabla de proyectos, avance comparado y distribución por las diez fases. | Claro/oscuro y ambos tamaños; primera observación no dibuja una falsa pendiente. |
| Panorama | Estado y alertas | Cola priorizada por urgencia o salud agrupada por proyecto, puntajes explicados, factores, responsables y accesos al hogar de la señal. | Ambos modos seleccionados; contenido y selección correctos, sin desborde. |
| Panorama | Indicadores | Cinco tarjetas de familia con preparación, perfil de cobertura no temporal y reparto de estados; matriz detallada y vista “Solo con datos”. | Vista completa y esencial; 4 filas reales al filtrar, panel de brechas visible. |
| Proyectos | Ficha del proyecto | Portada del expediente, sello de ciclo, avance, identidad editable y resúmenes contextuales de roles, plan e insumos. | Lectura completa a 1440 y composición compacta a 1280. |
| Proyectos | Fase del estudio | Vía completa de diez etapas, tablero de diez carriles, etapa actual, permanencia, alerta de estancamiento e historial. | Las diez etapas permanecen visibles; el tablero conserva scroll propio. |
| Proyectos | Roles del proyecto | Siete tarjetas funcionales con avatares/recursos, contador de cobertura y vacíos ámbar; borrador único de asignaciones. | 3 columnas amplias y 2 columnas compactas sin cortar controles. |
| Proyectos | Plan de trabajo | Jerarquía expandible de fases, macros, micros y resultados, KPI estructurales y detalle lateral de sólo lectura antes de editar. | Se abrió una macro; inspector, foco y acciones contextuales correctos. |
| Proyectos | Cronograma | Gantt diario con dependencias, ruta crítica, línea base fantasma, hoy, zoom, filtros, importación y detalle. | Claro/oscuro y dos tamaños; scroll temporal contenido en el workbench. |
| Proyectos | Insumos y entregables | Cadena Insumos → Ejecución → Entregables, siguiente compromiso, dos carriles coordinados y bloqueos reales. | Estado sin insumos y siete entregables legible; sin fabricar dependencias. |
| Proyectos | Presupuesto | KPI de asignado/ejecutado/disponible, comparación plan-real por categoría, horas plan-real y tablas editables. | Estado real en cero explícito; visuales y tablas conservan su significado. |
| Proyectos | Control y riesgos | Compuertas, responsables, matriz 5×5 de riesgo, exposición, mitigación, desempeño e historial. | Matriz y formularios visibles en ambos temas; contraste semántico conservado. |
| Proyectos | Cierre | Formulario lineal de resultado, desviaciones y aprendizajes; compuerta lateral de preparación e historial versionado. | 0/2 mínimos mostrado sin bloquear lectura; diseño lateral colapsa correctamente. |
| Equipo | Integrantes | Conteos de activos/retirados/grupos, grupos editables y directorio denso con obligaciones. | Controles, filas y estado de alta visibles en cuatro combinaciones visuales. |
| Equipo | Carga actual | Resumen por persona, barras de capacidad efectiva y tareas semanales por estado. | Estado vacío y distribución de carga legibles sin confundirlos con proyección. |
| Equipo | Cobertura | KPI de proyectos/personas/vacíos y matriz proyecto × siete funciones con señal de concentración. | Heatmap legible en claro y oscuro; scroll horizontal permanece interno. |
| Equipo | Disponibilidad | Semana activa, capacidad total, excepciones y tabla editable de horas/persona. | Tabla completa en ambos tamaños; acciones y valores por defecto distinguibles. |
| Equipo | Proyección de carga | Capacidad frente a asignación, trayectoria semanal, heatmap por persona y propuestas de alivio. | Inspector lateral y leyendas visibles; scroll del mapa contenido. |
| Calendario | Calendario | Mes, Semana, Día y Agenda sobre el mismo conjunto; pulso de periodo, dos capas de eventos e inspector. | Los cuatro modos seleccionaron su tab; se abrió un compromiso y el foco quedó en su origen. |
| Calendario | Cruces de agenda | Conflictos por persona y hora, contadores, dos compromisos enfrentados y enlace al propietario. | Estado vacío real comprobado; no se confunde con sobrecarga de esfuerzo. |
| Gestión del área | Bitácora | Pulso de 14 días, distribución histórica por tipo, filtros, diario coloreado y seguimiento abierto. | Ventana reciente vacía + dos registros históricos se explican simultáneamente. |
| Gestión del área | Decisiones | Agenda priorizada, criticidad, conductor, bloque común, preparación de sesión y acta. | Tarjetas y columna de programación legibles en ambos temas y tamaños. |
| Gestión del área | Cierres del año | Preparación del libro, distribución por trimestre, KPI anual y tabla de actas. | 0% y nueve pendientes se muestran como dato real; nueve filas sin desborde. |
| Gestión del área | Cobertura de datos | Barra de madurez, reparto medido/parcial/por instrumentar y contrato detallado por indicador. | 15%, 4 medidos y 22 por instrumentar coherentes con Indicadores. |

## 3. Estados interactivos comprobados

| Flujo | Evidencia observada |
| --- | --- |
| Tema | Cambio claro ↔ oscuro mediante “Más opciones”; `color-scheme` y tema raíz coincidieron. |
| Calendario | Mes, Semana, Día y Agenda conservaron selección, contenido y ancho de página. |
| Inspector de calendario | “Entrega de matriz de preguntas” abrió fecha, fuente, estado, resultados, proyecto y hogar editable; el foco permaneció en el compromiso seleccionado. |
| Estado y alertas | “Por proyecto” y “Por urgencia” cambiaron la organización sin alterar la ruta ni crear una subtab ficticia. |
| Indicadores | “Solo con datos” redujo la matriz a cuatro indicadores medidos y abrió el diagnóstico de brechas. |
| Plan de trabajo | Una macro abrió un inspector informativo con fechas, fase, resultados y acciones separadas de edición. |

No se confirmó ninguna acción mutante durante estas pruebas. No se guardaron
cortes de salud, cambios de roles, eventos, presupuestos, cierres ni entradas de
bitácora.

## 4. Estados vacíos y ceros deliberados

- Un único corte de salud se representa como observación aislada sobre una guía
  discontinua, no como una curva ascendente o descendente.
- Presupuesto conserva barras en cero cuando no existen partidas u horas.
- Cruces de agenda declara que no existen solapamientos de persona y horario.
- Fase del estudio no fabrica fechas históricas para proyectos migrados.
- Bitácora distingue “0 entradas en 14 días” de “2 registros históricos”.
- Los indicadores sin fuente siguen visibles como “Por instrumentar”.
- Cierres del año presenta 0% y nueve pendientes sin atenuar el resultado.

### 4.1 Ajustes deliberados frente al plan visual

Algunas expresiones propuestas en la Parte 4 del plan no pueden dibujarse de
forma literal con el contrato de datos vigente. La implementación conserva la
intención sin falsear evidencia:

- **Delta semanal de salud:** se muestra la variación frente al último corte
  persistido, incluyendo su fecha. ArtTracker no impone una cadencia semanal a los
  cortes existentes y no rotula como “semana” un intervalo desconocido.
- **Fantasma de avance en Panorama:** la línea base es una colección de fechas
  por actividad, no un porcentaje histórico comparable con el avance actual.
  El fantasma se mantiene en el Gantt, donde sí existe correspondencia temporal;
  Resumen expone la desviación mediante salud y conduce al cronograma.
- **Embudo de fases:** las diez fases son posiciones de un mismo conjunto de
  proyectos, no pasos de conversión con pérdida de unidades. Se usa una
  distribución secuencial y una vía de diez etapas; un embudo sugeriría una
  merma que el dominio no contiene.
- **Tendencias de Indicadores:** no existe historia temporal para las 26
  métricas. Las líneas se nombran “perfil de cobertura” y comparan indicadores
  ordenados dentro de una familia; no se presentan como evolución.
- **Historia de fases importadas:** cuando no hay transiciones persistidas, la
  línea de permanencia declara que el próximo movimiento iniciará el historial.
- **Presupuesto, cierre y pulso reciente:** los ceros y vacíos se conservan como
  tales. Los gráficos aparecen preparados para datos futuros, pero no inventan
  partidas, horas, actas ni entradas.

## 5. Gates reproducibles

| Gate | Resultado |
| --- | --- |
| Build Vite + bundle productivo | Aprobado · 2043 módulos · Kit visual excluido del bundle de producto |
| Kit visual | Aprobado · 100% adherencia y tokenización · 0 colores sólidos sin token · 0 geometría mágica |
| Dominio + navegación | Aprobado · 244/244 pruebas |
| Electron | Aprobado · 20/20 pruebas |
| Agentic OS | Aprobado · 9 skills sincronizados |
| QA visual de rutas | Aprobado · 92/92 combinaciones |

Las capturas de QA son artefactos temporales y no se versionan, de acuerdo con
las reglas del repositorio. La evidencia durable es esta matriz, los contratos
de navegación y los gates automatizados.
