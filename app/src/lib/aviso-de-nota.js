// Aviso por mensaje directo de una nota sobre una versión (versión 2, dueño
// 15 dic: «si ese documento lo sube alguien y yo comento […] también se le
// envíe como un mensaje a su privado […] con una forma de que […] lo lleve al
// documento comentado»). Arma el canal directo y el texto; lo envía la app
// con la API del chat (servicios/web/src/chat.js). Puro.
import { urlAbrirEnDrive } from './visor-drive.js';
import { responsablesDeEntregable } from './domain.js';

const ID = /^[A-Za-z0-9._:-]{1,80}$/;
const lista = (v) => (Array.isArray(v) ? v : []);
const etiqueta = (t) => String(t ?? '').replace(/[\]\n]/g, ' ').replace(/\s+/g, ' ').trim();

// El mismo canal que canalDirecto de servicios/web/src/chat-do.js.
export function canalDirectoEntre(a, b) {
  const ids = [...new Set([a, b].filter((id) => typeof id === 'string' && ID.test(id)))].sort();
  return ids.length === 2 ? `d:${ids.join('+')}` : null;
}

// A quién avisar: quien envió la versión o, si la registró coordinación, las
// personas a cargo del producto. Nunca a quien escribe la nota.
export function destinatariosDeNota(entregable, ronda, yo) {
  const ids = ronda?.enviadoPor ? [ronda.enviadoPor] : responsablesDeEntregable(entregable);
  return [...new Set(lista(ids))].filter((id) => id && id !== yo);
}

// El texto del mensaje: la pieza del entregable (abre su detalle en la app),
// la nota y el enlace al archivo en Drive (sale como tarjeta).
export function textoDeAvisoDeNota({ proyectoId, entregable, version, nota, archivo = null }) {
  const pieza = `@[${etiqueta(entregable?.nombre) || 'el entregable'}](entregable:${proyectoId}/${entregable?.id})`;
  const enDrive = urlAbrirEnDrive(archivo);
  return [`Comenté la versión ${version} de ${pieza}:`, `«${String(nota ?? '').trim()}»`, enDrive].filter(Boolean).join('\n');
}
