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
import { formas } from './verbos.js';

const MUEVE = new Set(['mover', 'fin', 'ini', 'hecho']);
const HAY_ALGO = /\bhasta\b|\bcuando\b|\bantes\b|\bhoy\b|\babiert[oa]s?\b|\bfecha\b|\bpara\b|\bsin mover\b|\bmantien|\bmuev|\bigual\b|\btambien\b|\blo mismo\b|\bnecesit|\brequier|\bquiero\b|\bme (?:pas|mand|envi|entreg|das|debes)/;

const SIGUE = /\b(?:sig(?:ue|uen|a|uio)|seguimos|estamos|continuamos|quedamos|ampli(?:a|o|amos)|extiend(?:e|en)|extendi(?:o|mos)|alarg(?:a|o|amos)|prolong(?:a|o|amos)|se\s+cierra|cierra|cerramos|cerraremos|termina|terminamos|acaba|acabamos|no\s+(?:se\s+)?(?:cierra|cierran|cerramos|cerraremos|termina|terminamos|acaba)|no\s+(?:se\s+)?va(?:mos)?\s+a\s+(?:cerrar|terminar)|seguir(?:a|an)?|qued(?:a|an|o|ara|aran)|mant(?:iene|ienen|uvo|endra|endran)|continu(?:a|an|ara)|esta(?:ra)?|dej(?:a|amos|aron|o|al[oa]s?|emosl[oa]s?)|permanece|va a (?:seguir|quedar))\b/;
const HASTA_QUE = /\b(?:hasta(?=\s+que\s+(?:[a-zñ]+\s+){0,4}?(?:salga|llegue|complete|cumpla|diga|responda|apruebe|confirme|se\s+reuna|firme|tenga)\b)|hasta|(?<=\b(?:termina|terminamos|cierra|cerramos|acaba|acabamos|cerraremos|se\s+cierra)\b[^.;\n]*)cuando)\s+((?:que\s+(?:[a-zñ]+\s+){0,4}?(?:salga|llegue|complete|cumpla|diga|responda|apruebe|confirme|se\s+reuna|firme|tenga)\b|(?:que\s+)?(?:se\s+)?(?:llen(?:en|e|emos)|complet(?:e|en|emos)|cumpl(?:a|an|amos)|llegu|alcanc|tengamos|junt(?:en|emos))|que\s+(?:se\s+)?(?:llenen?|complet|cumpl|llegu|alcanc|tengamos|cierr|junt|den)|complet|llenar|cumplir|llegar|alcanzar|tener|juntar|cerrar|cubrir|lograr)[^,.;\n]*)/;
const LO_DEMAS = '(?:todo\\s+)?(?:lo\\s+(?:demas|q(?:ue)?\\s+sigue|q(?:ue)?\\s+viene(?:\\s+despues)?|siguiente)|el\\s+resto|(?:las?|los?|el)\\s+(?:demas\\s+|otras\\s+|otros\\s+)?(?:entregas?|entregables?|fechas(?:\\s+de\\s+entrega)?|actividades)(?:\\s+(?:finales|final|que\\s+siguen?))?)';
const QUEDAN = new RegExp(`\\bde\\s+ahi\\s+(?:para|en)\\s+adelante\\b[^.;\\n]{0,80}?\\b(?:se\\s+mantien|quedan?\\s+(?:igual|como)|no\\s+se\\s+muev)[a-z]*|\\bsin\\s+mover\\s+${LO_DEMAS}|\\b${LO_DEMAS}\\s+(?:no\\s+(?:se\\s+)?(?:muev|cambi|corr|atras|adelant)[a-z]*|se\\s+(?:mantien|qued|conserv)[a-z]*|(?:queda|sigue|van?)[a-z]*\\s+(?:igual|como\\s+esta[a-z]*|en\\s+(?:su|la\\s+misma)\\s+fecha))`);
const SIGUEN = new RegExp(`\\b(?:eso|esto)\\s+(?:tambien\\s+)?(?:empuja|mueve|corre|atrasa|arrastra)\\s+(?:a\\s+)?(?:todo\\s+)?${LO_DEMAS}|\\b${LO_DEMAS}\\s+(?:tambien|igual|lo\\s+mismo|(?:se\\s+)?(?:estan?\\s+|van?\\s+a\\s+)?(?:corr|muev|mov|atras|retras|adelant|recorr|pas)[a-z]*\\b(?!\\s+(?:al|para|pal)\\b)(?:\\s+(?:igual|tambien|lo\\s+mismo|los\\s+mismos\\s+dias))?)`);
const PIDO = /\b(?:(?:yo\s+)?(?:necesito|necesitamos|requiero|requerimos|quiero)(?:\s+que\s+(?:me|nos)\s+(?:pases?|mandes?|envies?|entregues?|tengas?|des))?|(?:me|nos)\s+(?:pasas?|mandas?|envias?|entregas?|das|debes(?:\s+(?:pasar|mandar|enviar|entregar))?))\s+/;
const PORQUE = /(?<!\s)\s*,?\s*\b(?:porque|ya que|pues)\s+/;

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

