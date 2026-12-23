// "Todo va conforme a lo planeado", "Le dije que nada cambió": no mueve nada, y
// la nota lo dice con un "Sin cambios" para que se sepa que se entendió.
import { nor } from './palabras.js';

const QUE = '(?:todo(?:\\s+el\\s+(?:proyecto|trabajo|plan|cronograma))?|(?:todas\\s+)?las\\s+(?:cosas|fechas|entregas|actividades)|(?:todos\\s+)?los\\s+plazos|el\\s+(?:proyecto|trabajo|plan|cronograma))';
const VA = '(?:va|van|sigue|siguen|continua|continuan|marcha|marchan|avanza|avanzan|esta|estan|queda|quedan|vamos|seguimos|estamos|se\\s+mantienen?)';
const PLANEADO = '(?:conforme|de\\s+acuerdo|segun|acorde|tal\\s+(?:y\\s+)?como|como|en\\s+linea|dentro)\\s+(?:(?:al?|con|de)\\s+)?(?:(?:lo\\s+)?(?:que\\s+)?(?:se\\s+(?:habia|tenia)\\s+|estaba\\s+)?(?:planead|planificad|previst|programad|acordad|esperad|pensad)[oa]|(?:e?l\\s+)?(?:plan|cronograma|calendario)|(?:los\\s+)?plazos)';
const NINGUNO = '(?:cambios?|novedad(?:es)?|modificaciones|variaciones)';
const IGUAL = new RegExp(`\\b(?:(?:${QUE}\\s+)?${VA}\\s+(?:(?:todo|bien|tambien|aun)\\s+)*${PLANEADO}|${QUE}\\s+(?:${VA}\\s+)?(?:(?:tal\\s+cual|igual)|sin\\s+${NINGUNO})|(?:no\\s+(?:hay|hubo|tenemos)\\s+(?:ningun[a]?\\s+)?|sin\\s+)${NINGUNO}|nada\\s+(?:ha\\s+)?(?:cambia|cambio|cambiado))\\b`, 'g');
// "Si todo va según lo planeado, se entrega el 5" no dice que vaya así.
const SI = /\b(?:si|cuando|mientras|ojala|espero|esperamos|para|siempre)\s+(?:que\s+)?(?:[a-zñ]+\s+)?$|\bque\s+no\s+$/;

// Dónde se dice: [{ ini, fin }], con posiciones en `texto`.
export const sinCambiosEn = (texto) => {
  const z = nor(texto);
  return [...z.matchAll(IGUAL)].filter((m) => !SI.test(z.slice(0, m.index))).map((m) => ({ ini: m.index, fin: m.index + m[0].length }));
};
