// Lo que hay que cambiar de algo que no es una actividad del plan, dicho con un
// pronombre: "Les gustó, salvo los colores. Bruno los cambia y me los pasa el 19"
// es el pendiente "Cambiar los colores", de Bruno, para el 19.
import { nor } from './palabras.js';
import { formas } from './verbos.js';

const ARREGLOS = [
  ['cambi', 'Cambiar'], ['corr(?:eg|ig|ij)', 'Corregir'], ['ajust', 'Ajustar'], ['modifi[cq]', 'Modificar'], ['arregl', 'Arreglar'], ['actuali[zc]', 'Actualizar'],
  ['reempla[zc]', 'Reemplazar'], ['mejor', 'Mejorar'], ['reh[aei]', 'Rehacer'], ['complet', 'Completar'],
];
const RAIZ = `(?:${ARREGLOS.map(([r]) => r).join('|')})[a-zñ]*`;
export const PARECE_ARREGLO = new RegExp(`\\b(?:${RAIZ}|(?:me|nos)\\s+l[oa]s?\\s+(?:va\\s+a\\s+)?(?:pas|mand|envi|entreg|compart))`);
const PASA = '(?:me|nos|te|se)\\s+l[oa]s?\\s+(?:(?:va|van)\\s+a\\s+)?(?:pas|mand|envi|entreg|compart|devuelv|devolv|da)[a-zñ]*';
const PUEDE = '(?:(?:ya|tambien|debe|debera|deberia|va\\s+a|tiene\\s+que|puede|queda\\s+en|quedo\\s+en|que|se\\s+encarga(?:ra)?\\s+de|me|nos)\\s+)*';
const LO_ARREGLA = new RegExp(`^\\s+${PUEDE}(?:(l[oa]s?)\\s+(?:va\\s+a\\s+)?)?(${RAIZ})`);
const LO_PASA = new RegExp(`^\\s+(?:me|nos|te)\\s+(l[oa]s?)\\s+(?:va\\s+a\\s+)?(?:pas|mand|envi|entreg|compart)[a-zñ]*`);
const Y_LO_PASA = new RegExp(`^\\s*,?\\s*y\\s+${PASA}`);
const HASTA_EL_DIA = /^(?:[\s,]|\b(?:para|hasta|el|este|proximo|a\s+mas\s+tardar)\b)*$/;
const COSA = /\b(el|la|los|las|otr[oa]s?|un|una|unos|unas|sus?)\s+([a-zñ]{4,}(?:\s+del?\s+(?:(?:la|los|las)\s+)?[a-z0-9ñ]{2,})?)/g;
const NO_ES_COSA = /^(?:dias?|semanas?|lunes|martes|miercoles|jueves|viernes|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|comentarios|observaciones|equipo|cliente)\b/;
const infinitivo = (verbo) => ARREGLOS.find(([r]) => new RegExp(`^${r}`).test(verbo))[1];

// De qué se habla con "los": lo último que se nombró y concuerda. Si es una
// actividad del plan, no es de aquí.
function deQueHabla([a, b], pronombre, { z, texto, piezas }) {
  const varias = pronombre.endsWith('s');
  const ella = /^la/.test(pronombre);
  for (const m of [...z.slice(a, b).matchAll(COSA)].reverse()) {
    const i = a + m.index;
    const primera = m[2].match(/^\S+/)[0];
    const suya = m[1].startsWith('su') ? /as?$/.test(primera) : /^(?:la|las|otras?|unas?)$/.test(m[1]);
    if (primera.endsWith('s') !== varias || suya !== ella || NO_ES_COSA.test(primera)) continue;
    if (formas(primera).some((f) => /[pfaxys]/.test(f.t) && !f.n) && !formas(primera).some((f) => f.n)) continue;
    const en = i + m[0].length - m[2].length;
    // "Pidió otra paleta" es una nueva, aunque el plan nombre la paleta.
    if (!m[1].startsWith('otr') && piezas.some((x) => x.o < en + primera.length && x.fin > en)) return null;
    // "Los colores de la propuesta de gráficos": hasta donde llega ese nombre.
    const fin = Math.max(en + m[2].length, ...piezas.filter((x) => x.k === 'act' && x.o < en + m[2].length && x.fin > en + primera.length).map((x) => x.fin));
    // "Pidió cambiar los colores": ya decía qué hacer.
    const pedido = z.slice(a, i).match(new RegExp(`(?:\\b(?:y\\s+)?(?:pide|piden|pidio|pidieron|quiere|quieren|solicito|solicitaron|hay\\s+que|toca|falta)\\s+)?(?:que\\s+(?:se\\s+)?)?\\b(${RAIZ})\\s+$`));
    const articulo = `${ella ? 'la' : varias ? 'lo' : 'el'}${varias ? 's' : ''}`;
    return { q: `${articulo} ${texto.slice(en, fin)}`, verbo: pedido?.[1], tramo: pedido ? [a + pedido.index, fin] : null };
  }
  return null;
}

