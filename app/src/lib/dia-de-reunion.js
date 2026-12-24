// El día de la reunión semanal, uno solo para Estado semanal, Reuniones y la
// pregunta al equipo (S4, 23 dic): manda la serie del calendario y, si no hay,
// el día de Ajustes. Si ese día no se trabaja, se elige una vez entre pasarla
// al siguiente día hábil y saltar la semana; lo elegido queda en los ajustes
// del espacio (`reunionesMovidas`: fecha original → fecha nueva, o null si se
// salta) y el evento del calendario no se toca.
import { addDays, feriadosSet, nombresDeFeriados, primerDiaHabil } from './domain.js';
import { leerEspacio } from './espacio.js';
import { eventoEstatusSemanal } from './reunion-estatus.js';

const SEMANA = 7;
const diaDe = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();

export function configDeReunion(data) {
  const serie = eventoEstatusSemanal(data);
  if (serie?.fecha) return { dia: diaDe(serie.fecha), hora: serie.horaInicio || null };
  return leerEspacio(data).estadoSemanal;
}

function reunionDe(data, original, hora, feriados) {
  const movidas = leerEspacio(data).reunionesMovidas;
  const elegida = Object.hasOwn(movidas, original);
  if (elegida && movidas[original] === null) return null;
  const fecha = elegida ? movidas[original] : original;
  if (elegida || !feriados.has(original)) return { fecha, hora, original };
  return {
    fecha, hora, original,
    sinTrabajo: { motivo: nombresDeFeriados(data).get(original) || 'Feriado', propuesta: primerDiaHabil(addDays(original, 1), feriados) },
  };
}

// La próxima desde `hoy`, contando la de hoy. `vale`: descarta la de hoy si ya
// pasó su hora (la pregunta al equipo cierra a la hora de la reunión).
export function proximaReunionDe(data, hoy, { vale = () => true } = {}) {
  const { dia, hora } = configDeReunion(data);
  const feriados = feriadosSet(data);
  const primera = addDays(hoy, ((dia - diaDe(hoy) + SEMANA) % SEMANA) - SEMANA);
  for (let i = 0; i < 9; i += 1) {
    const r = reunionDe(data, addDays(primera, i * SEMANA), hora, feriados);
    if (r && r.fecha >= hoy && vale(r)) return r;
  }
  return { fecha: addDays(primera, SEMANA), hora, original: addDays(primera, SEMANA) };
}

// La última que ya pasó.
export function reunionAnteriorDe(data, hoy) {
  const { dia, hora } = configDeReunion(data);
  const feriados = feriadosSet(data);
  const ultima = addDays(hoy, (dia - diaDe(hoy) + SEMANA) % SEMANA);
  for (let i = 0; i < 9; i += 1) {
    const r = reunionDe(data, addDays(ultima, -i * SEMANA), hora, feriados);
    if (r && r.fecha < hoy) return r;
  }
  return null;
}

// Lo que se guarda al elegir. Las de hace más de dos meses se olvidan.
export const conReunionMovida = (data, original, fecha) => Object.fromEntries(
  Object.entries({ ...leerEspacio(data).reunionesMovidas, [original]: fecha }).filter(([dia]) => dia >= addDays(original, -60)),
);
