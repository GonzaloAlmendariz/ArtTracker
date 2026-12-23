// El verbo dice qué paso de la actividad se hizo o toca: "la revisé" tras hablar
// de la base es su revisión, "se la envié a Rosa" es su envío y "los subsana
// mañana" es la subsanación. Se busca entre los pasos abiertos de la actividad
// de la que se venía hablando.
import { formas } from './verbos.js';
import { con, dist, nor } from './palabras.js';
import { sinAclaracion } from './actividades.js';
import { loEsperamos, suRevision } from './quien-revisa.js';

const FAMILIAS = [
  ['revision', ['revisar', 'validar']],
  ['envio', ['enviar', 'mandar', 'remitir']],
  ['entrega', ['entregar']],
  ['subsanacion|correccion|levantamiento', ['subsanar', 'corregir']],
  ['presentacion', ['presentar', 'exponer']],
].map(([nombre, verbos]) => ({ nombre: new RegExp(`^(?:${nombre})\\b`), verbos: new Set(verbos) }));
const familiaDe = (palabra) => { const f = formas(nor(palabra).replace(/(?<=r)l[oa]s?$/, '')); return FAMILIAS.find((x) => f.some((y) => x.verbos.has(y.v))) ?? null; };

// "Le envié mis comentarios a Bruno", "Rosa ya tiene mis observaciones": eso es
// haberlo revisado, y no el envío que el plan tiene para esa actividad.
const REVISION = FAMILIAS[0];
const ENVIO = FAMILIAS[1];
const SUBSANACION = FAMILIAS[3];
const MIS_COMENTARIOS = /^(?:\s+(?!y\b|e\b|que\b|porque\b)[a-z0-9ñ]+){0,4}?\s+(mis|nuestr[oa]s|(?<!con\s)(?:l[oa]s|un[oa]s))\s+([a-zñ]{8,})(?!\s+(?:ya\s+)?(?:levantad|subsanad|corregid|incorporad|atendid|resuelt|absuelt))(.*)$/;
const sonComentarios = (w, mios) => /^(?:comentarios|observaciones|correcciones|anotaciones)$/.test(w) || (mios && w.startsWith('com') && dist(w, 'comentarios', 3) <= 3);
const daComentarios = (despues) => {
  const m = nor(despues).split('\n')[0].match(MIS_COMENTARIOS);
  const mios = /^(?:mis|nues)/.test(m?.[1]);
  // "Los comentarios de la oficina" son de otro.
  return Boolean(m) && sonComentarios(m[2], mios) && (mios || !/^\s+del?\b/.test(m[3]));
};
const LOS_DA = /^(?:pas|dej|compart|hice|hizo)/;
const LOS_TIENE = /^(?:tiene|tienen|recibio|recibieron)$/;
// La familia del verbo en su frase: `antes` y `despues`, lo que lo rodea.
function familiaEn(palabra, antes, despues) {
  if (LOS_TIENE.test(nor(palabra))) return /\bya\s+$/.test(nor(antes)) && daComentarios(despues) ? REVISION : null;
  const familia = familiaDe(palabra);
  if (!familia && LOS_DA.test(nor(palabra))) return daComentarios(despues) ? REVISION : null;
  return familia && familia !== REVISION && daComentarios(despues) ? (familia === SUBSANACION ? familia : REVISION) : familia;
}

const FRENA = /(?:^|\s)(?:no|ni|nunca|sin|falta|faltan|si|cuando|apenas|quizas?|tal ?vez|creo(?: que)?|parece(?: que)?|iba a|habia que|debe|debio|por|para)\s+(?:(?:se|me|nos|lo|la|los|las|le|les|ya)\s+)*$/;
// "Yo se la mando hoy" todavía no pasó; "Rosa la mando", sin tilde, sí.
const deAhora = (dicho, f, antes, conSujeto) => /o$/i.test(dicho) && f.some((y) => y.t === 'y') && !/\bya\s/.test(antes) && (/\byo\b/.test(antes) || !conSujeto);
const pasado = (dicho, f, antes = '', conSujeto = true) => !deAhora(dicho, f, antes, conSujeto) && (/(?:é|ó|aron|ieron)$/i.test(dicho) || f.some((y) => y.t === 'a' && !/[eé]$/i.test(dicho)) || f.some((y) => y.t === 'd') || (/[ai]mos$/i.test(dicho) && f.some((y) => y.t === 'x')));
const sujetoAntes = (capsulas, ini, i, texto) => capsulas.some((c) => c.k === 'per' && c.i >= ini && c.i < i && !/(?:^|\s)(?:a|de|con|para)\s+(?:la\s+|el\s+)?$/i.test(texto.slice(ini, c.i)));

