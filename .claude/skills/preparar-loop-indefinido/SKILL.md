---
name: preparar-loop-indefinido
description: Arma, actualiza y rearma el encargo de un /loop indefinido de mejora en ArtTracker — el archivo que cada tick vuelve a abrir y que es la única memoria que sobrevive a la compactación — enlazado al tablero versionado docs/loops/loop-<tema>.md. Usar cuando el usuario pida "déjalo en loop", "sigue sin detenerte", "sigue módulo por módulo sin parar", "prepara un loop indefinido", al armar el reloj del loop o al retomar un loop abierto en otra sesión.
---

# Loop indefinido — preparar el encargo (ArtTracker)

Adaptado del skill homónimo de FlowTracker y prosecnur-app (auditoría de
loops, ago–sep 2026). Lo que sigue igual: el reloj de fondo, el rearme antes
del cierre, el sello, la cadencia elegida por el usuario y la anatomía del
encargo. Lo que cambia: el objeto real es la app con `?demo`, el estado que
dura vive en `docs/loops/loop-<tema>.md` y los gates llevan las cifras de este repo.

Un `/loop` indefinido no se detiene hasta que el usuario lo diga. Entre tick y
tick el contexto se compacta: **lo único que llega entero al turno siguiente es
la notificación del reloj (una línea) y el encargo al que esa línea apunta**.
El encargo no es un recordatorio de la tarea, es el estado del trabajo: toda
cifra ya medida, el motivo por el que una unidad está cerrada o el nombre
exacto de un helper vive ahí o se pierde. **El encargo se reescribe cada
turno**, no se relee intacto. `/loop` es built-in y no se edita; estas reglas
viven acá.

## Dos capas: encargo efímero + tablero versionado

- **Encargo** — `<scratchpad>/ENCARGO_LOOP.md`: corto, reescrito cada turno,
  con la orden de rearme, la vara, el SIGUIENTE, el tablero y las cifras.
  Sobrevive a la compactación, no a la sesión.
- **Tablero** — `docs/loops/loop-<tema>.md` (como `loop-usabilidad.md` o
  `loop-pulido.md`): reglas de cada vuelta, límites de producto, tablero de
  unidades con prioridad, decisiones abiertas y registro. Se commitea con cada
  unidad y es lo que retoma un loop en otra sesión.
- Si el loop es nuevo, crear `docs/loops/loop-<tema>.md` con la plantilla de abajo y
  anotarlo en «Enrutamiento» de `CLAUDE.md`. Si ya existe, leerlo y seguir sus
  reglas: el encargo no las duplica, las apunta.

## El reloj: una tarea de fondo, no un programador

- **El disparador es el fin de una tarea de fondo**:

  `Bash({run_in_background: true, command: "sleep <N>", description: "TICK DEL LOOP <tema> — retoma <scratchpad>/ENCARGO_LOOP.md"})`

  Al terminar el `sleep` llega la notificación de la tarea y con ella el turno
  siguiente. Solo el `sleep` en primer plano está bloqueado; en fondo corre.
  **NO montes el reloj sobre `ScheduleWakeup` ni sobre `CronCreate`**, aunque
  la sesión los ofrezca para `/loop`: en las sesiones medidas se aceptaban y
  pasaban ventanas de horas sin disparar, con el mismo mensaje de «programado»
  en la racha sana y en la muerta. El reloj de fondo no tuvo esa avería
  (~100 ticks en sesiones de 8–9 h, sin muertes silenciosas) y un tick que cae
  con el turno ocupado se encola; el del programador se descarta.
- **La cadencia se PREGUNTA al usuario al abrir el loop** y se escribe en la
  primera línea del encargo (`sleep <N>`, con su frase textual). Solo él la
  cambia. Cadencias que ya pidió en otros repos: 300 s y 60 s («tiene que ser
  cada minuto»). La cadencia efectiva es `<N>` + lo que dure el turno; no la
  compenses acortando el sleep.
- **Un solo reloj.** Esta sesión no tiene `TaskList`: el encargo guarda el
  `task-id` del ticker vigente en su primera línea. Antes de lanzar otro,
  compáralo: si el turno lo abrió la notificación de ese id, el reloj ya
  terminó y toca relanzarlo; si el id sigue sin notificar y el turno lo abrió
  el usuario, **no lances otro** (dos relojes dan ticks dobles) — su tick
  llegará al cerrar el turno. Si quedó vivo un cron o un wakeup de una
  encarnación anterior, elimínalo (`CronDelete`, `ScheduleWakeup({stop: true})`).
