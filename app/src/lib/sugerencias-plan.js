// Valores que el plan propone al crear algo, para no tener que corregirlos
// siempre a mano.
import { addDays, primerDiaHabil, rangoMicro } from './domain.js';

// Una micro nueva va después de la última de su macro, en día hábil y sin
// salirse de la macro. Sin micros, empieza con la macro.
// Con `hoy`, nunca se propone un día que ya pasó: si la macro ya terminó, la
// micro va al próximo día hábil y quien la revisa ve que alarga la macro (D3).
export function fechaParaNuevaMicro(macro, microsDeLaMacro = [], hoy = null, feriados) {
  if (!macro?.inicio) return null;
  const ultimoFin = microsDeLaMacro
    .map((micro) => rangoMicro(micro).fin)
    .filter(Boolean)
    .sort()
    .pop();
  let fecha = ultimoFin ? addDays(ultimoFin, 1) : macro.inicio;
  if (fecha < macro.inicio) fecha = macro.inicio;
  if (hoy && fecha < hoy) fecha = hoy;
  fecha = primerDiaHabil(fecha, feriados);
  if (hoy && macro.fin && macro.fin < hoy) return fecha;
  // Si ya no cabe, se propone el último día de la macro: el formulario avisa.
  return macro.fin && fecha > macro.fin ? macro.fin : fecha;
}

// Una macro nueva en una fase empieza el día hábil siguiente a la última macro
// de esa fase y llega hasta el fin de la fase. Sin macros, ocupa la fase.
export function fechasParaNuevaMacro(fase, macrosDeLaFase = [], feriados) {
  if (!fase?.inicio || !fase?.fin) return null;
  const ultimoFin = macrosDeLaFase.map((macro) => macro.fin).filter(Boolean).sort().pop();
  let inicio = ultimoFin ? addDays(ultimoFin, 1) : fase.inicio;
  if (inicio < fase.inicio) inicio = fase.inicio;
  inicio = primerDiaHabil(inicio, feriados);
  // Si la fase ya está ocupada hasta el final, se propone su último día.
  if (inicio > fase.fin) inicio = fase.fin;
  return { inicio, fin: fase.fin };
}

// Una semana de trabajo: desde un miércoles termina el martes, no el domingo.
function quintoDeLunesAViernes(inicio) {
  let fin = inicio;
  for (let i = 0; i < 4; i += 1) fin = primerDiaHabil(addDays(fin, 1), null);
  return fin;
}

// Una fase nueva empieza el día hábil siguiente a la última fase (o a hoy, si
// es la primera) y llega hasta la fecha final del proyecto. Si esa fecha ya
// pasó o no existe, se propone una semana hábil.
export function fechasParaNuevaFase(etapas = [], hoy, fechaFinal = null, feriados) {
  const ultimoFin = etapas.map((etapa) => etapa.fin).filter(Boolean).sort().pop();
  let inicio = ultimoFin && ultimoFin >= hoy ? addDays(ultimoFin, 1) : hoy;
  inicio = primerDiaHabil(inicio, feriados);
  const fin = fechaFinal && fechaFinal > inicio ? fechaFinal : quintoDeLunesAViernes(inicio);
  return { inicio, fin };
}
