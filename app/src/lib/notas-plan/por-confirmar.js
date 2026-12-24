// Qué se lee sin lugar a dudas y qué se pregunta antes de mover el plan (dueño,
// 22 dic: "a menos que no sea algo extremadamente obvio, antes de asumir algo,
// es mejor que siempre haga la pregunta"). Lo que no es obvio se predice, se ve
// en el plan como posible y solo cuenta al confirmarlo.
//
// Las opciones se achican con lo que ya se sabe: lo que se entrega ese día, de
// quién se habla y las palabras de la frase. "Mañana se entrega", tras nombrar
// a Rosa, deja solo lo que ella entrega mañana.
import { raizDe, sinAclaracion, VACIAS } from './actividades.js';
import { deFecha, dia } from './dias.js';
import { fechaComo } from './edicion.js';
import { con, min, nor, plural } from './palabras.js';
import { formas } from './verbos.js';

export const MUEVE_EL_PLAN = new Set(['fin', 'mover', 'ini', 'hecho', 'resp', 'abierta']);
const MAXIMO = 3;
// Un salto más largo que esto, en días hábiles, se pregunta.
const SALTO = 10;
// "El informe es para el 29" no es su revisión, aunque caiga ese día.
const REVISION = /^(?:revision|comentarios|aprobacion|visto bueno)\b/;
const PASO = /^(?:entregas?|envios?|revision|presentacion)$/;
const lista = (v) => [].concat(v ?? []).filter(Boolean);

const CORRIGE = /(?:^|[\s,.;])(?:pero|perdon|mejor dicho|digo|o sea|sino|aunque|me corrijo|corrijo|no,|mentira)(?=[\s,.;:]|$)/;
const DUDA = /(?:^|\s)(?:si|cuando|apenas|quizas?|tal ?vez|a lo mejor|capaz|creo|podrian?|depende|puede|posible|posiblemente|posibilidad|probable|probablemente|seria|ojala|supuestamente|en teoria)(?=[\s,.;]|$)|\?/;
const ANTES = /(?:^|\s)(?:era|iba|estaba|habia|antes|pasad[oa])(?=[\s,.;]|$)/;
const DIAS_ANTES = /(?:dias?|semanas?)\s+antes(?!\s+(?:era|iba|estaba))/g;
const PORQUE = /\s(?:porque|pq|xq|porq|ya que|por|debido|como|para que|asi que|entonces)\s/;
const MOTIVO = /^(?:[\s\S]*\s)?(?:por\s+(?:lo\s+(?:que|cual|tanto)|eso)|asi\s+que|entonces|de\s+(?:modo|manera)\s+que)\s/;
// Palabras que acompañan a cualquier cambio y no dicen otra cosa.
const DE_PASO = new Set(('una uno unos unas del las los para con sin sus que como mas menos muy bien igual tambien solo aun todavia recien por fin favor ahora luego despues antes desde hasta entre sobre '
  + 'hoy ayer manana dia dias semana semanas mes proximo proxima siguiente este esta esto ese esa eso esos esas ello ellos ella ellas nos les todo toda todos todas aca alla '
  + 'trabajo fecha plazo parte tema actividad tarea final cierre inicio abierto abierta abiertos abiertas listo lista listos listas entregable entregables cliente equipo proyecto cronograma plan nuevo nueva mismo misma cada nada van vamos son era fue sera cual cuando donde responsable cargo dura duran durar durara duraran lunes martes miercoles jueves viernes').split(' '));
const significativas = (z) => (z.match(/[a-zñ]{3,}/g) ?? []).filter((w) => !DE_PASO.has(w) && !VACIAS.has(w) && !formas(w).length);

const tapar = (texto, ini, capsulas) => {
  const letras = [...texto];
  for (const c of capsulas) for (let k = Math.max(0, c.i - ini); k < Math.min(letras.length, c.i - ini + c.l); k += 1) letras[k] = ' ';
  return letras.join('');
};
// También las de tres letras: "Lima Sur" no es "Lima Norte".
const palabrasEn = (dicho) => (nor(dicho).match(/[a-zñ]{3,}/g) ?? []).filter((w) => !VACIAS.has(w) && !DE_PASO.has(w));
const raicesDe = (t) => new Set((nor(t.n).match(/[a-zñ]{3,}/g) ?? []).map(raizDe));
const conPalabras = (dichas) => (t) => { const r = raicesDe(t); return dichas.length > 0 && dichas.every((w) => r.has(raizDe(w))); };
const palabrasDichas = (texto, c) => palabrasEn(texto.slice(c.i, c.i + c.l));
const abiertas = (plan) => plan.t.filter((t) => !t.hecho && !t.conHora);

