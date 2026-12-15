# ArtTracker: reglas para agentes

ArtTracker es una aplicación local de escritorio construida con Electron, React,
Vite y JavaScript. El producto vive en `app/`; la lógica de dominio está en
`app/src/lib/`, la persistencia y las integraciones de escritorio en
`app/electron/`, y el frontend en `app/src/`.

Antes de modificar código:

- inspeccionar `git status --short` y preservar cambios ajenos;
- acotar las tareas no triviales con el skill `scope-lock`;
- elegir la validación mínima capaz de demostrar el cambio;
- verificar frontend y dominio de forma proporcional al riesgo;
- usar `cerrar-trabajo` solo cuando el usuario pida cerrar o commitear;
- no hacer push, publicar, crear tags ni releases sin autorización explícita.

Decisiones del dueño: antes de empezar una tanda de `docs/producto/equipo-plan-v1.md`
o una unidad de un loop, leer `docs/producto/decisiones.md` y preguntar al dueño
las decisiones abiertas que la frenan. No construir sobre una sugerencia sin su
respuesta.

## Claude y Codex sincronizados

Las fuentes canónicas editables viven en `.claude/skills/*/SKILL.md`. Codex
consume adaptadores generados en `.agents/skills/`; nunca se editan a mano.

Antes de cambiar esta capa:

```bash
node herramientas/agentic/sync-agentic-os.mjs --check
```

Después de editar un skill canónico o `herramientas/agentic/manifest.json`:

```bash
node herramientas/agentic/sync-agentic-os.mjs --write
node herramientas/agentic/sync-agentic-os.mjs --check
node --test herramientas/agentic/tests/*.test.mjs
```

El contrato completo está en `docs/tecnico/agentic-os.md`. Para trabajo no trivial con
dos o más líneas realmente independientes, `orquestar-trabajo` puede distribuir
investigación, implementación o revisión con ownership disjunto. Mantener en
serie tareas pequeñas, contratos abiertos, acciones destructivas, publicación,
credenciales y cualquier trabajo con archivos solapados.

## Gates de ArtTracker

- Build: `cd app && npm run build`
- Dominio: `node --test app/src/lib/*.test.js`
- Electron: `node --test app/electron/*.test.cjs`
- Agentic OS: `node herramientas/agentic/sync-agentic-os.mjs --check`
- UI: validar la ruta afectada con el navegador integrado y revisar consola.
- Paquete macOS: `cd app && npm run empaquetar`; verificar el ZIP con
  `unzip -tq` y reportar SHA-256.

No versionar `app/dist/`, `app/release/`, capturas temporales ni archivos de
datos generados. Los proyectos y datos del usuario no se alteran para hacer QA.
