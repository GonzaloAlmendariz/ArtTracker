// Qué dice la nota de algo que se movió en el cronograma, tal como está escrito:
// qué día empieza, qué día termina, cuánto dura y quién la hace. Hace falta
// cuando el lector no se atreve (un salto grande, una fecha que ya pasó, un día
// que no se trabaja, un nombre que empieza por un verbo) y para no dar por buena
// una nota que además dice otra cosa.
import { rangoMicro } from '../domain.js';
import { aIso, deIso } from './dias.js';
import { nor } from './palabras.js';

// Su primer y su último día, sea macro o micro.
export const tramoDe = (kind, f) => (kind === 'macro' ? { inicio: f.inicio, fin: f.fin } : rangoMicro({ fecha: f.fecha, dias: f.dias }));
// Si cambió cuánto dura, y no solo porque ahora tiene un feriado en medio.
export const cambiaDias = (m) => m.antes.dias !== m.ahora.dias && !m.conFeriado;
export const mismaGente = (a, b) => a.quienes.length === b.quienes.length && a.quienes.every((id) => b.quienes.includes(id));
export const UNE = /(?:^|\s)(?:porque|pq|xq|porq|por|ya que|debido|dado|pues|para|como|a pedido|gracias|asi)(?=\s)/;

// ── Los días ────────────────────────────────────────────────────────────────
const MES = 'ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic';
const mesDe = (t) => { const i = MES.split('|').indexOf(t.slice(0, 3)); return i > 8 ? i - 1 : i; };
const DIA = '(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)';
const mmdd = (dia, mes) => `${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

// Los días que nombra la nota: { i, fin, son }. `son` trae el que se escribió y,
// si no se trabaja, el que entiende el lector.
function diasNombrados(z, capsulas) {
  const dichos = [];
  for (const x of z.matchAll(new RegExp(`(?<!\\d)(?:(\\d{1,2})(\\s+(?:al?|y)\\s+(?:el\\s+)?))?(\\d{1,2})\\s*(?:de\\s+)?(${MES})[a-z]*`, 'g'))) {
    if (x[1]) dichos.push({ i: x.index, fin: x.index + x[1].length, son: [mmdd(x[1], mesDe(x[4]))] });
    dichos.push({ i: x.index + (x[1] ?? '').length + (x[2] ?? '').length, fin: x.index + x[0].length, son: [mmdd(x[3], mesDe(x[4]))] });
  }
  for (const x of z.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?(?![\d/])/g)) dichos.push({ i: x.index, fin: x.index + x[0].length, son: [mmdd(x[1], x[2] - 1)] });
  for (const c of capsulas.filter((x) => x.k === 'fec')) {
    const iso = aIso(c.v);
    // "Termina el 25", sin mes: si es feriado, el lector entiende el de antes.
    const suelto = z.slice(c.i, c.i + c.l).match(/^(?:[a-z]+\s+)?(\d{1,2})$/)?.[1];
    const suyo = dichos.find((d) => d.i < c.i + c.l && d.fin > c.i);
    if (suyo) { suyo.son.push(iso.slice(5)); suyo.iso = iso; } else dichos.push({ i: c.i, fin: c.i + c.l, son: [iso.slice(5), ...(suelto ? [mmdd(suelto, Number(iso.slice(5, 7)) - 1)] : [])], iso });
  }
  return dichos.sort((a, b) => a.i - b.i);
}

// "No termina el 29" no dice que termine el 29; "no el 27 sino el 29", sí.
const NIEGA = /\b(?:no|nunca|tampoco)\s+(?:se\s+|van?\s+a\s+)*(?:termin|empiez|empez|inici|pas|van?\b|dur|qued|muev|corr|cierr|cerr|acab|atras|adelant|extiend|es\b|son\b|sera)/;
const negado = (z, i) => NIEGA.test(z.slice(0, i).split(/[,;.\n]|\b(?:sino|pero)\b/).at(-1));

const ANTES = /\b(?:antes|iba|estaba|era|terminaba|acababa|empezaba|duraba)\b[^,;]*$/;
const CAMBIA_DE = new RegExp(`\\b(?:pas|muev|mov|cambi|corr|atras|adelant|posterg|reprogram)\\S*\\s+(?:del|desde\\s+el|de)\\s+(?:${DIA}\\s+)?$`);
const DE = new RegExp(`(?:^|\\s)(?:del|de|desde(?:\\s+el)?|entre(?:\\s+el)?)\\s+(?:${DIA}\\s+)?$`);
const HASTA = new RegExp(`^\\s*(?:al?|hasta|y)\\s+(?:el\\s+)?(?:${DIA}\\s+)?$`);
const INICIA = /\b(?:empiez|empez|inici|comienz|comenz|arranc|desde\b)/g;
const TERMINA = /\b(?:termin|acab|finaliz|cierr|cerr|final\b|fin\b|hasta\b)/g;
const DURA = /\b(?:dur|tom)\S*\s+(?:solo\s+|ahora\s+|igual\s+)*$/;
const TERMINA_IGUAL = /\b(?:termin|acab|cierr)\w*\s+(?:igual|(?:en\s+)?(?:el|la)\s+mism[oa]\s+(?:dia|fecha)|cuando\s+estaba)/;
const ultima = (re, t) => [...t.matchAll(re)].at(-1)?.index ?? -1;

// Lo que afirma algo de ella no trae a nadie más: "…y termina el 29", y no
// "…y Rosa manda el reporte el 29".
const CORTA = /[,;:\n]|[.](?=\s|$)|\s(?:y|e|pero|aunque|mientras|porque|sino|que)(?=\s)/g;
const VERBO = /\b(?:empiez|empez|inici|comienz|comenz|arranc|termin|acab|finaliz|cierr|cerr|pasa|paso\b|qued|muev|mov|corr|atras|adelant|posterg|reprogram|cambi|extiend|alarg|dur|tom|va\b|van\b|es\b|sera\b|hasta\b|desde\b)/;
const SUYAS = new RegExp(`^(?:#+|${VERBO.source.slice(2)}\\w*|el|la|los|las|lo|un|una|a|al|del?|en|se|su|ya|no|ahora|recien|solo|igual|tambien|entonces|mas|menos|antes|despues|hasta|desde|para|por|con|dias?|semanas?|fecha|dia|final|fin|inicio|cierre|proximo|entre|habiles|\\d+|uno?|dos|tres|cuatro|cinco|${DIA.slice(3, -1)}|sabado|domingo)$`);
const trozo = (t, i) => { const pre = t.slice(0, i); return pre.slice([...pre.matchAll(CORTA)].at(-1)?.index ?? 0).replace(CORTA, ' ').trim(); };
const afirma = (t, i, fin) => {
  const pre = trozo(t, i);
  const luego = /^\s*(?:se\s+|ya\s+|recien\s+)?/;
  const post = t.slice(fin).replace(luego, '');
  if (/^\s*(?:el|la|los|las|su)\s+(?!mism|proxim|siguient)[a-z]/.test(post)) return false; // "termina el 4 la base"
  return pre.split(/\s+/).filter(Boolean).every((w) => SUYAS.test(w))
    && (VERBO.test(pre) || pre.includes('#') || (VERBO.test(post.slice(0, 10)) && /^\S+\s+(?:el\s+|la\s+|los\s+|las\s+)?#/.test(post)));
};

// Cada día dicho de ella y como qué: 'inicio', 'fin' o 'antes', el que tenía.
function conSuPapel(z, dias) {
  let previo = 0;
  let hereda = null;
  let par = null;
  return dias.map((d, n) => {
    const desde = Math.max(previo, inicioDeOracion(z, d.i));
    const pre = z.slice(desde, d.i);
    const sigue = dias[n + 1];
    const hayPar = DE.test(pre) && sigue && HASTA.test(z.slice(d.fin, sigue.i));
    const [i, f] = [ultima(INICIA, pre.replace(/\bdesde(?:\s+el)?\s*$/, (t) => (hayPar ? '' : t))), ultima(TERMINA, pre)];
    const suyo = i > f ? 'inicio' : f >= 0 ? 'fin' : /^\s*(?:ya\s+|recien\s+)?(?:empiez|inici|comienz|arranc)/.test(z.slice(d.fin)) ? 'inicio' : null;
    let papel = hereda ?? suyo ?? 'fin';
    const [vale, cerca] = par ?? [afirma(z, d.i, d.fin), VERBO.test(trozo(z, d.i)) || trozo(z, d.i).includes('#') || VERBO.test(z.slice(d.fin, d.fin + 14))];
    hereda = null;
    par = hayPar ? [vale, cerca] : null;
    if (hayPar && CAMBIA_DE.test(pre)) { hereda = suyo ?? 'fin'; papel = 'antes'; } else if (hayPar) { hereda = 'fin'; papel = 'inicio'; }
    previo = d.fin;
    return { ...d, papel, vale, cerca };
  });
}

const inicioDeOracion = (z, i) => Math.max(...['. ', '; ', '\n'].map((x) => { const j = z.lastIndexOf(x, i - 1); return j < 0 ? 0 : j + x.length; }));

// De qué actividad se habla en ese punto de la nota: la última nombrada en la
// oración; si va después ("el 29 termina el campo"), esa; si no, la de antes.
function deQuien(z, i, nombres) {
  const oracion = (j) => z.slice(0, j).split(/[.;](?=\s)|\n/).length;
  const antes = nombres.filter((n) => n.i <= i);
  const enLaMisma = (n) => n && oracion(n.i) === oracion(i);
  return (enLaMisma(antes.at(-1)) ? antes.at(-1) : nombres.find((n) => n.i > i && enLaMisma(n)) ?? antes.at(-1))?.v ?? null;
}

// ── Las personas ────────────────────────────────────────────────────────────
// A quiénes se la encarga la nota, con su nombre entero en la misma oración:
// "Validar el plan pasa a Rosa", "Rosa y Luis se encargan de validar el plan".
const ANTES_DE_QUIEN = /(?:\bpasan?|\bquedan?|\bvan?|\basign\w+|\bencarg\w+|\bresponsables?|\bhacen?|\bven?|\btoman?|\basumen?)\s+(?:(?:a|con|en|es|son|sera)\s+)?(?:(?:cargo|manos)\s+de\s+)?$/;
const DESPUES_DE_QUIEN = /^\s+(?:se\s+(?:lo\s+|la\s+)?(?:encarg|hac|qued|ocup)|quedan?\s+a\s+cargo|(?:lo|la)\s+(?:hac|ve|tom|asum|llev)|asum|toma)/;
function encargadas(m, z, suNombre, personas) {
  const desde = Math.max(...['. ', '; ', '\n'].map((x) => z.lastIndexOf(x, suNombre))) + 1;
  const corte = z.slice(suNombre).search(/[.;](?:\s|$)|\n/);
  const oracion = z.slice(desde, corte < 0 ? z.length : suNombre + corte).split(nor(m.nombre)).join(' # ').replace(/\s+/g, ' ');
  const uno = `(?:${personas.flatMap((p) => p.como).sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![a-zñ])`;
  const dichas = new Set();
  for (const x of oracion.matchAll(new RegExp(`(?<![a-zñ])${uno}(?:(?:, | y | e )${uno})*`, 'g'))) {
    const antes = oracion.slice(0, x.index);
    if (/\b(?:no|ya no|tampoco|nunca)\s+(?:se\s+|va\s+a\s+)?\S*\s*(?:a\s+(?:cargo de\s+)?)?$/.test(antes) || /^\s+(?:ya\s+)?no\b/.test(oracion.slice(x.index + x[0].length))) continue;
    if (!ANTES_DE_QUIEN.test(antes) && !DESPUES_DE_QUIEN.test(oracion.slice(x.index + x[0].length))) continue;
    for (const y of x[0].matchAll(new RegExp(uno, 'g'))) dichas.add(personas.find((p) => p.como.includes(y[0]))?.id);
  }
  return dichas;
}

// ── Lo que dice de ella ─────────────────────────────────────────────────────
// { inicio, fin, dias, quienes, otra }: verdadero lo que está escrito y es como
// quedó en pantalla. `otra` trae lo que dice de ella y no es así: { inicio, fin,
// dias, quienes }, o null.
export function loDicho(m, nota, { dif, mas }, personas) {
  const z = nor(nota.texto);
  const suNombre = z.indexOf(nor(m.nombre));
  const suyas = nota.lecturas.filter((x) => x.op.t === m.clave || x.op.id === m.clave);
  const cambiaGente = !mismaGente(m.antes, m.ahora);

  const ids = (r) => [r].flat().map((n) => personas.find((p) => p.n === n)?.id);
  const encargos = [...suyas.filter((x) => x.op.o === 'resp').map((x) => ids(x.op.r)), ...(suNombre >= 0 ? [[...encargadas(m, z, suNombre, personas)]] : [])].filter((x) => x.length);
  const esLaGente = (x) => mismaGente({ quienes: x }, m.ahora);
  const quienes = cambiaGente && encargos.some(esLaGente);
  const otraGente = encargos.find((x) => !esLaGente(x));

  const nombrada = suNombre >= 0 || suyas.length > 0 || nota.capsulas.some((c) => c.k === 'act' && c.v === m.clave);
  if (!nombrada) return { inicio: false, fin: false, dias: false, quienes: false, otra: null };

  const [antes, ahora] = [tramoDe(m.kind, m.antes), tramoDe(m.kind, m.ahora)];
  const corre = (campo) => dif(deIso(antes[campo]), deIso(ahora[campo]));

  // Los nombres se tapan: "Cierre de cuotas" no dice que algo cierre.
  const nombres = [...(suNombre >= 0 ? [{ i: suNombre, l: m.nombre.length, v: m.clave }] : []), ...nota.capsulas.filter((c) => c.k === 'act' && !(suNombre >= 0 && c.i >= suNombre && c.i < suNombre + m.nombre.length))]
    .sort((x, y) => x.i - y.i);
  let t = z;
  for (const n of nombres) t = t.slice(0, n.i) + '#'.repeat(n.l) + t.slice(n.i + n.l);
  // Lo que va en el porqué no habla de ella, salvo que el lector lo entienda así.
  const enElPorque = (i) => {
    const pre = t.slice(inicioDeOracion(t, i), i).replace(new RegExp(`\\s(?:para|por)\\s+(?:el\\s+|la\\s+)?(?:${DIA}\\s+)?$`), ' ');
    const une = pre.search(UNE);
    return une >= 0 && !pre.slice(une).includes('#');
  };
  const deElla = ({ i }) => !negado(t, i) && [m.clave, null].includes(deQuien(t, i, nombres));
  const loLeyo = (d) => suyas.some((x) => ['ini', 'fin'].includes(x.op.o) && !x.op.dura && d.son.includes(aIso(x.op.v).slice(5)));
  // "Pasa a Rosa desde el lunes" no dice que empiece el lunes.
  const desdeCuando = (d) => cambiaGente && /\bdesde\s+(?:el\s+)?$/.test(t.slice(0, d.i));
  const dias = conSuPapel(t, diasNombrados(t, nota.capsulas)).filter((d) => deElla(d) && !desdeCuando(d) && (!enElPorque(d.i) || loLeyo(d)) && !ANTES.test(t.slice(inicioDeOracion(t, d.i), d.i)));
  const es = (d, ...isos) => isos.some((iso) => d.son.includes(iso.slice(5)));
  const dicho = (campo) => dias.some((d) => d.papel === campo && (d.cerca || loLeyo(d)) && es(d, ahora[campo]));
  const isoDe = (d) => d.iso ?? `${ahora.fin.slice(0, 4)}-${d.son[0]}`;
  const otroDia = (campo) => dias.find((d) => d.papel === campo && d.vale && !es(d, ahora[campo]));

  // "Dura 3 días", y no "se corre 3 días".
  const cuantos = [...suyas.filter((x) => x.op.dura).map((x) => x.op.dura),
    ...nota.capsulas.filter((c) => c.k === 'dur' && deElla(c) && !enElPorque(c.i) && DURA.test(t.slice(0, c.i)) && !/^\s+(?:mas|menos|extra)/.test(t.slice(c.i + c.l))).map((c) => c.v.k)];
  const susDias = m.kind === 'micro' ? [m.ahora.dias, ...(m.conFeriado ? [m.antes.dias] : [])] : [dif(deIso(ahora.inicio), deIso(ahora.fin)) + 1];
  const deSalto = nota.capsulas.some((c) => c.k === 'dur' && !DURA.test(t.slice(0, c.i)));
  const saltos = deSalto ? suyas.filter((x) => x.op.o === 'mover').map((x) => x.op.k) : [];
  const seCorre = saltos.length > 0 && saltos.every((k) => k === (corre('fin') || corre('inicio')));
  const otrosDias = m.kind === 'micro' ? cuantos.find((k) => !susDias.includes(k)) : null;
  const otra = {
    ...(otroDia('inicio') ? { inicio: isoDe(otroDia('inicio')) } : {}), ...(otroDia('fin') ? { fin: isoDe(otroDia('fin')) } : {}),
    ...(otrosDias ? { dias: otrosDias } : {}), ...(otraGente ? { quienes: otraGente } : {}), ...(saltos.length && !seCorre && !otroDia('fin') ? { fin: aIso(mas(deIso(antes.fin), saltos.find((k) => k !== corre('fin')) ?? saltos[0])) } : {}),
  };

  return {
    inicio: dicho('inicio') || (seCorre && corre('inicio') === corre('fin')),
    fin: dicho('fin') || (seCorre && corre('fin') !== 0) || (antes.fin === ahora.fin && TERMINA_IGUAL.test(t)),
    dias: cuantos.length > 0 && cuantos.every((k) => susDias.includes(k)), quienes,
    otra: Object.keys(otra).length ? otra : null,
  };
}
