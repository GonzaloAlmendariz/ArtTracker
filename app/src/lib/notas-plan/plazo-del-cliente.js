// Lo que el cliente tiene para responder: "yo les mando la propuesta el 12 y
// ellos tienen hasta el viernes 15 para darme sus comentarios". Son dos pasos del
// plan: el envío es de quien escribe y el plazo es de los comentarios del cliente.
// Ese plazo nunca mueve el envío ni la actividad entera.
import { sinAclaracion } from './actividades.js';
import { nor } from './palabras.js';
import { loEsperamos, suRevision } from './quien-revisa.js';

const RESPUESTA = '(?:comentarios?|observaci(?:on|ones)|decisi(?:on|ones)|respuestas?|retroalimentacion|feedback|aprobacion|visto\\s+bueno|conformidad|correcciones|sugerencias)';
const DAR = '(?:dar|mandar|enviar|pasar|hacer|remitir|entregar|compartir|devolver|tener|dejar)(?:me|nos|les?)?';
const RESPONDER = '(?:revisar|responder|contestar|comentar|observar|decidir|aprobar|validar|opinar|elegir|ver|evaluar)(?:me|nos|l[oa]s?)*';
const QUE_RESPONDA = '(?:revisen?|respondan?|contesten?|comenten?|observen?|decidan?|aprueben?|validen?|vean?|elijan?|evaluen?)';
const DEN = '(?:den?|manden?|envien?|pasen?|hagan?|remitan?|entreguen?|compartan?|devuelvan?)';
const SUS = '(?:(?:sus?|los|las|el|la|algun[oa]s?|un[oa]s)\\s+)?';
const PARA = new RegExp(`\\bpara\\s+(?:(?:${DAR}\\s+${SUS}${RESPUESTA}|${RESPONDER})|que\\s+(?:(?:me|nos|l[oa]s?)\\s+)*(?:${DEN}\\s+${SUS}${RESPUESTA}|${QUE_RESPONDA}))\\b`);
const TIENE = /\b(?:(?:les?\s+)?(?:tienen?|tendran?|tomaran?|toman?|cuentan?\s+con|pid(?:e|en|io|ieron)|necesitan?|necesitaran?|quieren?|piden)|les?\s+(?:doy|di|damos|dimos|dare|daremos|dejo|dejamos|quedan?)|se\s+les?\s+(?:da|dio|dara|dan))\b/g;
export const PARECE_PLAZO = PARA;
const ELLOS = /\b(?:ell[oa]s|el\s+cliente|les?)\b/;
const PIDE_MAS = /^(?:les?\s+)?(?:pid|necesit|quier)/;

// Lo que mando yo, o lo que "se manda": "le mando la propuesta el 12".
const MANDO = /\b(?:(?:yo\s+)?(?:(?:se\s+)?(?:les?|l[oa]s?)\s+)*(?:mando|envio|paso|entrego|remito|comparto|mandare|enviare|pasare|entregare|compartire|mandamos|enviamos|pasamos|entregamos|mandaremos|enviaremos|voy\s+a\s+(?:mandar|enviar|pasar|entregar)(?:les?|l[oa]s?)*|vamos\s+a\s+(?:mandar|enviar|pasar|entregar)(?:les?|l[oa]s?)*)|(?:se\s+)(?:(?:les?|l[oa]s?)\s+)*(?:manda|mandan|mandara|envia|envian|enviara|entrega|entregara|comparte)|sale|saldra)\b/;

const macroDe = (plan, id) => { const t = plan.t.find((x) => x.id === id); return t && plan.t.find((x) => x.id === (t.madre ?? t.id)); };
const envioDe = (plan, madre) => plan.t.filter((t) => t.madre === madre.id && /^envio\b/.test(nor(t.n))).sort((x, y) => y.b - x.b)[0] ?? null;
const palabras = (dicho) => nor(dicho).match(/[a-zñ]{5,}/g) ?? [];