// Hasta dónde llega la oración en que está `x`; si la que sigue la corrige ("No,
// el 7"), también esa.
const SE_CORRIGE = /^[.;\s]*(?:no|perd[oó]n|mentira|digo|mejor|me corrijo)[\s,]/i;
function oracionDe(texto, x) {
  const antes = Math.max(...['.', ';', '\n'].map((s) => texto.lastIndexOf(s, x.ini - 1)));
  const finDesde = (i) => { const corte = texto.slice(i).search(/[.;](?=\s|$)|\n/); return corte < 0 ? texto.length : i + corte; };
  const fin = finDesde(Math.max(x.fin - 1, x.ini));
  return [antes + 1, SE_CORRIGE.test(texto.slice(fin)) ? finDesde(fin + 1) : fin];
}

// ── Qué opciones caben ──────────────────────────────────────────────────────
// `o`: qué le pasa (fin, mover, ini, hecho); `v`: el día dicho; `cumple`: la
// frase dice que algo se entrega o termina ese día, no que se cambia.
export function candidatas(plan, { o, v = null, cumple = false, entrega = false, palabras = [], de = [], antesDe = [], hoy, dif }) {
  let quedan = abiertas(plan);
  const solo = (cabe) => { const q = quedan.filter(cabe); if (q.length) quedan = q; return q.length > 0; };
  solo(conPalabras(palabras));
  if (de.length) solo((t) => t.rs.some((n) => de.includes(n)));
  const lejos = (t) => Math.abs(o === 'ini' ? dif(t.a, v ?? hoy) : dif(t.b, v ?? hoy));
  if (o === 'ini' && v != null) { if (!solo((t) => t.a === v)) solo((t) => t.a >= hoy && lejos(t) <= SALTO); }
  else if (o === 'fin' && v != null) { if (!(cumple && solo((t) => t.b === v))) solo((t) => t.a <= Math.max(v, hoy) && t.b !== v && lejos(t) <= SALTO); }
  else if (o === 'hecho') { if (!solo((t) => Math.abs(dif(t.b, v ?? hoy)) <= 2)) solo((t) => t.a <= hoy); }
  else solo((t) => t.a <= hoy && t.b >= hoy) || solo((t) => lejos(t) <= SALTO);
  if (!de.length && antesDe.length) solo((t) => t.rs.some((n) => antesDe.includes(n)));
  // Un paso y su macro que terminan el mismo día son la misma entrega.
  if (cumple || entrega || o === 'hecho') quedan = quedan.filter((t) => t.madre || !quedan.some((x) => x.madre === t.id && x.b === t.b));
  else solo((t) => !t.madre);
  return [...quedan].sort((a, b) => lejos(a) - lejos(b) || a.a - b.a);
}

// Las actividades abiertas que se llaman como lo dicho ("el informe"), primero
// las que empiezan así y, de ellas, la que termina al final.
export function seLlaman(plan, texto, c) {
  const t = plan.t.find((y) => y.id === c.t);
  const dichas = palabrasDichas(texto, c);
  const raices = new Set(dichas.map(raizDe));
  if (!t || !dichas.length || palabrasEn(t.n).every((w) => raices.has(raizDe(w)))) return t ? [t] : [];
  const iguales = abiertas(plan).filter((y) => !y.madre && (y === t || conPalabras(dichas)(y)));
  const abre = (y) => raices.has(raizDe(palabrasEn(y.n)[0] ?? ''));
  const primeras = iguales.filter(abre);
  return (primeras.length ? primeras : iguales).sort((a, b) => b.b - a.b);
}

