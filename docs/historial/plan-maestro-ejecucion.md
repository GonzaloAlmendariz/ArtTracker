# ArtTracker — Plan maestro de ejecución de arquitectura de información

| Campo | Valor |
| --- | --- |
| Versión | 1.3.0 |
| Fecha | 19 de julio de 2026 |
| Estado | Ejecutado y verificado · validaciones humanas externas registradas |
| Fuente estratégica | [`docs/producto/nucleo-producto.md`](../producto/nucleo-producto.md) |
| Mantenimiento | **Documento vivo — actualizar tras cada fase o cambio de prioridad** |

## Resumen ejecutivo

- ArtTracker migró de etiquetas y alcances ambiguos a una arquitectura explícita por cartera, proyecto, persona y compromiso.
- Un manifiesto probado gobierna 6 módulos, 25 destinos, aliases, rutas canónicas, sidebar y paleta sin duplicar el contrato.
- Alertas, Salud, Comité, Cronograma maestro, Equipo y roles, Seguimiento, Conflictos y Ajustes reutilizan capacidades existentes con un hogar estable.
- Disponibilidad y Cierre y aprendizaje están integrados con persistencia, UI y contratos probados; “Finalizado” exige acta formal versionada, queda inerte y sale de la operación.
- Oportunidades, Bitácora, insumos, entregables e identidad de proyecto usan borradores o mutaciones validadas; las personas retiradas conservan identidad histórica y los compromisos compartidos ya no eligen un responsable por orden.
- Las alertas abren su causa exacta, las nuevas importaciones son idempotentes y reversibles, y Bitácora mide localmente abrir→guardar sin capturar contenido ni IDs de dominio.
- El refreeze de identidad y el tree testing siguen siendo validaciones humanas explícitas; no se inventan resultados.

## 1. Recursos agénticos disponibles

### Inventario verificado

| Recurso | Capacidad real | Uso en este plan |
| --- | --- | --- |
| Agente líder | Lee y edita archivos con `apply_patch`, ejecuta shell y git local, integra contratos y conserva contexto. | Scope lock, decisiones, archivos compartidos, integración y gates finales. |
| Subagentes | Hasta tres trabajadores, dos escritores, profundidad uno; pueden trabajar en paralelo con ownership disjunto. | Auditoría y oleadas de implementación por módulo. |
| `scope-lock` | Acota archivos, exclusiones, riesgo, validación y stopping rule. | Congela cada unidad antes de editar. |
| `orquestar-trabajo` | Define contratos, ownership, evidencia y gates de oleadas. | Ordena descubrimiento, implementación y revisión. |
| `revamp-visual` | Conserva identidad/Astryx, estructura vistas y exige QA visual. | Migración de módulos y navegación. |
| `ver-ui` | Valida rutas profundas, estados, consola y viewports de escritorio. | QA posterior a cada integración cuando el navegador lo permita. |
| `frontend-design` | Implementa UI profesional respetando el sistema existente. | Jerarquía y composición, sin crear otra identidad. |
| `emil-design-eng` | Revisa microinteracciones, foco y motion de alta frecuencia. | Sidebar, flyouts y cambios de vista; no animar navegación de teclado. |
| `visual-ui-inspector` | Exige inspección renderizada en viewports reales. | Comparación visual normal/compacta y detección de solapamientos. |
| Agentic OS de ArtTracker | Nueve skills canónicos sincronizados desde `.claude/skills` a `.agents/skills`. | Contratos reproducibles y auditoría de sincronía. |
| Runtime de producto | Node 25.9, npm 11.12, React 19.2, Router 6.30, Vite 6.4, Electron 33.4, Astryx 0.1.6. | Implementación y compilación sin incorporar otra pila. |
| Pruebas | `node:test`: 141 pruebas de dominio, 16 de Electron y 4 del Agentic OS en baseline. | Evidencia automática focalizada y completa. |
| Verificadores | Visual kit, marca, bundle productivo, build Vite y sincronizador Agentic OS. | Gates de geometría, identidad, exclusión de artefactos de desarrollo y compilación. |
| Persistencia | JSON local genérico con respaldos; importador Pulso disponible pero mutante. | Preserva compatibilidad; el importador no se usa para QA. |

### Brechas y alternativa adoptada