// "Me lo mandas el 29" llega a quien escribe: no es el envío del plan.
const LLEGA = /(?:^|\s)(?:me|nos)\s+(?:(?:lo|la|los|las)\s+)?(?:mand|envi|pas|entreg|remit)/;

// Los pasos abiertos de esa familia en la actividad `t`, el más cercano primero.
function pasosDe(plan, familia, t, hoy, dif) {
  const macro = t.madre ?? t.id;
  const pasos = plan.t.filter((x) => x.madre === macro);
  const suyos = pasos.filter((x) => familia.nombre.test(nor(x.n)));
  // La segunda revisión no llega antes de que se subsane lo de la primera.
  const falta = familia === REVISION && suyos.some((x) => x.hecho) && pasos.find((x) => !x.hecho && SUBSANACION.nombre.test(nor(x.n)));
  return { abiertos: suyos.filter((x) => !x.hecho && !(falta && x.b >= falta.b)).sort((a, b) => Math.abs(dif(a.b, hoy)) - Math.abs(dif(b.b, hoy))), hay: suyos.length > 0 };
}

const DE_LA_ACTIVIDAD = /^(?:borrador|revision|entrega|envio|subsanacion|correccion|version|presentacion|comentarios)\b/;
const cortesDe = (dicho) => {
  const cortes = [0];
  for (const m of dicho.matchAll(/\s+y\s+(?=(?:ya\s+)?(?:se|lo|la|los|las|me|le)\s)|,\s*(?:y\s+)?|[.;\n]/gi)) cortes.push(m.index + m[0].length);
  return [...cortes.map((c, i) => [c, cortes[i + 1] ?? dicho.length])].filter(([a, b]) => b > a);
};

// Lo hecho: [{ op, ini, fin, v, opciones }]. Con una sola opción que tocaba en
// estos días no hay nada que preguntar.
export function pasosHechos(texto, { ini: base, fin: tope, capsulas, lecturas, plan, hoy, dif }) {
  const salida = [];
  for (const [a, b] of cortesDe(texto.slice(base, tope))) {
    const ini = base + a + texto.slice(base + a, base + b).search(/\S|$/);
    const fin = base + b;
    const dicho = texto.slice(ini, fin);
    const suyas = capsulas.filter((c) => c.i >= ini && c.i < fin);
    if (suyas.some((c) => c.k === 'fec' && Number.isFinite(c.v) && c.v > hoy)) continue;
    for (const m of dicho.matchAll(/[a-záéíóúñ]{4,}/gi)) {
      const antes = nor(dicho.slice(0, m.index));
      const familia = familiaEn(m[0], antes, dicho.slice(m.index + m[0].length));
      if (!familia || !(LOS_TIENE.test(nor(m[0])) || pasado(m[0], formas(nor(m[0])), antes, sujetoAntes(capsulas, ini, ini + m.index, texto))) || FRENA.test(antes)) continue;
      // "Rosa me mandó sus comentarios": los recibió quien escribe.
      if (familia === REVISION && LLEGA.test(nor(dicho))) break;
      const i = ini + m.index;
      const act = suyas.find((c) => c.k === 'act') ?? capsulas.filter((c) => c.k === 'act' && c.i < ini).at(-1);
      let t = act && plan.t.find((x) => x.id === act.v);
      // "Revisé lo de Rosa": lo que ella tiene a cargo y toca revisar en estos días.
      // "El cliente ya revisó la base": lo que hace alguien de fuera no es un paso del plan.
      const sujeto = suyas.find((c) => c.k === 'per' && c.i < i);
      if (sujeto && !plan.personas.some((p) => p.n === sujeto.v)) break;
      const suyo = suyas.find((c) => c.k === 'per' && /\blo\s+de\s+$/.test(nor(texto.slice(i, c.i))));
      if (suyo) {
        const suyos = plan.t.filter((x) => !x.hecho && x.madre && familia.nombre.test(nor(x.n)) && plan.t.find((y) => y.id === x.madre)?.rs.includes(suyo.v));
        t = suyos.sort((x, y) => Math.abs(dif(x.b, hoy)) - Math.abs(dif(y.b, hoy)))[0];
      }
      if (!t || lecturas.some((x) => x.op.o !== 'sobre' && x.ini < fin && ini < x.fin && !(x.fin <= i))) break;
      let { abiertos } = pasosDe(plan, familia, t, hoy, dif);
      // "Se revisó el índice del informe", con un paso que se llama así.
      if (!suyo && t.madre && act.i > i && !DE_LA_ACTIVIDAD.test(nor(t.n))) abiertos = t.hecho ? [] : [t];
      // "Se revisó el índice del informe": se hizo eso y no la revisión del informe.
      const parte = !suyo && act.i > i && nor(texto.slice(i + m[0].length, act.i)).match(/([a-zñ]{4,})\s+del?\s+(?:(?:el|la|los|las)\s+)?$/)?.[1];
      if (parte && !formas(parte).length && !sonComentarios(parte)) abiertos = plan.t.filter((x) => !x.hecho && x.madre === (t.madre ?? t.id) && nor(x.n).includes(parte));
      const cerca = abiertos.filter((x) => x.a <= hoy + 3);
      const cuales = (cerca.length ? cerca : abiertos).slice(0, 3);
      if (!cuales.length || salida.some((x) => x.op.t === cuales[0].id)) break;
      const fecha = suyas.find((c) => c.k === 'fec' && Number.isFinite(c.v));
      const op = { o: 'hecho', ...(fecha ? { v: fecha.v } : {}) };
      salida.push({ op: { ...op, t: cuales[0].id }, ini, fin, v: { i, l: m[0].length }, opciones: cuales.map((x) => ({ ...op, t: x.id })), obvio: !suyo && cuales.length === 1 && Math.abs(dif(cuales[0].b, hoy)) <= 1 });
      break;
    }
  }
  return salida;
}

