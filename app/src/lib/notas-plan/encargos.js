// Lo que se cuenta en dos partes: qué se pide y quién lo hace, o qué se pregunta
// y en qué se quedó.
//   "La Municipalidad pide una comparación con el año anterior, por lo que le
//   pedí a Bruno que la haga para el 22."
//   "Preguntan si pueden tener la base antes, por lo que quedamos en el viernes."

const PIDE = /\b(?:pide|piden|pidio|pidieron|solicita|solicitan|solicito|solicitaron|quiere|quieren|necesita|necesitan|requiere|requieren)\b/g;
const COSA = /\b(?:(?:un|una|unos|unas)\s+(?=[a-zñ]{4})|(?<=^\s+(?:que\s+se\s+)?)(?=[a-zñ]{2,}(?:ar|er|ir)\b))/g;
const HASTA_AHI = /[,.;:\n]|\s+(?:por\s+lo\s+(?:que|cual)|lo\s+(?:que|cual)|que\s+no|porque|ya\s+que|asi\s+que|entonces|para\s+(?:que|el\s+\d|el\s+(?:lunes|martes|miercoles|jueves|viernes))|y\s+(?:se|le|lo|la|los|las|ya)|pero)\b/;
const HAGA = '(?:haga|hagan|prepare|preparen|elabore|arme|realice|trabaje|vea|saque|tenga)';
const HARA = '(?:hara|haran|hace|hacen|preparara|prepara|elaborara|elabora|armara|arma|realizara|realiza|trabajara|trabaja|vera)';
// Antes del nombre: "se la encargué a", "la hará"; después: "se encargará de hacerla".
const ENCARGA_A = /\b(?:y\s+)?se\s+l[oa]s?\s+(?:pedi|pido|pedimos|encargue|encargo|encargamos|deje|dejo|dejamos|asigne|asigno|asignamos)\s+a\s+$/;
const PIDE_A = /\b(?:le\s+)?(?:pedi|pido|pedimos|encargue|encargo|encargamos)\s+a\s+$/;
const QUE_LO_HAGA = new RegExp(`^\\s+que\\s+(?:(?:me|nos)\\s+)?l[oa]s?\\s+${HAGA}\\b`);
const LO_HARA = new RegExp(`\\b(?:l[oa]s?|eso|esto)\\s+(?:va\\s+a\\s+hacer|${HARA})\\s+$`);
const SE_ENCARGA = /^\s+(?:se\s+(?:encarga|encargara|ocupa|ocupara|hace\s+cargo|hara\s+cargo)|(?:queda|quedara|esta|estara)\s+a\s+cargo)(?:\s+de\s+(?:(?:hacer|preparar|elaborar|armar|realizar)l[oa]s?|ell[oa]s?|eso|esto))?(?=\s*(?:[,.;]|$)|\s+(?:para|hasta|el)\s)/;

// Lo pedido: { i, fin, q } con el primer lugar de lo dicho y su nombre.
function loPedido([a, b], { z, texto, piezas, equipo }) {
  const pide = [...z.slice(a, b).matchAll(PIDE)].at(-1);
  if (!pide) return null;
  const tras = a + pide.index + pide[0].length;
  const cosa = [...z.slice(tras, b).matchAll(COSA)].at(-1);
  if (!cosa) return null;
  const desde = tras + cosa.index + cosa[0].length;
  const corte = z.slice(desde, b).search(HASTA_AHI);
  const fin = corte < 0 ? b : desde + corte;
  // "Pide un informe": si es una actividad del plan, no es un pendiente nuevo.
  const primera = z.slice(desde, fin).match(/^\S+/)?.[0].length ?? 0;
  if (!primera || piezas.some((x) => x.k === 'act' && x.o <= desde + primera && x.fin > desde)) return null;
  const quien = piezas.filter((x) => x.k === 'per' && x.o >= a && x.fin <= a + pide.index).at(-1);
  if (quien && equipo.includes(quien.v)) return null;
  const q = texto.slice(desde, fin).replace(/\s+/g, ' ').trim();
  return { i: quien?.o ?? a + pide.index, fin, q: `${q[0].toUpperCase()}${q.slice(1)}${quien ? ` para ${quien.v}` : ''}` };
}