// "…, ¿no?" pide asentir: cierra la oración sin ser una pregunta. Queda del mismo
// largo, para no correr lo que viene después.
const ASENTIR = /(?:,\s*¿?|¿)\s*(?:no|verdad|cierto|ya|si|ok|esta bien)\s*\?/g;
function sinAsentir(texto) {
  let salida = texto;
  for (const m of nor(texto).matchAll(ASENTIR)) salida = salida.slice(0, m.index) + '.'.padEnd(m[0].length) + salida.slice(m.index + m[0].length);
  return salida;
}

// Lo que se dice antes de llamar a alguien: "ya, entonces, Samuel…".
const ANTES_DE_QUIEN = /^\s*(?:(?:y|e|entonces|ya|bueno|ok|okay|listo|a ver|pues|mira|oye|ahora|luego|tambien|ademas)\b[\s,]*)*$/;

// "Carla, Bruno y Hugo, para el 5 necesito el reporte": se le pide a los tres.
const UNIDAS = /^\s*(?:,\s*(?:y\s+|e\s+)?|y\s+|e\s+|con\s+)$/;
const uneA = (x, y, z, equipo) => equipo.includes(x.v) && equipo.includes(y.v) && UNIDAS.test(z.slice(x.fin, y.o));
function juntarPersonas(piezas, z, equipo) {
  const k = piezas.findIndex((x) => x.k === 'per');
  if (k < 0) return piezas;
  const orden = [...piezas].sort((x, y) => x.o - y.o);
  const [primera, ...resto] = orden.filter((x) => x.k === 'per');
  const grupo = [primera];
  for (const y of resto) { if (!uneA(grupo.at(-1), y, z, equipo)) break; grupo.push(y); }
  if (grupo.length < 2) return piezas;
  return piezas.filter((x) => !grupo.slice(1).includes(x)).map((x) => (x === primera ? { ...x, fin: grupo.at(-1).fin, varias: grupo.map((q) => q.v) } : x));
}

