// Por qué un proyecto pide atención, con nombre y fecha (dueño, 25 dic 2026):
// "Va por detrás del plan" obligaba a abrirlo para saber qué pasaba.
import { diffDays, entregableCerrado, fmtCorto, rangoMicro } from './domain.js';
import { esperaActiva } from './esperas.js';
import { respuestasSemana } from './pregunta-semanal.js';
import { entregableVencido, plazoVigente } from './revision.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
// La respuesta de una semana vale hasta que sale la pregunta siguiente.
const VIGENCIA_RESPUESTA = 10;
const PESO = { entrega: 200, espera: 100, actividad: 0 };

// Lo vencido del proyecto, lo más urgente primero: entregas, respuestas que no
// llegan y actividades. Una entrega y la actividad que la produce son una sola.
export function causasDeProyecto(data, proyecto, hoy) {
  const causas = [];
  const dichas = new Set();
  const macroDe = new Map(lista(data.micros).map((mi) => [mi.id, mi.macroId]));
  for (const e of lista(proyecto.entregables)) {
    if (entregableCerrado(e) || e.noAplica || !entregableVencido(e, hoy)) continue;
    const fecha = plazoVigente(e)?.fecha ?? e.fecha;
    for (const id of [e.macroId, e.microId, macroDe.get(e.microId)]) if (id) dichas.add(id);
    causas.push({ tipo: 'entrega', id: e.id, fecha, texto: `${e.nombre} vencía el ${fmtCorto(fecha)}` });
  }
  const micros = lista(data.micros).filter((mi) => mi.proyectoId === proyecto.id);
  const conPasos = new Set(micros.filter((mi) => mi.estado !== 'hecha').map((mi) => mi.macroId).filter(Boolean));
  const actividades = [
    ...lista(data.macros).filter((m) => m.proyectoId === proyecto.id && !conPasos.has(m.id)).map((a) => ({ a, fin: a.fin })),
    ...micros.filter((mi) => mi.fecha).map((a) => ({ a, fin: rangoMicro(a).fin })),
  ];
  const macros = new Map(lista(data.macros).map((m) => [m.id, m.nombre]));
  for (const { a, fin } of actividades) {
    if (a.estado === 'hecha' || dichas.has(a.id)) continue;
    if (esperaActiva(a)) {
      const { de, hasta } = a.espera;
      if (hasta && hasta < hoy) causas.push({ tipo: 'espera', id: a.id, fecha: hasta, texto: `Falta la respuesta de ${de || 'quien la debe'} desde el ${fmtCorto(hasta)}` });
    } else if (fin && fin < hoy) {
      const de = macros.get(a.macroId);
      causas.push({ tipo: 'actividad', id: a.id, fecha: fin, texto: `${a.nombre}${de ? ` de ${de}` : ''} terminaba el ${fmtCorto(fin)}` });
    }
  }
  const peso = (c) => PESO[c.tipo] + Math.min(90, diffDays(c.fecha, hoy));
  return causas.sort((a, b) => peso(b) - peso(a) || a.fecha.localeCompare(b.fecha));
}

export const textoDeCausas = (causas) => (!causas.length ? null
  : `${causas[0].texto}${causas.length > 1 ? `. ${causas.length - 1} ${causas.length === 2 ? 'atraso más' : 'atrasos más'}` : ''}`);

// Lo último que respondió cada persona, si no va bien. "Trabada" primero.
export function avisosDelEquipo(data, proyectoId, hoy) {
  const ultima = new Map();
  for (const r of respuestasSemana(data)) {
    if (r.proyectoId !== proyectoId || r.semana > hoy || diffDays(r.semana, hoy) >= VIGENCIA_RESPUESTA) continue;
    if (!ultima.has(r.personaId) || ultima.get(r.personaId).semana < r.semana) ultima.set(r.personaId, r);
  }
  return [...ultima.values()]
    .filter((r) => r.estado !== 'bien')
    .map((r) => ({ ...r, persona: lista(data.responsables).find((p) => p.id === r.personaId) }))
    .filter((r) => r.persona)
    .sort((a, b) => Number(b.estado === 'trabada') - Number(a.estado === 'trabada'));
}