// "…y se la encargué a Bruno para el 22": lo pedido, con su responsable y su día.
export function encargo([a, b], ctx, anterior) {
  const { z, piezas, equipo } = ctx;
  for (const x of piezas) {
    if (x.k !== 'per' || x.o < a || x.fin > b || !equipo.includes(x.v)) continue;
    const [antes, despues] = [z.slice(a, x.o), z.slice(x.fin, b)];
    const pidiendo = antes.match(PIDE_A);
    const delante = antes.match(ENCARGA_A) ?? antes.match(LO_HARA) ?? (pidiendo && QUE_LO_HAGA.test(despues) ? pidiendo : null);
    const detras = pidiendo ? despues.match(QUE_LO_HAGA) : delante ? null : despues.match(SE_ENCARGA);
    if (!delante && !detras) continue;
    const i = delante ? a + delante.index : x.o;
    const pedido = loPedido([a, i], ctx) ?? (anterior && loPedido(anterior, ctx));
    if (!pedido) continue;
    let fin = x.fin + (detras?.[0].length ?? 0);
    const dia = piezas.find((y) => y.k === 'fec' && !y.f?.pas && y.o >= fin && y.fin <= b && !/[,;:]/.test(z.slice(fin, y.o)));
    if (dia) fin = dia.fin;
    const v = delante ? { i, l: delante[0].trimEnd().length } : { i: x.fin + despues.search(/\S/), l: detras[0].trim().length };
    return {
      tramos: [[pedido.i, pedido.fin], [i, fin]],
      lecturas: [{ op: { o: 'pend', q: pedido.q, r: x.v, ...(dia ? { v: dia.v } : {}) }, ini: pedido.i, fin, v, ...(dia ? { f: { v: dia.v, i: dia.o - pedido.i, l: dia.fin - dia.o } } : {}) }],
    };
  }
  return null;
}

// "…por lo que quedamos en el viernes 15": ese día es de lo que se venía hablando.
const SE_LA_DAMOS = '(?:(?:se|le|les)\\s+)?(?:l[oa]s?\\s+)?(?:sea|seria|sera|sale|salga|(?:envi|entreg|mand|pas|comparti)[a-z]{1,6}|dar[a-z]{1,4}|tendr[a-z]{1,4})(?:l[oa]s?)?';
const QUEDAMOS = new RegExp(`\\b(?:quedamos|quedo|acordamos|acorde|coordinamos|se\\s+(?:quedo|acordo|coordino))\\s+(?:en\\s+)?(?:(?:que\\s+)?${SE_LA_DAMOS}\\s+)?(?:para\\s+)?(?:el\\s+)?$`);
export function acuerdoDeDia([a, b], ctx, anterior) {
  const { z, piezas, plan } = ctx;
  const abierta = (x) => x.k === 'act' && plan.t.some((t) => t.id === x.v && !t.hecho);
  for (const dia of piezas) {
    if (dia.k !== 'fec' || dia.f?.pas || dia.o < a || dia.fin > b || !/^\s*(?:$|[,.;]|(?:porque|ya\s+que|pues|para\s+que|con)\b)/.test(z.slice(dia.fin, b))) continue;
    const m = z.slice(a, dia.o).match(QUEDAMOS);
    if (!m) continue;
    const i = a + m.index;
    const en = ([p, q]) => piezas.find((x) => abierta(x) && x.o >= p && x.fin <= q);
    const act = en([a, i]) ?? (anterior && !z.slice(a, i).trim() ? en(anterior) : null);
    if (!act) continue;
    const ini = act.o < a ? anterior[0] + z.slice(...anterior).search(/\S/) : a + z.slice(a, b).search(/\S/);
    return { tramos: [[ini, dia.fin]], lecturas: [{ op: { o: 'fin', t: act.v, v: dia.v }, entera: true, ini, fin: dia.fin, v: { i, l: m[0].trimEnd().match(/^(?:se\s+)?\S+/)[0].length }, f: { v: dia.v, i: dia.o - ini, l: dia.fin - dia.o } }] };
  }
  return null;
}

