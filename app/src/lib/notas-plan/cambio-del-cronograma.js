// Lo que se mueve en el cronograma se explica en una nota (dueño, 23 dic: "que
// solo acepte si escribo lo que moví como tal, porque tiene que ser recíproco al
// 100%"). La nota se lee con el lector de siempre y se ensaya su guardado: vale
// solo si el plan que resulta es el mismo que quedó en pantalla.
import { addDays, diasLaborables, rangoMicro, responsablesDeActividad } from '../domain.js';
import { aplicarLote } from '../operaciones/index.js';
import { claveActividadCronograma } from '../schedule-critical.js';
import { MAX_CAMBIOS_DE_NOTA } from '../plan-de-nota.js';
import { conArticulo } from './completar.js';
import { aIso, deIso, pasoHasta } from './dias.js';
import { leerDocumento, fijasDe } from './documento.js';
import { pedidosDeNota } from './guardar.js';
import { anclaDe, leerNota, lecturasDe } from './nota.js';
import { UNE, cambiaDias, loDicho, mismaGente, tramoDe } from './lo-dicho.js';
import { may, min, nor } from './palabras.js';

export { cambiaDias, tramoDe };

const CTX = { canal: 'interfaz' };
const COLECCION = { macro: 'macros', micro: 'micros' };
const FECHAS = { macro: ['inicio', 'fin'], micro: ['fecha', 'dias'] };
const buscar = (data, { kind, id }) => (data?.[COLECCION[kind]] ?? []).find((x) => x.id === id) ?? null;
const comoEsta = (kind, x) => ({
  ...(kind === 'macro' ? { inicio: x.inicio, fin: x.fin } : { fecha: x.fecha, dias: x.dias ?? 1 }),
  quienes: responsablesDeActividad(x),
});
const mismasFechas = (kind, a, b) => FECHAS[kind].every((campo) => a[campo] === b[campo]);
const iguales = (kind, a, b) => mismasFechas(kind, a, b) && mismaGente(a, b);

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

// Lo ya movido, para sumarle otro cambio de lo mismo: correr una barra y luego
// estirarla.
export const pedidoDe = (m) => Object.fromEntries(Object.keys(m.pedido).map((campo) => [campo, m.ahora[campo]]));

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

// Una micro que empieza otro día y termina el mismo.
export const soloEmpieza = (m) => m.kind === 'micro' && m.antes.fecha !== m.ahora.fecha && cambiaDias(m) && tramoDe('micro', m.antes).fin === tramoDe('micro', m.ahora).fin;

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
  } else if (soloEmpieza(m)) {
    // Termina el mismo día: cuánto dura ya lo dice el inicio.
    parte('inicio', antes.fecha, ahora.fecha, queda.fecha);
    if (tq.fin !== t1.fin) parte('fin', t0.fin, t1.fin, tq.fin);
  } else {
    // Si solo se dijo cuánto dura, de cuándo termina todavía no se dijo nada.
    const soloDias = queda.fecha === antes.fecha && queda.dias !== antes.dias;
    if (antes.fecha !== ahora.fecha || queda.fecha !== ahora.fecha) parte(ahora.dias > 1 ? 'fin' : 'fecha', t0.fin, t1.fin, soloDias && tq.fin !== t1.fin ? t0.fin : tq.fin);
    if (!m.conFeriado && (antes.dias !== ahora.dias || queda.dias !== ahora.dias)) parte('dias', antes.dias, ahora.dias, queda.dias);
  }
  if (!mismaGente(antes, ahora) || !mismaGente(queda, ahora)) {
    partes.push({ campo: 'quienes', de: antes.quienes, a: ahora.quienes, listo: mismaGente(queda, ahora), dice: mismaGente(queda, ahora) || mismaGente(queda, antes) ? null : queda.quienes });
  }
  return partes;
}

const ORDEN = ['inicio', 'fin', 'fecha', 'dias', 'quienes'];
// Si además dice de ella algo que no es ("empieza el 22 y termina el 30", y va
// del 29 al 30), se ve, aunque al guardar quedara bien.
function conLoOtro(m, leidas, { otra, ...dicho }) {
  if (!otra) return leidas;
  // Lo que sí está bien dicho no carga con el error de lo demás.
  const partes = leidas.map((p) => (!p.listo && dicho[p.campo === 'fecha' ? 'fin' : p.campo] ? { ...p, listo: true, dice: null } : p));
  if (!partes.every((p) => p.listo)) return leidas;
  const [t0, t1] = [m.antes, m.ahora].map((f) => ({ ...f, ...tramoDe(m.kind, f) }));
  return Object.entries(otra).reduce((lista, [campo, dice]) => {
    const suya = lista.find((p) => p.campo === campo || (campo === 'fin' && p.campo === 'fecha'));
    const parte = { campo: suya?.campo ?? campo, de: t0[campo], a: t1[campo], listo: false, dice };
    return suya ? lista.map((p) => (p === suya ? parte : p)) : [...lista, parte];
  }, partes).sort((a, b) => ORDEN.indexOf(a.campo) - ORDEN.indexOf(b.campo));
}

