---
name: publicar
description: Publica cambios de ArtTracker con preflight local, push autorizado, seguimiento de CI y diagnóstico de fallos. Usar cuando el usuario diga "publica", "haz push", "sube los cambios", "publica el release" o pida revisar un CI fallido.
---

# Publicar

## Preflight

1. Confirmar repositorio, rama, remote y alcance exacto. Publicar es una acción
   externa: debe existir autorización explícita del usuario.
2. Exigir working tree limpio y commits intencionales. No mezclar cambios
   locales adicionales para "aprovechar el push".
3. Ejecutar los mismos gates disponibles localmente:
   ```bash
   node herramientas/agentic/sync-agentic-os.mjs --check
   cd app && npm run build
   node --test app/src/lib/*.test.js
   node --test app/electron/*.test.cjs
   ```
4. Si se publica un tag, verificar primero que el mismo SHA de la rama esté en
   verde y que el tag corresponda a `app/package.json`.

## Push y seguimiento

1. Hacer push solo de la rama o tag autorizado.
2. Si GitHub CLI y Actions están configurados, localizar el run del SHA con
   `gh run list` y seguirlo hasta estado terminal. No asumir éxito por haber
   aceptado el push.
3. Ante fallo, obtener `gh run view <id> --log-failed`, aislar la primera causa
   real, reproducirla localmente y no encadenar pushes especulativos.
4. Reportar SHA, destino, enlace al run o release, conclusión y duración.

Nunca usar force push, publicar tags adicionales ni crear un GitHub Release sin
que la solicitud lo cubra de forma explícita.