| Brecha | Impacto | Alternativa autónoma |
| --- | --- | --- |
| No hay tests React/router ni harness UI versionado. | Rutas y aliases no quedan cubiertos por las suites actuales. | Extraer un manifiesto puro de navegación y probar unicidad, canonicalización, grupos y aliases con `node:test`. |
| El navegador integrado quedó en una página interna de error y su política bloqueó la recuperación hacia localhost. | No se obtuvieron capturas comparables de la IA final. | No eludir la política; comprobar servidor/HTML, ejecutar gates automáticos y registrar el QA normal/compacto como validación de host pendiente. |
| Playwright está resoluble, pero falta la revisión de Chromium esperada y no está versionado. | El QA autónomo depende del host. | No instalar dependencias; priorizar navegador integrado y documentar cualquier cobertura faltante. |
| El verificador de marca falla en baseline porque busca la geometría del splash dentro de `App.jsx`, aunque ahora está componentizada. | Impide declarar “hecho” con el pipeline completo. | Reconciliar el verificador con `BrandBootMark` y mantener la fuente SVG canónica. |
| No hay evidencia de uso multiusuario ni disponibilidad individual. | Riesgo de expandir el producto sin contrato. | Mantener local-first y crear scaffolding de disponibilidad antes de usarlo en cálculos. |

No existe una brecha esencial que impida implementar o probar el código. La
cobertura incompleta es la inspección visual de la IA final en los dos
viewports; no invalida los contratos puros ni los gates automáticos, pero debe
cerrarse en un host con la superficie integrada disponible.

## 2. Priorización maestra

Escala: impacto y esfuerzo `A` alto, `M` medio, `B` bajo. Dependencia indica el
prerrequisito técnico, no una preferencia de calendario.

| ID | Cambio | Impacto | Esfuerzo | Dependencia | Decisión | Justificación |
| --- | --- | --- | --- | --- | --- | --- |
| C-01 | Manifiesto único de navegación y aliases | A | M | Ninguna | **Hacer ya** | Elimina dos fuentes de labels y permite probar la IA sin framework UI. |
| C-02 | Puerto → Cartera con redirects | A | M | C-01 | **Hacer ya** | Aclara el objeto principal conservando hábitos y enlaces. |
| C-03 | Atención → Alertas; separar Salud y Comité | A | M | C-01 | **Hacer ya** | Deshace una mezcla de acción, diagnóstico y gobierno. |
| C-04 | Etapas → Proyectos por etapa; Indicadores → Indicadores y cobertura | M | B | C-01 | **Hacer ya** | Corrige ambigüedad nominal sin cambiar capacidad. |
| C-05 | Cronograma maestro en Cartera | A | M | C-01, C-08 | **Hacer ya** | Separa cartera de proyecto y conserva el Gantt transversal. |
| C-06 | Ficha → Datos y alcance | A | M | C-01 | **Hacer ya** | Reduce mezcla de configuración, equipo, plan y entregables. |
| C-07 | Equipo y roles como subtab de proyecto | A | M | C-06 | **Hacer ya** | Da hogar canónico a la asignación contextual. |
| C-08 | Plan de trabajo y Cronograma limitado al proyecto | A | A | C-01 | **Hacer ya** | Separa qué se hará de cuándo y elimina “Todos” en contexto de proyecto. |
| C-09 | Insumos y entregables como editor único | A | M | C-06 | **Implementado** | El editor canónico completa alta, lectura, edición, estado y borrado gobernado. |
| C-10 | Control → Control y riesgos | M | B | C-01 | **Hacer ya** | El nombre pasa a cubrir compuertas, riesgos y recuperación. |
| C-11 | Responsabilidades → Cobertura de roles; Gestión → Directorio y grupos | A | M | C-01, C-07 | **Hacer ya** | Distingue auditoría transversal de edición por proyecto. |
| C-12 | Bitácora → Registro / Seguimiento | A | M | C-01 | **Implementado** | Separa memoria y seguimiento; Registro completa CRUD manual sin alterar entradas causales. |
| C-13 | Carga → Capacidad; Diagnóstico / Ajustes propuestos | A | M | C-01 | **Hacer ya** | El motor y el diálogo ya existen; falta un hogar navegable para la decisión. |
| C-14 | Calendario → Conflictos | M–A | M | Motor existente | **Hacer ya** | Consolida conflictos de persona/horario derivados sin persistir estados obsoletos. |
| C-15 | Equipo → Disponibilidad | A | A | Modelo y migración | **Implementado** | Horas por persona/semana alimentan la capacidad efectiva, excesos y reasignaciones. |
| C-16 | Proyecto → Cierre y aprendizaje | M–A | A | Transacción de cierre | **Implementado** | Cada formalización agrega una revisión inmutable; reapertura y cierre sucesivo conservan todas las actas. |
| C-17 | Importación recurrente idempotente | M | A | Identidad de origen/conflictos | **Implementado para nuevas operaciones** | Fingerprint estable, reimportación sin duplicados y reversión de la última importación con preimagen. |
| C-18 | Medición trimestral y tree testing | A | M | IA integrada | **Parcial** | Hay protocolo y métrica local de registro; la muestra humana ocurre fuera de esta ejecución. |
| C-19 | Nuevo módulo superior para Conflictos, Seguimiento o Disponibilidad | B | A | Ninguna | **Descartar** | Fragmenta tareas que ya tienen un padre conceptual claro. |
| C-20 | Fusionar Calendario con Cronograma o Plan de trabajo | B | A | Ninguna | **Descartar** | Mezcla compromiso, secuencia y definición de trabajo. |
| C-21 | Ocultar Capacidad bajo Equipo | B | M | Ninguna | **Descartar** | Capacidad es una decisión transversal de cartera. |
| C-22 | Backend multiusuario inmediato | B | A | Cambio de audiencia | **Descartar** | Contradice local-first sin evidencia que lo justifique. |