// Lo que habría que mover para que quede como dice la nota, o nulo si no cabe:
// una micro dura de uno a cuatro días.
export function comoDice(m, { campo, dice }, { esHabil }) {
  if (m.kind === 'macro' && campo !== 'quienes') {
    const queda = { ...m.ahora, [campo]: dice };
    return queda.inicio <= queda.fin ? { ...m.pedido, [campo]: dice } : null;
  }
  if (campo === 'dias' && !(dice > 0 && dice < 5)) return null;
  if (campo === 'quienes' || campo === 'dias') return { ...m.pedido, [campo]: dice };
  if (campo === 'inicio') {
    const dias = diasLaborables(dice, tramoDe('micro', m.ahora).fin).length;
    return dias > 0 && dias < 5 ? { ...m.pedido, fecha: dice, dias } : null;
  }
  return { ...m.pedido, fecha: aIso(pasoHasta(deIso(dice), m.pedido.dias ?? m.antes.dias, esHabil).a) };
}

// Lo que está escrito de lo que cambió: { inicio, fin, dias, quienes }. Si además
// dice otra cosa de ella, nada: manda lo que se lee.
function loEscrito(m, d) {
  if (d.otra) return {};
  const { quienes } = d;
  if (mismasFechas(m.kind, m.antes, m.ahora)) return { quienes };
  const [antes, ahora] = [tramoDe(m.kind, m.antes), tramoDe(m.kind, m.ahora)];
  // "Empieza el 5", solo, corre toda la actividad: si termina cuando terminaba,
  // también se dice.
  const inicio = d.inicio && antes.inicio !== ahora.inicio && (antes.fin !== ahora.fin || d.fin);
  const fin = d.fin && antes.fin !== ahora.fin;
  if (m.kind === 'macro') return { inicio, fin, quienes };
  if (!cambiaDias(m)) return inicio || fin ? { inicio: true, fin: true, quienes } : { quienes };
  // Con dos de tres (cuándo empieza, cuándo termina, cuánto dura) ya está todo;
  // "dura 3 días" basta si empieza cuando empezaba.
  const basta = [d.inicio, d.fin, d.dias].filter(Boolean).length > 1 || (d.dias && antes.inicio === ahora.inicio);
  return basta ? { inicio: true, fin: true, dias: true, quienes } : { quienes };
}

