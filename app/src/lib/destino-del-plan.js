// Cambiar dónde va lo que nace de una nota (micro en una macro o macro nueva
// en una fase) re-ancla sus fechas dentro del destino. Lógica pura, para el
// selector «Dónde va» (components/DestinoDelPlan.jsx).
import { addDays, esDiaHabil, feriadosSet } from './domain.js';
import { acotar, acotarRango } from './selector-fecha.js';
import { fechaParaNuevaMicro } from './sugerencias-plan.js';

export function ajusteDeDestino(data, propuesta, valor, hoy) {
  const [clase, id] = valor.split(':');
  if (clase === 'macro') {
    const destino = (data.macros ?? []).find((item) => item.id === id);
    const limite = destino?.inicio ? { inicio: destino.inicio, fin: destino.fin } : null;
    const dia = propuesta.sinFecha
      ? fechaParaNuevaMicro(destino, (data.micros ?? []).filter((item) => item.macroId === id), hoy, feriadosSet(data)) ?? acotar(propuesta.fin, limite)
      : acotar(propuesta.fin, limite);
    return { tipo: 'micro', macroId: id, etapaId: destino?.etapaId ?? null, dias: 1, inicio: dia, fin: dia };
  }
  const etapa = ((data.proyectos ?? []).find((item) => item.id === propuesta.proyectoId)?.etapas ?? []).find((item) => item.id === id);
  // Una micro que pasa a macro: el día dicho es la entrega, así que es su fin;
  // empieza hoy o, si falta más, una semana hábil antes. Nunca en fin de semana.
  const [a, b] = propuesta.inicio === propuesta.fin ? rangoHastaLaEntrega(propuesta.fin, hoy, feriadosSet(data)) : [propuesta.inicio, propuesta.fin];
  const [inicio, fin] = etapa?.inicio ? acotarRango(a, b, etapa) : [a, b];
  return { tipo: 'macro', macroId: null, etapaId: id || null, dias: null, inicio, fin };
}

// Del inicio razonable a la entrega: cinco días hábiles antes de la fecha
// dicha, pero no antes de hoy; el inicio cae en día hábil (si la entrega es
// un sábado, se respeta: hay quien trabaja ese día).
export function rangoHastaLaEntrega(fin, hoy, feriados) {
  let inicio = fin;
  for (let habiles = 0; habiles < 4;) {
    inicio = addDays(inicio, -1);
    if (esDiaHabil(inicio, feriados)) habiles += 1;
  }
  if (hoy && inicio < hoy && hoy <= fin) inicio = hoy;
  while (!esDiaHabil(inicio, feriados) && inicio < fin) inicio = addDays(inicio, 1);
  return [inicio, fin];
}
