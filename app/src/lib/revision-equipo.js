// Lo que el equipo puede hacer sobre sus productos (tanda 7, «abrir la app al
// equipo»; plan v1 › tanda 4): enviar una versión, retirarla mientras nadie
// la tomó y marcar una observación como atendida. Coordinación la confirma
// después con marcarObservacion (mutators.js), que la pasa a «resuelta».
//
// Lógica pura: productores (data) => data. Si algo no corresponde, devuelven
// el mismo objeto y el catálogo lo informa como error.
//
// Campos nuevos (pasan sin tocar en versiones viejas, campos-desconocidos.js):
//   ronda.estadoAntes          estado del producto antes de enviarlo, para
//                              devolverlo así si se retira el envío
//   ronda.planAntes            actividades que el envío dejó hechas y cómo
//                              estaban, para lo mismo (mutators.js)
//   observacion.atendidaEn     instante en que el equipo la marcó atendida
//   observacion.atendidaPor    persona que la marcó
import { normalizarPiezas } from './piezas-de-entrega.js';
import { marcarListoParaRevision, updMicro, updSub } from './mutators.js';
import { MAX_RESPUESTA, rondaAbierta } from './revision.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const entregableDe = (d, pid, id) => lista(d?.proyectos).find((p) => p.id === pid)?.entregables?.find((e) => e.id === id) ?? null;

// ¿Se puede retirar el envío? Solo la última ronda, abierta, que nadie empezó
// a revisar y que envió esta misma persona.
export function envioRetirable(entregable, personaId) {
  const abierta = rondaAbierta(entregable);
  if (!abierta || abierta.revisionDesde || !personaId) return false;
  return abierta.enviadoPor === personaId;
}

export const enviarVersion = ({ proyectoId, entregableId, personaId, fecha, archivo = null, pauta = null, adjuntos = null, cambios = '', noVa = null }) => (d) => {
  const e = entregableDe(d, proyectoId, entregableId);
  if (!e) return d;
  const faltan = normalizarPiezas(noVa);
  const estadoAntes = e.estado ?? 'pendiente';
  const abierto = marcarListoParaRevision({ proyectoId, entregableId, enviadoPor: personaId, fecha, archivo, adjuntos, cambios })(d);
  if (abierto === d) return d;
  const nuevo = entregableDe(abierto, proyectoId, entregableId);
  const rondas = nuevo.rondas.map((r, i) => (i === nuevo.rondas.length - 1
    ? { ...r, estadoAntes, ...(Array.isArray(pauta) && pauta.length ? { pauta } : {}), ...(faltan.length ? { noVa: faltan } : {}) }
    : r));
  return updSub(proyectoId, 'entregables', entregableId, { rondas })(abierto);
};

export const retirarEnvio = ({ proyectoId, entregableId, personaId }) => (d) => {
  const e = entregableDe(d, proyectoId, entregableId);
  if (!e || !envioRetirable(e, personaId)) return d;
  const rondas = e.rondas.slice(0, -1);
  const ultima = e.rondas.at(-1);
  const estado = ultima.estadoAntes && ultima.estadoAntes !== 'en_revision' ? ultima.estadoAntes : 'en_curso';
  // Lo que el envío dejó hecho en el plan (el borrador) vuelve a como estaba.
  const conPlan = lista(ultima.planAntes).reduce((x, paso) => (
    lista(x.micros).some((mi) => mi.id === paso?.id && mi.estado === 'hecha') ? updMicro(paso.id, { estado: paso.estado })(x) : x), d);
  const cambiado = updSub(proyectoId, 'entregables', entregableId, { rondas, estado })(conPlan);
  if (rondas.length || cambiado === conPlan) return cambiado;
  // updSub fusiona y omite una lista vacía: sin rondas, se quitan aquí.
  return {
    ...cambiado,
    proyectos: cambiado.proyectos.map((p) => (p.id !== proyectoId ? p : {
      ...p,
      entregables: p.entregables.map((x) => {
        if (x.id !== entregableId) return x;
        const { rondas: _r, ...sinRondas } = x;
        return sinRondas;
      }),
    })),
  };
};

// La ronda devuelta más reciente con esa observación (o la pedida por número).
function rondaConObservacion(e, observacionId, n = null) {
  const rondas = lista(e?.rondas);
  for (let i = rondas.length - 1; i >= 0; i -= 1) {
    const r = rondas[i];
    if (n != null && (r.n ?? i + 1) !== n) continue;
    if (r.resultado === 'comentarios' && lista(r.observaciones).some((o) => o.id === observacionId)) return i;
  }
  return -1;
}

export function observacionDe(entregable, observacionId, n = null) {
  const i = rondaConObservacion(entregable, observacionId, n);
  return i < 0 ? null : entregable.rondas[i].observaciones.find((o) => o.id === observacionId);
}

export const marcarAtendida = ({ proyectoId, entregableId, observacionId, ronda = null, personaId, atendida = true, respuesta = null, fecha }) => (d) => {
  const e = entregableDe(d, proyectoId, entregableId);
  const i = rondaConObservacion(e, observacionId, ronda);
  if (i < 0) return d;
  const actual = e.rondas[i].observaciones.find((o) => o.id === observacionId);
  const dicho = respuesta === null ? null : String(respuesta).trim().slice(0, MAX_RESPUESTA);
  if (actual.estado === 'resuelta') return d;
  if (Boolean(actual.atendidaEn) === atendida && !(atendida && dicho !== null && dicho !== (actual.respuesta ?? ''))) return d;
  const observaciones = e.rondas[i].observaciones.map((o) => {
    if (o.id !== observacionId) return o;
    const { atendidaEn: _a, atendidaPor: _p, respuesta: antes, ...resto } = o;
    if (!atendida) return resto;
    const queda = dicho ?? antes;
    // Escribir la respuesta después no cambia cuándo se marcó.
    return { ...resto, atendidaEn: o.atendidaEn ?? fecha, atendidaPor: o.atendidaPor ?? personaId, ...(queda ? { respuesta: queda } : {}) };
  });
  const rondas = e.rondas.map((r, j) => (j === i ? { ...r, observaciones } : r));
  return updSub(proyectoId, 'entregables', entregableId, { rondas })(d);
};
