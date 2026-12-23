// Lo que se mueve en el cronograma se explica en una nota (dueño, 23 dic: "que
// solo acepte si escribo lo que moví como tal, porque tiene que ser recíproco al
// 100%"). La nota se lee con el lector de siempre y se ensaya su guardado: vale
// solo si el plan que resulta es el mismo que quedó en pantalla.
import { addDays, rangoMicro, responsablesDeActividad } from '../domain.js';
import { aplicarLote } from '../operaciones/index.js';
import { claveActividadCronograma } from '../schedule-critical.js';
import { MAX_CAMBIOS_DE_NOTA } from '../plan-de-nota.js';
import { conArticulo } from './completar.js';
import { aIso, deIso, pasoHasta } from './dias.js';
import { leerDocumento, fijasDe } from './documento.js';
import { pedidosDeNota } from './guardar.js';
import { anclaDe, leerNota, lecturasDe } from './nota.js';
import { may, min, nor } from './palabras.js';

const CTX = { canal: 'interfaz' };
const COLECCION = { macro: 'macros', micro: 'micros' };
const FECHAS = { macro: ['inicio', 'fin'], micro: ['fecha', 'dias'] };
const buscar = (data, { kind, id }) => (data?.[COLECCION[kind]] ?? []).find((x) => x.id === id) ?? null;
const comoEsta = (kind, x) => ({
  ...(kind === 'macro' ? { inicio: x.inicio, fin: x.fin } : { fecha: x.fecha, dias: x.dias ?? 1 }),
  quienes: responsablesDeActividad(x),
});
const mismasFechas = (kind, a, b) => FECHAS[kind].every((campo) => a[campo] === b[campo]);
const mismaGente = (a, b) => a.quienes.length === b.quienes.length && a.quienes.every((id) => b.quienes.includes(id));
const iguales = (kind, a, b) => mismasFechas(kind, a, b) && mismaGente(a, b);
// Su primer y su último día, sea macro o micro.
export const tramoDe = (kind, f) => (kind === 'macro' ? { inicio: f.inicio, fin: f.fin } : rangoMicro({ fecha: f.fecha, dias: f.dias }));

// Si cambió cuánto dura, y no solo porque ahora tiene un feriado en medio.
export const cambiaDias = (m) => m.antes.dias !== m.ahora.dias && !m.conFeriado;

// Lo que se movió: { clave, kind, id, proyectoId, nombre, antes, ahora, pedido },
// o null si quedó como estaba. `ahora` trae solo lo que cambia: fechas, días o
// `quienes` la tienen a su cargo. Una fecha que cae en un día que no se trabaja
// pasa al siguiente, o al anterior si se adelantó.
export function loMovido(data, { kind, id, ahora }, { esHabil }) {
  const x = buscar(data, { kind, id });
  if (!x) return null;
  const antes = comoEsta(kind, x);
  const nuevas = { ...antes, ...ahora };
  for (const campo of ['inicio', 'fin', 'fecha']) {
    if (!antes[campo] || nuevas[campo] === antes[campo]) continue;
    const paso = nuevas[campo] > antes[campo] ? 1 : -1;
    while (!esHabil(deIso(nuevas[campo]))) nuevas[campo] = addDays(nuevas[campo], paso);
  }
  if (kind === 'macro' && nuevas.fin < nuevas.inicio) nuevas.fin = nuevas.inicio;
  // Una micro tampoco termina en feriado: toma un día más.
  if (kind === 'micro' && nuevas.fecha !== antes.fecha && nuevas.dias === antes.dias && nuevas.dias > 1) {
    const fin = [0, 1, 2].map((n) => deIso(rangoMicro({ fecha: nuevas.fecha, dias: Math.min(4, nuevas.dias + n) }).fin)).find(esHabil);
    const paso = fin && pasoHasta(fin, nuevas.dias, esHabil);
    if (paso) Object.assign(nuevas, { fecha: aIso(paso.a), dias: paso.dias });
  }
  if (iguales(kind, antes, nuevas)) return null;
  const pedido = Object.fromEntries(Object.entries(ahora).filter(([campo, v]) => String(v) !== String(antes[campo])));
  return {
    clave: claveActividadCronograma(kind, id), kind, id, proyectoId: x.proyectoId, nombre: x.nombre, antes, ahora: nuevas, pedido,
    ...(nuevas.dias !== antes.dias && pedido.dias === undefined ? { conFeriado: true } : {}),
  };
}

