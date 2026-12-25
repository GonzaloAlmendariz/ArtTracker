// Lo que se dice en una reunión y no es una actividad del plan (R22 y R35, 25
// dic): un entregable por su nombre, la próxima reunión, lo que enviará el cliente,
// una aprobación o un tema que queda para después. Siempre se propone: nada cambia
// hasta confirmarlo con Tab o con un toque.
import { leerTituloDeEvento } from '../evento-escrito.js';
import { raizDe, VACIAS } from './actividades.js';
import { aIso, deIso } from './dias.js';
import { may, nor } from './palabras.js';

const HASTA = 3;
const ORACION = /[^.;\n]+(?:\.(?=\S)[^.;\n]*)*/g;
const NO_ES_SEGURO = /(?:^|\s)(?:no|ni|nunca|falta|faltan|si|cuando|apenas|quizas?|tal ?vez|podria|puede|depende|antes de|espera(?:mos|ndo)?|pendiente)(?=[\s,]|$)|\?/;
const PASA_A_OTRO_DIA = /(?:^|\s)((?:se\s+)?(?:pasa|pasan|mueve|mueven|corre|corren|atrasa|adelanta|posterga|reprograma|entrega|entregan|entregara|envia|enviara|va|van|queda|quedan|sale|sera)|es)(?=\s+(?:para\s+)?(?:al?\s|el\s|este\s|hasta\s|manana))/;
const APROBADO = /(?:^|\s)(aprobo|aprobaron|aprobad[oa]s?|visto bueno|dio (?:el|su) (?:ok|visto bueno|conformidad)|dio por (?:bueno|buena|aprobado|aprobada))(?=[\s,:]|$)/;
const DEL_CLIENTE = /(?:^|\s)(?:cliente|contraparte)(?=[\s,]|$)/;

// ── Un entregable por su nombre ─────────────────────────────────────────────
const palabrasDe = (t) => (nor(t).match(/[a-zñ]{3,}|\d+/g) ?? []).filter((w) => !VACIAS.has(w) || w === 'version').map((w) => (/\d/.test(w) ? w : raizDe(w)));
// "Reporte de control de calidad: rechazos por encuestador" se dice sin lo que
// sigue a los dos puntos.
const cortoDe = (nombre) => String(nombre ?? '').split(/\s*:\s/)[0].replace(/\s*\([^)]*\)/g, '');

// Los entregables que nombra la frase, del que más se parece al que menos:
// { cuales, desde, hasta, seguro }. La mención empieza por la primera palabra del
// nombre; las demás y el número desempatan. `seguro`: se dijo más de una palabra.
export function entregablesDichos(frase, entregables) {
  const dichas = [...nor(frase).matchAll(/[a-zñ]{3,}|\d+/g)].map((m) => ({ i: m.index, l: m[0].length, r: /\d/.test(m[0]) ? m[0] : raizDe(m[0]) }));
  const todos = entregables.flatMap((e) => {
    const suyas = palabrasDe(cortoDe(e.n));
    const abre = dichas.findIndex((d) => d.r === suyas[0]);
    if (abre < 0) return [];
    // La mención sigue mientras las palabras sean de su nombre.
    const cubre = [dichas[abre]];
    for (const d of dichas.slice(abre + 1)) {
      const entre = nor(frase).slice(cubre.at(-1).i + cubre.at(-1).l, d.i);
      if (!suyas.includes(d.r) || !/^[\s,]*(?:(?:de|del|la|el|los|las|y|con|su|sus|semana|para)\s+)*$/.test(entre)) break;
      cubre.push(d);
    }
    // "Reporte de la semana 2" no es el de la semana 1.
    const numero = suyas.find((w) => /^\d+$/.test(w));
    const otro = numero && nor(frase).match(/(?:semana|version|parte)\s+(\d+)/)?.[1];
    if (otro && otro !== numero) return [];
    return [{ e, puntos: new Set(cubre.map((d) => d.r)).size, desde: cubre[0].i, hasta: cubre.at(-1).i + cubre.at(-1).l }];
  });
  const mejor = Math.max(0, ...todos.map((x) => x.puntos));
  const cuales = todos.filter((x) => x.puntos === mejor).slice(0, HASTA);
  return cuales.length ? { cuales: cuales.map((x) => x.e), desde: cuales[0].desde, hasta: cuales[0].hasta, seguro: mejor > 1 } : null;
}

