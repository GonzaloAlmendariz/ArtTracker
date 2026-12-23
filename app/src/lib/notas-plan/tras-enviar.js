// Lo que ya se envió y vuelve con un problema: "Rosa encontró un error en la base,
// Bruno la corrige hoy y mañana se envía". Si Rosa, de fuera, le encontró algo, ya
// la recibió: su envío está hecho, corregirla es algo nuevo de Bruno y volver a
// enviarla, algo nuevo de quien la envía. Los pasos del plan no cambian de fecha.
import { sinAclaracion } from './actividades.js';
import { art, con, nor } from './palabras.js';
import { formas } from './verbos.js';

const HALLA = /\b(?:encontr|detect|ident?ific|idet|hall|report|observ|not|señal|advirt|advert|descubr)[a-zñ]*(?:o|aron|ieron|io)\b|\bse\s+dio\s+cuenta\b|\b(?:avis|dij|indic|coment|escrib|llam|devolv)(?:o|eron|aron|io|ieron)\b|\bdicen?\b/g;
const PROBLEMA = /\b(?:problemas?|error(?:es)?|inconsistencias?|fallas?|duplicad[oa]s|equivocaci(?:on|ones)|(?:esta|estan|estaba|estaban|vino|vinieron|llego|llegaron)\s+(?:mal|cruzad|incomplet|duplicad)[a-z]*|cruzad[oa]s|faltan?|faltaban?)\b/;
// Basta el verbo: "encontró dos preguntas cruzadas".
const LE_HALLO = /^(?:encontr|detect|ident?ific|idet|hall|descubr)[a-zñ]*\s+[a-zñ0-9]{3}/;
const NO_HALLA = /\bno\s+(?:(?:ha|han|le|les|se|lo|la|nos)\s+)*(?:encontr|detect|identific|hall|report|observ)|\b(?:sin|ninguna?)\s+(?:problema|error|observaci|inconsistenc)/;
export const PARECE_RECLAMO = new RegExp(`${HALLA.source}`);
const DE_NUEVO = /\b(?:de\s+nuevo|nuevamente|otra\s+vez)\b|\b(?:vuelv|volv)[a-z]*\s+a\s|\bre(?:envi|mand)/;
const CORRIGE = /\b(?:(?:corr[ei]g|corr[ei]j|arregl|subsan|ajust|cambi|resuelv|soluci|levant|depur)[a-zñ]*|(?:hac|hag|har|reali[zc]|empiez|trabaj)[a-zñ]*\s+(?:(?:con|en)\s+)?(?:las?|los|es[oa]s|est[oa]s|sus|unos|unas)\s+(?:corr?ecc?i|cambio|ajuste|arreglo|subsanaci)[a-zñ]*)/;
const ENVIA = /\b(?:(?:se|le|les|yo)\s+)*(?:l[oa]s?\s+)?(?:(?:vuelv|volv)[a-z]*\s+a\s+)?(?:re)?(?:envi|mand|remit|entreg)[a-zñ]*/;
const NO_SE = /\b(?:no|cuando|si|apenas|me|nos)\s+(?:(?:se|le|les|lo|la|los|las)\s+)*$/;
const UNE = /\s*[,;]?\s*\b(?:por\s+(?:lo\s+(?:que|cual|tanto)|eso)|asi\s+que|entonces|de\s+(?:modo|manera)\s+que)\s+|\s*[,;]\s*(?:(?:y|pero)\s+)?|\s+y\s+(?=(?:hoy|mañana|se|les?|yo|ya|l[oa]s?\s+(?:vuelv|re|envi|mand)|el\s+(?:lunes|martes|miercoles|jueves|viernes|\d)|luego|despues|vuelv|envi|mand|reenvi)\b)/g;

// Cómo se llama lo que se envió y a quién, por su paso del plan: "Envío de la base
// codificada a Rosa" es "la base codificada" y "a Rosa".
const CORREGIDA = { el: 'corregido', la: 'corregida', los: 'corregidos', las: 'corregidas' };
function loEnviado(envio, madre, quien) {
  const m = sinAclaracion(envio?.n).match(/^env[ií]o\s+(del?)\s+(.+?)(?:\s+(al?\s+(?:la\s+)?\S+))?$/i);
  const cosa = !m ? con(madre.n) : m[1].toLowerCase() === 'del' ? `el ${m[2]}` : /^(?:la|los|las)\s/i.test(m[2]) ? m[2] : con(m[2]);
  return { cosa, destino: m?.[3] ?? `a ${quien}` };
}