export function arreglo([a, b], ctx, anterior) {
  const { z, texto, piezas, equipo } = ctx;
  for (const x of piezas) {
    if (x.k !== 'per' || x.o < a || x.fin > b || !equipo.includes(x.v)) continue;
    const tras = z.slice(x.fin, b);
    const arregla = tras.match(LO_ARREGLA);
    const pasa = arregla ? null : tras.match(LO_PASA);
    if (!arregla && !pasa) continue;
    const dicho = (arregla ?? pasa)[0];
    let fin = x.fin + dicho.length;
    // "Ya los cambió" no es algo por hacer.
    if (/[óé]$|(?:aron|ieron)$/i.test(texto.slice(x.fin, fin))) continue;
    const pegado = arregla?.[2].match(/^(.*[aei]r)(l[oa]s?)$/);
    const pronombre = arregla ? arregla[1] ?? pegado?.[2] : pasa[1];
    const verbo = arregla && (pegado?.[1] ?? arregla[2]);
    let cosa = null;
    if (pronombre) cosa = deQueHabla([a, x.o], pronombre, ctx) ?? (anterior && !new RegExp(COSA.source).test(z.slice(a, x.o).replace(/\blo\s+(?:que|cual)\b/g, '')) ? deQueHabla(anterior, pronombre, ctx) : null);
    else {
      // "Bruno cambia los colores y me los pasa el 19": un solo pendiente.
      const m = z.slice(fin, b).match(new RegExp(`^\\s+${COSA.source}`));
      if (!m || !Y_LO_PASA.test(z.slice(fin + m[0].length, b)) || piezas.some((y) => y.o < fin + m[0].length && y.fin > fin)) continue;
      cosa = { q: texto.slice(fin, fin + m[0].length).trim() };
      fin += m[0].length;
    }
    if (!cosa || (pasa && !cosa.verbo)) continue;
    const y = z.slice(fin, b).match(Y_LO_PASA);
    if (y) fin += y[0].length;
    const dia = piezas.find((p) => p.k === 'fec' && !p.f?.pas && p.o >= fin && p.fin <= b && HASTA_EL_DIA.test(z.slice(fin, p.o)));
    if (dia) fin = dia.fin;
    const enlace = z.slice(a, x.o).match(/(?:\b(?:por\s+lo\s+(?:que|cual)|asi\s+que|entonces|y|pero)\s+)?(?:(?:le\s+)?(?:pedi|pido|encargue|toca)\s+a\s+)?$/)[0];
    const i = x.o - enlace.length;
    const v = { i: x.fin + dicho.match(/^\s+/)[0].length, l: dicho.trim().length };
    const q = `${infinitivo(nor(verbo ?? cosa.verbo))} ${cosa.q}`.replace(/\s+/g, ' ');
    return {
      tramos: [...(cosa.tramo ? [cosa.tramo] : []), [i, fin]],
      lecturas: [{ op: { o: 'pend', q, r: x.v, ...(dia ? { v: dia.v } : {}) }, entera: true, ini: x.o, fin, v, ...(dia ? { f: { v: dia.v, i: dia.o - x.o, l: dia.fin - dia.o } } : {}) }],
    };
  }
  return null;
}
