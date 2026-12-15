// Versión mínima para escribir. El Worker se publica junto con dist-nube (la
// app que sirve), así que por omisión es la versión con que se construyó esa
// app: una pestaña o PWA abierta con una versión anterior no puede guardar
// encima con su forma vieja de los datos. VERSION_MINIMA (variable del Worker)
// la fija a mano; una inválida se ignora. Solo se bloquean las escrituras de la
// app (PUT /api/datos, POST /api/cambios, POST /api/operaciones); las
// lecturas, /api/v1 y /mcp no.
import paqueteApp from '../../../app/package.json' with { type: 'json' };
import { versionValida } from '../../../app/src/lib/version-app.js';

export const VERSION_SERVIDA = paqueteApp.version;
export function versionMinima(env) {
  const fijada = String(env?.VERSION_MINIMA ?? '').trim();
  return versionValida(fijada) ? fijada : VERSION_SERVIDA;
}
