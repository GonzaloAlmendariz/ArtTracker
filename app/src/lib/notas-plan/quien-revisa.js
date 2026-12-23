// De quién es una revisión. Una propuesta que va al cliente se revisa dos veces:
// en el equipo, antes de enviarla, y la revisa el cliente, que en el plan son sus
// comentarios. "La revisión de la propuesta" no dice cuál, y se pregunta; "la
// oficina la revisó" es la de ellos, y nunca la de quien escribe.
import { con, nor } from './palabras.js';

const REVISION = /^revision\b/;
const RESPUESTA = /^(?:comentarios|observaciones|respuesta|retroalimentacion|aprobacion|visto bueno|validacion|conformidad)\b/;
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const deEllos = (nombre, plan) => RESPUESTA.test(nombre) || new RegExp(`^revision\\s+(?:del?|por)\\s+(?:(?:la|el)\\s+)?(?:cliente|${plan.fuera.map((n) => escapar(nor(n))).join('|') || 'cliente'})(?![a-zñ])`).test(nombre);

const macroDe = (plan, id) => { const t = plan.t.find((x) => x.id === id); return t && plan.t.find((x) => x.id === (t.madre ?? t.id)); };
// El paso en que la actividad está en manos del cliente, si el plan lo tiene.
export function suRevision(plan, id) {
  const madre = macroDe(plan, id);
  const suyos = madre ? plan.t.filter((x) => x.madre === madre.id && deEllos(nor(x.n), plan)) : [];
  return suyos.find((x) => !x.hecho) ?? suyos.at(-1) ?? null;
}

const oracionDe = (z, i) => {
  const desde = Math.max(...['.', ';', '\n'].map((s) => z.lastIndexOf(s, i - 1))) + 1;
  const corte = z.slice(i).search(/[.;\n]/);
  return [desde, corte < 0 ? z.length : i + corte];
};
// "Para mandarla a la oficina": a ellos les llega; no son quienes revisan.
const LES_LLEGA = /\b(?:envi|mand|pas|entreg|compart|remit|present|lleg|sal|sale|ir|va)[a-z]*\s+(?:(?!que\b)[a-zñ]+\s+){0,4}?(?:a|al|para)\s+(?:la\s+|el\s+)?$|\bpara\s+(?:la\s+|el\s+)?$|\benvio\s+(?:a|al)\s+(?:la\s+|el\s+)?$/;
const YO = /\b(?:yo|reviso|revisare|hago|hare|terminare|puedo|podre|me\s+toca|la\s+(?:paso|muevo|veo|cierro|dejo|tengo))\b/;
const LA_HACE = /\bla\s+(?:hace|hara|ve|vera|revisa|revisara|tiene|va\s+a\s+(?:hacer|ver))\b/;

// 'nuestra', 'suya' o 'duda' para una revisión nombrada en `c`, y quién es.
function deQuien(z, c, { capsulas, plan }) {
  const delEquipo = (p) => plan.personas.some((x) => x.n === p.v);
  const [desde, final] = oracionDe(z, c.i);
  // "…terminó el 15 y Bruno manda la versión final": ahí empieza otra cosa.
  const aparte = z.slice(c.i + c.l, final).search(/,?\s+(?:mientras|cuando|si)\s/);
  const hasta = capsulas.filter((p) => p.k === 'per' && p.i > c.i + c.l && p.i < final && /,?\s+y\s+$/.test(z.slice(c.i + c.l, p.i)) && /\s[a-zñ]{4,}\s/.test(z.slice(c.i + c.l, p.i)) && /^\s+[a-zñ]+/.test(z.slice(p.i + p.l))).reduce((m, p) => Math.min(m, p.i), aparte < 0 ? final : c.i + c.l + aparte);
  const antes = z.slice(desde, c.i);
  if (/\b(?:(?:mi|mis|nuestra|tu)\s+(?:(?:primera|segunda|ultima)\s+)?|termino\s+(?:de\s+)?(?:la\s+)?)$/.test(antes)) return ['nuestra'];
  const personas = capsulas.filter((x) => x.k === 'per' && x.i >= desde && x.i < hasta);
  const pegada = personas.find((p) => p.i > c.i && /^\s+(?:de|del|por|con)\s+(?:la\s+|el\s+)?$/.test(z.slice(c.i + c.l, p.i)));
  if (pegada) return [delEquipo(pegada) ? 'nuestra' : 'suya', pegada.v];
  const deFuera = personas.find((p) => !delEquipo(p) && (/^\s+(?:ya\s+)?(?:no\s+)?les?\s/.test(z.slice(p.i + p.l)) || !LES_LLEGA.test(z.slice(desde, p.i))));
  if (deFuera) return ['suya', deFuera.v];
  const dicho = z.slice(desde, hasta);
  if (YO.test(dicho) || (LA_HACE.test(dicho) && personas.some(delEquipo))) return ['nuestra'];
  return ['duda'];
}