- Avisar siempre dos límites: **cerrar la app mata el reloj** (es un proceso
  hijo de la sesión) y la **suspensión del equipo lo pausa** (el tick llega
  tarde, pero llega).
- Los waits de shell del turno llevan tope (contador máximo; en este Mac no hay
  `timeout`). Un `until … sleep` sin tope sobrevive al loop.

## El rearme va ANTES del cierre

El reloj puede ser perfecto y el loop muere igual si un turno cierra sin
relanzarlo. El turno que mata tiene siempre la misma forma: tick → trabajo real
→ **un cierre largo y satisfactorio** (tablero, checklist, resumen) → fin, sin
rearme. Los turnos que sobrevivieron cerraban con una línea corta **después**
de la llamada.

1. **Reescribir el encargo y relanzar el ticker es lo último que hace el
   turno, justo antes de redactar el cierre.** Si ya estás escribiendo el
   tablero, te lo saltaste: detente, llama y sigue.
2. **El disparador es la forma del turno.** En cuanto vayas a escribir un
   tablero, un checklist o un resumen de lo avanzado, rearma.
3. **El cierre termina con el sello**: `⟳ reloj <task-id> corriendo — notifica ~HH:MM:SS`.
   Sin llamada no hay id; la omisión deja de ser invisible. Un sello con un
   mecanismo que nunca viste disparar en esta sesión es una promesa, no
   evidencia.

**El rearme aplica a CADA turno**, también al que solo respondió una
interrupción del usuario o cerró una unidad con su tablero: son los dos turnos
que más se parecen a un final y donde murieron los loops medidos.

## Abrir uno

1. **Fija la vara con el usuario y cítala textual** («que se sienta fluido,
   nunca lento ni difícil de entender»; «corrige absolutamente todos los
   menús»). Sin vara, el loop degenera en pulido infinito.
2. **Enumera el recorrido** (U1…Un, módulo por módulo, ruta por ruta). Los
   números son la dirección con la que el turno siguiente se ubica.
3. **Objeto real = la app con `?demo`**: servidor de desarrollo en
   `http://localhost:5199/?demo` (reutilizar el que corre; `ver-ui` para
   observar). **Nunca datos reales**
   (`~/Library/Application Support/ArtTracker/arttracker-data.json`); las
   acciones destructivas se cancelan antes de confirmar. Verificación activa:
   abrir la ruta, operar, medir con un número — no leer código y opinar.
4. **Pregunta la cadencia** («¿cada cuánto quieres el tick?») junto con la
   vara. Si contesta con unidad, tradúcela a segundos y cítala textual.
5. **Mide la línea de base del día** y escríbela en el gate del encargo (ver
   «Gates de ArtTracker»): un gate sin cifra previa no distingue «pasa» de
   «pasa menos que ayer».
6. **Escribe el encargo completo** (bloques vacíos incluidos), crea o lee
   `docs/loops/loop-<tema>.md`, lanza el ticker con el `sleep <N>` elegido y avisa
   los dos límites.

## Cada vuelta

Una vuelta = una unidad del tablero (regla de `docs/loops/loop-usabilidad.md`):
leer el encargo y `git status --short` → elegir la primera unidad pendiente →
`scope-lock` breve → **medir antes con un número** → corregir lo mínimo con
tokens y componentes existentes → **mutante** (si el arreglo trae regla de
gate, revertirlo y ver el gate en rojo) → gates → QA visual → commit atómico
en español (sin push) → línea en «Registro» → reescribir encargo → rearmar →
cierre corto con sello.

El hash de una unidad se anota en el «Registro» dentro del commit de la
**unidad siguiente** (no en un commit aparte solo para el hash).

## Gates de ArtTracker (cifras al 2026-09-26; reemplazar por las del día)

- `cd app && npm run build` → «PASS · bundle productivo sin Kit visual».
- `node --test app/src/lib/*.test.js` → 501 pasan, 0 fallan.
- `node --test app/electron/*.test.cjs` → 20 pasan.
- `node herramientas/agentic/sync-agentic-os.mjs --check` si se tocó infraestructura de
  agentes.