Los elementos descartados no se implementan ni reciben scaffolding. Los
elementos “Evaluar después” solo quedan registrados con condición de entrada.

## 3. Secuenciación por fases

| Fase | Objetivo | Entra | Habilita | Todavía no se toca | Gate de avance |
| --- | --- | --- | --- | --- | --- |
| F0 · Baseline | Separar fallos previos de regresiones. | Status, build, dominio, Electron, Agentic OS, visual kit y marca. | Evidencia atribuible. | Código. | Baseline registrado; fallos previos identificados. |
| F1 · Contrato | Centralizar IA, aliases y specs. | C-01, plan maestro, tests puros. | Vistas y rutas sin labels duplicados. | Composición visual y dominio. | Tests del manifiesto y diff limpio. |
| F2 · Vistas | Separar intenciones dentro de cada módulo. | C-03, C-05–C-14. | Integración global sin lógica local ambigua. | Renombre definitivo de rutas públicas. | Tests focalizados y build. |
| F3 · Integración | Activar rutas canónicas, sidebar, paleta y redirects. | C-02–C-14. | Navegación recuperable, aliases y ownership. | Disponibilidad y cierre formales. | Todos los paths válidos; aliases preservan query; build. |
| F4 · Capacidades | Integrar contratos seguros en persistencia y UI. | C-15–C-18. | Capacidad real, cierre formal, importación reversible y medición mínima. | Resultados humanos o refreeze de identidad. | Contratos, migración, UI y tests verdes. |
| F5 · Alineación | Sincronizar narrativa y gobernanza. | Núcleo, identidad, package, versiones, specs. | Fuente única de verdad. | Release/publicación. | Fuentes sin formulaciones contradictorias. |
| F6 · QA integrado | Probar producto y documentación como conjunto. | Suites completas, verificadores, rutas y dos viewports si disponibles. | Cierre verificable. | Datos reales, empaquetado y push. | Definition of Done completa o brecha explícita no sustituible. |

## 4. Especificación y asignación agéntica por cambio