// "Le envié mis comentarios a Bruno, los subsana para hoy": le toca a quien los
// recibió. Es el paso del plan si está abierto; si ya se había subsanado antes,
// es un pendiente nuevo.
const SUBSANA = /(?:^|[,;.\n]|\b(?:y|que|quien)\b)\s*(?:(?:y|que|quien|el|ella|me|nos)\s+)*(?:(?:l[oa]s?)\s+)?((?:subsana|corrig|corrij|levanta|atiend|absuelv)[a-z]*)((?:\s+(?:mis|l[oa]s|es[oa]s|un[oa]s)\s+[a-zñ]{8,})?)\s*,?(?:\s+(?:para|hasta|a\s+mas\s+tardar))?(?:\s+el)?\s*$/;
export function loQueSubsana(texto, { ini: base, fin: tope, capsulas, lecturas, plan, hoy, dif }) {
  const salida = [];
  for (const dia of capsulas.filter((c) => c.k === 'fec' && Number.isFinite(c.v) && c.v >= hoy && c.i >= base && c.i < tope)) {
    const m = nor(texto.slice(base, dia.i)).match(SUBSANA);
    const cosa = m?.[2].trim().split(/\s+/).at(-1);
    if (!m || (cosa && !sonComentarios(cosa, /^\s*mis\b/.test(m[2]))) || !formas(m[1]).some((f) => /[pxs]/.test(f.t)) || pasado(m[1], formas(m[1]))) continue;
    const i = base + m.index + m[0].lastIndexOf(m[1]);
    const ini = base + m.index + m[0].search(/[a-zñ]/);
    const fin = dia.i + dia.l;
    // Se habló antes de los comentarios, y de quién los recibió.
    const antes = nor(texto.slice(base, ini));
    if (!/\b(?:com[en][a-z]{5}|observacion|correccion|revis)/.test(antes.slice(-160)) || lecturas.some((x) => (x.op.o !== 'sobre' || x.obvio) && x.ini < fin && ini < x.fin && x.fin > i)) continue;
    const act = capsulas.filter((c) => c.k === 'act' && c.i < i).at(-1);
    const quien = capsulas.filter((c) => c.k === 'per' && c.i < i && plan.personas.some((p) => p.n === c.v)).at(-1);
    const t = act && plan.t.find((x) => x.id === act.v);
    if (!t || !quien) continue;
    const madre = plan.t.find((x) => x.id === t.madre) ?? t;
    const { abiertos } = pasosDe(plan, SUBSANACION, t, hoy, dif);
    const suyo = { ini, fin, v: { i, l: m[1].length }, f: { v: dia.v, i: dia.i - ini, l: dia.l } };
    const opciones = abiertos.length ? conFecha(abiertos, dia.v) : [{ o: 'pend', q: `Subsanar los comentarios de ${con(madre.n)}`.replace(/ de el /, ' del '), r: quien.v, v: dia.v, t: madre.id }];
    salida.push({ ...suyo, op: opciones[0], opciones });
  }
  return salida;
}