function deEntregable(z, { desde, hasta, plan, capsulas, propias }) {
  if (!plan.ent?.length) return null;
  const dicho = entregablesDichos(z, plan.ent);
  if (!dicho) return null;
  // Con una sola palabra ("el informe") manda la actividad que ya se entendió.
  if (!dicho.seguro && propias.length) return null;
  const suya = (e) => e.t && propias.some((x) => x.op.t === e.t || x.opciones?.some((o) => o.t === e.t));
  const arma = (ops, verbo) => ({ ops, v: verbo, cubre: [dicho.desde, dicho.hasta] });
  const visto = z.match(APROBADO);
  if (visto && !NO_ES_SEGURO.test(z)) {
    const ops = dicho.cuales.flatMap((e) => {
      const deCliente = DEL_CLIENTE.test(z);
      if (e.conforme && (deCliente || !e.revisa)) return [{ o: 'ent', que: 'conforme', id: e.id }];
      return e.revisa && !deCliente ? [{ o: 'ent', que: 'visto', id: e.id }] : [];
    });
    // Todavía no se envió o ya tiene su visto bueno: queda como texto, sin preguntar
    // por una actividad que se llama parecido.
    if (!ops.length && (!dicho.seguro || dicho.cuales.some(suya))) return null;
    return arma(ops, { i: visto.index + visto[0].indexOf(visto[1]), l: visto[1].length });
  }
  const pasa = z.match(PASA_A_OTRO_DIA);
  const fecha = pasa && capsulas.filter((c) => c.k === 'fec' && Number.isFinite(c.v) && c.i >= desde + pasa.index && c.i < hasta).at(-1);
  if (!fecha || NO_ES_SEGURO.test(z)) return null;
  // Si la actividad que lo entrega ya se entendió, moverla lo mueve también.
  const ops = dicho.cuales.filter((e) => !e.entregado && !suya(e) && e.v !== fecha.v).map((e) => ({ o: 'ent', que: 'fecha', id: e.id, v: fecha.v }));
  return ops.length ? arma(ops, { i: pasa.index + pasa[0].indexOf(pasa[1]), l: pasa[1].length }) : null;
}

// ── La próxima reunión ──────────────────────────────────────────────────────
const CITA = /^\s*(?:y\s+)?((?:(?:la|una|el)\s+)?(?:(?:proxima|siguiente)\s+)?(reunion|presentacion|llamada|videollamada|taller)\b.*?)\s+(es|sera|queda(?:\s+para)?|se\s+hace|la\s+hacemos|va)\s+(?=(?:para\s+)?(?:el|este|manana|hoy|a\s+las)\b)/;
function deCita(z, texto, { plan, hoy }) {
  const m = z.match(CITA);
  if (!m || NO_ES_SEGURO.test(z)) return null;
  const leida = leerTituloDeEvento(texto.slice(m.index + m[0].length), { hoy: aIso(hoy) });
  // Sin hora solo se agenda lo que se llamó reunión: "la presentación es el 20"
  // suele ser la entrega.
  if (!leida?.fecha || leida.recurrencia || (!leida.horaInicio && m[2] !== 'reunion')) return null;
  const inicio = m[0].indexOf(m[1]);
  const titulo = may(texto.slice(inicio, inicio + m[1].length).replace(/^(?:la|una|el)\s+/i, '').replace(/^(?:pr[oó]xima|siguiente)\s+/i, ''));
  const v = deIso(leida.fecha);
  // Ya está en el calendario.
  if (plan.citas?.some((c) => c.v === v && (!leida.horaInicio || c.hora === leida.horaInicio))) return null;
  const verbo = m[0].lastIndexOf(m[3]);
  return { ops: [{ o: 'cita', q: titulo, v, ...(leida.horaInicio ? { hora: leida.horaInicio, hasta: leida.horaFin } : {}) }], v: { i: verbo, l: m[3].length } };
}

// ── Un tema para la siguiente ───────────────────────────────────────────────
const DESPUES = /(?:^|\s)(?:en|para)\s+(?:la\s+)?(?:(?:proxima|siguiente)(?:\s+reunion)?|otra\s+reunion|reunion\s+(?:que\s+viene|siguiente))\s*$/;
const SE_VE = /^\s*(?:(?:lo|la|eso)\s+)?((?:vemos|veremos|conversamos|conversaremos|hablamos|hablaremos|tratamos|trataremos|definimos|definiremos|retomamos|dejamos|queda|quedan|se\s+(?:ve|vera|conversa|conversara|trata|tratara|define|definira|deja|retoma)))\s+/;
function deTema(z, texto) {
  const cola = z.match(DESPUES);
  const m = cola && z.slice(0, cola.index).match(SE_VE);
  if (!m) return null;
  const q = texto.slice(m[0].length, cola.index).trim()
    .replace(/^(?:pendiente\s+)?(?:el\s+tema\s+(?:de\s+la|de\s+los|de\s+las|del|de)|lo\s+(?:de\s+la|de\s+los|de\s+las|del|de)|(?:de|sobre)\s+(?:la|los|las|el)|sobre|del?|la|el|los|las)\s+/i, '').replace(/[\s,:]+$/, '');
  return q.length > 2 ? { ops: [{ o: 'tema', q: may(q) }], v: { i: z.indexOf(m[1]), l: m[1].length } } : null;
}