// "La revisión de la propuesta", y el equipo no la revisa en el plan: es la del cliente.
function soloDeEllos(c, t, z, plan) {
  if (z.slice(c.i, c.i + c.l) !== 'revision') return null;
  const cual = z.slice(c.i + c.l).match(/^\s+del?\s+(?:(?:el|la|los|las)\s+)?([a-zñ]{4,})(?:\s+del?\s+(?:(?:el|la|los|las)\s+)?([a-zñ]{4,}))?/);
  const madres = cual ? plan.t.filter((x) => !x.madre && [cual[1], cual[2]].every((w) => !w || nor(x.n).split(/[^a-zñ]+/).includes(w))) : [];
  const [madre] = madres;
  if (madres.length !== 1 || madre.id === t.madre || plan.t.some((x) => x.madre === madre.id && REVISION.test(nor(x.n)) && !deEllos(nor(x.n), plan))) return null;
  const suya = suRevision(plan, madre.id);
  return suya && { madre: madre.id, suya, sola: true };
}

// Las revisiones nombradas en la nota que no son la de quien escribe, o que no se
// sabe de quién son: [{ c, leida, madre, suya, quien, duda }].
export function revisionesDeOtro(texto, { capsulas, plan, fijas }) {
  const z = nor(texto);
  return capsulas.flatMap((c) => {
    const t = c.k === 'act' && plan.t.find((x) => x.id === c.v);
    if (!t?.madre || !REVISION.test(nor(t.n)) || deEllos(nor(t.n), plan) || !/\brevision/.test(z.slice(c.i, c.i + c.l))) return [];
    // Elegida a mano, no hay duda.
    if (fijas.some((p) => c.i < p.i + p.l && p.i < c.i + c.l)) return [];
    let [de, quien] = deQuien(z, c, { capsulas, plan });
    const otra = de === 'nuestra' ? null : soloDeEllos(c, t, z, plan);
    if (otra) return [{ c, leida: t.id, ...otra, quien, duda: false }];
    const suya = suRevision(plan, t.id);
    // Con una de las dos ya hecha, se habla de la que falta.
    if (de === 'duda') de = !suya || suya.hecho ? 'nuestra' : t.hecho ? 'suya' : 'duda';
    return de === 'nuestra' ? [] : [{ c, leida: t.id, madre: t.madre, suya, quien, duda: de === 'duda' }];
  });
}

// Lo leído sobre una de esas revisiones pasa a la del cliente; si no se sabe de
// quién es, van las dos (`entre`), primero la que está más cerca de lo dicho.
const CAMBIA_EL_PLAN = /^(?:fin|ini|mover|hecho|cambia|abierta|quiza)$/;
export function segunQuienRevisa(lecturas, revisiones, { plan, hoy, dif }) {
  if (!revisiones.length) return lecturas;
  return lecturas.map((x) => {
    const r = revisiones.findLast((y) => (y.leida === x.op.t || (y.sola && y.madre === x.op.t)) && y.c.i < x.fin);
    if (!r || x.op.o === 'resp') return x;
    if (!CAMBIA_EL_PLAN.test(x.op.o)) return { ...x, op: { ...x.op, t: r.duda || !r.suya ? r.madre : r.suya.id } };
    // "La revisión de la propuesta terminó el 22", y ese día acaba la del cliente:
    // es esa, y no cambia nada.
    if (r.suya && !r.suya.hecho && x.op.o === 'fin' && r.suya.b === x.op.v && plan.t.find((t) => t.id === r.leida).b !== x.op.v) return { ...x, op: { o: 'sobre', t: r.suya.id, igual: true }, obvio: true };
    if (r.duda) {
      const cerca = (t) => Math.abs(dif(t.b, Number.isFinite(x.op.v) ? x.op.v : hoy));
      const nuestra = plan.t.find((t) => t.id === r.leida);
      const dos = x.op.o === 'fin' || x.op.o === 'hecho' ? [r.suya, nuestra].sort((a, b) => cerca(a) - cerca(b)) : [r.suya, nuestra];
      return { ...x, entre: dos.map((t) => ({ ...x.op, t: t.id })) };
    }
    if (r.suya) return { ...x, op: { ...x.op, t: r.suya.id }, soloEsta: true };
    return { ...x, op: x.op.o === 'fin' ? loEsperamos(plan, r.madre, r.quien, x.op.v) : { o: 'sobre', t: r.madre } };
  });
}