// "Rosa encontró un problema en la base": de qué habla, si la base ya salió. Con
// el envío previsto para ayer, hoy o mañana y todavía abierto, ya se hizo, y lo que
// iba antes que él también.
const PASO_PREVIO = /^(?:borrador|revision|subsanacion|entrega|version)\b/;
function reclamoEn([a, b], { z, piezas, plan, equipo, hoy, dif }) {
  if (NO_HALLA.test(z.slice(a, b))) return null;
  const personas = piezas.filter((x) => x.k === 'per' && x.o >= a && x.fin <= b);
  const verbos = [...z.slice(a, b).matchAll(HALLA)].map((m) => ({ i: a + m.index, l: m[0].length }));
  // Quién lo encontró: alguien de fuera, sin nadie del equipo entre su nombre y el verbo.
  const [de, v] = personas.filter((x) => !equipo.includes(x.v))
    .map((x) => [x, verbos.find((y) => y.i > x.fin && !personas.some((p) => p.o > x.fin && p.o < y.i))]).find(([, y]) => y) ?? [];
  if (!v) return null;
  // Lo que encontró llega hasta donde empieza lo que se hace con ello.
  const [fin] = cortesDe(z, v.i, b)[0].slice(1);
  const dicho = z.slice(v.i, fin);
  if (!PROBLEMA.test(dicho) && !LE_HALLO.test(dicho)) return null;
  const nombrada = piezas.filter((x) => x.k === 'act' && x.o >= a && x.o < fin).map((x) => plan.t.find((t) => t.id === x.v)).filter(Boolean).at(-1);
  const macros = plan.t.filter((t) => !t.madre && (!nombrada || t.id === (nombrada.madre ?? nombrada.id)));
  const enviadas = macros.flatMap((madre) => {
    const pasos = plan.t.filter((t) => t.madre === madre.id);
    const envio = pasos.filter((t) => /^envio\b/.test(nor(t.n))).sort((x, y) => y.b - x.b)[0];
    if (envio ? !envio.hecho && dif(hoy, envio.b) > 1 : !madre.hecho) return [];
    const previos = envio && !envio.hecho ? pasos.filter((t) => t !== envio && !t.hecho && t.b <= envio.b && PASO_PREVIO.test(nor(t.n))).sort((x, y) => x.b - y.b) : [];
    return [{ madre, envio, hechos: envio && !envio.hecho ? [...previos, envio] : [], ...loEnviado(envio, madre, de.v) }];
  });
  // Si no dice de qué habla, tiene que haber una sola.
  return enviadas.length === 1 ? { ...enviadas[0], v, fin } : null;
}

// Los trozos de una oración, sin lo que los une: "hoy Bruno la corrige", "mañana se envía".
function cortesDe(z, desde, hasta) {
  const salida = [];
  let i = desde;
  for (const m of z.slice(desde, hasta).matchAll(UNE)) { salida.push([i, desde + m.index]); i = desde + m.index + m[0].length; }
  return [...salida, [i, hasta]].map(([a, b]) => [a + (z.slice(a, b).match(/^\s*/)[0].length), a + z.slice(a, b).trimEnd().length]).filter(([a, b]) => b > a);
}
const yaPaso = (dicho) => { const f = formas(nor(dicho).trim().split(/\s+/).at(-1)); return /(?:ó|aron|ieron|é)$/i.test(dicho.trim()) || (f.length > 0 && f.every((x) => x.t === 'a')); };

// Una oración: { lecturas, tramos, reclamo }. `previo`: el reclamo del que se
// venía hablando ("Rosa encontró un error. Bruno lo corrige hoy").
export function trasEnviar(oracion, ctx, previo) {
  const { z, texto, piezas, plan, equipo } = ctx;
  const [a, b] = oracion;
  const nuevo = reclamoEn(oracion, ctx);
  const reclamo = nuevo ?? previo;
  if (!reclamo) return null;
  const { madre, envio, cosa, destino } = reclamo;
  const lecturas = [];
  const tramos = [];
  if (nuevo) {
    const ini = a + z.slice(a, b).search(/\S/);
    const suya = { entera: true, obvio: true, ini, fin: nuevo.fin, v: nuevo.v };
    if (!madre.hecho) lecturas.push({ ...suya, op: { o: 'riesgo', t: madre.id } });
    for (const t of nuevo.hechos) lecturas.push({ ...suya, op: { o: 'hecho', t: t.id } });
    tramos.push([ini, nuevo.fin]);
  }
  let antes = nuevo ? nuevo.fin : a;
  for (const [i, j] of cortesDe(z, antes, b)) {
    const suyas = piezas.filter((x) => x.o >= i && x.fin <= j);
    // "…y mañana se envía el segundo informe": eso es otra cosa.
    if (suyas.some((x) => x.k === 'act' && x.v !== madre.id && plan.t.find((t) => t.id === x.v)?.madre !== madre.id)) continue;
    const quien = suyas.find((x) => x.k === 'per' && equipo.includes(x.v));
    const fecha = suyas.find((x) => x.k === 'fec' && !x.f?.pas && Number.isFinite(x.v));
    const dicho = z.slice(i, j);
    const corrige = quien && z.slice(quien.fin, j).match(CORRIGE);
    const m = corrige ?? dicho.match(ENVIA);
    const verbo = m && { i: (corrige ? quien.fin : i) + m.index, l: m[0].length };
    if (!m || NO_SE.test(z.slice(i, verbo.i)) || yaPaso(texto.slice(verbo.i, verbo.i + verbo.l))) continue;
    // "Se lo manda a Bruno" no vuelve a quien reclamó.
    if (!corrige && (quien?.o > verbo.i || !(fecha || DE_NUEVO.test(dicho)))) continue;
    const op = corrige ? { q: `Corregir ${cosa}`, r: quien.v } : { q: `Enviar ${cosa} ${CORREGIDA[art(cosa.replace(/^\S+\s+/, ''))]} ${destino}`, r: quien?.v ?? envio?.rs[0] ?? null };
    lecturas.push({ op: { o: 'pend', ...op, t: madre.id, ...(fecha ? { v: fecha.v } : {}) }, entera: true, ini: i, fin: j, v: verbo, ...(fecha ? { f: { v: fecha.v, i: fecha.o - i, l: fecha.fin - fecha.o } } : {}) });
    tramos.push([antes, j]);
    antes = j;
  }
  return lecturas.length ? { lecturas, tramos, reclamo } : null;
}