// "Bruno manda la versión final el 19", y al cliente la envía quien escribe: lo
// de Bruno llega antes, para revisarlo. Puede ser su parte o la actividad entera;
// va primero la entera si se dijo con todo su nombre.
const aFuera = (dicho, plan) => ['cliente', ...plan.fuera.map(nor)].some((n) => new RegExp(`\\b(?:a\\s+(?:la\\s+)?|al\\s+)${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-zñ])`).test(dicho));
const enteraEn = (texto, c, t) => [t.n, sinAclaracion(t.n)].some((n) => nor(n) === nor(texto.slice(c.i, c.i + c.l)));
function suParte(x, t, { texto, capsulas, plan, dif }) {
  const suyas = capsulas.filter((c) => c.i >= x.ini && c.i < x.fin);
  const delEquipo = (n) => plan.personas.some((p) => p.n === n);
  const quien = suyas.filter((c) => c.k === 'per' && c.i < (x.v?.i ?? x.fin)).map((c) => c.v).concat(x.op.r ?? []).find(delEquipo);
  if (!quien || t.madre || !Number.isFinite(x.op.v)) return [];
  const pasos = plan.t.filter((y) => y.madre === t.id && !y.hecho);
  const envios = pasos.filter((y) => ENVIO.nombre.test(nor(y.n)));
  if (aFuera(nor(texto.slice(x.ini, x.fin)), plan) || !envios.length || envios.some((y) => y.rs.includes(quien))) return [];
  const propios = pasos.filter((y) => y.rs.includes(quien)).sort((a, b) => Math.abs(dif(a.b, x.op.v)) - Math.abs(dif(b.b, x.op.v))).slice(0, 2);
  const entera = suyas.some((c) => c.k === 'act' && c.v === t.id && enteraEn(texto, c, t));
  return conFecha(entera ? [t, ...propios] : [...propios, t], x.op.v);
}

// "Los reviso mañana": el paso del que habla el verbo, en lo último que se
// nombró. Devuelve qué le pasa a cada paso
// posible, el más probable primero.
export function pasosDelVerbo(x, { texto, capsulas, plan, hoy, dif }) {
  // Sin verbo leído ("Hoy se le envió a Rosa"), el que diga que ya pasó.
  const desde = x.v?.i ?? x.ini;
  const dichas = [...texto.slice(desde, x.fin).matchAll(/[a-záéíóúñ]{4,}/gi)].filter((m) => familiaDe(m[0]));
  const yaPaso = (m) => x.op.v <= hoy && pasado(m[0], formas(nor(m[0])), nor(texto.slice(x.ini, desde + m.index)), sujetoAntes(capsulas, x.ini, desde + m.index, texto));
  const palabra = x.v ? dichas.find((m) => (texto.slice(desde, desde + m.index).match(/[a-záéíóúñ]{4,}/gi) ?? []).length < 2) : dichas.find(yaPaso);
  // "Antes de mandarle el informe": eso solo sitúa lo que se cuenta.
  if (!palabra || LLEGA.test(nor(texto.slice(x.ini, x.fin))) || /\b(?:antes|despues|luego|previo)\s+(?:de|a)\s+$/.test(nor(texto.slice(x.ini, desde + palabra.index)))) return [];
  const familia = familiaEn(palabra[0], texto.slice(x.ini, desde + palabra.index), texto.slice(desde + palabra.index + palabra[0].length, x.fin));
  // "Hoy se le envió" ya pasó: no es una fecha nueva.
  const paso = yaPaso(palabra);
  const act = capsulas.filter((c) => c.k === 'act' && c.i < x.fin).at(-1);
  const t = act && (paso || !/[.;\n]\s*\S/.test(texto.slice(act.i, x.ini))) && plan.t.find((y) => y.id === act.v);
  // "La oficina la revisa hasta el 18": es su revisión y no la del equipo.
  const quien = familia === REVISION && !paso && capsulas.filter((c) => c.k === 'per' && c.i >= x.ini && c.i < desde + palabra.index).at(-1);
  if (t && quien && !plan.personas.some((p) => p.n === quien.v)) {
    const suya = suRevision(plan, t.id);
    return suya && !suya.hecho ? conFecha([suya], x.op.v) : [loEsperamos(plan, t.id, quien.v, x.op.v)];
  }
  const parte = t && !paso && familia === ENVIO ? suParte(x, t, { texto, capsulas, plan, dif }) : [];
  if (parte.length) return parte;
  const { abiertos } = t ? pasosDe(plan, familia, t, hoy, dif) : { abiertos: [] };
  // Ya se había leído otro paso igual de claro ("la revisión del comunicador").
  const leido = plan.t.find((y) => y.id === x.op.t);
  if (leido?.madre && familia.nombre.test(nor(leido.n)) && !(abiertos.length === 1 && abiertos[0] === leido)) return [];
  return paso ? elDeEseDia(abiertos, x.op.v).map((y) => ({ o: 'hecho', t: y.id, v: x.op.v })) : conFecha(abiertos, x.op.v);
}

