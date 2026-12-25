// Una entrega, una sola línea en la conversación (25 dic 2026, CH4). Cada paso del
// día (enviada, en revisión, con observaciones, visto bueno) llega como un aviso
// que trae también los anteriores: la conversación muestra el último y, al
// tocarlo, todos con su hora. Lo usan el servidor (guarda) y la app (dibuja).
// Sin React.
import { fmtCorto } from './domain.js';

export const PASOS_DE_ENTREGA = Object.freeze({
  enviada: 'Enviada', revision: 'En revisión', observaciones: 'Con observaciones', visto_bueno: 'Visto bueno', entregada: 'Entregada',
});
export const MAX_PASOS = 40;

const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// Lo que dice un aviso de su entrega: { id, nombre, proyecto?, paso, version?, plazo?, detalle? } o null.
export function entregaValida(e) {
  const id = texto(e?.id, 170);
  const nombre = texto(e?.nombre, 200);
  if (!/^[^/\s]+\/[^/\s]+$/.test(id) || !nombre || !Object.hasOwn(PASOS_DE_ENTREGA, e.paso)) return null;
  const version = Number(e.version);
  return {
    id, nombre, paso: e.paso,
    ...(texto(e.proyecto, 200) ? { proyecto: texto(e.proyecto, 200) } : {}),
    ...(Number.isInteger(version) && version > 0 ? { version } : {}),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(e.plazo ?? '') ? { plazo: e.plazo } : {}),
    ...(texto(e.detalle, 3000) ? { detalle: texto(e.detalle, 3000) } : {}),
  };
}

// La línea con el paso nuevo al final. `previos`: los pasos que ya tenía ese día.
export function lineaDeEntrega({ id, nombre, proyecto, ...paso }, previos, { mensajeId, en, autorId = null, autorNombre = null }) {
  return {
    id, nombre, ...(proyecto ? { proyecto } : {}),
    pasos: [...(Array.isArray(previos) ? previos : []), {
      ...paso, mensaje: mensajeId, en, ...(autorId ? { autorId } : {}), ...(autorNombre ? { autorNombre } : {}),
    }].slice(-MAX_PASOS),
  };
}

// Los avisos que una línea posterior ya reúne no se dibujan aparte.
export function sinPasosReunidos(mensajes) {
  const reunidos = new Set((mensajes ?? []).flatMap((m) => (m?.entrega?.pasos ?? []).map((p) => p.mensaje).filter((id) => id !== m.id)));
  return reunidos.size ? mensajes.filter((m) => !reunidos.has(m.id)) : mensajes;
}

export const textoDePaso = (p) => `${PASOS_DE_ENTREGA[p?.paso] ?? 'Actualizada'}${p?.plazo ? `, hasta el ${fmtCorto(p.plazo)}` : ''}`;