// De qué se espera la respuesta: lo que se nombra, lo que se parece a "la
// propuesta" o, si no, todo lo que el cliente tiene por revisar.
function deQueSon([a, b], { z, plan, piezas, quien }, { fuera, anteriores }) {
  const deEsaPersona = (t) => { const suyos = plan.fuera.filter((n) => nor(t.n).includes(nor(n))); return !quien || !suyos.length || suyos.includes(quien); };
  const abiertas = plan.t.filter((t) => !t.madre).map((madre) => ({ madre, suya: suRevision(plan, madre.id), envio: envioDe(plan, madre) })).filter((x) => x.suya && !x.suya.hecho && deEsaPersona(x.suya));
  const nombradaEn = ([i, j]) => piezas.filter((x) => x.k === 'act' && x.o >= i && x.fin <= j && !(x.o >= fuera[0] && x.fin <= fuera[1])).map((x) => macroDe(plan, x.v)).filter(Boolean);
  // Cuántas palabras de lo dicho están en el nombre de la actividad y sus pasos.
  const suNombre = plan.fuera.flatMap(palabras);
  const dichas = palabras(z.slice(a, b)).filter((w) => !suNombre.includes(w) && !new RegExp(`^${RESPUESTA}$`).test(w));
  const cuantas = (madre) => { const nombre = plan.t.filter((t) => t === madre || t.madre === madre.id).flatMap((t) => palabras(sinAclaracion(t.n))); return dichas.filter((w) => nombre.includes(w)).length; };
  // "Los gráficos finales" no son "la propuesta de gráficos".
  const porNombre = plan.t.filter((t) => !t.madre && !t.hecho).map((madre) => ({ madre, k: cuantas(madre) })).sort((x, y) => y.k - x.k);
  const suelta = nombradaEn([a, b]);
  const aqui = suelta.length && porNombre[0]?.k > Math.max(porNombre[1]?.k ?? 0, ...suelta.map(cuantas)) ? [porNombre[0].madre] : suelta;
  const antes = aqui.length ? aqui : nombradaEn(anteriores.at(-1) ?? [a, a]);
  const nombradas = abiertas.filter((x) => antes.includes(x.madre));
  if (nombradas.length) return { cuales: nombradas, clara: true };
  // Se nombra una actividad que el plan no manda a revisar.
  if (aqui.length) return { cuales: [], madre: aqui.at(-1) };
  const parecidas = abiertas.map((x) => ({ ...x, k: cuantas(x.madre) })).filter((x) => x.k).sort((x, y) => y.k - x.k);
  if (parecidas.length) return { cuales: parecidas.filter((x) => x.k === parecidas[0].k), clara: parecidas.length === 1 || parecidas[0].k > parecidas[1].k };
  return { cuales: abiertas, clara: false };
}

