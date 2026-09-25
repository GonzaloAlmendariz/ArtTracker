# ArtTracker — Catálogo de visualizaciones y propuestas

| Campo | Valor |
| --- | --- |
| Fecha | 21 de julio de 2026 |
| Marco | Contrato de Armonía Visual v1.0.0 + regla de no fabricar datos (QA §4) |
| Fuente técnica | `app/src/components/graficos.jsx` (SVG puro, `CHART_GEOMETRY` auditada) |

Principio rector: **una dimensión de dato = una dimensión visual**. Las series
que SON proyectos usan el color del proyecto; los estados usan semánticos; las
intensidades usan el secuencial del primario. Ninguna forma nueva puede
insinuar historia, pendiente o merma que el dominio no contiene.

## 1. Kit vigente (previo)

| Forma | Componente | Uso canónico |
| --- | --- | --- |
| Sparkline compacta | `MiniSparkline` | tendencia de cortes persistidos o perfil ordenado (nombrar la relación real) |
| Columnas apiladas | `BarrasApiladas` | días-persona por semana con línea de capacidad |
| Barra 100 % | `PillApilada` | distribuciones (estados, tipos, madurez) |
| Pulso por día | `ColumnasPorDia` | entradas de bitácora en 14 días |
| Fila de avance | `FilaAvance` | avance comparado entre proyectos |
| Heatmap matriz | `HeatmapTable` | proyecto × función, persona × semana |
| Progreso discreto | `Progress` | avance puntual dentro de filas |

## 2. Formas nuevas implementadas en este corte

### 2.1 `BulletChart` — plan vs. real en una sola línea

- **Pregunta:** ¿cuánto se ejecutó frente a lo comprometido?
- **Anatomía:** pista neutra (magnitud máxima real), barra de medida (valor
  ejecutado) y tick del plan; si el valor excede el plan, la medida y el tick
  cambian a semántico de peligro.
- **Hogares:** Presupuesto (ejecutado vs. asignado, total y por categoría;
  horas plan vs. real). Aplicable a cualquier par plan/real futuro.
- **Honestidad:** sin plan de referencia declara "sin plan de referencia";
  en cero dibuja cero. No normaliza contra promedios inventados.

### 2.2 `AnilloDistribucion` — reparto con lectura central

- **Pregunta:** ¿cómo se reparte un conjunto REAL y cuántos son en total?
- **Anatomía:** anillo segmentado (inicio a las 12, sentido horario, gap
  óptico de 2°) con el conteo real al centro; leyenda por `leyenda-item`.
- **Hogares:** distribución de proyectos por fase (Panorama), reparto
  medido/parcial/por instrumentar (Indicadores y Cobertura de datos), tareas
  por estado (Carga actual), actas formalizadas vs. pendientes (Cierres del
  año).
- **Honestidad:** el centro muestra un dato existente (total), nunca un
  índice compuesto nuevo; vacío ⇒ anillo neutro + "Sin datos registrados".

### 2.3 `DeltaCorte` — variación entre cortes persistidos

- **Pregunta:** ¿cuánto cambió desde el último corte guardado y de cuándo es?
- **Anatomía:** dirección (▲▼■), magnitud y fecha del corte anterior; sin
  corte previo declara "Primera observación".
- **Hogares:** salud de cartera (Resumen); reutilizable por cualquier métrica
  que persista cortes.
- **Honestidad:** materializa la regla QA §4.1 — no rotula "semana" un
  intervalo desconocido ni dibuja pendiente con un solo punto.

## 3. Propuestas siguientes (con contrato de datos)

### 3.1 Implementables hoy (datos ya existentes)

1. **Cinta de compromisos (milestone strip).** Eje temporal del periodo con
   marcas de entregables/deadlines coloreadas por estado. Hogar: Insumos y
   entregables; Resumen. Datos: fechas comprometidas reales.
2. **Timeline de transiciones de fase.** Cuando exista historial de etapas,
   una línea de permanencias (segmentos por fase con días reales). Hogar:
   Fase del estudio. Sin historial: "el próximo movimiento iniciará el
   historial" (regla vigente).
3. **Barra de exposición de riesgos.** Distribución de riesgos por severidad
   (matriz 5×5 agregada como `PillApilada` semántica) con conteo. Hogar:
   Control y riesgos; Estado y alertas.
4. **Matriz de calor de agenda.** Persona × día con intensidad por número de
   compromisos (ocurrencias reales del calendario). Hogar: Cruces de agenda,
   como lectura preventiva; reusa `HeatmapTable`.

### 3.2 Requieren instrumentar historia (no dibujar antes de tener el dato)

1. **Burn-up de avance vs. línea base porcentual.** Exige persistir cortes de
   avance por proyecto (hoy la línea base es fechas por actividad, no % —
   QA §4.1). Cuando exista: área de avance acumulado + guía de plan.
2. **Small multiples de indicadores.** Sparklines por métrica cuando el motor
   de indicadores acumule cortes; hoy las 26 métricas no tienen serie
   temporal y se presentan como perfil, no evolución.
3. **Cascada presupuestaria (waterfall).** Asignado → comprometido → ejecutado
   por categoría, cuando exista el estado intermedio "comprometido".

## 4. Regla de adopción

Toda forma nueva entra por `graficos.jsx` con su geometría en
`CHART_GEOMETRY`, tabla `sr-only` accesible, tokens de identidad y estado
vacío explícito; los consumidores no declaran tamaños numéricos (gate
`check-visual-kit`).