- `cd app && npm run check:tokens` → todos definidos.
- `cd app && npm run check:visual-kit` → **38 fallas preexistentes**; una
  unidad no puede sumar ninguna.
- UI: `qa:jerga`, `qa:choques`, `qa:dialogos`, `qa:estetica` (usan
  `http://localhost:5199`; pasa `--url` si el servidor está en otro lado).
- QA visual con `ver-ui` en `?demo`, tema claro, 1440×900 y 1180×720.

## Trampas del entorno (ArtTracker)

- **Panel del navegador oculto = mediciones falsas**: se congelan
  `requestAnimationFrame`, los `ResizeObserver` y las capturas
  (`document.visibilityState === 'hidden'`). Mostrar el panel (una captura lo
  fronta) antes de medir animaciones, posiciones o tamaños.
- Tras cambios en caliente (HMR) de componentes con refs o animación, **recargar**
  antes de concluir que algo está roto o arreglado.
- Los ids de `?demo` **cambian al recargar** (`p-muish…` → `p-muiwt…`): leer el
  id vigente de `location.hash` antes de armar una ruta de proyecto.
- El servidor de Vite escucha en `localhost` (IPv6 `::1`): `127.0.0.1:5199`
  no responde.
- `check-visual-kit` falla por diseño con literales `px`/`ms`/hex fuera de las
  fuentes de tokens: usar tokens o calc de tokens.
- Otras sesiones commitean sin avisar: `git status` y `git diff` antes de cada
  commit; `git add` con rutas explícitas.

## Anatomía del encargo

| # | Bloque | Qué lleva |
|---|---|---|
| 0 | **Cómo se mantiene vivo, en la PRIMERA línea** | `sleep <N>` con la frase textual del usuario, el `task-id` del ticker vigente, la orden de rearmar al cerrar CADA turno y la prohibición de `ScheduleWakeup`/`CronCreate` |
| 1 | Encabezado | `/loop <modo> sobre ArtTracker ?demo — tablero docs/loops/loop-<tema>.md — encargo de <quién>` |
| 2 | Instrucciones acumuladas | Cada indicación vigente del usuario, **entre comillas y textual** |
| 3 | Vara | La afirmación comprobable que decide si el trabajo está bien |
| 4 | SIGUIENTE | **Una** unidad, con qué se mide (ruta, script, número) y qué contaría como hallazgo |
| 5 | Tablero | Todas las unidades con estado, **dibujado entero siempre** |
| 6 | Lo cerrado | Commits, el defecto en una frase y **NO LA REHAGAS** |
| 7 | Cifras medidas | Los números caros, con unidad y denominador |
| 8 | Hallazgos abiertos | Cada uno con su cifra |
| 9 | Preguntas al usuario | La pregunta y qué hacer con cada respuesta |
| 10 | Herramientas | Rutas `?demo`, scripts `qa:*`, helpers con su firma, runners del scratchpad |
| 11 | Zonas prohibidas e higiene | Datos reales, identidad congelada sin decisión del dueño, archivos ajenos |
| 12 | Gate | Las suites con sus conteos esperados |
| 13 | Lecciones · evidencia falsa · trampas | Tres listas separadas |
| 14 | Cierre | La orden de rearme del bloque 0, repetida |

## Reglas de escritura

- Literal donde importa: ruta con línea aproximada
  (`~120 de app/src/components/RielC.jsx`), símbolo exacto, commit por hash corto.
- Escríbelo para alguien que no vio nada de esto.
- MAYÚSCULAS solo para prohibiciones y lo que un turno apurado saltaría.
- Lo decidido se enuncia como decisión cerrada.
- No copies lo que el repo dice mejor (reglas del loop, historia de git): pon
  el puntero a `docs/loops/loop-<tema>.md`.

## Qué se poda y qué nunca

- Unidad cerrada → una línea en el encargo (estado, commit, defecto, «no la
  rehagas»); el detalle vive en el commit y en el «Registro» del tablero.
- **Nunca se poda**: la orden de rearme de la primera línea, la vara, las
  instrucciones textuales, las cifras que no guarda nadie más, las
  prohibiciones y las trampas. El tablero se dibuja siempre entero en el
  encargo, aunque también viva en `docs/loops/loop-<tema>.md`.

## Anti-patrones — cada uno costó un tick o mató un loop

