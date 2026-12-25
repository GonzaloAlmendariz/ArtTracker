// Lo que hay que resolver antes de crear un plan desde un Excel. Lo demás se
// ve en la vista previa y se corrige ahí si hace falta.
import { addDays, feriadosSet } from './domain.js';

const esFinDeSemana = (iso) => [0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());
const cerca = (iso, paso, feriados) => {
  let dia = addDays(iso, paso);
  while (esFinDeSemana(dia) || feriados.has(dia)) dia = addDays(dia, paso);
  return dia;
};

// Solo lo de un día: una actividad larga puede cruzar un fin de semana sin
// que haya nada que decidir.
export function fechasSinTrabajo(actividades, data) {
  const feriados = feriadosSet(data);
  return actividades
    .filter((a) => a.include !== false && !a.serie && a.start && a.start === a.end)
    .filter((a) => esFinDeSemana(a.start) || feriados.has(a.start))
    .map((a) => ({
      key: a.key, nombre: a.name, fecha: a.start, feriado: feriados.has(a.start),
      opciones: [cerca(a.start, -1, feriados), cerca(a.start, 1, feriados)],
    }));
}

// Quien nombra el Excel y no está en el equipo, con cuántas actividades lleva.
export function personasPorElegir(actividades, asignadas) {
  const cuenta = new Map();
  for (const a of actividades) {
    if (a.include === false || !a.responsibleRaw || asignadas[a.responsibleRaw]) continue;
    cuenta.set(a.responsibleRaw, (cuenta.get(a.responsibleRaw) ?? 0) + 1);
  }
  return [...cuenta].map(([nombre, actividades]) => ({ nombre, actividades })).sort((a, b) => b.actividades - a.actividades);
}