// La nota con lo que se movió puesto tal cual, en lugar de lo que el lector
// dudó de esa misma frase.
function conLoEscrito(nota, m, plan, dichas, personas) {
  const donde = nota.capsulas.find((c) => c.k === 'act' && c.v === m.clave)?.i ?? Math.max(0, nor(nota.texto).indexOf(nor(m.nombre)));
  const corte = nota.texto.slice(donde).search(/[.;](?:\s|$)|\n/);
  const hasta = corte < 0 ? nota.texto.length : donde + corte;
  const desde = Math.max(...['. ', '\n', '; '].map((s) => { const i = nota.texto.lastIndexOf(s, donde); return i < 0 ? 0 : i + s.length; }));
  // "Validar el plan dura 3 días" no es un pendiente nuevo: es su nombre.
  const deFechas = dichas.inicio || dichas.fin || dichas.dias;
  const suya = (x) => ((x.op.t === m.clave || x.op.id === m.clave) && (x.op.o === 'resp' ? dichas.quienes : deFechas)) || (x.op.o === 'duda' && x.ini < hasta && x.fin > desde) || (x.op.o === 'pend' && x.ini <= donde && x.fin > donde);
  const n = nota.lecturas.findIndex(suya);
  const frase = nota.texto.slice(desde, hasta);
  const base = { pid: m.proyectoId, ini: desde, fin: hasta, frase, oracion: frase.trim(), clave: `movida_${m.clave}`, cerrada: corte >= 0 };
  const enElPlan = plan.t.some((t) => t.id === m.clave);
  const { inicio, fin } = tramoDe(m.kind, m.ahora);
  // Con el inicio cambiado, el final se dice aunque sea el de siempre: no se
  // corre toda.
  const nombres = m.ahora.quienes.map((id) => personas.find((p) => p.id === id)?.n).filter(Boolean);
  const deQuien = dichas.quienes ? [{ o: 'resp', t: m.clave, r: nombres.length > 1 ? nombres : nombres[0] }] : [];
  const deCuando = !deFechas ? [] : m.kind === 'micro' ? [{ o: 'fin', t: m.clave, v: deIso(fin), ...(dichas.dias ? { dura: m.ahora.dias } : {}) }]
    : [...(dichas.inicio ? [{ o: 'ini', t: m.clave, v: deIso(inicio), rango: true }] : []), ...(dichas.fin || m.antes.fin === m.ahora.fin ? [{ o: 'fin', t: m.clave, v: deIso(fin) }] : [])];
  const ops = enElPlan ? [...deQuien, ...deCuando] : [];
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
  const esSuya = (p) => p.op === 'nota.anotar_plan' && p.args.entradaId?.$creado === nota;
  const salida = pedidos.filter((p) => !esSuya(p));
  // En su sitio si ya se pedía: los demás se cuentan por su lugar en la lista.
  const pedir = (op, args) => {
    const ya = salida.findIndex((p) => p.op === op && p.args.tipo === m.kind && p.args.id === m.id);
    salida.splice(ya < 0 ? salida.length : ya, ya < 0 ? 0 : 1, { op, args: { tipo: m.kind, id: m.id, ...args, ...pide } });
  };
  const cambios = [];
  if (!mismaGente(m.antes, m.ahora)) {
    pedir('actividad.asignar', { responsableIds: quienes });
    cambios.push({ que: 'responsable', ...suya, ...(m.antes.quienes.length ? { de: nombres(m.antes.quienes) } : {}), a: nombres(quienes) });
  }
  if (!mismasFechas(m.kind, m.antes, m.ahora)) {
    pedir('actividad.mover', fechas);
    const campo = soloEmpieza(m) ? 'inicio' : 'fin';
    cambios.push({ que: 'fecha', ...suya, de: tramoDe(m.kind, m.antes)[campo], a: tramoDe(m.kind, m.ahora)[campo] });
  }
  const plan = pedidos.find(esSuya)?.args.plan ?? [];
  salida.push({ op: 'nota.anotar_plan', args: { entradaId: { $creado: nota }, plan: [...cambios, ...plan.filter((c) => c.id !== m.id)].slice(0, MAX_CAMBIOS_DE_NOTA) } });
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
      const partes = conLoOtro(m, partesDe(m, queda), dicho.get(m));
      return { ...m, partes, listo: Boolean(lote?.ok) && partes.every((p) => p.listo) && iguales(m.kind, queda, m.ahora) };
    });
    return { nota: n, r, pedidos, lote, datos, filas };
  };
  const dicho = new Map(movidas.map((m) => [m, loDicho(m, nota, taller, base.personas)]));
  // Mejor si queda menos por decir y, a igual cuenta, si hay más dicho.
  const cuenta = (x, listo) => x.filas.reduce((suma, f) => suma + f.partes.filter((p) => p.listo === listo).length, 0);
  const listas = (x) => x.filas.filter((f) => f.listo).length;
  const mejor = (x, y) => listas(y) - listas(x) || cuenta(x, false) - cuenta(y, false) || cuenta(y, true) - cuenta(x, true);
  let e = ensayar(nota);
  for (const directo of [false, true]) {
    const dichas = new Map(e.filas.filter((f) => !f.listo).map((f) => [f, loEscrito(f, dicho.get(suya(f.clave)))]).filter(([, d]) => d.inicio || d.fin || d.dias || d.quienes));
    if (!dichas.size) break;
    // Lo que se pide aparte tiene que estar dicho entero.
    const enteras = [...dichas].filter(([f, d]) => f.partes.every((p) => p.de === p.a || d[p.campo === 'fecha' ? 'fin' : p.campo])).map(([f]) => f);
    const otro = ensayar([...dichas].reduce((n, [m, d]) => conLoEscrito(n, m, base, d, base.personas), e.nota), directo ? enteras : []);
    if (mejor(otro, e) < 0) e = otro;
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
      return [{ clave, kind, id: x.id, macroId: x.macroId ?? null, nombre: x.nombre, responsableId: responsablesDeActividad(x)[0] ?? null, antes: tramoDe(kind, comoEsta(kind, y)), ahora: tramoDe(kind, comoEsta(kind, x)) }];
    });
  });
}

// ── El porqué ───────────────────────────────────────────────────────────────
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