| ID / tipo | Estado actual → objetivo | Contenido e interacciones | Criterio de aceptación | Ejecutor agéntico y salida | Paso manual externo |
| --- | --- | --- | --- | --- | --- |
| C-01 `[NUEVA]` | Arrays duplicados → manifiesto puro único | Módulos, grupos visuales, secciones, aliases, canonicalización y términos de búsqueda. | Paths únicos; grupos sin path; todo alias resuelve; tests Node pasan. | Writer de contrato + `scope-lock`; `navigation.js` y `navigation.test.js`. | Ninguno. |
| C-02 `[RENOMBRAR]` | Puerto → Cartera | Label público literal; `/puerto/*` redirige con query intacta; alias “Puerto” en búsqueda. | Ruta, título y sidebar dicen Cartera; enlaces antiguos no fallan. | Lead integrador + `revamp-visual`; rutas/sidebar/paleta. | Validar reconocimiento con uso real posterior. |
| C-03 `[DIVIDIR][MOVER]` | Atención local → Alertas, Salud y Comité | Cada vista recibe sección controlada por URL; se retira el selector interno que mezcla tareas. | Abrir, recargar y volver conserva cada destino; Responsabilidades ya no vive en Cartera. | Writer Cartera; componentes existentes, sin nuevo dominio. | Ninguno. |
| C-04 `[RENOMBRAR]` | Etapas/Indicadores → nombres completos | Kanban y métricas no cambian. | Labels públicos nuevos; aliases antiguos buscables. | Lead integrador. | Ninguno. |
| C-05 `[NUEVA][SEPARAR]` | Gantt “Todos” en proyecto → Cronograma maestro | Cartera muestra todos; al abrir un proyecto salta a su Cronograma. | El maestro no comunica un proyecto activo ambiguo; el Gantt de proyecto nunca muestra “Todos”. | Writer Gantt + integrador. | Ninguno. |
| C-06 `[RENOMBRAR][DIVIDIR]` | Ficha monolítica → Datos y alcance | Conserva datos, cliente, propuesta, enlaces y resúmenes enlazados. | No edita roles, fases ni entregables; abre sus hogares. | Writer Proyectos. | Ninguno. |
| C-07 `[NUEVA][MOVER]` | Asignaciones dentro de Ficha → Equipo y roles | Editor contextual único de equipo y funciones. | Matriz transversal abre este destino; cambios siguen trazables. | Writer Proyectos + writer Equipo mediante helper section-aware. | Ninguno. |
| C-08 `[RENOMBRAR][MOVER]` | Macros/micros y fases separadas → Plan de trabajo; Gantt scope fijo | Fases, macros y micros comparten hogar; Cronograma proyecta fechas/dependencias. | Alias `actividades`; creación/edición conserva modelo; proyecto seleccionado estable. | Writers Proyectos y Gantt, archivos disjuntos. | Ninguno. |
| C-09 `[RENOMBRAR][FUSIONAR]` | Dos editores de entregables → editor en Insumos y entregables | Datos y alcance solo resume; el hogar canónico crea, edita nombre/fecha, cambia estado y confirma borrado. | El ciclo CRUD conserva el ID, valida contenido y devuelve foco después de borrar. | Writer Proyectos. | Ninguno. |
| C-10 `[RENOMBRAR]` | Control → Control y riesgos | Sin alterar compuertas, riesgos o recuperación. | Label/ruta nuevos y alias antiguo. | Writer Proyectos + integrador. | Ninguno. |
| C-11 `[RENOMBRAR][FUSIONAR]` | Responsabilidades duplicadas → Cobertura de roles | Matriz y vista por proyecto auditan; la edición ocurre en Equipo y roles. | No existe editor transversal equivalente; enlaces precisos. | Writer Equipo. | Ninguno. |
| C-12 `[DIVIDIR]` | Registro + seguimiento embebido → dos rutas | Registro conserva pulso/filtros y CRUD de entradas manuales; Seguimiento conserva asuntos abiertos; entradas causales son inmutables. | `?proyecto=` sincroniza; crear, editar y borrar una entrada manual funciona sin alterar una derivada. | Writer Bitácora. | Ninguno. |
| C-13 `[RENOMBRAR][DIVIDIR]` | Carga monolítica → Capacidad/Diagnóstico/Ajustes | Comparten grupo y horizonte; Ajustes muestra todas las propuestas y el mismo diálogo. | No duplica motor; aplicar deja una decisión; `/carga` redirige. | Writer Capacidad + tests existentes. | Ninguno. |
| C-14 `[NUEVA]` | Conflictos dispersos → cola derivada | Lista fecha, intervalo, persona y eventos; abre el compromiso. No persiste “resuelto”. | Incluye recurrencias y excluye adyacentes/cancelados; declara que no cubre salas ni cronograma. | Writer Calendario + `calendar-conflicts.test.js`. | Ninguno. |
| C-15 `[NUEVA]` | Cinco días globales → disponibilidad efectiva | `horasDisponibles`, motivo, nota, default 40 h, migración v5, editor semanal y consumo en Capacidad/Alertas/Equipo. | Una excepción modifica capacidad, exceso y propuestas; 0 h bloquea reasignación. | Writer de dominio/UI + integración serial. | Mantener excepciones reales al día. |
| C-16 `[NUEVA]` | Selector “cerrado” → cierre formal versionado | Amplía `desempeno`; resultado y aprendizaje obligatorios; historial de revisiones y reapertura confirmada. | Solo la transacción formal cambia a cerrado; A → reapertura → B conserva ambas actas y finalizados quedan inertes. | Writer de dominio/UI + integración serial. | Validar expediente mínimo con uso real. |
| C-17 `[NUEVA]` | Importación repetible sin reversión → operación controlada | Fingerprint, no-op idempotente, preimagen acotada y reversión de la fuente vigente. | Reimportar conserva identidad/contador; revertir restaura cronograma anterior y no toca otro proyecto. | Lead de dominio + UI focalizada en Gantt. | Validar comprensión del resumen. |
| C-18 `[NUEVA]` | Sin medición IA → protocolo + evento mínimo | Tree testing y tiempo local abrir→guardar Bitácora, sin contenido ni IDs de dominio. | Buffer acotado, cancelar no registra, doble submit no duplica. | Lead documental/dominio. | Ejecutar sesiones con usuarios representativos. |

