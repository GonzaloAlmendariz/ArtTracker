// Acciones en lote del Plan (U8, decisión del dueño 2026-09-26): sobre varias
// macros y micros a la vez, cambiar el responsable, el esfuerzo o mover las
// fechas N días. `resumenLote` dice qué se aplica y qué no (antes de tocar
// nada); `aplicarLote` es el mutador, compuesto con updMacro / updMicro para
// respetar las mismas reglas que la edición de una sola actividad.
import { addDays, nivelDeEsfuerzo, responsablesDeActividad } from './domain.js';
import { updMacro, updMicro } from './mutators.js';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function piezas(data, items) {
  const macros = new Map((data?.macros ?? []).map((m) => [m.id, m]));
  const micros = new Map((data?.micros ?? []).map((mi) => [mi.id, mi]));
  return items
    .map(({ kind, id }) => ({ kind, actividad: kind === 'macro' ? macros.get(id) : micros.get(id) }))
    .filter((pieza) => pieza.actividad);
}

// Qué cambia en cada pieza (sin aplicar). Mover una macro arrastra sus micros
// no seleccionadas, para que no queden fuera de ella.
export function planDeLote(data, items, cambio) {
  const lista = piezas(data, items);
  const seleccionadas = new Set(lista.map((p) => `${p.kind}:${p.actividad.id}`));
  const cambios = [];
  const omitidas = [];
  for (const { kind, actividad } of lista) {
    if (cambio.tipo === 'responsable') {
      const actuales = responsablesDeActividad(actividad);
      if (actuales.length === 1 && actuales[0] === cambio.responsableId) continue;
      cambios.push({ kind, id: actividad.id, patch: { responsableIds: [cambio.responsableId] } });
    } else if (cambio.tipo === 'esfuerzo') {
      const nivel = nivelDeEsfuerzo(cambio.esfuerzo);
      if (nivel === null) continue;
      if (kind === 'macro' && (data.micros ?? []).some((mi) => mi.macroId === actividad.id)) {
        omitidas.push({ nombre: actividad.nombre, motivo: 'su esfuerzo se define en sus micros' });
        continue;
      }
      cambios.push({ kind, id: actividad.id, patch: { esfuerzo: nivel, esfuerzoPorResponsable: null } });
    } else if (cambio.tipo === 'mover') {
      const dias = Math.trunc(Number(cambio.dias));
      if (!dias) continue;
      if (kind === 'macro') {
        cambios.push({ kind, id: actividad.id, patch: { inicio: addDays(actividad.inicio, dias), fin: addDays(actividad.fin, dias) } });
        for (const mi of (data.micros ?? []).filter((x) => x.macroId === actividad.id && !seleccionadas.has(`micro:${x.id}`))) {
          cambios.push({ kind: 'micro', id: mi.id, patch: { fecha: addDays(mi.fecha, dias) }, arrastrada: true });
        }
      } else {
        cambios.push({ kind, id: actividad.id, patch: { fecha: addDays(actividad.fecha, dias) } });
      }
    }
  }
  // Una micro que llega por su macro y además estaba seleccionada se mueve una vez.
  const unicos = [...new Map(cambios.map((c) => [`${c.kind}:${c.id}`, c])).values()];
  return { cambios: unicos, omitidas, total: lista.length };
}

export const aplicarLote = (items, cambio) => (d) => {
  const { cambios } = planDeLote(d, items, cambio);
  return cambios.reduce((acc, c) => (c.kind === 'macro' ? updMacro(c.id, c.patch) : updMicro(c.id, c.patch))(acc), d);
};

export function resumenLote(data, items, cambio) {
  const { cambios, omitidas, total } = planDeLote(data, items, cambio);
  const propias = cambios.filter((c) => !c.arrastrada);
  const macros = propias.filter((c) => c.kind === 'macro').length;
  const micros = propias.filter((c) => c.kind === 'micro').length;
  const arrastradas = cambios.filter((c) => c.arrastrada).length;
  const quienes = [macros && plural(macros, 'macro', 'macros'), micros && plural(micros, 'micro', 'micros')].filter(Boolean).join(' y ');
  let accion = '';
  if (cambio.tipo === 'responsable') {
    const persona = (data.responsables ?? []).find((r) => r.id === cambio.responsableId);
    accion = `${micros + macros === 1 ? 'pasa' : 'pasan'} a ${persona?.nombre ?? 'la persona elegida'}`;
  } else if (cambio.tipo === 'esfuerzo') {
    accion = `${micros + macros === 1 ? 'queda' : 'quedan'} con esfuerzo ${nivelDeEsfuerzo(cambio.esfuerzo)} de 10`;
  } else if (cambio.tipo === 'mover') {
    const dias = Math.trunc(Number(cambio.dias));
    accion = `se ${micros + macros === 1 ? 'mueve' : 'mueven'} ${plural(Math.abs(dias), 'día', 'días')} ${dias > 0 ? 'después' : 'antes'}`;
  }
  const partes = [];
  if (cambios.length) partes.push(`${quienes || plural(arrastradas, 'micro', 'micros')} ${accion}`);
  if (arrastradas && (macros || micros)) partes.push(`con ${plural(arrastradas, 'micro', 'micros')} de sus macros`);
  if (omitidas.length) partes.push(`sin cambio: ${omitidas.map((o) => `«${o.nombre}» (${o.motivo})`).join(', ')}`);
  return {
    aplica: cambios.length > 0,
    cambios: cambios.length,
    omitidas: omitidas.length,
    total,
    texto: cambios.length ? partes.join(' · ') : (omitidas.length ? partes.join(' · ') : 'Nada que cambiar: ya estaban así.'),
  };
}
