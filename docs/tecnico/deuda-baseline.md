# Baseline de deuda técnica de ArtTracker

Este archivo se completa o actualiza mediante el skill `auditoria-deuda`. Cada
corte registra fecha, commit y comandos para que los siguientes comparen
tendencias, no impresiones.

## Corte 1 · 15 dic 2026 (etapa A del plan del equipo)

- **Commit base:** `f83fed2` (rama del PR 80, que trae el plan y las
  decisiones sobre `main` `8aad70f`), más los arreglos de la etapa A.
- **Entorno:** sesión en la nube, Linux, Node 22.23, Chromium headless
  (`ARTTRACKER_QA_CHROME=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`),
  servidor de desarrollo en :5199 con `?demo`. Los tiempos de `qa:*` son de
  este entorno y sirven para comparar entre cortes hechos en la nube, no con
  el Mac.

### Resumen por eje

| Eje | Métrica base | Valor | Evidencia |
| --- | --- | ---: | --- |
| Build y pruebas | Pruebas en verde / total (lib · electron · web) | 1013/1013 · 27/28 (1 omitida) · 39/39 | `node --test …` |
| Build y pruebas | Tiempo de build | 7 s | `npm run build` |
| Build y pruebas | Gates de interfaz en verde | 11 de 17 | tabla «Batería completa» |
| Tamaño de archivos | Archivos de código de más de 1000 líneas | 12 | `wc -l` sobre `app/src` |
| Tamaño de archivos | Líneas de código (jsx · js · css, sin pruebas) | 35 501 · 27 786 · 19 747 | ídem |
| Tamaño de la app | Primera carga (JS + CSS del `index.html`) | 1683 KB, 500 KB con gzip | `dist/index.html` |
| Tamaño de la app | Build completo | 4,4 MB, 104 archivos | `du -sh dist` |
| Tiempo por vista | Rutas con alguna tarea > 50 ms (build, 2.ª visita) | 1 de 45 (Cronograma general, 73 ms) | `npm run qa:carga` |
| Duplicación UI/CSS | Botones escritos a mano / botones del kit | 411 / 128 | `grep "<button"` y `"<Button"` |
| Duplicación UI/CSS | Anchos distintos en `@media` | 18 | `grep @media` |
| Duplicación UI/CSS | Hallazgos de `check:visual-kit` | 75 | `npm run check:visual-kit` |
| Accesibilidad y consola | Botones apagados sin motivo | 0 (antes 7) | `qa:usabilidad` |
| Dependencias y seguridad | Avisos de `npm audit` (producción) | 34: 32 altos, 2 moderados | `npm audit --omit=dev` |
| Dependencias y seguridad | Ventanas de Electron con aislamiento | 2 de 2 (`contextIsolation`, `sandbox`, sin `nodeIntegration`) | `electron/main.cjs` |
| Dependencias y seguridad | Canales IPC | 24 en main · 31 usos en preload | ídem |
| Persistencia y datos | Pruebas de persistencia de Electron | en verde | `electron/persistence.test.cjs` |
| Empaquetado | Firma | sin firma (decidido el 14 dic) | `CLAUDE.md` |
| Documentación operativa | Skills Claude/Codex en sincronía | 10 de 10 | `sync-agentic-os.mjs --check` |

### Batería completa (U72 del loop del Resumen operativo)

Corrida el 15 dic con la demo del día. «Ya en main» quiere decir que el fallo
está en vistas que esta etapa no toca (Plan, Calendario, Gantt, Presupuesto y
Cierre del día); `qa:llegada` se comprobó además sin los cambios.

| Paso | Resultado | Tiempo | Nota |
| --- | --- | ---: | --- |
| `npm run build` | PASS | 7 s | |
| `check:tokens` | PASS | 0 s | |
| `check:visual-kit` | 75 hallazgos | 0 s | Ya en main. Más repetidos: `calendario.css` y `barra-inferior.css` (11 cada uno; en la barra, peso de letra 650 fuera de 400/500/600), `capacity-diagnosis.css` (9) y 5 contratos de «Insumos y entregables» que el gate busca con textos viejos |
| `qa:jerga` | PASS | 87 s | |
| `qa:recorte` | PASS | 177 s | |
| `qa:estetica` | 3 hallazgos «alto» | 88 s | Ya en main. 2 botones de estado de 20 px en la búsqueda del Plan; 1 bloque de 34 px en Calendario › vista día |
| `qa:dialogos` | PASS | 85 s | |
| `qa:llegada` | PASS (18 enlaces) | 40 s | Antes se caía: la sonda pulsaba un «Abrir …» oculto de Alertas. Ahora cuenta solo los visibles |
| `qa:choques` | 6 | 183 s | Ya en main. 3 marcas de la serie semanal superpuestas en el Gantt del proyecto; Presupuesto, Calendario › día y Cierre del día en compacta, 1 cada uno |
| `qa:bordes` | PASS | 179 s | |
| `qa:franjas` | PASS | 176 s | |
| `qa:brillos` | PASS | 180 s | |
| `qa:usabilidad` | 1 regla en rojo: leyenda | 103 s | «Deshabilitado» pasa (7 → 0). La sonda de la paleta buscaba el formato viejo «— macro de»; ahora lee «Macro de …». Queda: en tema claro, Observación y Reporte del día tienen el mismo color en la Bitácora; es decisión del dueño (L15) |
| `qa:capas-movil` | PASS | 104 s | |
| `qa:suelto --exigir` | PASS | 175 s | |
| `qa:truncados --exigir` (1440) | 1 fuera de lo permitido | 89 s | Ya en main. Evento largo de la demo en Calendario › semana |
| `qa:truncados --exigir` (1180) | 2 fuera de lo permitido | 85 s | Ídem |
| `qa:carga` (build) | PASS | — | 1 de 45 rutas sobre 50 ms; tope 150 ms |

La batería completa tarda unos 33 minutos en la nube. Los `qa:*` que
recorren todas las rutas (recorte, bordes, franjas, brillos, suelto, choques)
están cerca de 3 minutos cada uno.

### Prioridades

- **P1 · Dependencias:** las 32 alertas altas de producción vienen de cinco
  paquetes de `@tiptap` (3.22.4 a 3.30.4) y una moderada de
  `react-router-dom` 6. Todas tienen arreglo con actualización. Hacerlo en un
  PR aparte, con las pruebas del editor de notas, antes de abrir la web al
  equipo (tanda 1 o 2).
- **P2 · Gates en rojo que ya venían de main:** `qa:estetica` (3),
  `qa:choques` (6), `qa:truncados` (1 y 2) y `check:visual-kit` (75). Ninguno
  bloquea datos ni seguridad. Conviene una pasada en la etapa B para dejar la
  batería entera en verde, así cada tanda se mide contra cero.
- **P2 · Archivos grandes:** `Proyectos.jsx` (2843), `mutators.js` (2274),
  `Gantt.jsx` (2248), `proyectos.css` (2174) y `Calendario.jsx` (1998)
  concentran el riesgo de cada cambio. Partirlos por sección en la etapa B.
- **P3 · Botones a mano:** 411 frente a 128 del kit. Llevarlos al kit de a
  pocos, cada vez que se toca una pantalla.
- **P3 · Anchos de pantalla:** 18 anchos distintos en `@media`. La meta del
  plan es 3 o 4.

### Hechos e inferencias

Todo lo de las tablas está medido en este corte. Es inferencia que los
hallazgos de `qa:choques` en Presupuesto y Calendario dependan de las fuentes
de Linux, como pasaba en septiembre: hay que verlos en el Mac antes de
tocarlos.
