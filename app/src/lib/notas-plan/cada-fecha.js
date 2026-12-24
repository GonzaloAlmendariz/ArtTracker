// Una oración que da a cada actividad su fecha, y lo que se propone sin estar
// decidido.
//   "Tener la limpieza el 7 para poder entregar la base el 14."
//   "Conversar con Bruno la posibilidad de tener la limpieza el 7."
// Lo segundo es un pendiente (conversarlo) y cada fecha se pregunta: todavía no
// se acordó nada.
import { nor } from './palabras.js';
import { formas } from './verbos.js';

const LOGRA = '(?:tener|entregar|enviar|mandar|presentar|cerrar|terminar|acabar|completar|concluir|pasar|compartir|empezar|iniciar|comenzar|arrancar|llegar)(?:l[oa]s?)?';
// "Para poder tener la base", "y así entregar el informe".
const PARA_LOGRAR = new RegExp(`(?<!\\s)\\s*,?\\s*(?:\\by\\s+)?\\b(?:para|asi|y\\s+asi|de\\s+(?:modo|forma|manera)\\s+que)\\s+(?:[a-zñ]+\\s+){0,2}?(${LOGRA}|tengamos|entreguemos|enviemos|presentemos|cerremos|terminemos|empecemos|iniciemos)\\s`);
const EMPIEZA = /^(?:empez|empiec|empiez|inici|comenz|comienz|arranc)/;
const TANTEA = /\b(?:(?:la|una)\s+(?:posibilidad|opcion|alternativa|idea)\s+de(?:\s+que)?|(?:para\s+|a\s+)?ver\s+si|si)\s/;
const POR_HACER = /^\s*(?:(?:y|hoy|mañana|el\s+(?:lunes|martes|miercoles|jueves|viernes)(?:\s+\d+)?|tambien|luego|ademas|falta|queda|toca|pendiente:?|(?:tengo|tenemos|hay)\s+que|(?:voy|vamos)\s+a|debo|debemos|quiero|queremos)\s+)*((?:conversar|hablar|coordinar|ver|evaluar|consultar|preguntar|proponer|plantear|revisar|discutir|negociar|sondear|acordar|definir|validar|analizar)(?:l[eoa]s?)?)\s/;
// Entre el nombre y su fecha solo va cómo debe estar: "la base lista para el 14".
const HASTA_SU_FECHA = /^(?:\s+(?!(?:y|o|ni|no|que|se|porque|pero|si|con|sin|desde)\s)[a-zñ]+){0,4}\s*$/;
const NIEGA = /\b(?:no|ni|nunca|tampoco)\s/;

export const PARECE_CADA_FECHA = new RegExp(`${PARA_LOGRAR.source}|\\b(?:posibilidad|opcion|alternativa|idea)\\s+de\\b|\\bsi\\s`);

export function cadaUnaConSuFecha([a, b], { z, texto, piezas, plan }) {
  const dentro = piezas.filter((x) => x.o >= a && x.fin <= b).sort((x, y) => x.o - y.o);
  const abierta = (x) => x.k === 'act' && plan.t.some((t) => t.id === x.v && !t.hecho);
  const pares = dentro.filter(abierta).map((act) => {
    const dia = dentro.find((x) => x.k === 'fec' && x.o >= act.fin);
    return dia && !dia.f?.pas && Number.isFinite(dia.v) && HASTA_SU_FECHA.test(z.slice(act.fin, dia.o)) ? { act, dia } : null;
  }).filter(Boolean);
  if (!pares.length || new Set(pares.map((p) => p.act.v)).size < pares.length) return null;
  // Lo que se nombra sin su fecha lo lee el lector, que sabe de quién es cada cosa.
  if (dentro.some((x) => x.k === 'act' && !pares.some((p) => p.act === x)) || dentro.some((x) => x.k === 'dur')) return null;
  const inicio = z.slice(a, pares[0].act.o);
  const tanteo = inicio.match(TANTEA);
  // "Está viendo si puede ser el 7" lo lee el lector: queda por confirmar.
  const hacer = tanteo && inicio.match(POR_HACER);
  if (tanteo && !hacer && !/\sde\s|\sde$/.test(tanteo[0])) return null;
  const tentativa = Boolean(tanteo);
  if (NIEGA.test(z.slice(a, pares.at(-1).dia.fin)) || (!tentativa && pares.length < 2)) return null;
  // Cada fecha después de la primera cuelga de la anterior: "…para tener la base el 14".
  const enlaces = pares.slice(1).map((p, k) => z.slice(pares[k].dia.fin, p.act.o).match(PARA_LOGRAR));
  if (enlaces.some((m) => !m || m.index > 1)) return null;
  const verboDe = (k) => (k ? enlaces[k - 1][1] : [...inicio.matchAll(/[a-zñ]{4,}/g)].map((m) => m[0]).filter((w) => formas(w.replace(/l[oa]s?$/, '')).length).at(-1) ?? '');
  // "La limpieza terminó el 7": ya pasó, no es una fecha que se busca.
  if (!tentativa && formas(verboDe(0)).some((f) => f.t === 'a') && !formas(verboDe(0)).some((f) => /[py]/.test(f.t))) return null;

  const lecturas = pares.map(({ act, dia }, k) => ({
    op: { o: EMPIEZA.test(nor(verboDe(k))) ? 'ini' : 'fin', t: act.v, v: dia.v },
    entera: true, conSuFecha: true, ...(tentativa ? { tentativa } : {}),
    ini: act.o, fin: dia.fin, v: { i: act.o, l: act.fin - act.o }, f: { v: dia.v, i: dia.o - act.o, l: dia.fin - dia.o },
  }));
  let desde = a + inicio.search(/[^,:]*$/);
  if (hacer) {
    const i = a + hacer[0].lastIndexOf(hacer[1]);
    const cuando = dentro.find((x) => x.k === 'fec' && x.o < a + tanteo.index);
    const q = texto.slice(i, pares[0].dia.fin).replace(/\s+/g, ' ').trim();
    lecturas.unshift({ op: { o: 'pend', q: `${q[0].toUpperCase()}${q.slice(1)}`, ...(cuando ? { v: cuando.v } : {}) }, entera: true, ini: i, fin: pares[0].act.o, v: { i, l: hacer[1].length } });
    desde = a;
  }
  return { tramos: [[desde, pares.at(-1).dia.fin]], lecturas };
}