// "Samuel, para el 4 necesito el avance": quién, qué y para cuándo.
function encargo([a, b], z, texto, piezas, equipo) {
  const suyas = juntarPersonas(piezas.filter((x) => x.o >= a && x.fin <= b), z, equipo);
  const quien = suyas.find((x) => x.k === 'per');
  const pido = z.slice(a, b).match(PIDO);
  if (!quien) {
    // "Para el 4 necesito el avance": falta decir quién, y se ofrece ponerlo.
    const dia = pido && suyas.find((x) => x.k === 'fec');
    const cosa = dia && !/^\s*(?:el|la)?\s*(?:\d|lunes|martes|miercoles|jueves|viernes|proxim)/.test(z.slice(a + pido.index + pido[0].length, b)) && !/\bno\s+$/.test(z.slice(a, a + pido.index)) && z.slice(a + pido.index + pido[0].length, b).match(/^(?:el|la|los|las|un|una)\s+([^,;]+?)(?:\s*,)?\s*(?:(?:para|antes)(?!\s+[a-zñ]+(?:ar|er|ir)\b)\s.*|porque\s.*)?$/);
    if (!cosa || suyas.some((x) => x.k === 'dur') || /\b(?:mas|tiempo|ayuda|dias?|semanas?)\b/.test(cosa[1])) return null;
    const desde = a + pido.index + pido[0].length + cosa[0].indexOf(cosa[1]);
    const que = texto.slice(desde, desde + cosa[1].length);
    const suya = esActividad(que, desde, suyas);
    if (suya) return { hasta: b, op: { o: 'fin', t: suya.v, v: dia.v }, ini: a, fin: b, f: { v: dia.v, i: dia.o - a, l: dia.fin - dia.o } };
    return { hasta: b, op: { o: 'pend', r: null, q: may(que), v: dia.v }, ini: a, fin: b, v: { i: a + pido.index, l: pido[0].trimEnd().length }, f: { v: dia.v, i: dia.o - a, l: dia.fin - dia.o } };
  }
  // "El avance lo necesito para el 4, Samuel".
  const alFinal = !z.slice(quien.fin, b).trim() && z.slice(a, b).match(/^\s*(?:(?:el|la|los|las)\s+)?([^,;]+?)\s+(?:lo|la|los|las)\s+(?:necesito|necesitamos|quiero|queremos)\b/);
  const dia = alFinal && suyas.find((x) => x.k === 'fec');
  if (alFinal && dia) {
    const desde = a + alFinal[0].indexOf(alFinal[1]);
    const que = texto.slice(desde, desde + alFinal[1].length);
    const f = { v: dia.v, i: dia.o - a, l: dia.fin - dia.o };
    const suya = esActividad(que, desde, suyas);
    return { hasta: b, op: suya ? { o: 'fin', t: suya.v, v: dia.v } : { o: 'pend', r: quien.varias ?? quien.v, q: may(que), v: dia.v }, ini: a, fin: b, f };
  }
  if (!pido && equipo.includes(quien.v)) return sinVerbo([a, b], z, texto, suyas, quien);
  if (!ANTES_DE_QUIEN.test(z.slice(a, quien.o))) return null;
  if (!pido || /\bno\s+$/.test(z.slice(a, a + pido.index))) return null;
  const corte = z.slice(a, b).search(PORQUE);
  const fin = corte < 0 ? b : a + corte;
  const cuando = suyas.find((x) => x.k === 'fec' && x.o < fin);
  // Lo pedido va del verbo a la fecha o al porqué.
  const desde = a + pido.index + pido[0].length;
  const pausa = z.slice(desde, fin).search(/,\s+(?!(?:para|el|la|los|las|y)\b)|\s*,?\s+y\s+(?=(?:el|la|los|las)\s+[^,;]*\bse\s+(?:corr|muev|atras|adelant|retras|pas|mantien|qued))/);
  const tope = Math.min(cuando && cuando.o > desde ? cuando.o : fin, pausa < 0 ? fin : desde + pausa);
  const que = texto.slice(desde, tope).replace(/(?:[\s,]+(?:para|el|al|antes|del?|hasta|este|esta))*[\s,]*$/i, '').replace(/^(?:el|la|los|las|un|una)\s+/i, '').trim();
  if (!que || desde > fin) return null;
  // "Avance" solo no se entiende después: se dice para qué entrega es.
  const entrega = corte >= 0 && /\b(?:entreg|envi|present)/.test(z.slice(fin, b)) ? suyas.find((x) => x.k === 'fec' && x.o >= fin) : null;
  if (cuando && esActividad(que, desde, suyas)) return { hasta: fin, op: { o: 'fin', t: esActividad(que, desde, suyas).v, v: cuando.v }, ini: a, fin: b, f: { v: cuando.v, i: cuando.o - a, l: cuando.fin - cuando.o } };
  const pedido = may(que.split(/\s+/).length < 3 && entrega ? `${que} para la entrega del ${corta(entrega.v)}` : que);
  return { hasta: fin, op: equipo.includes(quien.v) ? { o: 'pend', r: quien.varias ?? quien.v, q: pedido, v: cuando?.v } : { o: 'espera', de: quien.v, q: pedido, v: cuando?.v }, ini: a, fin: b, v: { i: a + pido.index, l: pido[0].trimEnd().length }, f: cuando && { v: cuando.v, i: cuando.o - a, l: cuando.fin - cuando.o } };
}