// El plan con esos cambios puestos, sin guardar nada.
export function conLoMovido(data, movidas) {
  let salida = data;
  for (const m of movidas) {
    const lista = COLECCION[m.kind];
    const { quienes, ...fechas } = m.ahora;
    const gente = mismaGente(m.antes, m.ahora) ? {} : { responsableIds: quienes, responsableId: quienes[0] ?? null };
    salida = { ...salida, [lista]: salida[lista].map((x) => (x.id === m.id ? { ...x, ...fechas, ...gente } : x)) };
  }
  return salida;
}

export const docDe = (texto) => ({ type: 'doc', content: texto.split('\n').map((t) => ({ type: 'paragraph', ...(t ? { content: [{ type: 'text', text: t }] } : {}) })) });

// ── Lo que la nota tiene que decir ──────────────────────────────────────────
// Cada dato que cambió, con lo que la nota dice de él: { campo, de, a, dice,
// listo }. `dice` es otra cosa que no es ni lo de antes ni lo de ahora.
function partesDe(m, queda) {
  const { kind, antes, ahora } = m;
  const [t0, t1, tq] = [antes, ahora, queda].map((f) => tramoDe(kind, f));
  const partes = [];
  const parte = (campo, de, a, dicho) => partes.push({ campo, de, a, listo: dicho === a, dice: dicho === a || dicho === de ? null : dicho });
  if (kind === 'macro') {
    if (antes.inicio !== ahora.inicio || queda.inicio !== ahora.inicio) parte('inicio', antes.inicio, ahora.inicio, queda.inicio);
    if (antes.fin !== ahora.fin || queda.fin !== ahora.fin) parte('fin', antes.fin, ahora.fin, queda.fin);
  } else {
    if (antes.fecha !== ahora.fecha || queda.fecha !== ahora.fecha) parte(ahora.dias > 1 ? 'fin' : 'fecha', t0.fin, t1.fin, tq.fin);
    if (!m.conFeriado && (antes.dias !== ahora.dias || queda.dias !== ahora.dias)) parte('dias', antes.dias, ahora.dias, queda.dias);
  }
  if (!mismaGente(antes, ahora) || !mismaGente(queda, ahora)) {
    partes.push({ campo: 'quienes', de: antes.quienes, a: ahora.quienes, listo: mismaGente(queda, ahora), dice: mismaGente(queda, ahora) || mismaGente(queda, antes) ? null : queda.quienes });
  }
  return partes;
}

// Lo que habría que mover para que quede como dice la nota.
export function comoDice(m, { campo, dice }, { esHabil }) {
  if (m.kind === 'macro' || campo === 'quienes' || campo === 'dias') return { ...m.pedido, [campo]: dice };
  return { ...m.pedido, fecha: aIso(pasoHasta(deIso(dice), m.pedido.dias ?? m.antes.dias, esHabil).a) };
}

const MES = 'ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic';
const mesDe = (t) => { const i = MES.split('|').indexOf(t.slice(0, 3)); return i > 8 ? i - 1 : i; };
// Los días que la nota nombra, tal cual se escribieron: "del 11 al 29 de enero",
// "29/01", "29 ene". También un día que no se trabaja.
function diasNombrados(z) {
  const dichos = [];
  for (const x of z.matchAll(new RegExp(`(?<!\\d)(?:(\\d{1,2})\\s+(?:al?|y)\\s+(?:el\\s+)?)?(\\d{1,2})\\s*(?:de\\s+)?(${MES})[a-z]*`, 'g'))) {
    if (x[1]) dichos.push({ i: x.index, dia: Number(x[1]), mes: mesDe(x[3]) });
    dichos.push({ i: x.index, dia: Number(x[2]), mes: mesDe(x[3]) });
  }
  for (const x of z.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?(?![\d/])/g)) dichos.push({ i: x.index, dia: Number(x[1]), mes: Number(x[2]) - 1 });
  return dichos;
}

