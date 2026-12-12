---
name: cerrar-trabajo
description: Cierra una unidad de trabajo en ArtTracker con verificación real, revisión del diff y commits atómicos. Usar cuando el usuario diga "cierra esto", "vamos cerrando", "commitea", "deja todo guardado" o pida convertir cambios terminados en commits; no hace push ni publica.
---

# Cerrar trabajo

Convertir una unidad autorizada en cambios verificados y commits legibles sin
absorber archivos ajenos ni artefactos generados.

## Flujo

1. Ejecutar `git status --short`, `git diff --stat` y revisar los archivos sin
   seguimiento. Si el árbol está limpio, informarlo y terminar.
2. Separar lo perteneciente a la unidad de trabajo de cambios previos o ajenos.
   Preservar todo lo que no pueda atribuirse con evidencia.
3. Ejecutar el gate proporcional:
   - `node herramientas/agentic/sync-agentic-os.mjs --check` si cambió infraestructura de
     agentes;
   - `cd app && npm run build` para producto;
   - `node --test app/src/lib/*.test.js` para lógica de dominio;
   - `node --test app/electron/*.test.cjs` para Electron o persistencia;
   - QA visual de las rutas afectadas si cambió interfaz.
4. Si falla una validación, no commitear como terminado. Reportar la evidencia
   literal y ofrecer corregir primero.
5. Proponer rebanadas conventional (`feat:`, `fix:`, `refactor:`, `docs:`,
   `test:`, `chore:`). Si hay más de tres temas independientes, mostrar el plan
   antes de ejecutar. Con una o dos unidades claras y autorización de cierre,
   proceder.
6. Usar `git add <rutas explícitas>`; nunca `git add -A` a ciegas. Verificar el
   staged diff antes de cada commit y el estado entre commits.
7. Reportar SHA, mensaje, evidencia ejecutada y pendientes. No hacer push,
   crear tags ni publicar salvo solicitud explícita.

No versionar `app/dist/`, `app/release/`, capturas, logs ni datos de QA. Un
pedido de cerrar autoriza commits locales, no acciones remotas.