// "Cambiar la fecha del informe al 25" o "postergar el informe hasta el 25" no es
// una tarea nueva para ese día: es mover el informe, y se pregunta cuál.
const CAMBIAR_FECHA = /^(?:(?:cambiar|mover|correr|pasar|postergar|aplazar|posponer|reprogramar|atrasar|retrasar|adelantar)\s+(?:la\s+)?(?:nueva\s+)?(?:fecha|entrega)\s+del?|(?:mover|postergar|aplazar|posponer|reprogramar|atrasar|retrasar|adelantar))\s+(.+)$/;
export function pideMover(plan, { q, v }) {
  const dichas = palabrasEn(nor(q ?? '').match(CAMBIAR_FECHA)?.[1] ?? '');
  if (!dichas.length || !Number.isFinite(v)) return [];
  const raices = new Set(dichas.map(raizDe));
  const iguales = abiertas(plan).filter((y) => !y.madre && conPalabras(dichas)(y));
  const primeras = iguales.filter((y) => raices.has(raizDe(palabrasEn(y.n)[0] ?? '')));
  return [...primeras, ...iguales.filter((y) => !primeras.includes(y))].slice(0, MAXIMO).map((y) => ({ o: 'fin', t: y.id, v }));
}

export const mueveLejos = (plan, op, dif) => op.o === 'fin' && Math.abs(dif(plan.t.find((t) => t.id === op.t).b, op.v)) > SALTO;

// "Pasa al 20 de enero, no, al 22": un día suelto es del mes que se venía diciendo.
export function diaDicho(texto, c, otro) {
  const solo = texto.slice(c.i, c.i + c.l).match(/^\D*(\d{1,2})\D*$/);
  if (!solo || !Number.isFinite(otro) || /[a-z]{3}/i.test(texto.slice(c.i, c.i + c.l).replace(/^(?:el|al|para el)\s/i, ''))) return c.v;
  const base = dia(otro);
  const v = deFecha(base.getUTCFullYear(), base.getUTCMonth(), Number(solo[1]));
  return dia(v).getUTCMonth() === base.getUTCMonth() ? v : c.v;
}

