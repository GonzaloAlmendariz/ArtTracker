// Lo que una nota dice y va a Horarios: "Bruno no trabaja la próxima semana".
// Siempre se pregunta, y solo en frases que no dijeron otra cosa.
import { aIso } from './dias.js';
import { nor } from './palabras.js';

const FRASE = /[^.;\n]+/g;
const NO_VIENE = /\b(?:no\s+(?:trabaja(?:ra)?|va\s+a\s+(?:trabajar|estar|venir)|estara|esta|viene|vendra)|(?:esta|estara|sale|saldra|se\s+va|va\s+a\s+estar)\s+(?:de|con|en)\s+(?:vacaciones|licencia|permiso|descanso)|(?:tiene|tendra|toma|tomara)\s+(?:vacaciones|licencia|permiso|descanso(?:\s+medico)?|el\s+dia\s+libre))\b/;
// "Si Bruno no viene", "Bruno no trabaja con esa base" y "no está de acuerdo" no son una ausencia.
const NO_ES_ESO = /\?|\b(?:si|cuando|quizas?|tal\s+vez|puede\s+que|creo|ya\s+no)\b/;
const TRAS = /^\s*(?:$|[,.:]|(?:la|el|los|esta|este|del\s+\d|desde|hasta|por|hoy|manana|entre|en\s+la\s+oficina|a\s+partir|porque|proxim[ao])\b)/;

function ausencia(dicho, desde, { suyas, plan, hoy, yaAusente }) {
  const m = dicho.match(NO_VIENE);
  if (!m || NO_ES_ESO.test(dicho) || !TRAS.test(dicho.slice(m.index + m[0].length))) return null;
  // La que falta es la última persona nombrada antes: "Rosa avisa que Bruno no viene".
  const quien = suyas.filter((c) => c.k === 'per' && c.i < desde + m.index).at(-1);
  const persona = quien && plan.personas.find((p) => p.n === quien.v);
  if (!persona) return null;
  const dias = suyas.filter((c) => c.k === 'fec' && c.i >= desde + m.index).map((c) => c.f);
  if (!dias.length || dias.length > 2) return null;
  const tramo = dias.length === 2;
  const hastaEse = !tramo && /\bhasta\s+(?:el\s+)?$/.test(dicho.slice(0, suyas.find((c) => c.f === dias[0]).i - desde));
  const a = tramo ? dias[0].v0 : hastaEse ? hoy : Math.min(dias[0].a, dias[0].v0);
  // La semana termina en su último día de trabajo, como se ve en la frase.
  const v = !tramo && dias[0].a < dias[0].v0 ? dias[0].v : dias.at(-1).v0;
  if (!(a >= hoy) || v < a || v - a > 45 || yaAusente(persona.id, aIso(a), aIso(v))) return null;
  return { op: { o: 'ausencia', r: persona.n, a, v }, v: { i: desde + m.index, l: m[0].length } };
}

export function loDeLaAgenda(texto, { ini, fin, lecturas, capsulas, plan, anclas, hoy, agenda }) {
  return [...texto.slice(ini, fin).matchAll(FRASE)].flatMap((m) => {
    const desde = ini + m.index + m[0].search(/\S|$/);
    // La hora ya no está en el texto: cuenta aunque sea lo último de la frase.
    const hasta = ini + m.index + m[0].length;
    if (hasta <= desde || lecturas.some((x) => x.op.o !== 'sobre' && x.ini < hasta && desde < x.fin)) return [];
    const suyas = capsulas.filter((c) => c.i >= desde && c.i < hasta).sort((a, b) => a.i - b.i);
    const dicho = nor(texto.slice(desde, hasta));
    const ctx = { suyas, plan, hoy, ...agenda };
    const leido = ausencia(dicho, desde, ctx);
    if (!leido) return [];
    const op = { ...leido.op, id: `${leido.op.o}${leido.v.i}` };
    const suya = anclas.findLast((a) => a.o === op.o && a.i >= desde && a.i < hasta);
    if (suya?.k === 'solo') return [];
    const x = { ini: desde, fin: hasta, v: leido.v };
    return [suya ? { ...x, op, elegida: true } : { ...x, op: { o: 'duda', id: op.id, c: op }, opciones: [op] }];
  });
}