// "No termina el 29" no dice que termine el 29; "no el 27 sino el 29", sí.
const NIEGA = /\b(?:no|nunca|tampoco)\s+(?:se\s+|van?\s+a\s+)*(?:termin|empiez|empez|inici|pas|van?\b|dur|qued|muev|corr|cierr|cerr|acab|atras|adelant|extiend|es\b|son\b|sera)/;
const negado = (z, i) => NIEGA.test(z.slice(0, i).split(/[,;.\n]|\b(?:sino|pero)\b/).at(-1));

// De qué actividad se habla en ese punto de la nota: la última nombrada en la
// oración; si va después ("el 29 termina el campo"), esa; si no, la de antes.
function deQuien(z, i, nombres) {
  const oracion = (j) => z.slice(0, j).split(/[.;](?=\s)|\n/).length;
  const antes = nombres.filter((n) => n.i <= i);
  const enLaMisma = (n) => n && oracion(n.i) === oracion(i);
  return (enLaMisma(antes.at(-1)) ? antes.at(-1) : nombres.find((n) => n.i > i && enLaMisma(n)) ?? antes.at(-1))?.v ?? null;
}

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

// Qué está escrito de lo que cambió en ella: { inicio, fin, dias, quienes }. Es
// lo que hace falta cuando el lector no se atreve con un salto grande, con una
// fecha que ya pasó, con un día que no se trabaja o con un nombre que empieza
// por un verbo ("Validar el plan").
function loEscrito(m, nota, dif, personas) {
  const z = nor(nota.texto);
  const suNombre = z.indexOf(nor(m.nombre));
  if (mismasFechas(m.kind, m.antes, m.ahora)) {
    if (suNombre < 0) return {};
    const dichas = encargadas(m, z, suNombre, personas);
    return { quienes: dichas.size === m.ahora.quienes.length && m.ahora.quienes.every((id) => dichas.has(id)) };
  }
  const nombrada = suNombre >= 0 || nota.capsulas.some((c) => c.k === 'act' && c.v === m.clave) || nota.lecturas.some((x) => x.op.id === m.clave);
  if (!nombrada || !mismaGente(m.antes, m.ahora)) return {};
  const [antes, ahora] = [tramoDe(m.kind, m.antes), tramoDe(m.kind, m.ahora)];
  const corre = (campo) => dif(deIso(antes[campo]), deIso(ahora[campo]));
  // "Se corre dos días", y los dos lados se corrieron eso.
  if (corre('inicio') === corre('fin') && nota.lecturas.some((x) => x.op.o === 'mover' && x.op.t === m.clave && x.op.k === corre('fin'))) return { inicio: true, fin: true };
  const nombres = [...(suNombre >= 0 ? [{ i: suNombre, v: m.clave }] : []), ...nota.capsulas.filter((c) => c.k === 'act' && !(suNombre >= 0 && c.i >= suNombre && c.i < suNombre + m.nombre.length))]
    .sort((x, y) => x.i - y.i);
  const deElla = ({ i }) => !negado(z, i) && [m.clave, null].includes(deQuien(z, i, nombres));
  const nombrados = [...nota.capsulas.filter((c) => c.k === 'fec').map((c) => ({ i: c.i, iso: aIso(c.v) })), ...diasNombrados(z)].filter(deElla);
  const dice = (campo) => antes[campo] !== ahora[campo]
    && nombrados.some((d) => (d.iso ? d.iso === ahora[campo] : d.dia === Number(ahora[campo].slice(8)) && d.mes === Number(ahora[campo].slice(5, 7)) - 1));
  return { inicio: dice('inicio'), fin: dice('fin'), dias: cambiaDias(m) && nota.capsulas.some((c) => c.k === 'dur' && c.v?.n === m.ahora.dias && deElla(c)) };
}

