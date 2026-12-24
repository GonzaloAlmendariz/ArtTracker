// Conversación de un entregable (tanda 6, parte A): los mensajes que se
// cruzan sobre un entregable, junto a sus versiones. Es la conversación de la
// versión 1; el chat del equipo llega en la versión 2 y usará estas mismas
// piezas. Se guarda en `entregable.conversacion` (lista de mensajes):
//   { id, en, autorId?, texto, ronda?, observacionId?, borradoEn? }
// `observacionId`: la observación sobre la que se pregunta o se responde. Es el
// mismo mensaje, que se lee debajo de ella y en la conversación.
// `ronda` es la versión que corría cuando se escribió. Borrar no quita el
// mensaje: deja «Mensaje borrado» en su lugar, para que la conversación se
// siga entendiendo. Lógica pura: productores (data) => data.
import { uid } from './domain.js';
import { conservarDesconocidos } from './campos-desconocidos.js';

export const MAX_TEXTO_MENSAJE = 2000;
export const MAX_MENSAJES = 300;
const CAMPOS_MENSAJE = ['id', 'en', 'autorId', 'texto', 'ronda', 'observacionId', 'borradoEn'];

const lista = (v) => (Array.isArray(v) ? v : []);
const instante = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null);
const textoLimpio = (v) => (typeof v === 'string'
  ? v.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_TEXTO_MENSAJE)
  : '');

export function normalizarMensaje(m) {
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !m.id) return null;
  const en = instante(m.en);
  const borradoEn = instante(m.borradoEn);
  const texto = borradoEn ? '' : textoLimpio(m.texto);
  if (!en || (!texto && !borradoEn)) return null;
  const ronda = Number.isInteger(m.ronda) && m.ronda > 0 ? m.ronda : null;
  return conservarDesconocidos(m, CAMPOS_MENSAJE, {
    id: m.id,
    en,
    ...(typeof m.autorId === 'string' && m.autorId ? { autorId: m.autorId } : {}),
    texto,
    ...(ronda ? { ronda } : {}),
    ...(typeof m.observacionId === 'string' && m.observacionId ? { observacionId: m.observacionId } : {}),
    ...(borradoEn ? { borradoEn } : {}),
  });
}

// Los mensajes de un entregable, del más antiguo al más reciente.
export function mensajesDe(entregable) {
  return lista(entregable?.conversacion)
    .map(normalizarMensaje)
    .filter(Boolean)
    .sort((a, b) => a.en.localeCompare(b.en));
}

const cambiarEntregable = (d, proyectoId, entregableId, cambiar) => {
  let cambio = false;
  const proyectos = lista(d?.proyectos).map((p) => {
    if (p.id !== proyectoId) return p;
    const entregables = lista(p.entregables).map((e) => {
      if (e.id !== entregableId) return e;
      const siguiente = cambiar(e);
      if (siguiente !== e) cambio = true;
      return siguiente;
    });
    return cambio ? { ...p, entregables } : p;
  });
  return cambio ? { ...d, proyectos } : d;
};

const rondaActual = (e) => {
  const rondas = lista(e?.rondas).filter((r) => r && instante(r.enviadoEn));
  return rondas.length || null;
};

// La versión que trae esa observación; null si no existe.
const rondaDeObservacion = (e, observacionId) => {
  const i = lista(e?.rondas).findIndex((r) => lista(r?.observaciones).some((o) => o?.id === observacionId));
  return i < 0 ? null : i + 1;
};

// Lo preguntado y respondido sobre un punto, que puede reunir varias
// observaciones guardadas.
export const preguntasDe = (entregable, ids) => mensajesDe(entregable).filter((m) => m.observacionId && ids.includes(m.observacionId));

// Escribe un mensaje. `autorId` es quien escribe (la persona de la sesión o
// el perfil de la app); sin él queda sin autor, nunca a nombre de otro.
// `ronda` (opcional): la versión que se comenta desde su visor, si no es la
// que corre.
export const comentarEntregable = ({
  proyectoId, entregableId, texto, autorId = null, fecha = new Date().toISOString(), id = uid('msj'), ronda: elegida = null, observacionId = null,
}) => (d) => {
  const limpio = textoLimpio(texto);
  if (!limpio || !instante(fecha)) return d;
  return cambiarEntregable(d, proyectoId, entregableId, (e) => {
    const actual = rondaActual(e);
    const ronda = Number.isInteger(elegida) && elegida > 0 && actual && elegida <= actual ? elegida : actual;
    const deQue = observacionId ? rondaDeObservacion(e, observacionId) : null;
    const mensaje = {
      id, en: fecha, ...(autorId ? { autorId } : {}), texto: limpio,
      ...(deQue ? { ronda: deQue, observacionId } : ronda ? { ronda } : {}),
    };
    return { ...e, conversacion: [...lista(e.conversacion), mensaje].slice(-MAX_MENSAJES) };
  });
};

// Borra un mensaje: queda su lugar con «Mensaje borrado». Si se pasa
// `autorId`, solo borra un mensaje de esa persona.
export const borrarMensaje = ({ proyectoId, entregableId, mensajeId, autorId = undefined, fecha = new Date().toISOString() }) => (d) => (
  cambiarEntregable(d, proyectoId, entregableId, (e) => {
    const actual = lista(e.conversacion).find((m) => m?.id === mensajeId);
    if (!actual || actual.borradoEn) return e;
    if (autorId !== undefined && (actual.autorId ?? null) !== (autorId ?? null)) return e;
    return {
      ...e,
      conversacion: lista(e.conversacion).map((m) => (m?.id === mensajeId ? { ...m, texto: '', borradoEn: fecha } : m)),
    };
  })
);

// Cuántos mensajes (sin contar los borrados) y el último, para un resumen.
export function resumenConversacion(entregable) {
  const vivos = mensajesDe(entregable).filter((m) => !m.borradoEn);
  return { total: vivos.length, ultimo: vivos.at(-1) ?? null };
}
