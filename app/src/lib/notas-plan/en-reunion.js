// Tres cosas que se dicen en la reunión y que no caben en una sola idea del
// lector, porque unen dos partes de la frase:
//   "Samuel, para el 4 necesito el avance porque se entrega el 8": un encargo.
//   "El campo sigue abierto hasta completar las cuotas": una actividad sin fecha
//   firme de cierre.
//   "El campo se atrasa una semana, pero las entregas se mantienen": qué hace lo
//   que viene después (dueño, 22 dic: los entregables "suelen, aunque no es una
//   regla general", atrasarse lo mismo).
import { corta } from './dias.js';
import { may, nor } from './palabras.js';

const MUEVE = new Set(['mover', 'fin', 'ini', 'hecho']);
const HAY_ALGO = /\bhasta\b|\bantes\b|\bhoy\b|\babiert[oa]s?\b|\bsin (?:fecha|mover)\b|\bmantien|\bmuev|\bigual\b|\btambien\b|\blo mismo\b|\bnecesit|\brequier|\bquiero\b|\bme (?:pas|mand|envi|entreg|das|debes)/;

const SIGUE = /\b(?:sig(?:ue|uen|a|uio)|seguir(?:a|an)?|qued(?:a|an|o|ara|aran)|mant(?:iene|ienen|uvo|endra|endran)|continu(?:a|an|ara)|esta(?:ra)?|dej(?:a|amos|aron|o)|permanece|va a (?:seguir|quedar))\b/;
const HASTA_QUE = /\bhasta\s+((?:que\s+(?:se\s+)?(?:llenen?|complet|cumpl|llegu|alcanc|tengamos|cierr|junt|den)|complet|llenar|cumplir|llegar|alcanzar|tener|juntar|cerrar|cubrir|lograr)[^,.;\n]*)/;
const LO_DEMAS = '(?:todo\\s+)?(?:lo\\s+(?:demas|que\\s+sigue|que\\s+viene(?:\\s+despues)?|siguiente)|el\\s+resto|(?:las?|los?|el)\\s+(?:demas\\s+|otras\\s+|otros\\s+)?(?:entregas?|entregables?|fechas(?:\\s+de\\s+entrega)?|actividades)(?:\\s+(?:finales|final|que\\s+siguen?))?)';
const QUEDAN = new RegExp(`\\bsin\\s+mover\\s+${LO_DEMAS}|\\b${LO_DEMAS}\\s+(?:no\\s+(?:se\\s+)?(?:muev|cambi|corr|atras|adelant)[a-z]*|se\\s+(?:mantien|qued|conserv)[a-z]*|(?:queda|sigue|van?)[a-z]*\\s+(?:igual|como\\s+esta[a-z]*|en\\s+(?:su|la\\s+misma)\\s+fecha))`);
const SIGUEN = new RegExp(`\\b${LO_DEMAS}\\s+(?:tambien|igual|lo\\s+mismo|(?:se\\s+)?(?:corr|muev|atras|retras|adelant|recorr|pas)[a-z]*(?!\\s+(?:al|para))(?:\\s+(?:igual|tambien|lo\\s+mismo|los\\s+mismos\\s+dias))?)`);
const PIDO = /\b(?:(?:yo\s+)?(?:necesito|necesitamos|requiero|requerimos|quiero)(?:\s+que\s+(?:me|nos)\s+(?:pases?|mandes?|envies?|entregues?|tengas?|des))?|(?:me|nos)\s+(?:pasas?|mandas?|envias?|entregas?|das|debes(?:\s+(?:pasar|mandar|enviar|entregar))?))\s+/;
const PORQUE = /\s*,?\s*\b(?:porque|ya que|pues)\s+/;

// "Terminó dos semanas antes" ya pasó: está terminada, no se adelanta.
const TERMINO = /\b(?:termin|acab|cerr|finaliz|culmin|complet)(?:aron|amos)\b|\bconcluy(?:o|eron)\b|\bconcluimos\b/;
const TERMINO_CON_TILDE = /(?:termin|acab|cerr|finaliz|culmin|complet)ó(?![\p{L}])/iu;
function yaTermino(x, z, texto, piezas, hoy) {
  const antes = x.op.o === 'mover' && x.op.k < 0;
  if (!antes && !(x.op.o === 'fin' && x.op.v === hoy)) return null;
  if (!TERMINO.test(z.slice(x.ini, x.fin)) && !TERMINO_CON_TILDE.test(texto.slice(x.ini, x.fin)) && !/\bacabo\b/.test(z.slice(x.ini, x.fin))) return null;
  const cuando = piezas.find((p) => p.k === 'fec' && p.v <= hoy && p.o >= x.ini - 60 && p.fin <= x.fin && !z.slice(p.fin, x.ini).includes('.'));
  return { ...x, op: { o: 'hecho', t: x.op.t, ...(cuando && cuando.v !== hoy ? { v: cuando.v } : {}), ...(antes ? { k: x.op.k } : {}) } };
}

// Los renglones y oraciones del texto: [inicio, fin].
function oraciones(texto) {
  const salida = [];
  let i = 0;
  for (const m of `${texto}\n`.matchAll(/[.;!?](?=\s)|\n/g)) {
    if (texto.slice(i, m.index).trim()) salida.push([i, m.index]);
    i = m.index + 1;
  }
  return salida;
}