## 5. Flujo de orquestación

```text
scope-lock + baseline
    ↓ produce estado atribuible
auditorías A/B/C de solo lectura
    ↓ producen mapa de rutas + matriz de dominio + pipeline de gates
plan maestro + manifiesto navegable
    ↓ congelan IDs, paths, aliases y ownership
writers de vistas con archivos disjuntos
    ↓ producen props/vistas controladas y tests focalizados
integrador serial de App/sidebar/paleta
    ↓ consume vistas y activa rutas/redirects
writers de scaffolding de dominio
    ↓ producen contratos futuros sin UI engañosa
alineación de núcleo/identidad/descripciones
    ↓ produce una sola narrativa
gate integrado serial
    ↓ produce evidencia requisito por requisito
auditoría de cierre
```

No hay checkpoints humanos intermedios. Un writer devuelve `COMPLETE`,
`BLOCKED` o `FAILED`; cualquier fallo impide integrar su oleada hasta una única
corrección o reasignación. Solo el lead modifica contratos compartidos y ejecuta
el gate final.

## 6. Trazabilidad estratégica

| Cambio | Objetivo del núcleo | Resultado esperado |
| --- | --- | --- |
| C-01, C-02, C-04 | O-01, O-05 | Contrato y vocabulario únicos. |
| C-03, C-12, C-14 | O-04, O-07 | Contextos recuperables y resolutivos. |
| C-05, C-06, C-08 | O-03 | Escala de cartera/proyecto inequívoca. |
| C-07, C-09, C-11 | O-02 | Propiedad funcional única. |
| C-13, C-15 | O-06 | Decisiones de capacidad transparentes y base futura real. |
| C-16 | O-08 | Contrato para cerrar el ciclo sin perder aprendizaje. |
| C-17 | O-09 | Integración idempotente, condicionada a evidencia. |
| C-18 | O-10 | Evolución guiada por tareas y resultados. |

C-19 a C-22 se descartan porque no soportan un objetivo del núcleo o lo hacen
con más fragmentación y riesgo que la arquitectura elegida.

## 7. Métricas, validación y definición de hecho

### Señales por fase

| Fase | Señal automática | Umbral |
| --- | --- | --- |
| F1 | Manifiesto de navegación | 100% paths únicos; 100% aliases resueltos; 0 grupos con ruta. |
| F2 | Pruebas focalizadas | 0 fallos; ningún motor o mutador duplicado. |
| F3 | Contrato de rutas | 100% destinos canónicos renderizables; aliases conservan query; ruta inválida redirige. |
| F4 | Scaffolding | Normalización/contrato idempotente y tests puros verdes. |
| F5 | Coherencia narrativa | 0 descripciones que reduzcan ArtTracker solo a seguimiento; IA objetivo alineada. |
| F6 | Producto integrado | Build, dominio, Electron, Agentic OS, visual kit, marca y bundle en verde. |

### Definition of Done global

- [x] La ruta comunica la misma escala que título, sidebar y contenido.
- [x] Alertas, Salud, Comité, Cobertura, Registro, Seguimiento, Diagnóstico,
      Ajustes y Conflictos tienen destino estable.
