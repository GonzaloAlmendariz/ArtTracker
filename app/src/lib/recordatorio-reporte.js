// El reporte del día se recuerda dentro de la app a la hora que diga Ajustes
// (dueño, 23 dic: «normalmente lo lleno a las 4:30, entonces a esa hora podría
// mandar un recordatorio»). Solo a coordinación, un día que se trabaja y si
// todavía no está escrito. No manda correos ni avisos al teléfono.
import { esDiaDeCierre } from './cierre-dia.js';
import { leerEspacio } from './espacio.js';
import { diaDeTrabajo, diaEnLima, horaEnLima } from './momento-dia.js';

export const reporteEscrito = (data, fecha) => (data?.bitacora ?? []).some((n) => n.tipo === 'reporte' && n.fecha === fecha && String(n.texto ?? '').trim());

// La fecha del reporte que falta escribir ahora, o null.
export function reportePorEscribir(data, ahora = new Date()) {
  if (!data) return null;
  const { aviso, hora } = leerEspacio(data).reporteDia;
  const fecha = diaDeTrabajo(ahora);
  if (!aviso || !esDiaDeCierre(data, fecha) || reporteEscrito(data, fecha)) return null;
  // De madrugada sigue siendo el día anterior: la hora ya pasó.
  return diaEnLima(ahora) !== fecha || horaEnLima(ahora) >= hora ? fecha : null;
}

// ¿Hay un diálogo abierto o un campo con el cursor? Ahí un aviso estorba.
export function hayAlgoAMedias(documento) {
  if (documento.querySelector('dialog[open]')) return true;
  const activo = documento.activeElement;
  return Boolean(activo?.matches?.('input, textarea, select, [contenteditable="true"]'));
}
