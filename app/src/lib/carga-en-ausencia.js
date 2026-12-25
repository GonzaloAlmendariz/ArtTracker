// Lo que alguien tiene a su cargo mientras no está (25 dic 2026). Lo que cae
// entero en la ausencia necesita otra persona u otra fecha; lo que solo la
// cruza se hace antes o después. Lecturas puras; los cambios se eligen uno a uno.
import { ausenciasDe } from './ausencias.js';
import { fechaPactada } from './capacity-planning.js';
import {
  addDays, diasLaborables, feriadosSet, hoyISO, lunesDe, rangoMicro, responsablesDeActividad,
} from './domain.js';
import { actividadesAbiertasDe } from './equipo-semanas.js';
import { updMacro, updMicro } from './mutators.js';
import { quienLaToma } from './quien-la-toma.js';
import { claveActividadCronograma } from './schedule-critical.js';

// La ausencia que ocupa la semana entera, o null.
export function ausenciaDeSemana(data, personaId, semana) {
  const dias = diasLaborables(semana, addDays(semana, 4), feriadosSet(data));
  return dias.length ? ausenciasDe(data, personaId, semana, addDays(semana, 4)).find((t) => t.inicio <= dias[0] && t.fin >= dias.at(-1)) ?? null : null;
}

const rango = (kind, a) => (kind === 'macro' ? { inicio: a.inicio, fin: a.fin } : rangoMicro(a));

// Las fechas de la actividad si empieza cuando la persona vuelve, con los mismos
// días de trabajo. null si rompe algo: una fecha pactada, el fin del proyecto,
// su macro o lo que viene después.
export function fechasAlVolver(data, { kind, id }, vuelta) {
  const actual = data[`${kind}s`].find((x) => x.id === id);
  const proyecto = data.proyectos.find((p) => p.id === actual?.proyectoId);
  if (!proyecto || fechaPactada(proyecto, { ...actual, kind })) return null;
  const feriados = feriadosSet(data);
  const { inicio, fin } = rango(kind, actual);
  const inicioNuevo = diasLaborables(vuelta, addDays(vuelta, 14), feriados)[0];
  let finNuevo;
  if (kind === 'micro') finNuevo = rangoMicro({ ...actual, fecha: inicioNuevo }).fin;
  else {
    const cuantos = Math.max(1, diasLaborables(inicio, fin, feriados).length);
    finNuevo = diasLaborables(inicioNuevo, addDays(inicioNuevo, cuantos * 2 + 20), feriados)[cuantos - 1];
  }
  if (proyecto.deadline && finNuevo > proyecto.deadline) return null;
  const macro = kind === 'micro' && data.macros.find((m) => m.id === actual.macroId);
  if (macro && (inicioNuevo < macro.inicio || finNuevo > macro.fin)) return null;
  const clave = claveActividadCronograma(kind, id);
  const choca = ['macro', 'micro'].some((k) => data[`${k}s`].some((x) => x.estado !== 'hecha' && x.predecesoraClave === clave && rango(k, x).inicio <= finNuevo));
  return choca ? null : { inicio: inicioNuevo, fin: finNuevo };
}

// Alguien del proyecto con espacio; si no hay, alguien de fuera, y se dice.
const delProyectoPrimero = (candidatos) => {
  const suyos = candidatos.filter((c) => c.enProyecto);
  return (suyos.length ? suyos : candidatos).map((c) => ({ persona: c.persona, enProyecto: c.enProyecto }));
};

// { motivo, inicio, fin, enteras, cruzan } o null si esa semana trabaja.
//   enteras: [{ kind, id, nombre, proyecto, inicio, fin, personas, alVolver }]
export function actividadesEnAusencia(data, personaId, semana, { hoy = hoyISO() } = {}) {
  const ausencia = ausenciaDeSemana(data, personaId, semana);
  if (!ausencia) return null;
  const suyas = actividadesAbiertasDe(data, personaId).filter((x) => x.inicio <= ausencia.fin && x.fin >= ausencia.inicio)
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.fin.localeCompare(b.fin) || a.a.nombre.localeCompare(b.a.nombre, 'es'));
  // Un fin de semana al borde no la saca de la ausencia.
  const feriados = feriadosSet(data);
  const deTrabajo = (desde, hasta) => diasLaborables(desde, hasta, feriados).length > 0;
  const entera = (x) => !deTrabajo(x.inicio, addDays(ausencia.inicio, -1)) && !deTrabajo(addDays(ausencia.fin, 1), x.fin);
  const conMicros = new Set(data.micros.filter((m) => m.estado !== 'hecha').map((m) => m.macroId));
  const vuelta = addDays(ausencia.fin, 1);
  // Quién puede verla se calcula por semana: cada actividad, en la primera suya.
  const porSemana = new Map();
  const tomables = (lunes) => {
    if (!porSemana.has(lunes)) porSemana.set(lunes, new Map(quienLaToma(data, personaId, { semana: lunes, hoy }).map((o) => [o.id, o])));
    return porSemana.get(lunes);
  };
  const forma = ({ kind, a, proyecto, inicio, fin }) => ({ kind, id: a.id, nombre: a.nombre, proyecto, inicio, fin });
  return {
    ...ausencia,
    enteras: suyas.filter(entera).map((x) => {
      const quieta = x.a.estado !== 'pendiente' || (x.kind === 'macro' && conMicros.has(x.a.id));
      const primera = diasLaborables(x.inicio > ausencia.inicio ? x.inicio : ausencia.inicio, x.fin, feriados)[0] ?? x.inicio;
      return {
        ...forma(x),
        personas: quieta ? [] : delProyectoPrimero(tomables(lunesDe(primera)).get(x.a.id)?.candidatos ?? []),
        alVolver: quieta ? null : fechasAlVolver(data, { kind: x.kind, id: x.a.id }, vuelta),
      };
    }),
    cruzan: suyas.filter((x) => !entera(x)).map(forma),
  };
}

// Solo si sigue como cuando se propuso.
export const pasarAlVolver = ({ kind, id, inicio, fin, alVolver }, personaId, motivo) => (d) => {
  const actual = d[`${kind}s`].find((x) => x.id === id);
  if (!actual || !alVolver || actual.estado !== 'pendiente' || !responsablesDeActividad(actual).includes(personaId)) return d;
  const vigente = rango(kind, actual);
  if (vigente.inicio !== inicio || vigente.fin !== fin) return d;
  return kind === 'macro' ? updMacro(id, alVolver, { motivo })(d) : updMicro(id, { fecha: alVolver.inicio }, { motivo })(d);
};