// La nota con lo que se movió puesto tal cual, en lugar de lo que el lector
// dudó de esa misma frase.
function conLoEscrito(nota, m, plan, dichas, personas) {
  const donde = nota.capsulas.find((c) => c.k === 'act' && c.v === m.clave)?.i ?? Math.max(0, nor(nota.texto).indexOf(nor(m.nombre)));
  const corte = nota.texto.slice(donde).search(/[.;](?:\s|$)|\n/);
  const hasta = corte < 0 ? nota.texto.length : donde + corte;
  const desde = Math.max(...['. ', '\n', '; '].map((s) => { const i = nota.texto.lastIndexOf(s, donde); return i < 0 ? 0 : i + s.length; }));
  // "Validar el plan dura 3 días" no es un pendiente nuevo: es su nombre.
  const suya = (x) => x.op.t === m.clave || x.op.id === m.clave || (x.op.o === 'duda' && x.ini < hasta && x.fin > desde) || (x.op.o === 'pend' && x.ini <= donde && x.fin > donde);
  const n = nota.lecturas.findIndex(suya);
  const frase = nota.texto.slice(desde, hasta);
  const base = { pid: m.proyectoId, ini: desde, fin: hasta, frase, oracion: frase.trim(), clave: `movida_${m.clave}`, cerrada: corte >= 0 };
  const enElPlan = plan.t.some((t) => t.id === m.clave);
  const { inicio, fin } = tramoDe(m.kind, m.ahora);
  // Con el inicio cambiado, el final se dice aunque sea el de siempre: no se
  // corre toda.
  const nombres = m.ahora.quienes.map((id) => personas.find((p) => p.id === id)?.n).filter(Boolean);
  const ops = !enElPlan ? [] : dichas.quienes ? [{ o: 'resp', t: m.clave, r: nombres.length > 1 ? nombres : nombres[0] }] : m.kind === 'micro'
    ? [{ o: 'fin', t: m.clave, v: deIso(fin), ...(dichas.dias ? { dura: m.ahora.dias } : {}) }]
    : [...(dichas.inicio ? [{ o: 'ini', t: m.clave, v: deIso(inicio), rango: true }] : []), ...(dichas.fin || m.antes.fin === m.ahora.fin ? [{ o: 'fin', t: m.clave, v: deIso(fin) }] : [])];
  const quedan = nota.lecturas.filter((x) => !suya(x));
  quedan.splice(n < 0 ? quedan.length : nota.lecturas.slice(0, n).filter((x) => !suya(x)).length, 0, ...ops.map((op) => ({ ...base, op })));
  return { ...nota, lecturas: quedan };
}

// Lo que no cabe en una lectura (un pendiente con otra duración) se pide aparte.
function masLoMovido(pedidos, m, frase, personas) {
  const nota = pedidos.findIndex((p) => p.op === 'nota.registrar' && p.args.proyectoId === m.proyectoId);
  if (nota < 0) return pedidos;
  const { quienes, ...fechas } = m.ahora;
  const suya = { kind: m.kind, id: m.id, nombre: m.nombre, frase };
  const nombres = (ids) => ids.map((id) => personas.find((p) => p.id === id)?.n).filter(Boolean).join(', ');
  const pide = { motivo: may(frase).slice(0, 200), origen: { entradaId: { $creado: nota } } };
  const deManos = !mismaGente(m.antes, m.ahora);
  const cambio = deManos ? { que: 'responsable', ...suya, ...(m.antes.quienes.length ? { de: nombres(m.antes.quienes) } : {}), a: nombres(quienes) }
    : { que: 'fecha', ...suya, de: tramoDe(m.kind, m.antes).fin, a: tramoDe(m.kind, m.ahora).fin };
  const esSuya = (p) => p.op === 'nota.anotar_plan' && p.args.entradaId?.$creado === nota;
  const salida = [...pedidos.filter((p) => !esSuya(p)), deManos ? { op: 'actividad.asignar', args: { tipo: m.kind, id: m.id, responsableIds: quienes, ...pide } } : { op: 'actividad.mover', args: { tipo: m.kind, id: m.id, ...fechas, ...pide } }];
  const plan = pedidos.find(esSuya)?.args.plan ?? [];
  salida.push({ op: 'nota.anotar_plan', args: { entradaId: { $creado: nota }, plan: [cambio, ...plan.filter((c) => c.id !== m.id)].slice(0, MAX_CAMBIOS_DE_NOTA) } });
  return salida;
}