// El que ya tocaba ese día es del que se habla, y no cambia.
const elDeEseDia = (pasos, v) => (pasos.some((y) => y.b === v) ? pasos.filter((y) => y.b === v) : pasos);
const conFecha = (pasos, v) => elDeEseDia(pasos, v).map((y) => (y.b === v ? { o: 'sobre', t: y.id, igual: true } : { o: 'fin', t: y.id, v }));

// "No entregó la matriz, se pospone al 28", y la matriz termina el 30: lo que se
// pospone es lo que tocaba antes de ese día. Los pasos abiertos, el último primero.
const POSPONE = new Set(['posponer', 'atrasar', 'retrasar', 'postergar', 'aplazar', 'demorar']);
export function pasoQueTocaba(x, { texto, plan }) {
  const t = plan.t.find((y) => y.id === x.op.t);
  if (!t || t.madre || !Number.isFinite(x.op.v) || x.op.v >= t.b) return [];
  const antes = Math.max(...['.', ';', '\n'].map((s) => texto.lastIndexOf(s, x.ini - 1)));
  const dicho = nor(texto.slice(antes + 1, x.fin));
  const pospone = [...dicho.matchAll(/[a-zñ]{5,}/g)].some((m) => formas(m[0]).some((f) => POSPONE.has(f.v)));
  if (!pospone && !/\brecien\b|\btenia[ns]?\s+(?:que|para)\b|\bno\s+(?:(?:me|nos|lo|la|los|las|ha|han)\s+)*(?:entreg|termin|acab|lleg|alcanz|tuvo|tiene|mand|pas)/.test(dicho)) return [];
  return plan.t.filter((y) => y.madre === t.id && !y.hecho && y.b < x.op.v).sort((a, b) => b.b - a.b).map((y) => ({ o: 'fin', t: y.id, v: x.op.v }));
}

// "Bruno los subsana para mañana", "corregir los formularios": el pendiente ya es un
// paso del plan. Devuelve qué le pasa a cada paso posible.
export function pasosDePendiente(x, { texto, capsulas, plan, hoy, dif }) {
  const verbo = x.op.q?.match(/^[A-Za-zñÑ]+/)?.[0];
  const familia = verbo && familiaEn(verbo, '', x.op.q.slice(verbo.length));
  if (!familia || LLEGA.test(nor(texto.slice(x.ini, x.fin)))) return [];
  const act = capsulas.filter((c) => c.k === 'act' && c.i < x.fin).at(-1);
  const t = act && plan.t.find((y) => y.id === act.v);
  const parte = t && familia === ENVIO ? suParte(x, t, { texto, capsulas, plan, dif }) : [];
  if (parte.length) return parte;
  // Con más que decir ("Corregir los nombres de los formularios") es otra cosa.
  const quienes = new Set(capsulas.filter((c) => c.k === 'per' && c.i >= x.ini && c.i < x.fin).flatMap((c) => nor(texto.slice(c.i, c.i + c.l)).split(/\s+/)));
  const resto = (nor(x.op.q).replace(/^\S+\s*/, '').match(/[a-zñ0-9]+/g) ?? []).filter((w) => !quienes.has(w) && !/^(?:el|la|los|las|de|del|para|al?)$/.test(w));
  const { abiertos } = t ? pasosDe(plan, familia, t, hoy, dif) : { abiertos: [] };
  if (!abiertos.length || !resto.every((w) => nor(`${t.n} ${t.c} ${abiertos[0].n}`).includes(w))) return [];
  return Number.isFinite(x.op.v) ? conFecha(abiertos, x.op.v) : [{ o: 'sobre', t: abiertos[0].id }];
}
