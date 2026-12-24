// Cuándo es la reunión de estatus de cada semana. El día sale de la serie del
// calendario y, si no hay, de Ajustes. Una semana puede pasarse a otro día o
// saltarse: queda en la serie, y así el calendario la muestra en su día nuevo.
import { addDays, esFinDeSemana, feriadoDe } from './domain.js';
import { actualizarEspacio, leerEspacio } from './espacio.js';
import { updEvento } from './mutators.js';
import { deIso, dow } from './notas-plan/dias.js';
import { eventoEstatusSemanal } from './reunion-estatus.js';
import { sesionesDeEstatus } from './reuniones.js';

const SEMANA = 7;
// Hasta cuántos días después se pregunta por una reunión que no se anotó: la
// del lunes, hasta el miércoles.
const DIAS_PARA_ANOTARLA = 2;

function semanal(data) {
  const serie = eventoEstatusSemanal(data);
  const espacio = leerEspacio(data);
  return serie?.fecha
    ? { dia: dow(deIso(serie.fecha)), hora: serie.horaInicio || null, cambios: serie.excepciones ?? {} }
    : { ...espacio.estadoSemanal, cambios: espacio.reunionesCambiadas };
}

// La reunión de una semana: `original` es el día que le toca y `fecha`, el día
// en que se hace, o null si se saltó.
const enSuDia = ({ cambios }, original) => ({ original, fecha: original in cambios ? cambios[original] : original });

// La de hoy si hoy es el día, o la próxima.
export function reunionQueToca(data, hoy) {
  const config = semanal(data);
  const primera = addDays(hoy, (config.dia - dow(deIso(hoy)) + SEMANA) % SEMANA);
  // Una de la semana anterior pudo pasarse a esta.
  const proximas = Array.from({ length: 10 }, (_, i) => enSuDia(config, addDays(primera, (i - 1) * SEMANA)))
    .filter((r) => r.fecha && r.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha));
  return { ...(proximas[0] ?? { original: primera, fecha: primera }), hora: config.hora };
}

// Si la reunión cae en feriado: cuál es y el siguiente día en que se trabaja.
export function reunionEnFeriado(data, { original, fecha }) {
  const feriado = feriadoDe(data, fecha);
  if (!feriado) return null;
  const dias = leerEspacio(data).jornada.dias;
  let otro = null;
  for (let i = 1; i < SEMANA && !otro; i += 1) {
    const dia = addDays(fecha, i);
    if (!esFinDeSemana(dia) && dias.includes(dow(deIso(dia))) && !feriadoDe(data, dia)) otro = dia;
  }
  return { original, fecha, nombre: feriado.nombre || '', otro };
}

// La última que tocaba y de la que no hay ninguna nota.
export function reunionSinNotas(data, hoy) {
  const config = semanal(data);
  const sesiones = sesionesDeEstatus(data);
  // Quien nunca ha registrado una reunión todavía no lleva la cuenta aquí.
  if (!sesiones.length) return null;
  const ultima = addDays(hoy, -((dow(deIso(hoy)) - config.dia + SEMANA) % SEMANA));
  const r = [ultima, addDays(ultima, -SEMANA)].map((x) => enSuDia(config, x)).find((x) => x.fecha && x.fecha < hoy);
  if (!r || r.fecha < addDays(hoy, -DIAS_PARA_ANOTARLA) || feriadoDe(data, r.fecha)) return null;
  return sesiones.some((s) => s.fecha >= addDays(r.fecha, -1)) ? null : r;
}

// Pasa la reunión de una semana a otro día (`fecha`), o la salta (null).
export const cambiarReunion = ({ original, fecha }) => (data) => {
  const serie = eventoEstatusSemanal(data);
  const { cambios } = semanal(data);
  const nuevos = { ...cambios, [original]: fecha };
  if (fecha === original) delete nuevos[original];
  return serie ? updEvento(serie.id, { excepciones: nuevos })(data) : actualizarEspacio({ reunionesCambiadas: nuevos })(data);
};