// ── Qué se pregunta de lo que ya se leyó ────────────────────────────────────
// Devuelve null si es obvio; si no, { opciones: [{ o, t, … }] }, primero lo más
// probable. `sinNombre`: la frase no dice de qué actividad habla.
export function preguntaDe(x, { texto, capsulas, lecturas, plan, antesDe = [], hoy, dif }) {
  const { op } = x;
  const t = plan.t.find((y) => y.id === op.t);
  if (!MUEVE_EL_PLAN.has(op.o) || !t) return null;
  const [desde, hasta] = oracionDe(texto, x);
  // Hasta donde empieza otra cosa que también se entendió.
  // "Terminó el libro, pero no entregó la matriz": lo que sigue es de la matriz.
  const deOtra = /^\s*,?\s*pero\s/i.test(texto.slice(x.fin)) && capsulas.some((c) => c.k === 'act' && c.v !== op.t && c.i >= x.fin && c.i < hasta);
  const otra = lecturas.filter((y) => y !== x && y.ini > x.ini && y.ini < hasta).reduce((m, y) => Math.min(m, y.ini), deOtra ? x.fin : hasta);
  const oracion = ` ${nor(texto.slice(desde, Math.max(otra, x.fin))).replace(/[\s,]*(?:pero|aunque)?\s*$/, '')} `;
  const suyas = capsulas.filter((c) => c.i >= x.ini && c.i < x.fin);
  const nombrada = suyas.find((c) => c.k === 'act' && c.v === op.t)
    ?? capsulas.find((c) => c.k === 'act' && c.v === op.t && c.i >= desde && c.i < x.ini && !capsulas.some((y) => y.k === 'act' && y.v !== op.t && y.i >= desde && y.i < x.ini));
  // "La codificación de la abierta": lo que sigue también la nombra.
  const detras = nombrada && texto.slice(nombrada.i + nombrada.l).match(/^\s+del?\s+(?:(?:el|la|los|las)\s+)?([a-záéíóúñ]{4,})/i)?.[1];
  const dichas = nombrada ? [...palabrasDichas(texto, nombrada), ...(detras && raicesDe(t).has(raizDe(nor(detras))) ? [nor(detras)] : [])] : [];
  const conT = (id) => ({ ...op, t: id });
  const personas = suyas.filter((c) => c.k === 'per' && plan.personas.some((p) => p.n === c.v)).map((c) => c.v);
  const verbo = x.v && formas(nor(texto.slice(x.v.i, x.v.i + x.v.l))).map((f) => f.v);
  const cumple = op.o === 'fin' && Boolean(verbo?.some((w) => CUMPLE.has(w)));
  const cambia = (o) => (o.o === 'fin' ? o.v !== plan.t.find((y) => y.id === o.t).b : true);

  const opciones = [op];
  const suma = (...mas) => { for (const o of mas) if (!opciones.some((y) => y.t === o.t && y.v === o.v && y.k === o.k)) opciones.push(o); };
  let duda = false;

  if (!nombrada) {
    duda = true;
    const otras = candidatas(plan, { ...op, cumple, de: op.o === 'resp' ? [] : personas, antesDe: op.o === 'resp' ? [] : antesDe, hoy, dif }).map((y) => conT(y.id));
    // "Mañana se entrega": lo que ya se entrega ese día va antes que mover otra cosa.
    if (cumple && t.b !== op.v && otras.some((o) => !cambia(o))) opciones.splice(0, 1, ...otras.filter((o) => o.t !== op.t), ...(Math.abs(dif(t.b, op.v)) > SALTO ? [] : [op]));
    else suma(...otras);
  } else if (dichas.length) {
    // "El informe": hay más de una actividad que se llama así.
    const iguales = abiertas(plan).filter(conPalabras(dichas)).filter((y) => y.id !== t.id && y.madre !== t.id && y.id !== t.madre);
    // "El campo" es "Trabajo de campo" y no "Supervisión de campo".
    const raices = new Set(dichas.map(raizDe));
    const suNombre = nor(texto.slice(nombrada.i, nombrada.i + nombrada.l)).trim();
    // "Informe con análisis" es "Informe con análisis en PPT" y no "Análisis del informe".
    const abre = (y) => nor(y.n).startsWith(suNombre);
    const exacta = [t.c, sinAclaracion(t.n)].some((n) => suNombre === nor(n).trim()) || (/\s/.test(suNombre) && abre(t) && !iguales.some(abre)) || palabrasEn(t.n).every((w) => raices.has(raizDe(w)));
    if (iguales.length && !exacta && !(iguales.every((y) => y.madre) && !t.madre)) { duda = true; suma(...iguales.map((y) => conT(y.id))); }
    // "Entrega la matriz mañana": el borrador se entrega justo ese día.
    // Y "la entrega" a secas es la que sale ese día.
    const aSecas = dichas.every((w) => PASO.test(w));
    const justo = op.o === 'fin' && t.b !== op.v ? abiertas(plan).filter((y) => y.id !== t.id && y.b === op.v && (aSecas ? !y.madre : conPalabras(dichas)(y)) && !(REVISION.test(nor(y.n)) && !/revis/.test(oracion))) : [];
    // Con su nombre completo, la nombrada sigue primero.
    if (justo.length) { duda = true; const otras = justo.map((y) => conT(y.id)); if (exacta) suma(...otras); else opciones.unshift(...otras); }
  }
  // "La supervisión no, el campo se corre dos días": se nombra más de una.
  const llanaEntera = nor(texto.slice(x.ini, x.fin));
  const porque = llanaEntera.search(PORQUE);
  // "La propuesta y el informe terminan un día antes": de cada una ya se leyó lo suyo.
  const leidaAparte = (id) => lecturas.some((y) => y !== x && y.ini === x.ini && y.op.t === id && y.op.o !== 'sobre');
  const otras = suyas.filter((c) => c.k === 'act' && c.v !== op.t && !leidaAparte(c.v) && (porque < 0 || c.i < x.ini + porque))
    .map((c) => plan.t.find((y) => y.id === c.v)).filter((y) => y && y.madre !== t.id && y.id !== t.madre);
  if (otras.length) { duda = true; suma(...otras.filter((y) => !y.hecho).map((y) => conT(y.id))); }
  // "Cierra el 6. No, el 7": hay más de una fecha.
  const fechas = capsulas.filter((c) => c.k === 'fec' && c.i >= x.ini && c.i < Math.max(x.fin, Math.min(hasta, texto.length)) && Number.isFinite(c.v)
    && !lecturas.some((y) => y !== x && y.pid === x.pid && c.i >= y.ini && c.i < y.fin));
  if (op.o === 'fin' || op.o === 'ini') {
    const dichos = fechas.map((c) => ({ ...op, v: diaDicho(texto, c, op.v), f: c.i }));
    if (dichos.some((o) => o.v !== op.v)) {
      duda = true;
      // Quien se corrige deja lo bueno al final.
      const ultimo = dichos.at(-1);
      if (ultimo.v !== op.v && CORRIGE.test(` ${nor(texto.slice(x.ini, ultimo.f))}`)) opciones.unshift(ultimo);
      suma(...dichos);
    }
  }
  if (Number.isFinite(op.v) && op.o === 'fin' && Math.abs(dif(t.b, op.v)) > SALTO) {
    duda = true;
    if (cumple && personas.length) suma(...candidatas(plan, { ...op, cumple, de: personas, hoy, dif }).filter((y) => y.b === op.v).map((y) => conT(y.id)));
  }
  // Terminó algo que no empezó, o se mueve lo que la nota dio por terminado.
  // Quien la tiene a cargo pudo acabarla un día antes de lo previsto.
  const reciente = t.unDia && dif(hoy, t.a) <= 1 && personas.some((n) => t.rs.includes(n));
  if (op.o === 'hecho' ? t.a > hoy && !reciente : lecturas.some((y) => y.ini < x.ini && y.op.o === 'hecho' && y.op.t === op.t)) duda = true;
  if (CORRIGE.test(oracion) || DUDA.test(oracion) || ANTES.test(oracion.replace(DIAS_ANTES, ' '))) duda = true;
  // Lo que la frase dice además y no se entendió.
  if (!duda) {
    const entera = nor(tapar(texto.slice(x.ini, x.fin), x.ini, capsulas));
    // "El campo terminó, por lo que Rosa empieza la limpieza": lo de antes es el motivo.
    const motivo = x.v ? entera.slice(0, Math.max(0, x.v.i - x.ini)).match(MOTIVO)?.[0].length ?? 0 : 0;
    const llana = entera.slice(motivo);
    const razon = llana.search(PORQUE);
    const propias = new Set([...raicesDe(t), ...palabrasEn(op.o === 'abierta' ? op.q ?? '' : '').map(raizDe)]);
    if (significativas(razon < 0 ? llana : llana.slice(0, razon)).some((w) => !propias.has(raizDe(w)))) duda = true;
  }
  if (!duda) return null;
  // Sin nombrarla, la que se movería más de dos semanas es la menos probable.
  if (!nombrada && op.o === 'fin') opciones.sort((a, b) => mueveLejos(plan, a, dif) - mueveLejos(plan, b, dif));
  return { opciones: opciones.filter((o, i) => i === 0 || cambia(o) || cumple).slice(0, MAXIMO), ...(nombrada || !x.v ? {} : { sinNombre: true, de: personas, cumple }) };
}

