// Lo que la lista del Plan dice de un vistazo: cuánto va hecho, qué toca hasta
// el viernes, qué se entrega ahora y qué parte de un nombre ya la dice su macro.
import { addDays, diffDays, entregableCerrado, entregablePorDefinir, fmtCorto, parseISO, rangoMicro } from './domain.js';

// El viernes de esta semana; en fin de semana, el que viene.
export function viernesDe(hoy) {
  const dia = parseISO(hoy).getDay();
  return addDays(hoy, dia === 6 ? 6 : 5 - dia);
}

// Las actividades que se cuentan: las micros y las macros que no tienen.
const hojas = (macros, micros) => [
  ...macros.filter((m) => !micros.some((x) => x.macroId === m.id)).map((x) => ({ x, fin: x.fin })),
  ...micros.map((x) => ({ x, fin: rangoMicro(x).fin })),
];

// { hechas, total, viernes, ids, entrega }: `ids`, lo abierto que termina hasta
// el viernes, con lo vencido.
export function cifrasDelPlan(proyecto, macros, micros, hoy) {
  const todas = hojas(macros, micros).filter(({ x }) => !x.noAplica);
  const viernes = viernesDe(hoy);
  const entrega = (proyecto.entregables ?? [])
    .filter((e) => e.fecha >= hoy && !entregableCerrado(e) && !e.noAplica && !entregablePorDefinir(e))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))[0] ?? null;
  return {
    hechas: todas.filter(({ x }) => x.estado === 'hecha').length, total: todas.length, viernes, entrega,
    ids: new Set(todas.filter(({ x, fin }) => x.estado !== 'hecha' && fin && fin <= viernes).map(({ x }) => x.id)),
  };
}

export const avanceDeMacro = (micros) => {
  const cuentan = micros.filter((x) => !x.noAplica);
  return { hechas: cuentan.filter((x) => x.estado === 'hecha').length, total: cuentan.length };
};

// "22 dic", "22 y 23 dic", "22 a 25 dic", "31 dic a 4 ene".
export function fechasDeTramo(inicio, fin) {
  if (inicio === fin) return fmtCorto(inicio);
  const juntas = inicio.slice(0, 7) === fin.slice(0, 7);
  return `${juntas ? parseISO(inicio).getDate() : fmtCorto(inicio)} ${diffDays(inicio, fin) === 1 ? 'y' : 'a'} ${fmtCorto(fin)}`;
}
export const fechasDeMicro = (micro) => { const { inicio, fin } = rangoMicro(micro); return fechasDeTramo(inicio, fin); };

const plano = (palabra) => palabra.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const ENLACE = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'en', 'para', 'por', 'y', 'a', 'al', 'con']);

// El final del nombre que repite a su macro: [lo propio, lo repetido]. Se
// necesita al menos una palabra propia que no sea un enlace.
export function partesDelNombre(nombre, macro) {
  const texto = String(nombre ?? '');
  const suyas = new Set(String(macro ?? '').split(/\s+/).map(plano).filter((p) => p && !ENLACE.has(p)));
  const trozos = texto.split(/(\s+)/);
  let corte = trozos.length;
  let repite = false;
  for (let i = trozos.length - 1; i >= 0; i -= 2) {
    const p = plano(trozos[i]);
    if (suyas.has(p)) { repite = true; corte = i; } else if (ENLACE.has(p) && repite) corte = i;
    else break;
  }
  const propio = trozos.slice(0, corte).join('');
  if (!repite || !propio.split(/\s+/).some((p) => plano(p) && !ENLACE.has(plano(p)))) return [texto, ''];
  return [propio, trozos.slice(corte).join('')];
}

// Los ids por fecha si alguna está antes que otra que empieza primero; si no, null.
export function ordenPorFecha(actividades) {
  const ids = actividades.map((x) => x.id);
  const orden = [...actividades].sort((a, b) => String(a.inicio).localeCompare(String(b.inicio))).map((x) => x.id);
  return orden.join() === ids.join() ? null : orden;
}