// Una oración con el plazo: { tramos, lecturas }, o null.
export function plazoDelCliente([a, b], ctx, anteriores = []) {
  const { z, piezas, plan, equipo, mas } = ctx;
  const para = z.slice(a, b).match(PARA);
  if (!para) return null;
  const [pi, pf] = [a + para.index, a + para.index + para[0].length];
  const tiene = [...z.slice(a, b).matchAll(TIENE)].map((m) => ({ i: a + m.index, l: m[0].length, w: m[0] })).findLast((m) => m.i + m.l <= pi) ?? null;
  if (!tiene || /\bno\s+(?:(?:se|les?)\s+)?$/.test(z.slice(a, tiene.i)) || /[;]/.test(z.slice(tiene.i, pi))) return null;
  // Quién: el cliente por su nombre, "ellos", o a quien se le manda. Si lo último
  // que se nombra es alguien del equipo, el plazo es suyo.
  const gente = piezas.filter((x) => x.k === 'per' && x.o >= a && x.o < pi);
  const luego = /^les?\s|^se\s+l/.test(tiene.w) ? gente.find((x) => x.o > tiene.i) : null;
  const ultima = luego ?? gente.filter((x) => x.o < tiene.i).at(-1);
  const deFuera = ultima && !equipo.includes(ultima.v) ? ultima.v : null;
  if (ultima && !deFuera && !ELLOS.test(z.slice(ultima.fin, tiene.i + tiene.l))) return null;
  if (!ultima && !/n$|^les?\s|^se\s/.test(tiene.w) && !ELLOS.test(z.slice(a, tiene.i))) return null;
  // Hasta cuándo: una fecha, o cuántos días desde que se le envía.
  const suelto = z.slice(pf, b).search(/[,:]|\s(?:por\s+lo\s+(?:que|cual)|asi\s+que|y\s+(?:luego|despues|con\s+eso|yo|se|el|la|los|las)|entonces)\s/);
  const hasta = suelto < 0 ? b : pf + suelto;
  const plazo = piezas.filter((x) => (x.k === 'fec' ? !x.f?.pas && Number.isFinite(x.v) : x.k === 'dur' && x.v?.k) && x.o >= tiene.i + tiene.l && x.fin <= hasta);
  const fecha = plazo.filter((x) => x.k === 'fec').at(-1);
  const dias = fecha ? null : plazo[0];
  if (!fecha && !dias) return null;
  const { cuales, clara, madre } = deQueSon([a, hasta], { ...ctx, quien: deFuera }, { fuera: [pi, pf], anteriores });

  // "Yo le mando la propuesta el 12", dicho antes del plazo.
  const manda = z.slice(a, tiene.i).match(MANDO);
  const corte = z.slice(a, tiene.i).match(/(?<!\s)\s*,?\s*(?:\s(?:y|entonces|por\s+lo\s+que|asi\s+que|donde|pero)\s+)?(?:(?:ell[oa]s|el\s+cliente|(?:la|el)\s+[a-zñ]+|[a-zñ]+)\s+)?(?:que\s+)?$/);
  const finEnvio = a + corte.index;
  const dias0 = piezas.filter((x) => x.k === 'fec' && x.o >= a && x.fin <= finEnvio && Number.isFinite(x.v) && !x.f?.pas);
  const mio = manda && dias0.length === 1 && !gente.some((x) => x.o < a + manda.index && equipo.includes(x.v)) ? { i: a + manda.index, l: manda[0].length, fecha: dias0[0] } : null;

  const op = ({ suya, envio }) => {
    if (fecha) return { o: 'fin', t: suya.id, v: fecha.v };
    const desde = mio?.fecha.v ?? envio?.b;
    const extra = { o: 'mover', t: suya.id, k: dias.v.k };
    if (/\bmas\b/.test(z.slice(dias.o, dias.fin + 5)) || desde == null) return extra;
    return { o: 'fin', t: suya.id, v: mas(desde, dias.v.k), ...(PIDE_MAS.test(tiene.w) ? { o2: extra } : {}) };
  };
  const ops = cuales.map(op);
  const mismas = cuales.filter((x, i) => ops[i].o === 'fin' && ops[i].v === x.suya.b);
  const elegidas = mismas.length === 1 && !ops.some((x) => x.o2) ? mismas : cuales;
  const limpia = ({ o2, ...x }) => x;
  const dichas = elegidas.map((x) => op(x)).flatMap((x) => (x.o2 ? [limpia(x), x.o2] : [x]));
  const inicio = mio ? finEnvio + z.slice(finEnvio, b).search(/\S/) : a + z.slice(a, b).search(/\S/);
  const suyas = { entera: true, conSuFecha: true, ini: inicio, fin: hasta, v: { i: tiene.i, l: tiene.l }, f: { v: fecha?.v ?? dias.v, i: (fecha ?? dias).o - inicio, l: (fecha ?? dias).fin - (fecha ?? dias).o } };
  const lecturas = [];
  const tramos = [];
  // El plan no tiene ese paso: se espera su respuesta.
  if (!dichas.length) {
    if (!madre || !fecha) return null;
    return { tramos: [[tiene.i, hasta]], lecturas: [{ ...suyas, op: loEsperamos(plan, madre.id, deFuera ?? '', fecha.v) }] };
  }
  const una = elegidas.length === 1 ? elegidas[0] : null;
  const igual = una && dichas.length === 1 && mismas.includes(una);
  // El envío es de lo mismo, si no se nombró otra cosa.
  const loSuyo = una && (clara || igual) ? una.envio : null;
  if (mio && loSuyo && !loSuyo.hecho && piezas.every((x) => x.k !== 'act' || x.o < a || x.fin > finEnvio || macroDe(plan, x.v) === una.madre || igual)) {
    const ini = a + z.slice(a, b).search(/\S/);
    const mismoDia = loSuyo.b === mio.fecha.v;
    lecturas.push({ entera: true, conSuFecha: true, obvio: true, ini, fin: finEnvio, v: { i: mio.i, l: mio.l }, op: mismoDia ? { o: 'sobre', t: loSuyo.id, igual: true } : { o: 'fin', t: loSuyo.id, v: mio.fecha.v }, f: { v: mio.fecha.v, i: mio.fecha.o - ini, l: mio.fecha.fin - mio.fecha.o } });
    tramos.push([a, finEnvio]);
  }
  if (igual) lecturas.push({ ...suyas, obvio: true, op: { o: 'sobre', t: una.suya.id, igual: true } });
  else lecturas.push({ ...suyas, op: dichas[0], ...(una && clara && dichas.length === 1 ? { obvio: true } : { entre: dichas.slice(0, 3) }) });
  tramos.push([mio ? finEnvio : gente.length && ultima ? Math.min(ultima.o, tiene.i) : tiene.i, hasta]);
  return { lecturas, tramos };
}

