# Agentic OS de ArtTracker

ArtTracker comparte una sola definición de skills entre Claude y Codex.

## Fuente única

- `.claude/skills/*/SKILL.md` contiene las instrucciones canónicas editables.
- `.agents/skills/*/SKILL.md` contiene adaptadores generados para Codex.
- `herramientas/agentic/manifest.json` declara el inventario exacto.
- `herramientas/agentic/sync-agentic-os.mjs` genera y verifica los adaptadores.
- `AGENTS.md` y `CLAUDE.md` fijan las reglas durables de cada proveedor.

Los adaptadores no duplican el cuerpo del skill: conservan el mismo nombre y
descripción para el enrutamiento, y obligan a leer la fuente canónica antes de
actuar. Así un cambio de procedimiento se hace una sola vez.

## Operación

Antes de editar la capa:

```bash
node herramientas/agentic/sync-agentic-os.mjs --check
```

Después de editar un skill o el manifiesto:

```bash
node herramientas/agentic/sync-agentic-os.mjs --write
node herramientas/agentic/sync-agentic-os.mjs --check
node --test herramientas/agentic/tests/*.test.mjs
```

El sincronizador valida inventario, frontmatter, nombres, descripciones,
deriva, colisiones manuales y symlinks. Protege `.claude/`, escribe cada
adaptador mediante archivo temporal y solo elimina adaptadores obsoletos que
lleven la marca generada. Nunca sobrescribe un archivo manual.

## Capacidades importadas y adaptadas

- `scope-lock`: acota cambios no triviales y define evidencia.
- `orquestar-trabajo`: distribuye líneas independientes con ownership disjunto.
- `revamp-visual`: dirige e inspecciona mejoras profesionales de interfaz.
- `ver-ui`: abre y verifica rutas profundas sin alterar datos reales.
- `cerrar-trabajo`: verifica, separa y commitea una unidad autorizada.
- `notas-parche`: redacta cambios para personas usuarias.
- `preparar-release`: ejecuta gates, versiona y empaqueta.
- `publicar`: hace preflight, push autorizado y seguimiento.
- `auditoria-deuda`: mide deuda técnica contra un baseline reproducible.
- `preparar-loop-indefinido`: arma y rearma el encargo de un `/loop` indefinido
  (reloj de fondo, rearme antes del cierre) enlazado a `docs/loops/loop-<tema>.md`;
  adaptado de FlowTracker y prosecnur-app.

No se importaron skills metodológicos de Prosecnur, R, `.pulso`, conectores de
encuestas ni generación de entregables: sus contratos no corresponden a ArtTracker.

## Orquestación

El lead conserva alcance, contratos, integración y acciones externas. Puede
abrir hasta tres líneas cuando sean independientes, con máximo dos escritores y
profundidad uno. Tareas triviales, destructivas, publicaciones, credenciales,
servicios externos y cambios con archivos solapados permanecen seriales.

La disponibilidad de agentes nunca reduce el gate: si no existe delegación, las
mismas líneas se ejecutan en secuencia y se registra el fallback.
