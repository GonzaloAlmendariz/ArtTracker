// Lo que la frase dice con un matiz que cambia el sentido, y que el lector solo
// ve al tener la oración completa:
//   "El campo termina entre el 25 y el 27": los dos días son de su final.
//   "El campo de Lima Norte ya terminó": terminó una parte, no la actividad.
//   "Termina el sábado 9": ese día no se trabaja, ¿el viernes o el lunes?
//   "Se atrasa una semana. Mejor dos": vale lo último que se dijo.
import { nor } from './palabras.js';
import { formas } from './verbos.js';

const CIERRA = /\b(?:termin|acab|cierr|cerr|conclu|finaliz|culmin|complet|entreg|envi|present|sale|saldra|estar[ai]\s+list)[a-z]*/;
const DE_A = /\b(?:va|iran?|sera|dura|empieza|inicia|comienza|arranca|desde|corre)\b/;

// Un rango dicho del final no toca el inicio: se pregunta cuál de los dos días,
// primero el último.
export function rangosDelFinal(lecturas, { texto, capsulas }) {
  const salida = [];
  for (const x of lecturas) {
    const fin = x.op.o === 'ini' && x.f && lecturas.find((y) => y !== x && y.op.o === 'fin' && y.op.t === x.op.t && y.ini === x.ini && y.op.v > x.op.v && !y.op.dura);
    const antes = fin ? nor(texto.slice(x.ini, x.ini + x.f.i)) : '';
    if (!fin || !/\bentre\s+(?:el\s+)?(?:[a-z]+\s+)?$/.test(antes) || !CIERRA.test(antes) || DE_A.test(antes)) { salida.push(x); continue; }
    const enCapsula = (v) => capsulas.find((c) => c.k === 'fec' && c.v === v && c.i >= x.ini && c.i < fin.fin)?.i;
    fin.entre = [{ ...fin.op, f: enCapsula(fin.op.v) }, { ...fin.op, v: x.op.v, f: enCapsula(x.op.v) }];
  }
  return salida;
}

// "Salvo que llegue la autorización, el campo se atrasa": todavía no pasa.
const CONDICION = /\b(?:salvo|excepto|a\s+menos|a\s+no\s+ser)\s+que\b/;
export function conCondicion(x, texto) {
  if (!['fin', 'ini', 'mover'].includes(x.op.o)) return x;
  const desde = Math.max(...['.', ';', '\n'].map((s) => texto.lastIndexOf(s, x.ini - 1))) + 1;
  const largo = texto.slice(x.fin - 1).search(/[.;\n]/);
  if (!CONDICION.test(nor(texto.slice(desde, largo < 0 ? texto.length : x.fin - 1 + largo)))) return x;
  return { ...x, op: x.op.o === 'mover' && !x.op.k ? { o: 'riesgo', t: x.op.t } : { o: 'quiza', t: x.op.t, k: x.op.k, v: x.op.v, c: x.op.o } };
}

// "El 80 % está listo", "terminó en Lima Norte", "el campo de Arequipa ya terminó":
// la actividad sigue abierta mientras no se confirme.
const PARTE = /\b(\d{1,3})\s*(?:%|por\s+ciento)/;
const ZONA = /\b(?:en|de|del|por)\s+(?:la\s+|el\s+|los\s+|las\s+)?(?:zona|sede|region|distrito|provincia|ciudad|norte|sur|este|oeste|centro|sierra|selva|costa)\b/;
const MES = /^(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|lunes|martes|miercoles|jueves|viernes|sabado|domingo|navidad|zoom|teams|meet|excel|word|drive|whatsapp|powerpoint|spss)$/;
export function soloUnaParte(x, { texto, capsulas, plan, conocidos }) {
  const t = plan.t.find((y) => y.id === x.op.t);
  if (x.op.o !== 'hecho' || !t) return false;
  const frase = texto.slice(x.ini, x.fin);
  const cuanto = nor(frase).match(PARTE);
  if (cuanto) return Number(cuanto[1]) < 100;
  // Lo que ya es parte del nombre no recorta: "terminó el piloto en Lima Norte".
  const suNombre = new Set(nor(t.n).match(/[a-zñ]+/g) ?? []);
  const libre = (i, l) => capsulas.every((c) => c.k === 'ver' || x.ini + i + l <= c.i || c.i + c.l <= x.ini + i);
  // "Lima Norte" también puede ser un paso del plan: "Piloto en Lima Norte".
  if (capsulas.some((c) => c.k === 'act' && c.i > x.ini && c.i < x.fin && plan.t.find((y) => y.id === c.v)?.madre === t.id && /\s(?:en|de)\s+$/.test(texto.slice(x.ini, c.i)) && /^\p{Lu}/u.test(texto.slice(c.i)))) return true;
  const zona = nor(frase).match(ZONA);
  if (zona && libre(zona.index, zona[0].length) && !suNombre.has(zona[0].split(/\s+/).at(-1))) return true;
  return [...frase.matchAll(/(?<=\s(?:en|de)\s+)\p{Lu}[\p{L}]+(?:\s+\p{Lu}[\p{L}]+)*/gu)].some((m) => {
    const palabras = nor(m[0]).split(/\s+/);
    return libre(m.index, m[0].length) && !palabras.every((w) => suNombre.has(w)) && !palabras.some((w) => conocidos.has(w) || MES.test(w));
  });
}

