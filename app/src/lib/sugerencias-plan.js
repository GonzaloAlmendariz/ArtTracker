// Valores que el plan propone al crear algo, para no tener que corregirlos
// siempre a mano.
import { addDays, esFinDeSemana, rangoMicro } from './domain.js';

// Una micro nueva va después de la última de su macro, en día hábil y sin
// salirse de la macro. Sin micros, empieza con la macro.
export function fechaParaNuevaMicro(macro, microsDeLaMacro = []) {
  if (!macro?.inicio) return null;
  const ultimoFin = microsDeLaMacro
    .map((micro) => rangoMicro(micro).fin)
    .filter(Boolean)
    .sort()
    .pop();
  let fecha = ultimoFin ? addDays(ultimoFin, 1) : macro.inicio;
  if (fecha < macro.inicio) fecha = macro.inicio;
  while (esFinDeSemana(fecha)) fecha = addDays(fecha, 1);
  // Si ya no cabe, se propone el último día de la macro: el formulario avisa.
  return macro.fin && fecha > macro.fin ? macro.fin : fecha;
}