// ── Leer la nota contra lo que se movió ─────────────────────────────────────
// { nota, lecturas, dudas, filas, datos, escrito, porque, pedidos, fuera, error,
// tambien }. `escrito`: guardar la nota deja el plan como quedó en pantalla.
// Sin nombre ("pasa al 25 por la lluvia") se entiende que habla de lo que se
// movió, y al guardar la nota lo lleva escrito.
export function leerCambio({ doc, movidas, ...resto }) {
  const r = leer({ ...resto, doc, movidas });
  if (r.escrito || movidas.length > 1 || r.nota.capsulas.some((c) => c.k === 'act')) return r;
  const completo = conSuNombreDelante(doc, movidas[0].nombre);
  const otro = completo && leer({ ...resto, doc: completo, movidas, anclas: [] });
  if (!otro || otro.dudas.length || !otro.filas.some((f) => f.partes.some((p) => p.listo || p.dice))) return r;
  // Las cápsulas y lo que se pregunta son de la nota tal como se escribió.
  return { ...otro, nota: r.nota };
}

const SIN_NOMBRE = /^(?:ya |ahora |recien |solo )*(?:se |pasan? |termina|empieza|dura|van? |quedan? |cierra|acaba)/;
function conSuNombreDelante(doc, nombre) {
  const n = (doc.content ?? []).findIndex((b) => b.type === 'paragraph' && b.content?.length);
  const primero = doc.content?.[n]?.content[0];
  if (primero?.type !== 'text' || !SIN_NOMBRE.test(nor(primero.text))) return null;
  const parrafo = { ...doc.content[n], content: [{ ...primero, text: `${may(conArticulo(nombre))} ${min(primero.text)}` }, ...doc.content[n].content.slice(1)] };
  return { ...doc, content: doc.content.map((b, i) => (i === n ? parrafo : b)) };
}

function leer({ data, taller, doc, movidas, hoy, reunion = null, anclas = [] }) {
  const pid = movidas[0].proyectoId;
  const { base } = taller.de(pid);
  const documento = leerDocumento(doc);
  const suya = (id) => movidas.find((m) => m.clave === id);
  const conAnclas = (con) => leerNota(taller, documento.texto, { base: pid, anclas: con, fijas: fijasDe(documento) });
  let nota = conAnclas(anclas);
  // Correr la barra ya contesta lo que se preguntaría de ella, si se la nombra.
  const contestadas = nota.lecturas.flatMap((x) => {
    const nombrada = (id) => nota.capsulas.some((c) => c.k === 'act' && c.i >= x.ini && c.i < x.fin && c.v === id);
    const op = x.op.o === 'duda' && x.opciones?.find((o) => suya(o.t) && nombrada(o.t));
    return op ? [anclaDe(x, op)] : [];
  });
  if (contestadas.length) nota = conAnclas([...anclas, ...contestadas]);

  const ensayar = (n, aparte = []) => {
    // Correr la barra de algo que sigue abierto cambia su fecha prevista: no lo cierra.
    const previstas = { ...n, lecturas: n.lecturas.map((x) => (x.op.o === 'fin' && suya(x.op.t) ? { ...x, op: { ...x.op, prevista: true } } : x)) };
    const r = documento.texto.trim()
      ? pedidosDeNota({ data, taller, doc, documento, nota: previstas, hoy, reunion, tipo: 'decision' })
      : { pedidos: [], fuera: [], error: null };
    const pedidos = aparte.reduce((lista, m) => masLoMovido(lista, m, documento.texto.split('\n')[0].slice(0, 300), base.personas), r.pedidos);
    const lote = pedidos.length ? aplicarLote(data, pedidos, CTX) : null;
    const datos = lote?.ok ? lote.datos : data;
    const filas = movidas.map((m) => {
      const queda = comoEsta(m.kind, buscar(datos, m) ?? buscar(data, m));
      const partes = partesDe(m, queda);
      return { ...m, partes, listo: Boolean(lote?.ok) && partes.every((p) => p.listo) && iguales(m.kind, queda, m.ahora) };
    });
    return { nota: n, r, pedidos, lote, datos, filas };
  };
  const listas = (x) => x.filas.reduce((suma, f) => suma + f.partes.filter((p) => p.listo).length, 0);
  let e = ensayar(nota);
  for (const directo of [false, true]) {
    const dichas = new Map(e.filas.filter((f) => !f.listo).map((f) => [f, loEscrito(f, nota, taller.dif, base.personas)]).filter(([, d]) => d.inicio || d.fin || d.dias || d.quienes));
    if (!dichas.size) break;
    // Lo que se pide aparte tiene que estar dicho entero.
    const enteras = [...dichas].filter(([f, d]) => f.partes.every((p) => p.de === p.a || d[p.campo === 'fecha' ? 'fin' : p.campo])).map(([f]) => f);
    const otro = ensayar([...dichas].reduce((n, [m, d]) => conLoEscrito(n, m, base, d, base.personas), e.nota), directo ? enteras : []);
    if (listas(otro) > listas(e)) e = otro;
  }
  const dudas = e.nota.lecturas.filter((x) => x.op.o === 'duda');
  return {
    nota: e.nota, lecturas: lecturasDe(e.nota, pid), dudas, filas: e.filas, datos: e.datos,
    escrito: e.filas.every((f) => f.listo) && !e.r.fuera.length,
    pedidos: e.pedidos, fuera: e.r.fuera, error: e.r.error ?? (e.lote && !e.lote.ok ? e.lote.errores?.join('; ') : null),
    porque: dicePorque(documento.texto, e.nota, movidas),
    tambien: loQueSeMueveCon(data, e.datos, movidas),
  };
}

