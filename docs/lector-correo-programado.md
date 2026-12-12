# Lector de correo programado (diseño, 12 dic 2026)

Estado: **diseño**. La pista de proyecto y `idExterno` ya están en PR 44.
Lo demás (el alcance `proponer` y los lectores de ejemplo) espera el visto
bueno.

## Qué resuelve

La app quedó en octubre mientras el trabajo real seguía por correo. Allí se
renegocian fechas, se envían entregas, el cliente da su conformidad y llegan
los partes de campo y los TDR nuevos. Ya existe la pieza que lee un correo y
propone cambios (`POST /correo`, herramienta MCP `leer_correo`), y también la
bandeja donde esos cambios esperan el visto bueno (`propuestas.crear`).

Falta que alguien pase a revisar los correos solo, cada cierto tiempo, sin
que Gonzalo tenga que pegarlos.

## Principios

- **Opcional y apagado por omisión.** La app funciona igual sin el lector.
- **Sin atarlo a Gmail ni a Claude en el núcleo.** El núcleo no sabe de dónde
  vienen los correos. Los trae un lector externo:
  - un guion de Google Apps Script en la cuenta de Gonzalo;
  - una tarea programada de cualquier agente con su conector de correo;
  - n8n, Zapier, un cron.
  El lector solo usa la API o el MCP públicos.
- **Nada se aplica solo.** El lector deja propuestas en la bandeja y solo
  Gonzalo las acepta, desde la app (`propuestas.aceptar` es solo interfaz).
- **Solo lo etiquetado.** El lector lee los correos que Gonzalo etiqueta.
  Nunca recorre la bandeja entera.
- **Mínimo privilegio.** La clave del lector solo puede leer y proponer.

## Cómo funciona

```
Gmail (etiqueta «ArtTracker/FIC»)  ─┐
Outlook, otro buzón, reenvíos      ─┼─▶ lector externo (cada 1–2 h)
                                    │      1. lista correos nuevos de la etiqueta
                                    │      2. POST /correo { texto, asunto, fecha, de, enlace, idExterno, proyectoId }
                                    │      3. POST /lote [propuestas.crear …]   (clave «proponer»)
                                    │      4. guarda su cursor (último idExterno visto)
                                    ▼
                         Bandeja «Desde tu correo» en Hoy → Gonzalo acepta o descarta
```

1. **Etiqueta por proyecto.** La etiqueta es `ArtTracker/<código>` (por
   ejemplo, `ArtTracker/FIC`). El lector convierte el código en el
   `proyectoId` con `GET /proyectos` y lo manda como pista.
   - Con la pista, `propuestasDeCorreo` no adivina el proyecto por el asunto.
   - La etiqueta `ArtTracker/nuevo` es para TDR o invitaciones: no lleva
     pista y siempre da `nuevo_proyecto`.
2. **Sin duplicados.** Cada correo lleva un `idExterno` (el id del mensaje en
   su buzón), que viaja en `evidencia.idExterno`.
   - `propuestas.crear` rechaza con `sin_efecto` la misma propuesta (mismo
     tipo y mismas operaciones) con el mismo `idExterno`, aunque ya se haya
     aceptado o descartado. Si un correo da otra propuesta distinta (una
     entrega y un parte de campo), esa sí entra.
   - Así, si el lector se cae y relee, no se duplica nada.
   - El cursor queda del lado del lector. El núcleo no guarda estado del
     buzón.
3. **Tope por corrida.** Hasta 20 correos y 50 propuestas por corrida. Si hay
   más, se siguen en la próxima.

## Cambios en el núcleo (un PR pequeño, frente C)

| Pieza | Cambio |
|---|---|
| `correo.js` | Acepta `proyectoId` (pista) e `idExterno`; con la pista no adivina el proyecto |
| `propuestas.js` / `propuestas.crear` | `evidencia.idExterno` (máx. 200), con rechazo por duplicado |
| `http.js` / `mcp.js` | `POST /correo` y `leer_correo` pasan los dos campos nuevos |
| Claves (frente A, `web/src/modulos.js`) | Nuevo alcance `proponer`: lee y solo puede pedir `propuestas.crear` (el servicio lo filtra por nombre de operación) |
| `docs/api.md` | Sección «Lector programado» con el contrato |

Lo del frente A se le pide por mensaje: no se tocan sus archivos.

## Lectores de ejemplo (fuera del núcleo, en `docs/lectores/`)

- **Google Apps Script** (`gmail-apps-script.js`). Corre en la cuenta de
  Gonzalo con un disparador cada hora.
  - Lee las etiquetas `ArtTracker/*`.
  - Guarda el cursor y la clave en Propiedades del guion.
  - No necesita servidores ni a Claude.
- **Encargo para un agente** (`agente-programado.md`). Es el texto de una
  tarea programada para cualquier agente con conector de correo y con el MCP
  de ArtTracker. Hace los mismos pasos: `leer_correo` y luego
  `propuestas_crear`, sin aplicar nada.

## Lo que no hace

- No lee correos sin etiqueta ni adjuntos. Los adjuntos quedan para una
  segunda vuelta, si hace falta, y solo con su nombre de archivo como
  evidencia.
- No responde correos ni crea borradores.
- No guarda el cuerpo completo: la evidencia lleva asunto, fecha, remitente,
  enlace y la frase que motivó la propuesta (máx. 1000 caracteres).

## Para decidir

1. ¿Etiqueta por proyecto (`ArtTracker/FIC`) o una sola (`ArtTracker`) con
   el proyecto adivinado por el asunto? Recomiendo la etiqueta por proyecto:
   es más segura y Gonzalo ya ordena los correos por proyecto.
2. ¿Apps Script como lector por omisión? Recomiendo que sí: corre en su
   cuenta, es gratis y no depende de ningún agente.