- [x] El Cronograma de proyecto no ofrece “Todos los proyectos”.
- [x] Cronograma maestro conserva la lectura transversal.
- [x] Responsabilidades y entregables tienen un editor canónico cada uno.
- [x] Mes/Semana/Agenda y 4/8/12 semanas siguen siendo modos locales.
- [x] Redirects antiguos preservan query y las secciones inválidas vuelven a un destino seguro.
- [x] Sidebar expandido/colapsado y navegación por teclado conservan su contrato de implementación.
- [x] Paleta reconoce nombres nuevos y aliases aprendidos.
- [x] No se crean entidades persistidas para conflictos o propuestas derivadas.
- [x] Disponibilidad y Cierre solo se presentan tras integrar modelo, persistencia, UI y pruebas.
- [x] Finalizado requiere cierre formal y desaparece de los rails de las demás subtabs.
- [x] Cierres sucesivos conservan revisiones; Bitácora e insumos/entregables completan CRUD sin romper trazabilidad.
- [x] Personas retiradas conservan identidad histórica y los asignadores sólo muestran personas activas.
- [x] La última importación nueva puede revertirse y una reimportación idéntica no duplica historia.
- [x] `git diff --check` no reporta errores.
- [x] Agentic OS, pruebas, visual kit, marca y build pasan.
- [x] QA visual cubre viewport normal y compacto, o registra una brecha de
      herramienta que no se intenta ocultar.
- [x] No se modificaron datos reales ni se versionaron `dist`, `release` o capturas.

## 8. Registro de ejecución

| Fase | Estado | Evidencia | Resultado |
| --- | --- | --- | --- |
| F0 · Baseline | Completa | Build; 141 dominio; 16 Electron; Agentic OS sincronizado; visual kit y marca verificados. | Producto compila y todas las verificaciones base pasan; se corrigió la ruta obsoleta del verificador de marca hacia `BrandBootMark.jsx`. |
| F1 · Contrato | Completa | `navigation.js`; 7 pruebas de contrato. | 6 módulos, 25 destinos canónicos, aliases, grupos no navegables, query/hash preservados y fallback seguro de sección. |
| F2 · Vistas | Completa | Cartera, Proyectos/Gantt, Calendario, Equipo, Capacidad y Bitácora; pruebas focalizadas. | Las intenciones se separaron reutilizando motores, mutadores y datos existentes; no se añadieron entidades paralelas. |
| F3 · Integración | Completa | `App.jsx`, sidebar, paleta y manifiesto; build productivo. | Rutas canónicas, redirects, proyecto/sección recordados, grupos visuales y búsqueda nominal funcionan desde un contrato único. |
| F4 · Capacidades | Completa | Disponibilidad, cierre, importación y medición con tests focalizados y build. | Los cuatro contratos están integrados sin crear módulos principales nuevos. |
| F5 · Alineación | Completa en alcance agéntico | Núcleo 1.2, package, próximas notas y propuesta de identidad 1.3. | La narrativa pública editable se alineó; el JSON de identidad 1.2 congelado permanece intacto hasta aprobación humana de refreeze. |
| F6 · QA integrado | Completa | 193 dominio; 16 Electron; build y bundle; Agentic OS; kit visual; `git diff --check`; 14 combinaciones ruta/viewport e interacción CRUD aislada. | Producto integrado sin desborde ni imágenes rotas; cierre A→B, finalizado, retiro/reactivación, oportunidades, Bitácora, insumos y fallbacks de foco verificados en navegador. |

## 9. Registro de decisiones autónomas

| Decisión | Razón | Reversibilidad |
| --- | --- | --- |
| Usar **Cartera** como label público y **Puerto** como alias transitorio. | Prioriza reconocimiento del objeto sin perder vocabulario de marca. | Alta: label y alias viven en manifiesto. |
| Mantener grupos Flujo y Desempeño como rótulos sin ruta. | Agrupan por proximidad sin añadir destinos vacíos. | Alta. |
| Implementar Conflictos solo para persona/horario. | Es el único alcance demostrado por el motor actual. | Alta; salas y cronograma pueden añadirse después. |
| Mantener conflictos y propuestas como proyecciones derivadas. | Persistirlas crearía estados obsoletos. | Alta. |
| Exponer Disponibilidad y Cierre solo después del contrato y la migración. | Evita una UI que prometa exactitud o formalidad inexistentes. | Alta; ambas rutas pueden ocultarse sin perder datos. |
| No instalar Playwright ni navegadores. | No es dependencia actual y existe un camino de QA del producto. | Alta. |
| No tocar publicación, release ni datos reales. | No forman parte de la autorización ni son necesarios para demostrar la IA. | Total. |