// ── Lo que no dice de qué habla ─────────────────────────────────────────────
const TERMINA = ['terminar', 'acabar', 'completar', 'finalizar', 'culminar', 'cerrar', 'concluir'];
const ENTREGA = ['entregar', 'mandar', 'enviar', 'presentar', 'remitir'];
const ENVIA = /(?:^|\s)(?:mand|envi|entreg|present|remit)[a-z]*(?:\s+[a-z]+)?\s+a\s+$/;
const CUMPLE = new Set([...TERMINA, ...ENTREGA]);
const PASA = new Set(['pasar', 'mover', 'correr', 'postergar', 'aplazar', 'reprogramar', 'quedar', 'cambiar', 'adelantar', 'atrasar', 'retrasar']);
const EMPIEZA = new Set(['empezar', 'iniciar', 'comenzar', 'arrancar']);
const ATRASA = new Set(['atrasar', 'retrasar', 'demorar', 'alargar', 'prolongar', 'extender', 'correr', 'postergar', 'necesitar']);
const ADELANTA = new Set(['adelantar', 'recortar', 'acortar', 'recuperar']);
const ES_ESO = /^\s+(?:eso|esto|ese entregable|el entregable)(?=[\s,.;]|$)/i;

// "Mañana se entrega", "Rosa ya terminó", "Se atrasa dos días": pasa algo y no
// se dice con qué actividad. Devuelve [{ op, ini, fin, v, f, verbo, cumple, palabras }].
export function sinNombrar(texto, { ini: base, fin: tope, capsulas, lecturas, plan, hoy }) {
  const salida = [];
  const trozos = [...texto.slice(base, tope).matchAll(/[^.;,\n]+/g)].flatMap((m) => {
    const partes = [];
    let u = 0;
    for (const y of m[0].matchAll(/\s(?=y\s+(?:se|lo|la|el|ya)\s)/g)) { partes.push([u, y.index]); u = y.index; }
    partes.push([u, m[0].length]);
    return partes.map(([a, b]) => ({ ini: base + m.index + a + (m[0].slice(a, b).search(/\S|$/)), fin: base + m.index + b }));
  });
  for (const { ini, fin } of trozos) {
    if (fin <= ini) continue;
    const suyas = capsulas.filter((c) => c.i >= ini && c.i < fin);
    if (suyas.some((c) => c.k === 'act' || c.k === 'cab')) continue;
    // "Se lo mando a Rosa": a quien se le envía no es quien debe algo.
    if (suyas.some((c) => c.k === 'per' && !plan.personas.some((p) => p.n === c.v) && !(/(?:^|\s)a\s+$/.test(nor(texto.slice(ini, c.i))) && ENVIA.test(nor(texto.slice(ini, c.i)))))) continue;
    const dichas = lecturas.filter((x) => x.ini < fin && ini < x.fin && x.op.o !== 'sobre');
    if (dichas.some((x) => !(x.op.o === 'pend' && /^(?:\S+)(?:\s+(?:eso|esto))?$/.test(x.op.q)))) continue;
    const dicho = texto.slice(ini, fin);
    const llana = nor(dicho);
    if (DUDA.test(` ${llana} `) || /(?:^|\s)(?:no|ni|nunca|sin)\s/.test(llana)) continue;
    if (significativas(nor(tapar(dicho, ini, suyas))).length) continue;
    // "Se hicieron 45 encuestas el 21" cuenta un avance; no termina ninguna actividad.
    if (/\d+\s+[a-zñ]{4,}/.test(nor(tapar(dicho, ini, suyas)))) continue;
    const verbos = [...llana.matchAll(/[a-zñ]{4,}/g)].map((m) => ({ i: ini + m.index, l: m[0].length, f: formas(m[0].replace(/(?<=r)l[oa]s?$/, '')) })).filter((y) => y.f.length && !suyas.some((c) => y.i >= c.i && y.i < c.i + c.l && c.k !== 'ver'));
    // "La entrega es mañana" la nombra; "mañana se entrega", lo que pasa.
    const nombre = (y) => /(?:^|\s)(?:la|una|hay|de|otra|primera|ultima)\s+$/.test(nor(texto.slice(ini, y.i)));
    const de = (grupo) => verbos.find((y) => y.f.some((f) => grupo.has(f.v)) && !nombre(y));
    const fecha = suyas.filter((c) => c.k === 'fec' && Number.isFinite(c.v)).at(-1);
    const dura = suyas.find((c) => c.k === 'dur');
    const pasado = (y) => y.f.some((f) => f.t === 'a') && !y.f.some((f) => f.t === 'p');
    let op = null;
    let verbo = null;
    if (dura && (verbo = de(ADELANTA))) op = { o: 'mover', k: -diasDe(dura) };
    else if (dura && (verbo = de(ATRASA))) op = { o: 'mover', k: diasDe(dura) };
    else if ((verbo = de(CUMPLE))) {
      const ya = /(?:^|\s)ya\s/.test(llana);
      const fue = pasado(verbo) || (ya && !fecha) || verbo.f.some((f) => f.t === 'x' && (!fecha || fecha.v <= hoy));
      if (fue && (!fecha || fecha.v <= hoy)) op = ya || fecha || pasado(verbo) ? { o: 'hecho', v: fecha?.v ?? hoy } : null;
      else if (fecha && !pasado(verbo)) op = { o: 'fin', v: fecha.v };
    } else if (fecha && (verbo = plazoDado(llana, ini))) op = { o: 'fin', v: fecha.v };
    else if (fecha && (verbo = de(EMPIEZA))) op = { o: 'ini', v: fecha.v };
    else if (fecha && (verbo = de(PASA))) op = { o: 'fin', v: fecha.v };
    if (!op || !Number.isFinite(op.v ?? op.k)) continue;
    const cumple = Boolean(op.o !== 'mover' && verbo.f.some((f) => CUMPLE.has(f.v)));
    const f = fecha ?? dura;
    salida.push({
      op, ini, fin, cumple, plazo: verbo.f.length === 0, pronombre: /(?:^|\s)(?:lo|la|los|las)\s+[a-zñ]+/.test(llana), entrega: verbo.f.some((y) => ENTREGA.includes(y.v)), v: { i: verbo.i, l: verbo.l }, f: f && { v: op.v, i: f.i - ini, l: f.l },
      de: suyas.filter((c) => c.k === 'per').map((c) => c.v),
      // "La fecha del informe cambia al 25": "informe" también es un verbo, pero dice cuál.
      palabras: palabrasEn([...nor(tapar(dicho, ini, suyas)).matchAll(/(?:^|\s)(?:del|de la|de los|de las|el)\s+([a-zñ]{4,})/g)].map((m) => m[1]).join(' ')),
    });
  }
  return salida;
}
// "Se le da hasta el lunes", "tiene plazo hasta el 6".
function plazoDado(llana, ini) {
  const m = llana.match(/(?:^|\s)((?:se\s+)?(?:les?\s+)?(?:da|dan|di|dio|dimos|damos|doy|daremos|tiene|tienen)(?:\s+(?:plazo|tiempo|chance))?)\s+hasta\s/);
  if (m) return { i: ini + m.index + m[0].indexOf(m[1]), l: m[1].length, f: [] };
  // "La nueva fecha del informe es el 25 de enero".
  const es = llana.match(/^(?:(?:y|la|el|nueva|nuevo|su)\s+)*(?:fecha|entrega|cierre|plazo)\s+(?:(?:final|limite|nueva|de entrega|de cierre)\s+)?del?\s+[^,;]*?\b(es|sera|seria)\s+(?:el|para el)\s/);
  return es && { i: ini + es[0].lastIndexOf(es[1]), l: es[1].length, f: [] };
}
const diasDe = (c) => (c.v?.sem ? c.v.n * 5 : c.v?.n);

