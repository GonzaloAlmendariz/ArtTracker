// Una macro termina sola cuando ya no queda nada dentro (dueño, 23 dic: dio
// el visto bueno, envió el producto y la macro seguía en «Atrasado» de Hoy).
// Lectura pura; quien la cierra y la reabre es mutators.js.
import { bloqueoFinalizacionActividad, hoyISO, rangoMicro } from './domain.js';
import { esperaActiva } from './esperas.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

// Sus micros están hechas, sus productos entregados y el plan llega hasta su
// final. Si las micros se acaban antes y la macro aún tiene días por delante,
// puede que falte escribir lo que sigue: esa se cierra a mano.
export function macroSinNadaPendiente(data, macroId, hoy = hoyISO()) {
  const macro = lista(data?.macros).find((m) => m.id === macroId);
  if (!macro || macro.estado === 'hecha' || esperaActiva(macro)) return false;
  const micros = lista(data?.micros).filter((mi) => mi.macroId === macroId);
  if (!micros.some((mi) => !mi.noAplica) || micros.some((mi) => mi.estado !== 'hecha' || bloqueoFinalizacionActividad(data, 'micro', mi.id).bloqueada)) return false;
  if (bloqueoFinalizacionActividad(data, 'macro', macroId).bloqueada) return false;
  return macro.fin <= hoy || micros.some((mi) => mi.fecha && rangoMicro(mi).fin >= macro.fin);
}