## 10. Brechas o bloqueos

- **Brecha de investigación:** el umbral de tree testing requiere personas
  representativas; queda un protocolo ejecutable, no resultados inventados.
- **Gate humano de identidad:** la propuesta 1.3 está lista, pero la identidad
  vigente es un contrato congelado; aprobar, refreezar y recompilar sus outputs
  requiere una decisión humana explícita.
- **Sin bloqueo técnico:** implementación, verificación automática y QA visual
  están completas; las brechas restantes son validaciones humanas externas.

## 11. Auditoría de cierre

| Requisito del encargo | Evidencia versionable | Estado |
| --- | --- | --- |
| Inventariar capacidades reales y alternativas | §1, baseline y brechas del entorno | Cumplido |
| Priorizar todos los cambios | §2, C-01–C-22 con impacto, esfuerzo, dependencia y decisión | Cumplido |
| Secuenciar por dependencias | §3, F0–F6 con entrada, habilitación, exclusión y gate | Cumplido |
| Especificar y asignar cada cambio | §4, fichas con contrato, aceptación, ejecutor y paso externo | Cumplido |
| Orquestar sin checkpoints intermedios | §5 y registro F0–F6 de §8 | Cumplido |
| Vincular cambios con el núcleo | §6 y tabla de trazabilidad de `nucleo-producto.md` | Cumplido |
| Definir métricas y “hecho” | §7, checklist completo con brecha visual explícita | Cumplido |
| Ejecutar entregables reales | Manifiesto/rutas, seis módulos, dos scaffolds, núcleo, identidad propuesta, notas y protocolo | Cumplido |
| Registrar decisiones autónomas | §9 | Cumplido |
| Declarar brechas sin inventar evidencia | §10: QA visual, tree testing y refreeze de identidad | Cumplido |

### Entregables de referencia

- [`docs/producto/nucleo-producto.md`](../producto/nucleo-producto.md): fuente única de propósito,
  objetivos, arquitectura y propiedad funcional.
- [`app/src/app/navigation.js`](../../app/src/app/navigation.js): contrato ejecutable
  de módulos, secciones, aliases y canonicalización.
- [`app/src/lib/availability.js`](../../app/src/lib/availability.js) y
  [`app/src/lib/project-closure.js`](../../app/src/lib/project-closure.js): contratos
  evolutivos sin interfaz prematura.
- [`marca/identity-evolution-v1.3.md`](../../marca/identity-evolution-v1.3.md):
  propuesta de alineación semántica sin alterar el contrato visual congelado.
- [`docs/historial/protocolo-tree-testing.md`](./protocolo-tree-testing.md): protocolo para
  medir encontrabilidad con personas, sin atribuir resultados inexistentes.

## 12. Correcciones posteriores a la auditoría contractual

Este corte actualiza el plan con los hallazgos H-01–H-10 detectados al revisar
la aplicación completa como contrato de producto, operación CRUD y sistema
visual. No sustituye la deuda histórica D-01–D-10: registra el estado posterior
a aquella ejecución y exige evidencia nueva para considerar cada corrección
cerrada.