- Escribir el cierre y después acordarse del rearme.
- Sellar con un mecanismo que nunca viste disparar en esta sesión.
- Cambiar de mecanismo porque un tick no llegó sin revisar el `task-id` del
  encargo: si no notificó, viene en camino.
- Elegir la cadencia por el usuario o rearmar con otro `sleep`.
- Rearmar con el encargo del tick anterior sin actualizarlo.
- Cerrar sin rearmar tras una interrupción del usuario.
- Declarar el loop terminado porque una unidad quedó bien: un loop indefinido
  lo cierra solo el usuario.
- Un SIGUIENTE difuso («seguir revisando la UI»).
- Cerrar una unidad con datos cómodos (una sola ruta, un solo viewport) cuando
  la vara pedía todas.
- Dar por medido lo que no se midió; lo no cubierto se dice en el commit.

## Plantilla de `ENCARGO_LOOP.md`

```text
TICK DEL LOOP — lo dispara el fin de una tarea de fondo `sleep <N>` lanzada con
`run_in_background`. CADENCIA ELEGIDA POR <quién>: <N> s — «<textual>»; solo él
la cambia. RELOJ VIGENTE: task-id <id> (lanzado ~HH:MM). AL CERRAR CADA TURNO,
como última llamada antes del cierre: reescribe este archivo y relanza el
ticker con ESE MISMO `sleep <N>` y el description «TICK DEL LOOP <tema> —
retoma <esta ruta>». Un solo reloj: si el id vigente no notificó aún, no lances
otro. NO montes el reloj en `ScheduleWakeup` ni `CronCreate`. Solo <quién>
detiene el loop.
/loop <modo> sobre ArtTracker ?demo — tablero docs/loops/loop-<tema>.md — encargo de <quién>.
Instrucciones suyas acumuladas: «…»; «…»; **«<la vara, textual>»**.
SIGUIENTE: U<n> — <qué medir, en qué ruta, con qué script o número>. Si <X> no
existe como cifra, eso es el hallazgo.
PREGUNTA PENDIENTE: <…>; si contesta <sí>, <acción> ANTES de U<n>.
TABLERO, DIBÚJALO ENTERO SIEMPRE: U1 <…> ☑ <hash> · U2 <…> ◐ <qué falta> ·
U3 <…> ☑ CERRADA <hash>, NO LA REHAGAS: <defecto> · U4 ☐ SIGUIENTE · … 
CIFRAS MEDIDAS: <…>
HALLAZGOS ABIERTOS: <con su número>
HERRAMIENTAS: servidor http://localhost:5199/?demo · qa:<…> · helpers <firma>
NO TOQUES: datos reales · identidad congelada sin decisión del dueño · <…>.
`git status` y `git diff` antes de commitear.
GATE: lib <n> pasan · electron <n> · visual-kit <n> preexistentes · tokens ok · build PASS.
LECCIONES: <…>  ·  EVIDENCIA FALSA: panel oculto congela rAF/ResizeObserver · <…>
·  TRAMPAS: ids de ?demo cambian al recargar · <…>
Reescribe este archivo y relanza el ticker ANTES de redactar el cierre; el
cierre termina con `⟳ reloj <task-id> corriendo — notifica ~HH:MM:SS`.
```

## Plantilla de `docs/loops/loop-<tema>.md` (loop nuevo)

```markdown
# Loop de <tema>

Estado vivo del loop indefinido declarado el <fecha> a pedido del dueño:
«<vara textual>».

## Reglas de cada vuelta
(las de «Cada vuelta» de este skill, más las propias del tema)

Parar solo si el dueño lo pide, si un gate falla por algo que exige una
decisión suya, o si el tablero queda vacío y un diagnóstico completo no
encuentra nada pendiente.

## Límites que vienen del producto
(macros y micros; leer ≠ editar; sin segunda navegación; datos Pulso,
trazabilidad y bitácora intactos)

## Línea de base (<fecha>)
(gates con sus cifras)

## Tablero
| # | Unidad | Prioridad | Medida antes | Estado |

## Decisiones abiertas

## Registro
| Fecha | Unidad | Commit | Evidencia |
```

Y el turno se cierra así:

```text
<resumen corto del turno>

⟳ reloj <task-id> corriendo — notifica ~HH:MM:SS
```