// Un día dicho con su número o su nombre que cae en sábado, domingo o feriado:
// los dos hábiles más cercanos, primero el que ya se había leído.
const DIA_DICHO = /\b(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b|\d(?!\d*\s*(?:dias?|semanas?|mes))/;
const APROXIMADA = /\b(?:fin|fines|finales|mediados|mitad|inicios|principios|comienzos|semana|quincena|dentro|antes|despues)\b/;
export function diasCercanos(x, { texto, capsulas, taller }) {
  if (!['fin', 'ini', 'pend'].includes(x.op.o) || !x.f || !Number.isFinite(x.op.v) || x.op.dura || x.op.rango) return null;
  const c = capsulas.find((y) => y.k === 'fec' && y.i === x.ini + x.f.i);
  const dicho = c?.f?.v0;
  if (!Number.isFinite(dicho) || dicho <= taller.hoy || taller.esHabil(dicho) || ![c.v, c.f.a].includes(x.op.v)) return null;
  const como = nor(texto.slice(Math.max(x.ini, c.i - 14), c.i + c.l));
  if (!DIA_DICHO.test(nor(texto.slice(c.i, c.i + c.l))) || APROXIMADA.test(como)) return null;
  const hacia = (paso) => { let v = dicho; while (!taller.esHabil(v)) v += paso; return v; };
  const dias = [hacia(-1), hacia(1)].filter((v) => v >= taller.hoy);
  return dias.length === 2 ? dias.sort((a, b) => (b === x.op.v) - (a === x.op.v)).map((v) => ({ ...x.op, v, porDia: true })) : null;
}

// ── Corregirse en la frase que sigue ────────────────────────────────────────
const SE_CORRIGE = /^\s*(?:(?:y|pero|ah|uy)\s*,?\s+)?(?:(?:no|perdon|digo|mentira|corrijo|me\s+corrijo|correccion|mejor(?:\s+dicho)?|al\s+final|mas\s+bien)\b[\s,:]*)+/;
const COMO_ESTABA = /^\s*(?:(?:al\s+final|mejor|no|perdon|correccion)\b[\s,:]*)*(?:(?:ya\s+)?no\s+(?:se\s+)?(?:atras|retras|adelant|muev|corr|cambi|pas|posterg|aplaz)[a-z]*|(?:se\s+)?(?:queda|mantiene|sigue|dejamos|deja|dejemos)(?:lo|la)?\s+(?:igual|como\s+(?:estaba|esta)|en\s+(?:su|la\s+misma)\s+fecha))\s*[.!]?\s*$/;
const SE_CAMBIA = new Set(['mover', 'fin', 'ini', 'pend', 'resp']);
// Qué queda al sumar la frase siguiente: { op, tacha: { i, l } }, o null si no
// corrige nada o no está claro qué.
export function corregida(x, { texto, capsulas, lecturas, plan, mas }) {
  if (!SE_CAMBIA.has(x.op.o)) return null;
  const fin = texto.slice(x.fin - 1).search(/[.;\n]/);
  if (fin < 0) return null;
  const desde = x.fin - 1 + fin + 1;
  const largo = texto.slice(desde).search(/[.;](?=\s|$)|\n/);
  const hasta = largo < 0 ? texto.length : desde + largo;
  const sigue = nor(texto.slice(desde, hasta));
  const abre = sigue.match(SE_CORRIGE);
  const estaba = COMO_ESTABA.test(sigue);
  if (!sigue.trim() || (!abre && !estaba)) return null;
  // Lo último que se dijo antes es lo que se corrige.
  if (lecturas.some((y) => y !== x && y.op.o !== 'sobre' && y.ini >= x.ini && y.ini < hasta)) return null;
  const suyas = capsulas.filter((c) => c.i >= desde && c.i < hasta);
  if (suyas.some((c) => c.k === 'cab' || (c.k === 'act' && c.v !== x.op.t))) return null;
  const antes = (k) => capsulas.filter((c) => c.k === k && c.i >= x.ini && c.i < x.fin);
  const con = (op, c) => ({ op, tacha: c ? { i: c.i, l: c.l } : null, hasta });
  if (estaba) return x.op.o === 'pend' || x.op.o === 'resp' ? null : con({ o: 'sobre', t: x.op.t, igual: true }, x.v ?? antes('dur')[0] ?? antes('fec')[0]);
  const [dur] = suyas.filter((c) => c.k === 'dur' && c.v?.k);
  const [fec] = suyas.filter((c) => c.k === 'fec' && Number.isFinite(c.v));
  const gente = suyas.filter((c) => c.k === 'per' && plan.personas.some((p) => p.n === c.v));
  // Solo la corrección: "Mejor dos semanas", "No, Bruno", "Mejor que la envíe Bruno".
  let resto = texto.slice(desde, hasta);
  for (const c of suyas) resto = resto.slice(0, c.i - desde) + ' '.repeat(c.l) + resto.slice(c.i - desde + c.l);
  const sobran = (nor(resto).slice(abre[0].length).match(/[a-zñ]{3,}/g) ?? []).filter((w) => !formas(w).length && !/^(?:que|para|las?|los|por|sea|con)$/.test(w));
  if (sobran.length || [dur, fec, gente[0]].filter(Boolean).length !== 1) return null;
  if (dur && x.op.o === 'mover') return con({ ...x.op, k: Math.sign(x.op.k) * dur.v.k }, antes('dur')[0]);
  if (dur && x.op.o === 'fin' && antes('dur').length) return null;
  if (fec && ['fin', 'ini', 'pend'].includes(x.op.o)) return con({ ...x.op, v: fec.v }, antes('fec')[0]);
  if (fec && x.op.o === 'mover') return con({ o: 'fin', t: x.op.t, v: fec.v }, antes('dur')[0]);
  if (gente.length && (x.op.o === 'pend' || x.op.o === 'resp')) return con({ ...x.op, r: gente.length > 1 ? gente.map((c) => c.v) : gente[0].v }, antes('per')[0]);
  return null;
}