// El plan no tiene un paso para lo que revisa el cliente: se espera su respuesta.
export const loEsperamos = (plan, id, de, v) => ({ o: 'espera', de, q: `Comentarios de ${con(macroDe(plan, id).n)}`.replace(/ de el /, ' del '), v });

// "La oficina revisó la propuesta", "le gustó, salvo los colores", "ya dio sus
// comentarios": terminó su revisión. Las que dicen menos ("pidió", "indicó") solo
// cuentan si se habla de la revisión.
const REVISO = /\b(?:revis(?:o|aron)|aprob(?:o|aron)|coment(?:o|aron)|observ(?:o|aron)|valid(?:o|aron)|les?\s+(?:gust|parec|convenc)(?:o|io|aron|ieron|e|en)|(?:di|envi|mand|pas|hiz|hici|dej|comparti)(?:o|eron|aron|ieron)\s+(?:(?:sus?|unos|unas|los|las|algun[oa]s)\s+)?(?:comentarios|observaciones|correcciones|cambios|respuesta|aprobacion|conformidad|visto\s+bueno))\b/;
const DIJO = /\b(?:pid(?:io|ieron)|indic(?:o|aron)|dij(?:o|eron)|sugir(?:io|ieron)|propus(?:o|ieron)|solicit(?:o|aron)|señal(?:o|aron)|quier(?:e|en)|prefier(?:e|en))\b/;
const TODAVIA = /\b(?:cuando|si|hasta\s+que|apenas|una\s+vez\s+que|despues\s+de\s+que|antes\s+de\s+que|para\s+que)\s+(?:la\s+|el\s+)?$/;
const NO_PASO = /(?:^|\s)(?:no|ni|nunca|sin|si|cuando|apenas|aun|todavia|hasta que|que)\s+(?:(?:se|me|nos|lo|la|los|las|ya)\s+)*$/;
export function loRevisaronEllos(texto, { ini, fin, capsulas, revisiones, lecturas, plan, hoy, dif }) {
  const z = nor(texto);
  const salida = [];
  for (const p of capsulas) {
    if (p.k !== 'per' || p.i < ini || p.i >= fin || plan.personas.some((x) => x.n === p.v)) continue;
    const [desde, hasta] = oracionDe(z, p.i).map((x, k) => (k ? Math.min(x, fin) : Math.max(x, ini)));
    const act = capsulas.filter((c) => c.k === 'act' && c.i >= desde && c.i < hasta && suRevision(plan, c.v) && !suRevision(plan, c.v).hecho)[0];
    if (!act || TODAVIA.test(z.slice(desde, p.i))) continue;
    // Hasta donde se cuenta lo que hizo: "…, por lo que Bruno los cambia el 19".
    const tras = z.slice(p.i + p.l, hasta);
    const luego = capsulas.find((c) => c.k === 'per' && c.i > p.i && c.i < hasta && plan.personas.some((x) => x.n === c.v) && /[,;]\s*(?:(?:y|pero)\s+)?$/.test(z.slice(p.i, c.i)));
    const corte = [tras.search(/\s*,?\s+(?:por\s+lo\s+(?:que|cual)|asi\s+que|entonces)\b/), luego ? luego.i - p.i - p.l : -1].filter((x) => x >= 0);
    const dicho = tras.slice(0, Math.min(tras.length, ...corte)).replace(/[\s,;]+$/, '');
    const nombrada = revisiones.some((r) => !r.duda && r.c.i >= desde && r.c.i < hasta);
    const m = dicho.match(REVISO) ?? (nombrada ? dicho.match(DIJO) : null);
    if (!m || (NO_PASO.test(dicho.slice(0, m.index)) && !/^les?\s/.test(m[0]))) continue;
    const i = p.i + p.l + m.index;
    if (capsulas.some((c) => c.k === 'per' && c.i > p.i && c.i < i) || capsulas.some((c) => c.k === 'fec' && Number.isFinite(c.v) && c.v > hoy && c.i > i && !/[,;.]/.test(z.slice(i, c.i)))) continue;
    const t = suRevision(plan, act.v);
    if (salida.some((x) => x.op.t === t.id) || lecturas.some((x) => x.op.t === t.id && x.op.o !== 'sobre')) continue;
    const op = { o: 'hecho', t: t.id };
    salida.push({ op, ini: desde + z.slice(desde).search(/\S/), fin: p.i + p.l + dicho.length, v: { i, l: m[0].length }, opciones: [op], obvio: Math.abs(dif(t.b, hoy)) <= 1 });
  }
  return salida;
}