// "Hablé con Bruno y se queda con el informe", "Bruno se quedará con las tablas":
// cambia quién la tiene a cargo.
const SE_QUEDA = /\b(?:(?:el|ella|quien)\s+)?(?:se\s+(?:(?:va\s+a\s+)?(?:queda|quedara|quedo|quedar)\s+(?:a\s+cargo\s+de|con)|(?:encarga|encargara|encargo|ocupa|ocupara)\s+de|(?:hace|hara|hizo)\s+cargo\s+de)|(?:asume|asumira|asumio)|(?<=\b(?:el|ella|quien)\s+)(?:hace|hara|lleva|llevara|trabaja|trabajara|ve|vera))\s+(?:(?:el|la|los|las)\s+)?$/;
export function seQueda([a, b], { z, piezas, equipo }) {
  for (const act of piezas) {
    if (act.k !== 'act' || act.o < a || act.fin > b || piezas.some((x) => x.k === 'fec' && x.o >= act.fin && x.fin <= b)) continue;
    const m = z.slice(a, act.o).match(SE_QUEDA);
    if (!m || /\bno\s+$/.test(z.slice(a, a + m.index))) continue;
    const i = a + m.index;
    const quien = piezas.filter((x) => x.k === 'per' && x.o >= a && x.fin <= i && equipo.includes(x.v)).at(-1);
    if (!quien || !/^[\s,]*(?:y\s*)?(?:(?:me\s+)?(?:dijo|dice|acepto)\s+que\s*)?$/.test(z.slice(quien.fin, i))) continue;
    return { tramos: [[quien.o, act.fin]], lecturas: [{ op: { o: 'resp', t: act.v, r: quien.v }, ini: quien.o, fin: act.fin, v: { i, l: m[0].trimEnd().replace(/\s+(?:el|la|los|las)$/, '').length } }] };
  }
  return null;
}

// "Carla preguntó por la entrega y le dije que todo sigue igual": preguntar no
// cambia nada ni es un encargo. Devuelve el tramo que solo pregunta.
const PREGUNTA = /^\s+(?:(?:me|nos|ya|tambien|hoy)\s+)*(?:pregunta|preguntan|pregunto|preguntaron|consulta|consultan|consulto|consultaron)\s+(?:por|si|sobre|cuando|como|para\s+cuando|a\s+que|en\s+que|que)\b/;
const HASTA_DONDE_PREGUNTA = /[,;:]|\b(?:por\s+lo\s+(?:que|cual)|asi\s+que|entonces|pero)\b|\by\s+(?=(?:le|les|ya|yo|quedamos|acordamos|todo|nada|se|sigue|va|nos|me)\b)/;
export function soloPregunta([a, b], { z, piezas }) {
  for (const x of piezas) {
    if (x.k !== 'per' || x.o < a || x.fin > b) continue;
    const m = z.slice(x.fin, b).match(PREGUNTA);
    if (!m) continue;
    const desde = x.fin + m[0].length;
    const corte = z.slice(desde, b).search(HASTA_DONDE_PREGUNTA);
    const fin = corte < 0 ? b : desde + corte;
    // "Pregunta si puede ser el 15": ese día sí importa.
    return piezas.some((y) => y.k === 'fec' && y.o >= desde && y.fin <= fin) ? null : [x.o, fin];
  }
  return null;
}
export const PARECE_ENCARGO = /\b(?:pregunt|consult|quedamos|quedo\s+en|acord|acorde|coordin|encarg|a\s+cargo|se\s+(?:va\s+a\s+)?(?:qued|ocup|hac|har|hiz)|asum|\b(?:el|ella|quien)\s+(?:hace|hara|llev|trabaj|ve\b|vera)|pedi\b|pido\b|pedimos|l[oa]s?\s+(?:hara|va\s+a|hace|prepar|elabor|arma|realiz|trabaj|vera))/;