// "La oficina responde sobre la propuesta el 14", "sus comentarios llegan el 18":
// si el plan ya tiene ese paso, cambia de día y no se anota otra espera. Y "la
// oficina envió sus comentarios" no es el envío de quien escribe.
const DE_ELLOS = new RegExp(`\\b${RESPUESTA}\\b|\\b(?:respond|contest|revis|coment|decid|aprueb|aprob|valid)[a-z]*\\b`);
const QUIZA = /\b(?:quizas?|tal\s+vez|capaz|podrian?|si\s+es\s+que|por\s+confirmar)\b/;
const ENVIARON = new RegExp(`^\\s*(?:ya\\s+)?(?:(?:me|nos|les?)\\s+)?(?:ya\\s+)?(?:envi|mand|pas|di|hiz|hici|comparti|entreg|remiti)[a-z]*\\s+${SUS}${RESPUESTA}\\b`);
export function deSuRespuesta(x, { texto, capsulas, plan, equipo }) {
  const z = nor(texto);
  const piezas = capsulas.map((c) => ({ ...c, o: c.i, fin: c.i + c.l }));
  const deFuera = piezas.filter((c) => c.k === 'per' && c.o >= x.ini && c.o < x.fin && !equipo.includes(c.v));
  if (/^(?:fin|hecho)$/.test(x.op.o)) {
    const suya = suRevision(plan, x.op.t);
    return suya && !suya.hecho && suya.id !== x.op.t && deFuera.some((c) => ENVIARON.test(z.slice(c.fin, x.fin))) ? null : x;
  }
  if (x.op.o !== 'espera' || !Number.isFinite(x.op.v) || !DE_ELLOS.test(z.slice(x.ini, x.fin)) || QUIZA.test(z.slice(x.ini, x.fin))) return x;
  const { cuales, clara } = deQueSon([x.ini, x.fin], { z, plan, piezas, quien: deFuera.at(-1)?.v ?? null }, { fuera: [x.ini, x.ini], anteriores: [] });
  // "Quedaron en responderme mañana": puede ser sobre cualquier otra cosa.
  if (!cuales.length || (!clara && !new RegExp(`\\b${RESPUESTA}\\b`).test(z.slice(x.ini, x.fin)))) return x;
  const { id: _, q: __, de: ___, ...op } = x.op;
  const ops = cuales.slice(0, 3).map(({ suya }) => ({ ...op, o: 'fin', t: suya.id }));
  if (cuales.length === 1 && cuales[0].suya.b === op.v) return { ...x, obvio: true, op: { o: 'sobre', t: ops[0].t, igual: true } };
  return { ...x, entera: true, conSuFecha: true, op: ops[0], ...(clara && ops.length === 1 ? { obvio: true } : { entre: ops }) };
}