// Lo pedido es una actividad del plan, con su nombre y nada más.
const esActividad = (que, desde, piezas) => piezas.find((x) => x.k === 'act' && x.o >= desde && x.fin - x.o === que.length);

// "Samuel, para el 4 el avance de la limpieza, por favor": así se dice en voz
// alta, sin verbo. Con quién al empezar, una fecha y una cosa con su artículo.
const FAVOR = /[\s,]*\b(?:porfa|porfavor|por favor|plis)\b[\s,]*/g;
function sinVerbo([a, b], z, texto, suyas, quien) {
  const cuando = suyas.filter((x) => x.k === 'fec');
  if (cuando.length !== 1 || suyas.some((x) => x.k === 'per' && x !== quien)) return null;
  const [fecha] = cuando;
  const tapado = [...z.slice(a, b)];
  const tapar = (i, j) => { for (let k = i; k < j; k += 1) tapado[k - a] = ' '; };
  tapar(quien.o, quien.fin);
  const antes = z.slice(a, fecha.o).match(/(?:\b(?:para|a|hasta|antes)\s+)?(?:\b(?:el|al|del?)\s+)*$/)[0].length;
  tapar(fecha.o - antes, fecha.fin);
  for (const m of z.slice(a, b).matchAll(FAVOR)) tapar(a + m.index, a + m.index + m[0].length);
  const resto = tapado.join('');
  const cosa = resto.replace(/^(\s*)((?:(?:y|e|entonces|ya|bueno|ok|okay|listo|a ver|pues|mira|oye|ahora|luego|tambien|ademas)\b[\s,]*)+)/, (todo, i, w) => i + ' '.repeat(w.length)).match(/^[\s,:]*(?:el|la|los|las)\s+([a-zñ0-9][^,;:]*?)[\s,]*$/);
  if (!cosa || /\s{3,}\S/.test(cosa[1]) || cosa[1].split(/\s+/).some((w) => formas(w).some((f) => !f.n && /^[pfasxy]/.test(f.t)))) return null;
  const desde = a + resto.indexOf(cosa[1]);
  const que = texto.slice(desde, desde + cosa[1].length).trim();
  const f = { v: fecha.v, i: fecha.o - a, l: fecha.fin - fecha.o };
  const suya = esActividad(que, desde, suyas);
  return { hasta: b, op: suya ? { o: 'fin', t: suya.v, v: fecha.v } : { o: 'pend', r: quien.varias ?? quien.v, q: may(que), v: fecha.v }, ini: a, fin: b, f };
}