// "Samuel, para el 4 necesito el avance": quién, qué y para cuándo.
function encargo([a, b], z, texto, piezas) {
  const suyas = piezas.filter((x) => x.o >= a && x.fin <= b);
  const quien = suyas.find((x) => x.k === 'per');
  const pido = z.slice(a, b).match(PIDO);
  if (!quien || !pido || z.slice(a, quien.o).trim()) return null;
  const corte = z.slice(a, b).search(PORQUE);
  const fin = corte < 0 ? b : a + corte;
  const cuando = suyas.find((x) => x.k === 'fec' && x.o < fin);
  // Lo pedido va del verbo a la fecha o al porqué.
  const desde = a + pido.index + pido[0].length;
  const tope = cuando && cuando.o > desde ? cuando.o : fin;
  const que = texto.slice(desde, tope).replace(/(?:[\s,]+(?:para|el|al|antes|del?|hasta|este|esta))*[\s,]*$/i, '').replace(/^(?:el|la|los|las|un|una)\s+/i, '').trim();
  if (!que || desde > fin) return null;
  // "Avance" solo no se entiende después: se dice para qué entrega es.
  const entrega = corte >= 0 && /\b(?:entreg|envi|present)/.test(z.slice(fin, b)) ? suyas.find((x) => x.k === 'fec' && x.o >= fin) : null;
  const pedido = may(que.split(/\s+/).length < 3 && entrega ? `${que} para la entrega del ${corta(entrega.v)}` : que);
  return { hasta: fin, op: { o: 'pend', r: quien.v, q: pedido, v: cuando?.v }, ini: a, fin: b, v: { i: a + pido.index, l: pido[0].trimEnd().length }, f: cuando && { v: cuando.v, i: cuando.o - a, l: cuando.fin - cuando.o } };
}

function abierta([a, b], z, texto, piezas, plan) {
  const frase = z.slice(a, b);
  const hasta = frase.match(HASTA_QUE);
  const suelta = frase.match(/\bsin\s+fecha\s+(?:de\s+(?:cierre|termino|fin)|fija|firme)\b/);
  if (!(hasta && (SIGUE.test(frase) || /\babiert[oa]/.test(frase))) && !suelta) return null;
  const acts = piezas.filter((x) => x.k === 'act' && x.o >= a && x.fin <= b && (!hasta || x.o < a + hasta.index)).map((x) => plan.t.find((t) => t.id === x.v)).filter((t) => t && !t.hecho);
  const t = acts.find((x) => !x.madre) ?? acts[0];
  if (!t) return null;
  const marca = hasta ? { i: a + hasta.index, l: 5 } : { i: a + suelta.index, l: suelta[0].length };
  const q = hasta ? texto.slice(a + hasta.index + hasta[0].length - hasta[1].length, a + hasta.index + hasta[0].length).trim() : 'definir su cierre';
  return { op: { o: 'abierta', t: t.id, q }, ini: a, fin: b, v: marca };
}

function loQueSigue([a, b], z, lecturas) {
  const frase = z.slice(a, b);
  const quedan = frase.match(QUEDAN);
  const m = quedan ?? frase.match(SIGUEN);
  if (!m) return null;
  // De qué cambio habla: el último dicho antes, en esta oración o en la anterior.
  const de = lecturas.filter((x) => MUEVE.has(x.op.o) && x.ini < a + m.index + m[0].length).at(-1);
  return de ? { op: { o: 'siguen', t: de.op.t, v: quedan ? 'quedan' : 'igual' }, ini: a + m.index, fin: b, v: { i: a + m.index, l: m[0].length } } : null;
}

// `lecturas`: lo que ya leyó el lector; sus posiciones cuentan desde `inicio`.
// `piezas`: función que da las personas, actividades y fechas nombradas.
export function conLoDeLaReunion(lecturas, texto, { inicio, piezas, plan, hoy }) {
  const z = nor(texto);
  if (!HAY_ALGO.test(z)) return lecturas;
  const nombradas = piezas();
  const corridas = (k) => (x) => ({ ...x, ini: x.ini + k, fin: x.fin + k, ...(x.v ? { v: { ...x.v, i: x.v.i + k } } : {}) });
  let salida = lecturas.map(corridas(-inicio)).map((x) => yaTermino(x, z, texto, nombradas, hoy) ?? x);
  // Al mismo inicio, lo que ya estaba va primero: "se atrasa" y después "igual".
  const cambiar = (nueva, quita) => { salida = [...salida.filter((x) => !quita(x)), nueva].sort((x, y) => x.ini - y.ini); };
  for (const tramo of oraciones(texto)) {
    const [a, b] = tramo;
    const dentro = (x) => x.ini >= a && x.ini < b;
    // Pedir algo que ya está en el plan es cambiarle la fecha, y eso ya se leyó.
    const pedido = salida.some((x) => dentro(x) && x.op.o === 'cambia') ? null : encargo(tramo, z, texto, nombradas);
    if (pedido) {
      const { hasta, ...nueva } = pedido;
      // Lo que se dice en el porqué ("porque se entrega el 8") no mueve el plan.
      cambiar(nueva, (x) => dentro(x) && (['pend', 'sobre', 'espera'].includes(x.op.o) || x.ini >= hasta));
      continue;
    }
    const sinCierre = abierta(tramo, z, texto, nombradas, plan);
    if (sinCierre) cambiar(sinCierre, (x) => dentro(x) && (x.op.o === 'sobre' || (['pend', 'espera', 'hecho', 'fin'].includes(x.op.o) && x.ini >= sinCierre.v.i) || (x.op.t === sinCierre.op.t && ['quiza', 'riesgo', 'hecho'].includes(x.op.o))));
    const sigue = loQueSigue(tramo, z, salida);
    if (sigue) cambiar(sigue, (x) => x.ini >= sigue.ini && x.ini < b && ['sobre', 'pend', 'riesgo'].includes(x.op.o));
  }
  return salida.map(corridas(inicio));
}
