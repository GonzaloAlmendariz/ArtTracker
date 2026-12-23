---
name: steward
description: Lleva un cambio de ArtTracker desde el PR hasta la web, con el CI, los hallazgos de Codex y el sí del dueño. Usar al abrir un PR, cuando llegue un aviso de uno (CI, revisión, conflicto) y cuando digan "publica", "merge" o "súbelo".
---

# Del PR a la web

Un merge a `main` publica la app en Cloudflare en unos minutos, con el equipo dentro. No hay
un paso intermedio que permita arrepentirse.

1. **Listo para mostrar.** `herramientas/comprobar.sh` en verde y, si se ve, la lámina de
   `npm run ver -- <ruta> --comparar`.
2. **PR.** Título: "Área: qué cambia para quien usa la app", sin prefijos técnicos. En la
   descripción, qué se comprobó y qué no se pudo. Sin nombres del equipo, clientes ni
   capturas con datos reales: el repositorio es público.
3. **CI en rojo o conflicto con `main`:** arréglalo y súbelo sin preguntar. Si hubo
   conflicto, trae `main` a la rama y vuelve a comprobar lo que chocó.
4. **Hallazgos de Codex,** antes de pedir el sí. Corrige lo que sea cierto; si uno no aplica,
   responde por qué. Un detalle de estilo se responde y no se toca.
5. **Su sí.** Muéstrale la lámina y pregúntale por ese PR con una tarjeta. Si no ha visto el
   cambio, no hay nada que aprobar.
6. **Merge** con squash, y una mirada a la web cuando termine el flujo "Publicar". Durante
   unos segundos puede responder 404 o la versión anterior: espera y repite una vez.
7. **Cierra.** Una línea con el enlace del PR. Si el dueño decidió algo del producto, ya debe
   estar en `docs/producto/decisiones.md`.

En la nube se usa `gh api`; `gh pr` y `gh run` no funcionan. Si la web quedó mal, revierte el
PR primero y busca la causa después.