// "Samuel, para el 4 necesito el avance, y Andrés, tú revisas los duplicados":
// un tramo por cada quien a quien se le habla.
function porPersona([a, b], z, piezas, equipo) {
  // Dictado de corrido, antes puede venir otra cosa: "el campo se corre dos días
  // y Samuel para el 4 necesito el avance".
  const primera = piezas.find((x) => x.k === 'per' && x.o >= a && equipo.includes(x.v));
  const aMitad = primera && primera.fin <= b && !ANTES_DE_QUIEN.test(z.slice(a, primera.o)) && /(?:,|\by|\bentonces)\s*$/.test(z.slice(a, primera.o)) && /^\s*,?\s*(?:tu\b|para\s+(?:el|la|este|manana|hoy)\b|necesito\b|me\s+(?:pasas?|mandas?|envias?|entregas?|das)\b)/.test(z.slice(primera.fin, b));
  const gente = piezas.filter((x) => x.k === 'per').sort((x, y) => x.o - y.o);
  const sigueA = (x) => { const y = gente[gente.indexOf(x) - 1]; return y && y.o >= a && uneA(y, x, z, equipo); };
  const cortes = piezas
    .filter((x) => x.k === 'per' && x.o > (primera?.o ?? b) && x.fin <= b && equipo.includes(x.v) && !sigueA(x) && /(?:,|\by)\s*$/.test(z.slice(a, x.o)) && /^\s*,?\s*(?:tu|para|necesito|me|nos|el|la|los|las)\b/.test(z.slice(x.fin, b)))
    .map((x) => x.o);
  // El "y" de antes ya es del tramo nuevo.
  const inicios = [a, ...[...(aMitad ? [primera.o] : []), ...cortes].map((o) => o - z.slice(a, o).match(/(?:\b(?:y|entonces)\s+)*$/)[0].length)];
  return inicios.map((i, k) => [i, inicios[k + 1] ?? b]);
}

function abierta([a, b], z, texto, piezas, plan) {
  const frase = z.slice(a, b);
  const hasta = frase.match(HASTA_QUE);
  // "Se queda abierto", sin decir hasta cuándo.
  const suelta = frase.match(/\b(?:sin|no\s+(?:tienen?|tenemos|hay)(?:\s+una)?)\s+fecha(?:\s+(?:de\s+(?:cierre|termino|fin)|limite|fija|firme)\b|\s+(?:por\s+ahora|hasta|todavia|que\s+valga)\b|\s*(?=[.,;]|$))|\bno\s+tienen?\s+cuando\s+(?:acabar|terminar|cerrar)\b/)
    ?? (piezas.some((x) => x.k === 'fec' && x.o >= a && x.fin <= b) ? null : frase.match(/(?<!\bno\s+)\b(?:sigue|siguen|(?:se\s+)?quedan?|(?:se\s+)?mantiene|continua|(?:lo\s+)?dejamos)\s+(?:el\s+[a-z ]{3,20}\s+)?abiert[oa]s?\b/));
  if (!(hasta && (SIGUE.test(frase) || /\babiert[oa]/.test(frase))) && !suelta) return null;
  const acts = piezas.filter((x) => x.k === 'act' && x.o >= a && x.fin <= b && (!hasta || x.o < a + hasta.index)).map((x) => plan.t.find((t) => t.id === x.v)).filter((t) => t && !t.hecho);
  // "Los comentarios sobre las paletas" son ese paso, no toda la actividad.
  const entera = acts.find((x) => !x.madre);
  const t = entera && acts[0].madre === entera.id ? acts[0] : entera ?? acts[0];
  if (!t) return null;
  const marca = hasta ? { i: a + hasta.index, l: 5 } : { i: a + suelta.index, l: suelta[0].length };
  const q = hasta ? texto.slice(a + hasta.index + hasta[0].length - hasta[1].length, a + hasta.index + hasta[0].length).trim().replace(/^(?=se\s)/, 'que ') : /\bcuotas?\b/.test(frase) ? 'completar las cuotas' : 'definir su cierre';
  return { op: { o: 'abierta', t: t.id, q }, ini: a, fin: b, v: marca };
}