// Lo demás que cambia de fecha con el cambio: lo que sigue y sus pasos.
export function loQueSeMueveCon(data, datos, movidas) {
  if (datos === data) return [];
  const suyas = new Set(movidas.map((m) => m.clave));
  return ['macro', 'micro'].flatMap((kind) => {
    const antes = new Map((data[COLECCION[kind]] ?? []).map((x) => [x.id, x]));
    return (datos[COLECCION[kind]] ?? []).flatMap((x) => {
      const y = antes.get(x.id);
      const clave = claveActividadCronograma(kind, x.id);
      if (!y || y === x || suyas.has(clave) || mismasFechas(kind, comoEsta(kind, x), comoEsta(kind, y))) return [];
      return [{ clave, kind, id: x.id, macroId: x.macroId ?? null, nombre: x.nombre, antes: tramoDe(kind, comoEsta(kind, y)), ahora: tramoDe(kind, comoEsta(kind, x)) }];
    });
  });
}

// ── El porqué ───────────────────────────────────────────────────────────────
const UNE = /(?:^|\s)(?:porque|pq|xq|porq|por|ya que|debido|dado|pues|para|como|a pedido|gracias|asi)(?=\s)/;
const DEL_CAMBIO = new Set(('pasa pasan paso empieza empiezan empezo termina terminan termino acaba cierra va van dura duran durara queda quedan mueve mueven corre corren atrasa atrasan adelanta adelantan retrasa demora cambia cambian posterga extiende encarga encargan '
  + 'que del los las una uno con sin para por porque pero igual tambien ahora mismo misma dia dias semana semanas fecha inicio final fin hasta desde sigue siguen mantiene mantienen todo demas menos mas '
  + 'enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre lunes martes miercoles jueves viernes sabado domingo').split(' '));
const palabras = (t) => nor(t).match(/[a-zñ]{3,}/g) ?? [];

// Dice algo más que el cambio: "por la lluvia", "el cliente pidió más tiempo".
export function dicePorque(texto, nota, movidas) {
  const propias = new Set(movidas.flatMap((m) => palabras(m.nombre)));
  const letras = [...texto];
  for (const c of nota?.capsulas ?? []) if (['act', 'fec', 'dur', 'per'].includes(c.k)) for (let i = c.i; i < c.i + c.l; i += 1) letras[i] = ' ';
  const resto = letras.join('');
  const une = nor(resto).search(UNE);
  const dice = (t) => palabras(t).filter((w) => !DEL_CAMBIO.has(w) && !propias.has(w)).length;
  // Lo que se nombra después del porqué también cuenta: "por la limpieza".
  const tras = une < 0 ? '' : nor(texto).slice(une).replace(UNE, ' ');
  return (une >= 0 && palabras(tras).filter((w) => !DEL_CAMBIO.has(w)).length > 0) || dice(resto) > 1;
}
