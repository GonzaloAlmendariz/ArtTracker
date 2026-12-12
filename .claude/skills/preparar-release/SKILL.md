---
name: preparar-release
description: Prepara un corte distribuible de ArtTracker con árbol limpio, gates completos, versión sincronizada, notas, paquete Electron e integridad verificable. Usar cuando el usuario pida "prepara release", "saca la versión", "empaqueta para entregar" o un corte final; no publica sin autorización explícita.
---

# Preparar release

## Flujo

1. Exigir un árbol limpio. Si hay una unidad terminada sin commitear, usar
   `cerrar-trabajo`; si hay cambios ajenos, detener el corte y explicarlos.
2. Determinar la versión desde `app/package.json`, fuente canónica. Mantener
   sincronizado `app/package-lock.json` y cualquier superficie visible que ya
   muestre la versión.
3. Ejecutar el gate completo:
   ```bash
   node herramientas/agentic/sync-agentic-os.mjs --check
   cd app && npm run build
   node --test app/src/lib/*.test.js
   node --test app/electron/*.test.cjs
   ```
   Si hubo UI, validar las rutas críticas en el navegador integrado y comprobar
   que la consola no tenga errores ni advertencias nuevas.
4. Usar `notas-parche` para redactar el corte desde commits reales. No inventar
   funcionalidades ni traducir detalles internos al usuario final.
5. Actualizar versión y notas, repetir los gates que puedan verse afectados y
   crear un commit `release: prepara corte X.Y.Z` si el usuario autorizó el
   corte.
6. Empaquetar con `cd app && npm run empaquetar`. Verificar el ZIP esperado con
   `unzip -tq`, tamaño y `shasum -a 256`; confirmar que `app.asar` contiene los
   marcadores funcionales relevantes al corte.
7. Crear `vX.Y.Z` solo como parte de un pedido explícito de release. Antes de
   hacer push o publicar el tag, solicitar autorización separada o usar
   `publicar` si el usuario ya la dio.

Reportar versión, commit/tag local, comandos y resultados, ruta del paquete,
tamaño, SHA-256 y limitaciones. El paquete macOS actual no está firmado; no
presentarlo como notarizado.
