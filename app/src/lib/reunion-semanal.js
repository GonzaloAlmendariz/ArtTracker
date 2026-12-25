// Lo que se decide de la reunión de estatus de una semana: pasarla a otro día,
// saltarla o decir que no hubo. Qué día toca lo dice lib/dia-de-reunion.js, y
// ahí se guarda. Si hay una serie en el calendario, lleva el mismo cambio, para
// que se vea en su día nuevo.
import { addDays } from './domain.js';
import { conReunionMovida, proximaReunionDe, reunionAnteriorDe } from './dia-de-reunion.js';
import { actualizarEspacio, leerEspacio } from './espacio.js';
import { insumoDeReunion } from './insumo-reunion.js';
import { updEvento } from './mutators.js';
import { eventoEstatusSemanal } from './reunion-estatus.js';
import { sesionesDeEstatus } from './reuniones.js';

// Hasta cuántos días después se pregunta por una reunión que no se anotó: la
// del lunes, hasta el miércoles.
const DIAS_PARA_ANOTARLA = 2;

// La última que tocaba y de la que no hay ninguna nota.
export function reunionSinNotas(data, hoy) {
  const sesiones = sesionesDeEstatus(data);
  // Quien nunca ha registrado una reunión todavía no lleva la cuenta aquí.
  if (!sesiones.length) return null;
  const r = reunionAnteriorDe(data, hoy);
  if (!r || r.sinTrabajo || r.fecha < addDays(hoy, -DIAS_PARA_ANOTARLA)) return null;
  return sesiones.some((s) => s.fecha >= addDays(r.fecha, -1)) ? null : r;
}

// La de hoy, si todavía no tiene notas: va en la agenda de Hoy con lo que hay por
// conversar (R33, 25 dic).
export function reunionDeHoy(data, hoy) {
  const r = proximaReunionDe(data, hoy);
  if (r?.fecha !== hoy || r.sinTrabajo || sesionesDeEstatus(data).some((s) => s.fecha === hoy)) return null;
  const { proyectos } = insumoDeReunion(data, { hoy });
  if (!proyectos.length) return null;
  return { hora: r.hora, original: r.original, serieId: eventoEstatusSemanal(data)?.id ?? null, porConversar: proyectos.reduce((n, p) => n + p.puntos.length, 0) };
}

const guardar = (data, movidas, excepciones) => {
  const serie = eventoEstatusSemanal(data);
  const con = actualizarEspacio({ reunionesMovidas: movidas })(data);
  return serie ? updEvento(serie.id, { excepciones: excepciones(serie.excepciones ?? {}) })(con) : con;
};

// Pasa la reunión de una semana a otro día (`fecha`), o la salta (null).
export const cambiarReunion = ({ original, fecha }) => (data) => guardar(data, conReunionMovida(data, original, fecha), (previas) => ({ ...previas, [original]: fecha }));

// La deja en el día que le tocaba, sin tocar las otras semanas.
export const reunionEnSuDia = (original) => (data) => {
  const sin = ({ [original]: _suya, ...resto }) => resto;
  return guardar(data, sin(leerEspacio(data).reunionesMovidas), sin);
};
