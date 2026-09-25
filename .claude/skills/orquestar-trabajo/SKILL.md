---
name: orquestar-trabajo
description: Orquesta tareas no triviales de ArtTracker en oleadas paralelas seguras. Usar cuando haya dos o más líneas independientes de investigación, implementación o revisión; cuando el trabajo cruce frontend, dominio, Electron, pruebas o QA; o cuando el usuario pida agentes, delegación o trabajo paralelo.
---

# Orquestar trabajo

El agente raíz conserva contexto, skills, scope lock, contratos, integración y
acciones externas. Los agentes hijos reciben subtareas acotadas y no delegan.

## Decisión

Usar dos o tres líneas si son realmente independientes: hipótesis distintas,
frontend y dominio con contrato congelado, pruebas separadas o lentes de QA.
Mantener serial un cambio trivial, ownership solapado, contrato abierto,
acciones destructivas, credenciales, publicación o servicios externos.

Límites: máximo tres trabajadores, máximo dos escritores, profundidad uno. Si
no hay agentes disponibles, ejecutar las mismas líneas en secuencia y registrar
`FALLBACK: sequential (<razón>)`.

## Contrato

Antes de lanzar, mostrar y entregar a cada línea:

```text
ORCHESTRATION CONTRACT
Ruta/oleada:
Objetivo:
Perfil y can_edit:
Evidencia requerida:
Archivos permitidos:
Archivos excluidos:
Dependencias/contrato de entrada:
Stopping rule:
Salida: COMPLETE | BLOCKED | FAILED + hallazgos/cambios + archivos + evidencia
```

Materializar los archivos de cada writer y comprobar que no haya colisiones.
Los contratos compartidos tienen un único dueño. Esperar toda la oleada y
sintetizar contradicciones; no concatenar respuestas. Reintentar o reasignar una
línea como máximo una vez. Una línea fallida impide declarar el conjunto listo.

Secuencia normal: preparar → descubrir → congelar contratos → implementar →
revisar → gate integrado serial. Las acciones de git remoto y release siempre
quedan en manos del lead.