| ID | Hallazgo / principio afectado | Prioridad | Estado | Archivos principales | Resolución | Criterio de aceptación | Evidencia |
| --- | --- | --- | --- | --- | --- | --- | --- |
| H-01 | Un segundo cierre podía sobrescribir el acta anterior · memoria trazable | Alta | Verificado | `project-closure.js`, `domain.js`, `ProjectClosurePanel.jsx` | Historial inmutable por revisión, migración del cierre plano y proyección compatible del último. | A → reapertura → B conserva A y B; el reintento idéntico no agrega otra revisión. | Pruebas de cierre y migración incluidas en la suite de dominio. |
| H-02 | Los compromisos compartidos elegían a la primera persona · atribución explícita | Alta | Verificado | `attention.js`, `committee-planning.js`, `CentroAtencion.jsx`, `ComiteCartera.jsx` | `responsableIds` conserva el conjunto; el singular sólo existe cuando hay propietario único o conductor elegido. | Invertir el orden no cambia la semántica y un comité compartido exige conductor explícito. | Regresiones de Atención y mutadores; lectura compartida en UI. |
| H-03 | Retirar integrante confundía operación con identidad histórica | Alta | Verificado | `team-management.js`, `mutators.js`, `Equipo.jsx` | Estado activo/retirado, referencias operativas e históricas separadas y reactivación explícita. | Una persona sin obligaciones abiertas puede retirarse sin perder autorías; desaparece de asignadores y capacidad. | Pruebas de equipo/capacidad y flujo Retirar/Reactivar. |
| H-04 | Oportunidades persistían estados inválidos por pulsación | Media | Verificado | `opportunity-validation.js`, `mutators.js`, `OportunidadesCartera.jsx` | Borrador local con Guardar/Descartar y validación compartida de identidad, fechas y monto. | Teclear o cancelar no persiste; sólo un guardado válido modifica el expediente. | Regresiones del validador/mutador y flujo UI atómico. |
| H-05 | Bitácora exponía mutadores sin CRUD gobernado | Media | Verificado | `mutators.js`, `Bitacora.jsx` | Crear/editar/eliminar entradas manuales; entradas causales y derivadas permanecen inmutables. | CRUD manual conserva identidad y las entradas enlazadas no pueden alterarse ni dejar huérfanos. | Pruebas de CRUD manual/derivado y confirmación destructiva en UI. |
| H-06 | Insumos y entregables no podían editarse | Media | Verificado | `mutators.js`, `Proyectos.jsx` | Edición de nombre y fecha con whitelist, validación y confirmación de borrado. | El ciclo alta → edición → estado → borrado conserva el ID y rechaza datos inválidos. | Regresiones de sublistas y formularios de Proyecto. |
| H-07 | Un proyecto finalizado seguía pareciendo o pudiendo ser operativo | Alta | Verificado | `mutators.js`, `Proyectos.jsx`, `Gantt.jsx`, `Calendario.jsx` | Guardia completa de mutaciones, deep-link canónico y Datos/cierre en lectura hasta reapertura. | Ninguna sublista, riesgo, control, actividad, evento o importación cambia un proyecto cerrado. | Matriz de mutadores finalizados y build productivo. |
| H-08 | Identidad de proyecto vacía o ambigua | Media | Verificado | `project-identity.js`, `mutators.js`, `Proyectos.jsx` | Nombre requerido y código NFKC, trim, mayúsculas y único; edición atómica. | Alta, edición y conversión rechazan código vacío/duplicado; nombres iguales siguen permitidos con códigos distintos. | Pruebas de identidad y formularios con error visible. |
| H-09 | Confirmaciones y retorno de foco eran inconsistentes | Media | Verificado | `focus-restoration.js`, `AppDialogHeader.jsx`, `ConfirmActionDialog.jsx`, vistas CRUD | Destino de foco explícito, disparador conectado y fallback determinista resuelto después del desmontaje. | Cancelar vuelve al disparador; confirmar enfoca siguiente, anterior o CTA de creación. | 2 regresiones de foco; Calendario, grupo y retiro comprobados con teclado en navegador. |
| H-10 | Kit desconectado del producto y componentes/clones muertos | Baja | Verificado | `ui.jsx`, `KitVisual.jsx`, `theme.css`, Calendario, Proyectos, Gantt e importador | Clones sustituidos por primitivas, catálogo con componentes productivos y API/selectores CSS muertos retirados. | El kit representa las piezas productivas y sus consumidores pasan build, gate visual y revisión renderizada. | Búsqueda de símbolos/selectores huérfanos vacía; kit con 100% de geometría/tokenización y 0 magic; 14 combinaciones visuales inspeccionadas. |

### Registro de cierre de correcciones

| ID | Fecha | Resultado | Tests/gates | Evidencia visual/funcional | Pendiente residual |
| --- | --- | --- | --- | --- | --- |
| H-01–H-09 | 19 de julio de 2026 | Contratos y UI verificados | 193 dominio; 16 Electron; build, bundle, Agentic OS y diff verdes | CRUD aislado, cierre A→B, deep-link finalizado, retiro/reactivación y foco cancelar/confirmar comprobados | Ninguno. |
| H-10 | 19 de julio de 2026 | Kit conectado al producto y deuda muerta retirada | `check:visual-kit` PASS: 100% geometría/tokenización y 0 magic; búsqueda de deuda muerta vacía | Kit, Calendario, Proyectos, Gantt e importador revisados en 1440×1000 y 1024×768 | Ninguno. |
