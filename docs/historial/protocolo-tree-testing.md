# Protocolo de tree testing de ArtTracker

**Versión:** 1.1.0  
**Fecha:** 19 de julio de 2026  
**Estado:** documento vivo — ejecutar después de cada cambio estructural de la navegación

## Propósito

Comprobar que una persona que gestiona una cartera de investigación o
consultoría encuentra el destino correcto por su nombre y jerarquía, sin apoyo
visual ni conocimiento de las rutas técnicas. Este protocolo valida la
arquitectura; no sustituye una prueba de uso de las pantallas.

## Muestra y condiciones

- Reclutar al menos cinco participantes representativos: responsable de
  cartera, analista o consultor que coordine varios proyectos.
- No incluir a quienes hayan diseñado la arquitectura evaluada.
- Mostrar solo el árbol de navegación y una tarea por vez, con el orden de
  módulos aleatorizado entre participantes si la herramienta lo permite.
- Registrar primera elección, destino final, retrocesos, tiempo y comentario
  breve. No explicar vocabulario durante la tarea.

## Tareas críticas

| ID | Consigna | Destino esperado |
| --- | --- | --- |
| T-01 | Revisa qué asuntos de la cartera requieren intervención hoy. | Cartera → Alertas |
| T-02 | Consulta el avance agregado y la cobertura de los indicadores. | Cartera → Indicadores y cobertura |
| T-03 | Revisa fechas y dependencias de todos los proyectos en conjunto. | Cartera → Cronograma maestro |
| T-04 | Cambia el rol de una persona dentro de un proyecto concreto. | Proyectos → Equipo y roles |
| T-05 | Define fases y actividades de un proyecto. | Proyectos → Plan de trabajo |
| T-06 | Revisa los riesgos y compuertas de un proyecto. | Proyectos → Control y riesgos |
| T-07 | Identifica compromisos que se solapan para una persona. | Calendario → Conflictos |
| T-08 | Revisa funciones sin coordinación explícita entre proyectos. | Equipo → Cobertura de roles |
| T-09 | Decide cómo aliviar una sobrecarga prevista. | Capacidad → Ajustes propuestos |
| T-10 | Consulta asuntos abiertos que todavía requieren seguimiento. | Bitácora → Seguimiento |
| T-11 | Registra que una persona solo tendrá media jornada disponible la próxima semana. | Equipo → Disponibilidad |
| T-12 | Finaliza un proyecto dejando constancia del resultado y de lo aprendido. | Proyectos → Cierre y aprendizaje |

## Métricas y umbrales

Una versión de la arquitectura se acepta cuando:

- al menos 80 % de las primeras elecciones son correctas en el conjunto;
- cada tarea crítica alcanza al menos 70 % de éxito directo y 80 % de éxito
  final;
- la mediana de tiempo por tarea es menor a 20 segundos;
- ninguna pareja de módulos concentra más de dos confusiones recíprocas; y
- no aparece un patrón cualitativo de vocabulario engañoso en tres o más
  participantes.

Si no se cumple un umbral, se registra la causa antes de cambiar el árbol:
nombre, agrupación, nivel, tarea mal formulada o conocimiento de dominio.

## Registro por versión

| Campo | Contenido obligatorio |
| --- | --- |
| Versión evaluada | Versión de ArtTracker y hash/commit local, si existe |
| Fecha y responsable | Cuándo se ejecutó y quién moderó |
| Participantes | Perfil, no datos personales |
| Resultados | Primera elección, destino final, tiempo y retrocesos por tarea |
| Hallazgos | Confusiones repetidas y comentarios relevantes |
| Decisión | Mantener, ajustar label, mover, fusionar o investigar |
| Seguimiento | Cambio asociado y fecha de la próxima medición |

No se inventan métricas mientras no se hayan realizado sesiones con usuarios.