// ── Escribir lo elegido ─────────────────────────────────────────────────────
// "Mañana se entrega" pasa a "Mañana se entrega el libro de códigos": la nota se
// entiende sola cuando se vuelva a leer. Devuelve { i, l, t }, o null si la frase
// ya lo dice o si `t` es de lo que se venía hablando.
export function conSuNombre(texto, x, t) {
  if (!x.suelta && (!x.sinNombre || t.id === x.leida)) return null;
  // "La fecha del informe cambia al 25": ya se dijo de qué, no se repite después del verbo.
  if (x.palabras?.length && conPalabras(x.palabras)(t)) return null;
  const fin = x.v.i + x.v.l;
  const eso = texto.slice(fin, x.fin).match(ES_ESO)?.[0] ?? '';
  const nombre = con(t.n);
  const verbo = texto.slice(x.v.i, fin);
  const conSujeto = x.de.length > 0;
  const enPlural = plural(t.n) && !conSujeto && /[aeó]$/i.test(verbo) && !/r[aá]$/i.test(verbo);
  const concuerda = !enPlural ? verbo : /ió$/i.test(verbo) ? verbo.replace(/ió$/i, 'ieron') : /ó$/i.test(verbo) ? verbo.replace(/ó$/i, 'aron') : `${verbo}n`;
  // "Las tablas se atrasan dos días": lo que cambia va delante.
  const delante = /^\s*(?:(?:eso|esto|y|se|ya)\s+)*$/i.test(texto.slice(x.ini, x.v.i)) && (x.op.c ?? x.op).o !== 'hecho' && !x.cumple;
  if (delante) {
    const antes = texto.slice(x.ini, x.v.i).match(/^\s*(y\s+)?(?:(?:eso|esto)\s+)?/i);
    const resto = texto.slice(x.ini + antes[0].length, x.v.i);
    const empieza = !antes[1] && /^[A-ZÁÉÍÓÚ]/.test(texto.slice(x.ini));
    const sujeto = `${antes[1] ?? ''}${empieza ? nombre.charAt(0).toUpperCase() + nombre.slice(1) : nombre}`;
    return { i: x.ini, l: fin - x.ini, t: `${sujeto} ${min(resto)}${min(concuerda)}` };
  }
  return { i: x.v.i, l: x.v.l + eso.length, t: `${concuerda} ${nombre}` };
}

// "Hasta el 22 de diciembre" pasa a "hasta el 22 de enero" si ese era el día.
export function conSuDia(texto, x, op) {
  if (op.v === x.op.c.v) return null;
  const i = x.ini + x.f.i;
  const dicho = texto.slice(i, i + x.f.l);
  return { i, l: x.f.l, t: `${dicho.match(/^(?:el|este|para el)\s+/i)?.[0] ?? ''}${fechaComo(dicho, op.v)}` };
}
