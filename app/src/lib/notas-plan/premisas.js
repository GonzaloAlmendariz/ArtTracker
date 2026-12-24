// Frases que hablan de varias actividades a la vez y que no caben en una sola
// idea del lector. Se leen antes que él, y lo que ya se entendió queda en blanco:
//   "Todas las demás se atrasan un día, menos el informe y lo que sigue."
//   "…y lo que sigue se adelanta 7 días."
//   "El cliente no manda los cruces, por lo que Bruno no puede empezar las
//   tablas ni los gráficos y estamos a la espera."
import { arreglo, PARECE_ARREGLO } from './arreglos.js';
import { cadaUnaConSuFecha, PARECE_CADA_FECHA } from './cada-fecha.js';
import { acuerdoDeDia, encargo, PARECE_ENCARGO, seQueda, soloPregunta } from './encargos.js';
import { DL, NN } from './fechas-dichas.js';
import { con, dist, nor } from './palabras.js';
import { PARECE_PLAZO, plazoDelCliente } from './plazo-del-cliente.js';
import { PARECE_RECLAMO, trasEnviar } from './tras-enviar.js';
import { formas } from './verbos.js';

const suelta = (re) => re.replace(/\((?!\?)/g, '(?:');
const CUANTO = suelta(`(?:(?:unos|unas|como|casi)\\s+)?${NN}\\s+(?:dias?|semanas?)(?:\\s+(?:habiles|laborables))?(?:\\s+(?:mas|antes|despues|menos(?!\\s+(?:el|la|los|las|lo|que)\\b)))?`);
const CORRE = '(?:(?:tambien|igual|todas?|todos?|solo)\\s+)*(?:(?:se\\s+)?(?:van?\\s+a\\s+)?(?:se\\s+)?(?:atras|retras|adelant|corr|recorr|muev|mov|pospon|posterg|aplaz|demor|retroced|avanz)[a-z]*|terminan?|sal(?:e|en)|tambien|igual)(?:\\s+(?:tambien|igual|todas?|todos?|solo|en))*\\s+';
const COSAS = '(?:\\s+(?:actividades|entregas?|entregables|fechas|tareas|cosas|etapas))?';
const DEMAS = `(?:tod[oa]s?\\s+)?(?:l[oa]s?\\s+(?:de\\s?mas|otr[oa]s)${COSAS}|el\\s+resto(?:\\s+(?:del?\\s+(?:las?\\s+|los\\s+|el\\s+)?)?(?:plan|cronograma|actividades|entregas|entregables|fechas|tareas))?)|todo(?=\\s+se\\s)|todo\\s+el\\s+(?:plan|cronograma)|tod[oa]s\\s+l[oa]s\\s+(?:actividades|entregas|entregables|fechas|tareas)`;
const SIGUE = '(?:todo\\s+)?lo\\s+(?:que\\s+(?:le\\s+)?(?:sigue|siga|viene|venia|depende)(?:\\s+(?:despues|detras|luego|de\\s+(?:eso|esto|ella|ello|ellas|ellos|ahi)))?|siguiente|dependiente)|l[oa]s\\s+(?:que\\s+(?:le\\s+|les\\s+)?(?:siguen|vienen|dependen)(?:\\s+(?:despues|detras|de\\s+(?:eso|esto|ella|ello|ellas|ellos|ahi)))?|siguientes|dependientes)|todas\\s+(?:sus|las)\\s+dependencias';
const MENOS = '(?<!\\s)\\s*,?\\s*(?:menos|excepto|salvo|a\\s+excepcion\\s+de|con\\s+excepcion\\s+de|sin\\s+contar|quitando|pero\\s+no)\\s+';
const Y_LO_QUE_SIGUE = /\b(?:y|ni|o)\s+(?:todo\s+)?(?:lo\s+que\s+(?:le\s+)?(?:sigue|viene|depende)|lo\s+siguiente|l[oa]s\s+(?:que\s+(?:le\s+)?siguen|siguientes))[a-zñ ]*/;
const DE_VARIAS = new RegExp(`\\b(?:(${DEMAS})|(${SIGUE}))\\s+${CORRE}(${CUANTO})`, 'g');
const ATRAS = /\b(?:adelant|retroced)[a-z]*|\b(?:antes|menos)\s*$/;
const DICE_HACIA_DONDE = /\b(?:atras|retras|adelant|corr|recorr|muev|mov|pospon|posterg|aplaz|demor|retroced|avanz|termin|sal)/;

// Cuántos días hábiles: "7 días" es una semana y "15 días", dos.
const diasDe = (cuanto, lector) => lector.durs(cuanto)[0]?.k ?? null;

// ── Qué no puede empezar y qué se espera ────────────────────────────────────
const AUN = '(?:(?:aun|todavia|tampoco)\\s+)?';
const NO_PUEDE = new RegExp(`\\b${AUN}no\\s+(?:(?:se|le|les|nos)\\s+)?(?:puede|pueden|podra|podran|podemos|podremos|puedo|podre)\\s+${AUN}(?:empezar|comenzar|iniciar|arrancar|hacer|avanzar|continuar|seguir|trabajar)(?:l[oa]s?)?(?:\\s+(?:a\\s+)?(?:avanzar|hacer|trabajar|empezar))?(?:\\s+(?:con|en))?\\b`, 'g');
// Dónde termina lo que no se puede empezar.
const HASTA_AHI = /(?<!\s)\s*,?\s*(?:\by\s+)?\b(?:por\s+(?:lo\s+(?:que|cual|tanto)|eso)|asi\s+que|de\s+(?:modo|manera)\s+que|entonces|porque|ya\s+que|pues|debido\s+a|hasta|mientras|sin(?!\s+(?:tablas|codificar)\b)|por\s+falta\s+de|a\s+la\s+espera|en\s+espera|esperando|(?:estamos|quedamos|seguimos|sigue|queda|esta)\b|pero)\b/;
const LUEGO = /(?<!\s)\s*,?\s*(?:\by\s+)?\b(?:por\s+(?:lo\s+(?:que|cual|tanto)|eso)|asi\s+que|de\s+(?:modo|manera)\s+que|entonces)\s+/g;
const PORQUE = /^\s*,?\s*(?:porque|ya\s+que|pues|debido\s+a(?:\s+que)?|hasta(?:\s+que)?|mientras|sin(?:\s+que)?|por\s+falta\s+de|(?:(?:estamos|quedamos|seguimos)\s+)?(?:a\s+la\s+espera\s+de|en\s+espera\s+de|esperando))\s+(?:que\s+)?/;
const A_LA_ESPERA = /(?<!\s)\s*,?\s*(?:(?:\by\s+)?(?:por\s+(?:lo\s+(?:que|cual|tanto)|eso)|asi\s+que|entonces)\s+|\by\s+)?(?:(?:estamos|quedamos|seguimos|toca|hay\s+que)\s+)?(?:a\s+la\s+espera|en\s+espera|esperar|esperando)(?:\s+(?:de\s+(?:forma|manera)\s+indefinida|indefinidamente|sin\s+fecha|por\s+ahora|de\s+(?:eso|ello|esto)))*(?=\s*(?:[,.;]|$))/;
const CAMPO = /\b(?:el\s+)?(?:trabajo\s+de\s+campo|campo|recojo(?:\s+de\s+(?:datos|informacion))?|(?:las\s+)?encuestas)\b/;
const ACABA = /^(?:termin|acab|cerr|cierr|complet|conclu|finaliz|culmin)/;
const SE_ALARGA = /^(?:alarg|extiend|extend|atras|retras|demor|sigu?e|continu|falt|prolong|ampli)/;
const DA = /^(?:entreg|mand|envi|pas|compart|da|dan|dio|de|den|remit|defin|confirm|aprueb|aprob|respond|respuest|contest|lleg|devuelv|devolv|sub|dice|dijo|diga|indic|valid|revis)/;
// "La oficina no aprueba la propuesta": lo que se espera es la aprobación.
const NOMBRE_DE = [[/^(?:aprueb|aprob)/, 'la aprobación'], [/^(?:confirm)/, 'la confirmación'], [/^(?:respond|respuest|contest)/, 'la respuesta'], [/^valid/, 'la validación'], [/^revis/, 'la revisión']];

const orillas = (texto, i, j) => {
  while (i < j && /[\s,.;:]/.test(texto[i])) i += 1;
  while (j > i && /[\s,.;:]/.test(texto[j - 1])) j -= 1;
  return [i, j];
};

// De la causa, quién lo debe y qué falta: { de, q, v }. Null si no lo dice.
function loQueFalta([a, b], { z, texto, piezas, equipo }, sinVerbo = false) {
  const dicho = z.slice(a, b);
  const suyas = piezas.filter((x) => x.o >= a && x.fin <= b);
  const fecha = suyas.find((x) => x.k === 'fec' && !x.f?.pas);
  const v = fecha ? { v: fecha.v } : {};
  // "El campo aún no ha terminado", "hasta que termine el campo".
  const campo = dicho.match(CAMPO);
  if (campo && (sinVerbo || [...dicho.matchAll(/[a-zñ]+/g)].some((m) => (ACABA.test(m[0]) || SE_ALARGA.test(m[0])) && Math.abs(m.index - campo.index) < 40))) {
    return { de: 'Campo', q: `que ${/s$/.test(campo[0]) ? 'terminen' : 'termine'} ${con(campo[0].replace(/^(?:el|las)\s+/, ''))}`, ...v };
  }
  const deFuera = suyas.filter((x) => x.k === 'per' && !equipo.includes(x.v));
  const quien = deFuera.find((x) => /^\s+(?:(?:aun|todavia|no|ya|se|nos|me|le|les|ha|han|lo|la|los|las|tampoco)\s+)*[a-zñ]+/.test(z.slice(x.fin, b))) ?? deFuera.at(-1);
  if (!quien) return null;
  // Qué: lo que va tras el verbo ("no entrega los cruces") o antes de "de la oficina".
  const verbo = [...z.slice(quien.fin, b).matchAll(/[a-zñ]+/g)].find((m) => DA.test(m[0]) && formas(m[0]).some((f) => !f.n || /[aeo]n?$/.test(m[0])));
  let desde = verbo ? quien.fin + verbo.index + verbo[0].length : a;
  let hasta = verbo ? b : quien.o;
  if (fecha && fecha.o > desde && fecha.o < hasta) hasta = fecha.o;
  const corte = verbo ? z.slice(desde, hasta).search(/,|\by\s+(?:l[oa]s?|se|me|nos|dijo|recien|queda|quedo)\b/) : -1;
  if (corte >= 0) hasta = desde + corte;
  const limpio = z.slice(desde, hasta).match(/^(\s*(?:(?:me|nos|le|les)\s+)?(?:por\s+)?)([\s\S]*?)((?:\s+(?:para|el|al|hasta|recien|del?|de\s+la|aun|todavia))*\s*)$/);
  desde += limpio[1].length;
  hasta -= limpio[3].length;
  const que = desde < hasta ? texto.slice(desde, hasta).replace(/\s+/g, ' ').trim() : '';
  const nombre = verbo && NOMBRE_DE.find(([re]) => re.test(verbo[0]))?.[1];
  const q = nombre ? (que ? `${nombre} ${/^el\s/i.test(que) ? `del ${que.slice(3)}` : `de ${que}`}` : nombre) : que;
  return q ? { de: quien.v, q, ...v } : null;
}

// Una oración: [desde, hasta] de lo que se lee y las actividades en espera.
function enEspera([a, b], ctx, anteriores) {
  const { z, piezas, plan } = ctx;
  const abierta = (id) => { const t = plan.t.find((x) => x.id === id); return t && !t.hecho ? t : null; };
  for (const m of z.slice(a, b).matchAll(NO_PUEDE)) {
    const i = a + m.index;
    const tras = i + m[0].length;
    const corte = z.slice(tras, b).search(HASTA_AHI);
    const fin = corte < 0 ? b : tras + corte;
    // La causa va antes ("no llegan los cruces, por lo que…") o después ("…porque no llegan").
    const luego = [...z.slice(a, i).matchAll(LUEGO)].at(-1);
    const razon = z.slice(fin, b).match(PORQUE);
    const despues = razon && [fin + razon[0].length, b];
    // "Hasta que no termine el campo, no podemos empezar…": la causa abre la oración.
    const abre = !luego && z.slice(a, i).match(/^\s*(?:y\s+)?(?:hasta(?:\s+que)?|mientras|sin(?:\s+que)?|como)\s+(?:que\s+)?/);
    const antes = luego ? [a, a + luego.index] : abre ? [a + abre[0].length, i] : null;
    // "Sin eso no podemos empezar las tablas": lo que falta se dijo justo antes.
    const eso = abre && /^(?:tener\s+)?(?:ell[ao]s?|es[aeo]s?|esto|(?:la|el|los|las)\s+[a-zñ]+)\b/.test(z.slice(a + abre[0].length, i));
    const dichas = eso ? anteriores.slice(-2) : [];
    const deAntes = () => {
      const falta = [...dichas].reverse().map((r) => loQueFalta(r, ctx)).find(Boolean);
      const fecha = falta && falta.v == null && ctx.piezas.findLast((x) => x.k === 'fec' && !x.f?.pas && dichas.some(([p, q]) => x.o >= p && x.fin <= q));
      return falta && { ...falta, ...(fecha ? { v: fecha.v } : {}) };
    };
    const causa = [despues, antes].map((r) => r && { r, falta: loQueFalta(r, ctx) }).find((x) => x?.falta) ?? (eso && deAntes() ? { r: antes, falta: deAntes() } : null);
    if (!causa) continue;
    const suyas = piezas.filter((x) => x.k === 'act' && x.o >= tras && x.fin <= fin && abierta(x.v));
    // "Las tablas no se pueden empezar…": va delante, o se dijo en la oración anterior.
    const previa = !suyas.length && piezas.filter((x) => x.k === 'act' && x.o < i && !(x.o >= causa.r[0] && x.fin <= causa.r[1]) && abierta(x.v)).at(-1);
    const cuales = suyas.length ? suyas : previa ? [previa] : [];
    if (!cuales.length) continue;
    const tramos = [causa.r, [luego && causa.r === antes ? a + luego.index : i, fin]];
    if (causa.r === despues) tramos.push([fin, b]);
    const espera = z.slice(a, b).match(A_LA_ESPERA);
    if (espera) tramos.push([a + espera.index, a + espera.index + espera[0].length]);
    const quienes = piezas.filter((x) => x.k === 'per' && x.o >= (luego ? a + luego.index : a) && x.o < i);
    if (causa.r === despues && quienes.length) tramos.push([quienes[0].o, i]);
    const ini = Math.min(...tramos.map((t) => t[0]));
    const [desde, hasta] = orillas(ctx.texto, ini, Math.max(...tramos.map((t) => t[1])));
    return {
      tramos,
      lecturas: [...new Map(cuales.map((x) => [x.v, x])).values()].map((x) => ({
        op: { o: 'enespera', t: x.v, ...causa.falta }, causa: { i: causa.r[0], l: causa.r[1] - causa.r[0] }, ini: desde, fin: hasta, v: { i, l: m[0].trimEnd().length }, dicha: { i: x.o, l: x.fin - x.o },
      })),
    };
  }
  const noTermina = sinTerminar([a, b], ctx, abierta);
  if (noTermina) return noTermina;
  // "Seguimos a la espera del campo para empezar la limpieza".
  const para = z.slice(a, b).match(ESPERA_PARA);
  if (!para) return null;
  const desde = a + para.index;
  const tras = desde + para[0].length;
  const cuales = piezas.filter((x) => x.k === 'act' && x.o >= tras && x.fin <= b && abierta(x.v));
  const r = [desde + para[0].indexOf(para[1], para[0].search(/espera/)), tras - para[2].length];
  const falta = cuales.length ? loQueFalta(r, ctx, true) : null;
  if (!falta) return null;
  const [ini, fin] = orillas(ctx.texto, desde, cuales.at(-1).fin);
  return { tramos: [[ini, fin]], lecturas: cuales.map((x) => ({ op: { o: 'enespera', t: x.v, ...falta }, causa: { i: r[0], l: r[1] - r[0] }, ini, fin, v: { i: ini, l: para[0].match(/^.*?espera(?:ndo)?/)[0].length }, dicha: { i: x.o, l: x.fin - x.o } })) };
}
// "Bruno no podrá terminar el script del segundo informe, por lo que estamos a la
// espera": ese informe espera el script de Bruno.
const NO_TERMINA = new RegExp(`\\b${AUN}no\\s+(?:(?:se|le|les|nos)\\s+)?(?:puede|pueden|podra|podran|podremos|pudo|pudieron|podia|logro|logra|lograra|alcanzo\\s+a|alcanza\\s+a|alcanzara\\s+a|llega\\s+a|llegara\\s+a|va\\s+a\\s+(?:poder|alcanzar\\s+a)|ha\\s+podido)\\s+(?:terminar|acabar|cerrar|completar|concluir|finalizar|entregar|culminar|tener(?:\\s+list[oa]s?)?)(?:l[oa]s?)?\\b`);
function sinTerminar([a, b], { z, texto, piezas, plan, lector }, abierta) {
  const m = z.slice(a, b).match(NO_TERMINA);
  if (!m) return null;
  const i = a + m.index;
  const tras = i + m[0].length;
  const espera = z.slice(tras, b).match(A_LA_ESPERA);
  const quien = piezas.filter((x) => x.k === 'per' && x.o >= a && x.fin <= i).at(-1);
  if (!espera || !quien) return null;
  const corte = z.slice(tras, tras + espera.index).search(HASTA_AHI);
  const fin = tras + (corte < 0 ? espera.index : corte);
  const suya = piezas.filter((x) => x.k === 'act' && x.o >= tras && x.fin <= fin && abierta(x.v)).at(-1) ?? piezas.filter((x) => x.k === 'act' && x.fin <= quien.o && abierta(x.v)).at(-1);
  if (!suya) return null;
  // "El script del segundo informe": lo que falta va delante de la actividad.
  const cortes = suya.o < tras ? [] : [...z.slice(tras, fin).matchAll(/\s+del?\s+/g)].map((c) => [tras + c.index, tras + c.index + c[0].length - 1]);
  const corta = cortes.find(([, d]) => lector.acts(z.slice(d, fin), plan).some((x) => x.t.id === suya.v));
  const parte = corta && texto.slice(tras, corta[0]).trim();
  const nombre = plan.t.find((x) => x.id === suya.v).n;
  const lo = { el: 'lo', la: 'la', los: 'los', las: 'las' }[con(nombre).split(' ')[0]] ?? 'lo';
  const fecha = piezas.find((x) => x.k === 'fec' && !x.f?.pas && x.o >= tras && x.fin <= b);
  const hasta = tras + espera.index + espera[0].length;
  const [desde, final] = orillas(texto, quien.o, hasta);
  return {
    tramos: [[desde, final]],
    lecturas: [{ op: { o: 'enespera', t: suya.v, de: quien.v, q: parte || `que ${lo} termine`, ...(fecha ? { v: fecha.v } : {}) }, causa: { i: tras, l: suya.o >= tras ? Math.max(0, suya.o - tras) : 0 }, ini: desde, fin: final, v: { i, l: m[0].trimEnd().length }, dicha: { i: suya.o, l: suya.fin - suya.o } }],
  };
}

// "De ello depende el informe", "el informe depende de eso": espera lo que se
// acaba de decir (`deLoAnterior`, que se completa al leer la nota entera).
const DE_ESO = '(?:ell[oa]s?|es[oa]s?|est[oae]s?|(?:lo|la|el)\\s+cual(?:es)?)';
const DE_ESO_DEPENDE = new RegExp(`\\b(?:y\\s+)?de\\s+${DE_ESO}\\s+(dep[a-z]{3,7})\\b`);
const DEPENDE_DE_ESO = new RegExp(`\\b(dep[a-z]{3,7})\\s+de\\s+${DE_ESO}\\b(?!\\s+[a-z])`);
const dice = (w) => ['depende', 'dependen', 'dependera', 'dependeran'].some((x) => dist(w, x, 2) <= 2);
function dependeDeEso([a, b], { z, texto, piezas, plan }) {
  const delante = z.slice(a, b).match(DE_ESO_DEPENDE);
  const m = delante ?? z.slice(a, b).match(DEPENDE_DE_ESO);
  if (!m || !dice(m[1])) return null;
  const i = a + m.index;
  const tras = i + m[0].length;
  const cuales = piezas.filter((x) => x.k === 'act' && (delante ? x.o >= tras && x.fin <= b : x.o >= a && x.fin <= i) && plan.t.some((t) => t.id === x.v && !t.hecho));
  if (!cuales.length) return null;
  const [ini, fin] = orillas(texto, Math.min(i, cuales[0].o), Math.max(tras, cuales.at(-1).fin));
  const v = { i: a + m.index + m[0].indexOf(m[1]), l: m[1].length };
  return { tramos: [[ini, fin]], lecturas: [...new Map(cuales.map((x) => [x.v, x])).values()].map((x) => ({ op: { o: 'enespera', t: x.v }, deLoAnterior: true, ini, fin, v, dicha: { i: x.o, l: x.fin - x.o } })) };
}
const ESPERA_PARA = /\b(?:(?:estamos|quedamos|seguimos|sigue|esta|queda)\s+)?(?:a\s+la\s+espera\s+de|en\s+espera\s+de|esperando)(l?\s+[^,.;\n]+?)(\s+para\s+(?:poder\s+)?(?:empezar|iniciar|comenzar|arrancar|avanzar|hacer|continuar|seguir)(?:\s+(?:con|en|a\s+hacer))?\b)/;

// "Las demás se atrasan un día, menos el informe y lo que sigue".
function deVarias([a, b], ctx) {
  const { z, piezas, lector } = ctx;
  const salida = [];
  for (const m of z.slice(a, b).matchAll(DE_VARIAS)) {
    const ini = a + m.index;
    let fin = ini + m[0].length;
    const k0 = diasDe(m[3], lector);
    if (!k0) continue;
    // "…se atrasa una semana para el informe": habla de otra cosa.
    if (/^\s+(?:para|en|a)\s+(?:el|la|los|las)\s/.test(z.slice(fin, b)) && !new RegExp(`^\\s+(?:para|a)\\s+(?:el\\s+)?(?:${DL}|\\d)`).test(z.slice(fin, b))) continue;
    // "…y las demás también una semana": hacia donde fue lo anterior.
    const hacia = DICE_HACIA_DONDE.test(m[0]) ? m[0] : [...z.slice(0, ini).matchAll(/\b(?:adelant|retroced|atras|retras|corr|alarg|mov|muev|pas)[a-z]*/g)].at(-1)?.[0] ?? '';
    const k = ATRAS.test(hacia) || ATRAS.test(m[0]) ? -k0 : k0;
    const v = { i: ini, l: m[0].length - m[3].length - (m[0].slice(0, -m[3].length).match(/\s*$/)[0].length) };
    const f = { i: fin - m[3].length, l: m[3].length };
    const menos = z.slice(fin, b).match(new RegExp(`^${MENOS}`)) ?? null;
    // "Menos el informe, todo lo demás se atrasa un día".
    const delante = !menos && z.slice(a, ini).match(new RegExp(`(?:^|\\s)(?:menos|excepto|salvo)\\s+([^,.;]+),\\s*$`));
    const [ma, mb] = menos ? [fin + menos[0].length, b] : delante ? [ini - delante[0].length, ini] : [0, 0];
    const fuera = piezas.filter((x) => x.k === 'act' && x.o >= ma && x.fin <= mb);
    const conLoQueSigue = mb > ma && Y_LO_QUE_SIGUE.test(z.slice(ma, mb));
    if (menos) fin = conLoQueSigue ? ma + z.slice(ma, mb).search(Y_LO_QUE_SIGUE) + z.slice(ma, mb).match(Y_LO_QUE_SIGUE)[0].trimEnd().length : fuera.at(-1)?.fin ?? fin;
    const desde = delante ? ini - delante[0].length : ini;
    const op = { o: 'siguen', v: m[1] ? 'todos' : 'igual', ...(m[2] && /^tod[oa]s?\s/.test(m[2]) ? { todo: true } : {}), k, ...(fuera.length ? { menos: [...new Set(fuera.map((x) => x.v))] } : {}), ...(conLoQueSigue ? { conLoQueSigue: true } : {}) };
    salida.push({ op, ini: desde, fin, v, f: { v: { k }, i: f.i - desde, l: f.l }, fuera: fuera.map((x) => ({ i: x.o, l: x.fin - x.o, t: x.v })) });
  }
  return salida;
}

// "El campo pasa al 27, menos la supervisión": la supervisión se queda donde está.
const SALVO = new RegExp(`${MENOS}(?!mal\\b)`);
function salvoEsas([a, b], { z, piezas }) {
  const m = z.slice(a, b).match(SALVO);
  if (!m || !piezas.some((x) => /^(?:fec|dur)$/.test(x.k) && x.o >= a && x.fin <= a + m.index)) return null;
  const i = a + m.index;
  const suyas = piezas.filter((x) => x.k === 'act' && x.o >= i + m[0].length && x.fin <= b);
  // Solo actividades: "menos la supervisión, que termina el 30" dice otra cosa.
  const resto = suyas.reduceRight((t, x) => t.slice(0, x.o - i) + t.slice(x.fin - i), z.slice(i, b)).slice(m[0].length);
  return suyas.length && !resto.replace(/\b(?:el|la|los|las|y|ni|de|del)\b/g, '').trim() ? { ini: a, i, fin: b, ids: [...new Set(suyas.map((x) => x.v))] } : null;
}

// "Rosa tiene exámenes hasta el 8", "Bruno sale temprano los martes por clases":
// dice por qué alguien no está, no qué hay que hacer.
const SU_TIEMPO = /\b(?:examen(?:es)?|clases|vacaciones|permiso|descanso\s+medico|licencia|cita\s+medica|enferm[oa]s?|viaja|viajara|viaje|mudanza|mudando)\b/;
const LO_GESTIONA = /\b(?:ped|pid|solicit|gestion|tramit|entreg|envi|mand|prepar|coordin|organiz|revis)[a-z]*\b/;
function deSuTiempo([a, b], { z, piezas, equipo }) {
  const dicho = z.slice(a, b);
  if (!SU_TIEMPO.test(dicho) || LO_GESTIONA.test(dicho)) return false;
  const suyas = piezas.filter((x) => x.o >= a && x.fin <= b);
  const quien = suyas.find((x) => x.k === 'per');
  return Boolean(quien) && equipo.includes(quien.v) && !z.slice(a, quien.o).trim() && !suyas.some((x) => x.k === 'act');
}

// Lo leído, con posiciones en el texto recibido, el texto que falta leer y, en
// `salvo`, lo que una oración deja fuera de lo que mueve.
export function leerPremisas(texto, { lector, plan, equipo, hoy, dif, mas }) {
  const z = nor(texto);
  DE_VARIAS.lastIndex = 0;
  if (!/\bno\s+(?:se\s+)?p[ou]|\bespera|\bdep[a-z]{3}/.test(z) && !PARECE_ENCARGO.test(z) && !PARECE_CADA_FECHA.test(z) && !PARECE_ARREGLO.test(z) && !PARECE_RECLAMO.test(z) && !SU_TIEMPO.test(z) && !PARECE_PLAZO.test(z) && !SALVO.test(z) && !new RegExp(DE_VARIAS.source).test(z)) return { lecturas: [], resto: texto, salvo: [] };
  const ctx = { z, texto, plan, lector, equipo, hoy, dif, mas, piezas: lector.piezas(plan, texto, plan) };
  const lecturas = [];
  const salvo = [];
  let resto = texto;
  const tapar = (i, j) => { resto = resto.slice(0, i) + resto.slice(i, j).replace(/[^\n]/g, ' ') + resto.slice(j); };
  let i = 0;
  const anteriores = [];
  let reclamo = null;
  for (const m of `${texto}\n`.matchAll(/[.;!?](?=\s)|\n/g)) {
    const oracion = [i, m.index];
    i = m.index + 1;
    if (!z.slice(...oracion).trim()) continue;
    if (deSuTiempo(oracion, ctx)) { tapar(...oracion); continue; }
    const anterior = anteriores.at(-1);
    // "Rosa encontró un error, Bruno lo corrige hoy y mañana se envía".
    const vuelve = trasEnviar(oracion, ctx, reclamo);
    if (vuelve) { lecturas.push(...vuelve.lecturas); vuelve.tramos.forEach((t) => tapar(...t)); }
    reclamo = vuelve ? { ...vuelve.reclamo, quedan: vuelve.reclamo.quedan ?? 2 } : reclamo?.quedan > 1 ? { ...reclamo, quedan: reclamo.quedan - 1 } : null;
    if (vuelve) { anteriores.push(oracion); continue; }
    const entera = plazoDelCliente(oracion, ctx, anteriores) ?? enEspera(oracion, ctx, anteriores) ?? dependeDeEso(oracion, ctx) ?? encargo(oracion, ctx, anterior) ?? arreglo(oracion, ctx, anterior) ?? acuerdoDeDia(oracion, ctx, anterior) ?? seQueda(oracion, ctx) ?? cadaUnaConSuFecha(oracion, ctx);
    anteriores.push(oracion);
    if (entera) { lecturas.push(...entera.lecturas); entera.tramos.forEach((t) => tapar(...t)); continue; }
    const pregunta = soloPregunta(oracion, ctx);
    if (pregunta) tapar(...pregunta);
    const varias = deVarias(oracion, ctx);
    for (const x of varias) { lecturas.push(x); tapar(x.ini, x.fin); }
    const queda = varias.length ? null : salvoEsas(oracion, ctx);
    if (queda) { salvo.push(queda); tapar(queda.i, queda.fin); }
  }
  return { lecturas, resto, salvo };
}

// "Lo que sigue" es de lo último que cambió antes en la nota; sin nada antes, de
// lo último que se nombró.
const CAMBIA = new Set(['mover', 'fin', 'ini', 'hecho', 'riesgo']);
export function conLoDeAntes(lecturas, capsulas) {
  return lecturas.flatMap((x) => {
    if (x.op.o !== 'siguen' || x.op.v === 'todos' || x.op.t) return [x];
    const t = lecturas.filter((y) => y.ini < x.ini && (CAMBIA.has(y.op.o) || (y.op.o === 'duda' && CAMBIA.has(y.op.c.o)))).at(-1)?.op.t ?? capsulas.filter((c) => c.k === 'act' && c.i < x.ini).at(-1)?.v;
    return t ? [{ ...x, op: { ...x.op, t } }] : [];
  });
}