// ── Lo que enviará el cliente ───────────────────────────────────────────────
const ENVIA = /(?:^|\s)(enviara|enviaran|envia|envian|mandara|mandaran|manda|mandan|entregara|entregaran|nos\s+(?:pasa|pasara|pasan|pasaran|envia|enviara|manda|mandara)|hara\s+llegar)\s+/;
const DE_FUERA = /^\s*(?:y\s+)?(?:(?:el|la|los|las)\s+)?(cliente|contraparte|oficina|municipio|municipalidad|ministerio|universidad|colegio|empresa|direccion|gerencia)(?=\s|$)/;
function deEnvio(z, texto, { desde, hasta, plan, capsulas }) {
  const m = z.match(ENVIA);
  if (!m || NO_ES_SEGURO.test(z)) return null;
  const quien = z.slice(0, m.index).trim();
  const conocido = plan.fuera?.some((f) => nor(f) === quien.replace(/^(?:el|la|los|las)\s+/, ''));
  if (!DE_FUERA.test(quien) && !conocido) return null;
  const abre = m.index + m[0].length;
  const fecha = capsulas.filter((c) => c.k === 'fec' && Number.isFinite(c.v) && c.i >= desde + abre && c.i < hasta).at(-1);
  if (!fecha) return null;
  const q = texto.slice(abre, fecha.i - desde).replace(/\s+(?:(?:para|a\s+m[aá]s\s+tardar|hasta)\s*)?(?:el\s*|este\s*)?$/i, '').replace(/^(?:el|la|los|las|sus?|una?)\s+/i, '').trim();
  if (q.length < 3 || plan.e?.some((e) => nor(e.n) === nor(q))) return null;
  const de = texto.slice(0, m.index).trim().replace(/^y\s+/i, '').replace(/^(?:el|la|los|las)\s+/i, '');
  return { ops: [{ o: 'espera', q: may(q), de: may(de), v: fecha.v }], v: { i: m.index + m[0].indexOf(m[1]), l: m[1].length } };
}

// "Aprobado el cuestionario", y no es un entregable: es una decisión.
function deAprobacion(z, texto) {
  return /^\s*(?:queda\s+|quedo\s+)?aprobad[oa]s?\s+(?:el|la|los|las)\s+\S/.test(z) && !NO_ES_SEGURO.test(z)
    ? { ops: [{ o: 'dec', q: may(texto.trim()) }], v: { i: z.search(/aprobad/), l: z.match(/aprobad[oa]s?/)[0].length } } : null;
}

const mismaOpcion = (a) => (o) => o.o === a.o && (a.id == null || o.id === a.id);

// { lecturas, quita }: lo que se propone y lo que ya no vale de lo leído antes.
// `texto`: con las horas a la vista. `lecturas`: lo que ya se entendió.
export function dichoEnReunion(texto, { ini, fin, capsulas, lecturas, plan, hoy, anclas }) {
  const salida = [];
  const quita = new Set();
  const cubre = [];
  for (const m of texto.slice(ini, fin).matchAll(ORACION)) {
    const desde = ini + m.index + m[0].search(/\S|$/);
    const hasta = ini + m.index + m[0].trimEnd().length;
    if (hasta - desde < 8) continue;
    const t = texto.slice(desde, hasta);
    const z = nor(t);
    if (z.length !== t.length) continue;
    const suyas = lecturas.filter((x) => x.ini < hasta && desde < x.fin);
    const propias = suyas.filter((x) => x.op.o !== 'sobre' || x.op.igual);
    // Lo que se entendió con seguridad, o ya se contestó, manda.
    if (propias.some((x) => x.elegida || (x.op.o !== 'duda' && !(x.op.o === 'pend' && /^entregar$/.test(nor(x.op.q ?? '')))))) continue;
    const donde = { desde, hasta, plan, capsulas, propias, hoy };
    const dicho = deEntregable(z, donde) ?? (propias.length ? null : deCita(z, t, donde) ?? deTema(z, t) ?? deEnvio(z, t, donde) ?? deAprobacion(z, t));
    if (!dicho) continue;
    if (!dicho.ops.length) { suyas.forEach((x) => quita.add(x)); cubre.push([desde + dicho.cubre[0], desde + dicho.cubre[1]]); continue; }
    const suya = anclas.findLast((a) => a.i >= desde && a.i < hasta && (a.k === 'solo' || a.k === 'si') && a.o === dicho.ops[0].o);
    suyas.forEach((x) => quita.add(x));
    if (dicho.cubre) cubre.push([desde + dicho.cubre[0], desde + dicho.cubre[1]]);
    if (suya?.k === 'solo') continue;
    const ops = dicho.ops.map((o) => ({ ...o, ...(o.id ? {} : { id: `r${desde}` }) }));
    const x = { ini: desde, fin: hasta, v: { i: desde + dicho.v.i, l: dicho.v.l } };
    const elegida = suya && ops.find(mismaOpcion(suya));
    salida.push(elegida ? { ...x, op: elegida, elegida: true } : { ...x, op: { o: 'duda', id: ops[0].id, c: ops[0] }, opciones: ops });
  }
  return { lecturas: salida, quita, cubre };
}