function loQueSigue([a, b], z, lecturas) {
  const frase = z.slice(a, b);
  const quedan = frase.match(QUEDAN);
  const m = quedan ?? frase.match(SIGUEN);
  if (!m) return null;
  // De qué cambio habla: el último dicho antes, en esta oración o en la anterior.
  const previas = lecturas.filter((x) => MUEVE.has(x.op.o) && x.ini < a + m.index + m[0].length);
  const de = previas.at(-1);
  if (!de) return null;
  // "La propuesta y el informe terminan un día antes, pero lo que sigue se
  // mantiene": vale para todo lo que cambió en esta oración.
  const otras = quedan ? [...new Set(previas.filter((x) => x.ini >= a && x.op.t !== de.op.t).map((x) => x.op.t))] : [];
  const todo = !quedan && /\btod[oa]s?\b|\bdemas\b|\bresto\b/.test(m[0]);
  return { op: { o: 'siguen', t: de.op.t, v: quedan ? 'quedan' : 'igual', ...(todo ? { todo } : {}), ...(otras.length ? { de: otras } : {}) }, ini: a + m.index, fin: b, v: { i: a + m.index, l: m[0].length } };
}

// `lecturas`: lo que ya leyó el lector; sus posiciones cuentan desde `inicio`.
// `piezas`: función que da las personas, actividades y fechas nombradas.
export function conLoDeLaReunion(lecturas, escrito, { inicio, piezas, plan, hoy, equipo = [] }) {
  const texto = sinAsentir(escrito);
  const z = nor(texto);
  if (!HAY_ALGO.test(z)) return lecturas;
  const nombradas = piezas();
  const corridas = (k) => (x) => ({ ...x, ini: x.ini + k, fin: x.fin + k, ...(x.v ? { v: { ...x.v, i: x.v.i + k } } : {}) });
  let salida = lecturas.map(corridas(-inicio)).map((x) => yaTermino(x, z, texto, nombradas, hoy) ?? x);
  // Al mismo inicio, lo que ya estaba va primero: "se atrasa" y después "igual".
  const cambiar = (nueva, quita) => { salida = [...salida.filter((x) => !quita(x)), nueva].sort((x, y) => x.ini - y.ini); };
  for (const tramo of oraciones(texto)) {
    // Pedir algo que ya está en el plan es cambiarle la fecha, y eso ya se leyó.
    const partes = porPersona(tramo, z, nombradas, equipo);
    const sinPedido = [];
    for (const parte of partes) {
      const enParte = (x) => x.ini >= parte[0] && x.ini < parte[1];
      const pedido = encargo(parte, z, texto, nombradas, equipo);
      if (!pedido || salida.some((x) => enParte(x) && x.op.o === 'cambia' && x.ini < pedido.hasta)) { sinPedido.push(parte); continue; }
      const { hasta, ...nueva } = pedido;
      // Lo que se dice en el porqué ("porque se entrega el 8") no mueve el plan.
      cambiar(nueva, (x) => enParte(x) && (['pend', 'sobre', 'espera'].includes(x.op.o) || x.ini >= hasta || (x.op.o === nueva.op.o && x.op.t === nueva.op.t)));
    }
    for (const [a, b] of sinPedido.length === partes.length ? [tramo] : sinPedido) {
      const dentro = (x) => x.ini >= a && x.ini < b;
      const sinCierre = abierta([a, b], z, texto, nombradas, plan);
      if (sinCierre) cambiar(sinCierre, (x) => dentro(x) && (x.op.o === 'sobre' || (x.op.o === 'pend' && /\bcuotas?\b/i.test(x.op.q)) || (['pend', 'espera', 'hecho', 'fin'].includes(x.op.o) && x.ini >= sinCierre.v.i) || (x.op.t === sinCierre.op.t && ['quiza', 'riesgo', 'hecho'].includes(x.op.o))));
      const sigue = loQueSigue([a, b], z, salida);
      // "Terminó dos semanas antes y lo demás también": esos días ya se contaron.
      const contada = (x) => x.op.o === 'mover' && x.op.t === sigue.op.t && x.fin > sigue.ini && salida.some((y) => y !== x && MUEVE.has(y.op.o) && y.op.t === x.op.t && y.ini < x.ini);
      if (sigue) cambiar(sigue, (x) => contada(x) || (x.ini >= sigue.ini && x.ini < sigue.v.i + sigue.v.l && ['sobre', 'pend', 'riesgo'].includes(x.op.o)));
    }
  }
  return salida.map(corridas(inicio));
}
