# Loops de reparación de ArtTracker

Usar este protocolo para features, regresiones y refactors no triviales.

## Scope lock

Registrar antes de editar:

```text
SCOPE LOCK
Módulo:
Archivos previstos:
Explícitamente fuera:
Riesgo principal:
Validación mínima:
Stopping rule:
```

Preservar cambios ajenos detectados por `git status --short`. Si aparece un
tema fuera del alcance, anotarlo como pendiente; no incorporarlo de forma
silenciosa.

## Contrato de iteración

Cada iteración debe identificar:

1. comportamiento observado o necesidad concreta;
2. hipótesis o decisión de diseño;
3. cambio focalizado y archivos afectados;
4. comando o recorrido visual usado como evidencia;
5. resultado y diferencia respecto del estado anterior;
6. siguiente acción o stopping rule alcanzada.

## Gates proporcionales

- UI/CSS: build, ruta afectada en navegador, viewport pertinente y consola.
- Dominio: tests focalizados y luego `node --test app/src/lib/*.test.js`.
- Electron/persistencia: `node --test app/electron/*.test.cjs`.
- Release: todos los anteriores, sincronía del agentic OS, empaquetado e
  integridad del ZIP.
- Documentación/skills: sincronizador y pruebas del agentic OS; no empaquetar la
  aplicación si no cambió producto.

Detener cuando el comportamiento acordado esté demostrado, no existan errores
nuevos y los pendientes fuera de alcance estén registrados.
