// Lee la nota entera mientras se escribe: la parte por proyecto, saca de cada
// frase lo que cambia en el plan y dice qué cápsulas dibujar. No toca datos ni
// pantalla; la vista de escribir y el guardado usan esta misma lectura.
import { semanasDeAusencia } from '../ausencias.js';
import { conNombreAprendido } from './nombres-aprendidos.js';
import { loDeLaAgenda } from './agenda-dicha.js';
import { aclaracionesEn } from './actividades.js';
import { casillasDePendiente, casillasTerminadas } from './casillas.js';
import { crearCompletar } from './completar.js';
import { aliasDe, calendarioDe, planDeProyecto } from './desde-datos.js';
import { crearLector, tramos } from './lector.js';
import { esDeOtro } from './de-otro-proyecto.js';
import { apodosDe, deOtros } from './otros-proyectos.js';
import { nombresPorDecir, preguntarQuienEs } from './quien-es.js';
import { mueveElProyecto } from './todo-el-proyecto.js';
import { candidatas, diaDicho, mueveLejos, pideMover, preguntaDe, seLlaman, sinNombrar } from './por-confirmar.js';
import { dichoEnReunion } from './frases-de-reunion.js';
import { horasEn } from './horas.js';
import { conCondicion, corregida, diasCercanos, rangosDelFinal, soloUnaParte } from './matices.js';
import { conLoDeAntes, leerPremisas } from './premisas.js';
import { loQueSubsana, pasoQueTocaba, pasosDelVerbo, pasosDePendiente, pasosHechos } from './pasos-dichos.js';
import { crearPlan, vencidasDe } from './plan.js';
import { deSuRespuesta } from './plazo-del-cliente.js';
import { loRevisaronEllos, revisionesDeOtro, segunQuienRevisa } from './quien-revisa.js';
import { sinCambiosEn } from './sin-cambios.js';
import { loQueNoSeEntendio } from './sin-entender.js';
import { contextosEn, sinAsteriscos, sinContexto } from '../contexto-de-nota.js';
import { pendienteDeNotas } from '../notas-del-area.js';
import { nombreCorto, responsablesActivos } from '../team-management.js';
import { LINEA_DE_LECCION, TIPO_EN_LA_LINEA, tipoDeLeccionDicha, TIPOS_LECCION } from '../lecciones.js';
import { proyectoOperativo } from '../project-lifecycle.js';
import { corrige, literal, may, min, nor } from './palabras.js';
import { aIso, deFecha, deIso, dia } from './dias.js';
import { VB } from './verbos.js';
import { preguntarSiEsElMismo, preguntarSiYaSeDijo, siYaEstaAnotado } from './ya-se-dijo.js';

const VACIO = [];

// Un lector por proyecto: cada uno tiene su gente, sus actividades y su plan.
// `repetidos: false`: no pregunta si un atraso ya se había dicho (la barra ya se movió).
export function crearTaller(data, { hoy, yoId = null, repetidos = true }) {
  const esHabil = calendarioDe(data);
  const operativos = (data?.proyectos ?? []).filter(proyectoOperativo);
  const activas = responsablesActivos(data);
  const persona = activas.find((r) => r.id === yoId);
  const yo = persona ? nombreCorto(persona, activas) : null;
  const planes = crearPlan({ hoy, esHabil });
  const hechos = new Map();
  // Lo que otras notas dejaron por hacer va con el plan, aparte de lo que lee el lector.
  const casillasDe = (id, personas) => {
    const nombres = new Map(personas.map((p) => [p.id, p.n]));
    return casillasDePendiente(pendienteDeNotas(data, { proyectoId: id, hoy: aIso(hoy) }), { deIso, nombreDe: (r) => nombres.get(r) });
  };
  const de = (id) => {
    if (!hechos.has(id)) {
      const plan = planDeProyecto(data, id, { hoy });
      if (!plan) return null;
      const base = { ...plan, notas: casillasDe(id, plan.personas) };
      const lector = crearLector({ hoy, esHabil, equipo: base.personas, yo });
      hechos.set(id, { base, lector, completar: crearCompletar({ hoy, lector }), plan: planes.conCambios(base, VACIO) });
    }
    return hechos.get(id);
  };
  const proyectos = operativos.map((p) => ({ id: p.id, proyecto: p, alias: aliasDe(p, operativos), apodos: apodosDe(p, operativos) }));
  // Lo que ya está en Horarios no se vuelve a preguntar.
  const agenda = {
    yaAusente: (responsableId, desde, hasta) => !semanasDeAusencia(data, { responsableId, desde, hasta }).length,
  };
  return { hoy, esHabil, yo, yoId, repetidos, de, proyectos, agenda, ...planes };
}

const enBlanco = (t) => t.replace(/[^\n]/g, ' ');
// La frase que se confirmó que es de otro proyecto.
function conConfirmados(otros, p, anclas) {
  const suyas = anclas.filter((a) => a.k === 'de' && a.pid !== p.pid && a.i >= p.i && a.i < p.i + p.t.length && !otros.some((o) => a.i - p.i >= o.i && a.i - p.i < o.fin));
  if (!suyas.length) return otros;
  return [...otros, ...suyas.map((a) => { const [i, fin] = fraseEn(p.t, a.i - p.i); return { i, fin, pid: a.pid }; })].sort((a, b) => a.i - b.i)
    .filter((o, k, todos) => !k || o.i >= todos[k - 1].fin);
}
// Parte los renglones donde se pasa a hablar de otro proyecto. `en` es el
// proyecto en el que se venía escribiendo.
function conOtros(partes, taller, anclas) {
  if (taller.proyectos.length < 2) return partes;
  const nombra = (pid, t) => { const obra = taller.de(pid); return Boolean(obra?.lector.acts(t, obra.base).length); };
  return partes.flatMap((p) => {
    const otros = p.cab ? [] : conConfirmados(deOtros(p.t, p.pid, taller.proyectos, nombra), p, anclas);
    if (!otros.length) return [p];
    const salida = [];
    let u = 0;
    for (const o of otros) {
      if (o.i > u) salida.push({ pid: p.pid, i: p.i + u, t: p.t.slice(u, o.i) });
      salida.push({ pid: o.pid, en: p.pid, i: p.i + o.i, t: p.t.slice(o.i, o.fin) });
      u = o.fin;
    }
    if (u < p.t.length) salida.push({ pid: p.pid, i: p.i + u, t: p.t.slice(u) });
    return salida;
  });
}
// "El informe de acá va el 30. El de Censo pasa al 3": "el de Censo" es el
// informe de ese plan, por lo último que se nombró antes.
function antesDe(taller, grupo, parte, pid) {
  const { lector, base } = taller.de(grupo.pid);
  const dicho = grupo.t.slice(0, parte.i - grupo.i);
  const x = lector.piezas(base, dicho, base).filter((y) => y.k === 'act').at(-1);
  const otra = x && taller.de(pid);
  return (otra && otra.lector.acts(dicho.slice(x.o, x.fin).toLowerCase(), otra.base)[0]?.t) ?? null;
}

const separadoDe = (a, b) => a.i + a.l <= b.i || b.i + b.l <= a.i;
const ES_TIPO = /^(?:espera|pend|dec)$/;

// `base`: el proyecto de lo que va antes del primer encabezado.
// `tecleando`: [i, largo] de la palabra a medio escribir, que no mueve el plan.
// `anclas`: lo que la persona eligió a mano en una cápsula ({ k, i, … }) o
// confirmó de lo que se le preguntó ({ k: 'si', i, o, t, f }; ver anclaDe).
// `fijas`: lo que se eligió de una lista y quedó como una pieza en el texto.
// `aclarar`: también se pregunta por las frases que no se entendieron.
// `temas`: los puntos de la reunión. "Reforzar el norte: se contrata otro equipo"
// no es un pendiente: el punto encabeza y lo que sigue es lo que se decidió.
// "Lección: …" e "Insumo: …" dejan su lección o su insumo al guardar
// (registro-reporte.js): no son pendientes ni mueven el plan.
const CON_SU_LUGAR = /^[ \t]*(?:[-*•][ \t]+)?(?:lecci[oó]n(?: aprendida)?(?:[ \t]+(?:que funcion[oó] bien|por mejorar))?|insumo):.*$/gimu;
const conSuLugar = (texto) => [...texto.matchAll(CON_SU_LUGAR)].map((m) => ({ i: m.index, l: m[0].length }));

// "Lección: hacer el piloto en dos zonas": ¿funcionó bien o está por mejorar?
function leccionesPorDecir(texto, partes, anclas) {
  return conSuLugar(texto).flatMap(({ i, l }) => {
    const linea = texto.slice(i, i + l);
    const m = linea.match(LINEA_DE_LECCION);
    if (!m || m[1] || m[2].trim().split(/\s+/).length < 2 || anclas.some((a) => a.k === 'solo' && a.o === 'leccion' && a.i >= i && a.i < i + l)) return [];
    const suya = tipoDeLeccionDicha(null, m[2]);
    const opciones = [suya, ...TIPOS_LECCION.filter((t) => t !== suya)].map((tipo) => ({ o: 'leccion', tipo }));
    const desde = i + linea.search(/lecci/i);
    const pid = partes.findLast((p) => p.i <= i)?.pid;
    return [{ op: { o: 'duda', id: `l${i}`, c: opciones[0] }, opciones, ini: desde, fin: i + l, v: { i: desde, l: linea.slice(desde - i).indexOf(':') }, pid, clave: `l_${i}`, frase: linea.trim(), oracion: linea.trim(), cerrada: i + l < texto.trimEnd().length }];
  });
}
// Lo elegido queda escrito: "Lección por mejorar: …".
export const conSuTipo = (x, op) => ({ i: x.v.i + x.v.l, l: 0, t: ` ${TIPO_EN_LA_LINEA[op.tipo]}` });
// Quién es queda escrito: "Bruno" en lugar de "Brno".
export const conSuPersona = (x, op) => ({ ...x.v, t: op.nombre });

export function leerNota(taller, escrito, opciones = {}) {
  // "Carla N. envía la base": ese punto no termina la oración.
  const texto = sinPuntoDeInicial(escrito, taller);
  if (texto === escrito) return leer(taller, escrito, opciones);
  const conPunto = (v) => (typeof v === 'string' ? v.replaceAll(PUNTO_DE_INICIAL, '.') : v);
  const nota = leer(taller, texto, opciones);
  return { ...nota, texto: escrito, lecturas: nota.lecturas.map((x) => ({ ...x, frase: conPunto(x.frase), oracion: conPunto(x.oracion), op: { ...x.op, ...(x.op.q ? { q: conPunto(x.op.q) } : {}) } })) };
}
// Ocupa una letra, igual que el punto, y no corta la frase.
const PUNTO_DE_INICIAL = '\u2024';
function sinPuntoDeInicial(texto, taller) {
  const cortos = [...new Set(taller.proyectos.slice(0, 1).flatMap((p) => taller.de(p.id)?.base.personas ?? []).map((p) => p.n).filter((n) => n.endsWith('.')))];
  return cortos.reduce((t, n) => t.replace(new RegExp(`(?<!\\p{L})(${literal(n.slice(0, -1))})\\.(?=,|\\s+\\p{Ll})`, 'giu'), `$1${PUNTO_DE_INICIAL}`), texto);
}

function leer(taller, texto, { base, tecleando = null, anclas: dichas = VACIO, temas = VACIO, fijas = VACIO, aparte = false, aclarar = false, ajena = false } = {}) {
  // Confirmar que la frase es de otro proyecto confirma también lo que dice de él.
  const anclas = dichas.some((a) => a.k === 'de') ? dichas.flatMap((a) => (a.k === 'de' ? [a, { k: 'si', i: a.i, o: a.o, t: a.t }] : [a])) : dichas;
  // Lo que va entre asteriscos acompaña a la nota y no se lee.
  const contextos = contextosEn(texto);
  const aclaraciones = texto.includes('(') ? aclaracionesEn(texto, taller.proyectos.flatMap((p) => taller.de(p.id)?.base.t.map((t) => t.n) ?? [])) : VACIO;
  const callados = [...contextos, ...aclaraciones, ...conSuLugar(texto)];
  const dicho = callados.length ? sinContexto(texto, callados) : texto;
  const partes = conOtros(tramos(dicho, base, taller.proyectos, { aparte }), taller, anclas);
  const quieto = tecleando
    ? dicho.slice(0, tecleando[0]) + ' '.repeat(tecleando[1]) + dicho.slice(tecleando[0] + tecleando[1])
    : dicho;
  const lecturas = [];
  const capsulas = [];
  const grupos = [];
  for (const t of partes) {
    const ultimo = grupos.at(-1);
    if (t.cab) {
      capsulas.push({ i: t.cab[0], l: t.cab[1], k: 'cab', v: t.pid, pid: t.pid });
      grupos.push({ pid: t.pid, i: t.i + t.t.length, t: '' });
    } else if (ultimo && ultimo.pid === (t.en ?? t.pid)) ultimo.t += t.t;
    else grupos.push({ pid: t.en ?? t.pid, i: t.i, t: t.t });
  }
  // Lo de otro proyecto se lee en el suyo, y en el que se escribe queda en blanco.
  for (const g of [...grupos]) {
    const suyas = partes.filter((t) => t.en && t.i >= g.i && t.i < g.i + g.t.length);
    if (!suyas.length) continue;
    const solo = (es) => [...g.t].length && partes.filter((t) => !t.cab && t.i >= g.i && t.i < g.i + g.t.length).map((t) => (es(t) ? t.lee ?? t.t : enBlanco(t.t))).join('');
    for (const pid of new Set(suyas.map((t) => t.pid))) grupos.push({ pid, i: g.i, t: solo((t) => t.en && t.pid === pid), tema: antesDe(taller, g, suyas.find((t) => t.pid === pid), pid) });
    g.t = solo((t) => !t.en);
  }
  grupos.forEach((g, gi) => {
    const obra = taller.de(g.pid);
    if (!obra || !g.t.trim()) return;
    const { lector } = obra;
    // "Diana Torres", y en el equipo hay otra Diana: es alguien de fuera hasta que se diga.
    const ajenos = nombresPorDecir(g.t, obra.base).flatMap((x) => (x.fuera ? [x.fuera] : []));
    const plan = ajenos.length ? { ...obra.base, fuera: [...obra.base.fuera, ...ajenos] } : obra.base;
    const enTexto = lector.piezas(plan, g.t, plan, g.i).map((x) => ({ ...x, i: x.o, pid: g.pid }));
    const encabezados = encabezadosDe(g, temas);
    // Del punto solo cuenta la actividad que nombra.
    const visto = encabezados.reduce((t, { i, l }) => {
      const claro = [...t.slice(i, i + l)].map((letra, k) => (enTexto.some((x) => x.k === 'act' && x.i <= g.i + i + k && g.i + i + k < x.i + x.l) ? letra : ' ')).join('');
      return t.slice(0, i) + claro + t.slice(i + l);
    }, [...quieto.slice(g.i, g.i + g.t.length)].map((c, k) => (g.t[k] === ' ' ? ' ' : c)).join(''));
    // La hora se anota aparte: el plan va por días.
    const horas = horasEn(visto).map((h) => ({ ...h, i: g.i + h.i, k: 'hor', pid: g.pid }));
    const sinHoras = horas.reduce((t, h) => t.slice(0, h.desde) + ' '.repeat(h.fin - h.desde) + t.slice(h.fin), visto);
    capsulas.push(...horas.filter((h) => enTexto.every((x) => separadoDe(h, x))));
    const primera = lecturas.length;
    const quietas = tecleando ? lector.piezas(plan, visto, plan, g.i).map((x) => ({ ...x, i: x.o, pid: g.pid })) : enTexto;
    capsulas.push(...enTexto.filter((x) => x.k === 'per' || x.k === 'act'));
    for (const x of quietas) if ((x.k === 'fec' || x.k === 'dur') && capsulas.every((y) => separadoDe(x, y))) capsulas.push(x);
    // La oración entera, con su porqué, sin el proyecto que la encabeza.
    const oracionEn = (c) => {
      const [desde, hasta] = fraseEn(texto, c);
      const cab = capsulas.find((y) => y.k === 'cab' && y.i >= desde && y.i + y.l <= c);
      return sinAsteriscos(texto.slice(cab ? cab.i + cab.l : desde, hasta)).replace(/^[\s:\-–*•]+|[\s.;]+$/g, '');
    };
    let n = 0;
    const agregar = (x) => {
      lecturas.push({ ...x, pid: g.pid, clave: `${gi}_${n}`, frase: texto.slice(x.ini, x.fin), oracion: oracionEn(x.ini), cerrada: /[.;!?\n]\s*$/.test(texto.slice(x.ini, x.fin)) || x.fin < texto.trimEnd().length });
      n += 1;
    };
    const premisas = leerPremisas(sinHoras, { lector, plan, equipo: plan.personas.map((p) => p.n), hoy: taller.hoy, dif: taller.dif, mas: taller.mas });
    const enSuLugar = (x) => ({ ...x, ini: g.i + x.ini, fin: g.i + x.fin, v: { ...x.v, i: g.i + x.v.i }, ...(x.fuera ? { fuera: x.fuera.map((c) => ({ ...c, i: g.i + c.i })) } : {}) });
    const suyo = premisas.lecturas.map(enSuLugar);
    // Lo que se espera no es la actividad que lo espera: "no entrega los cruces".
    for (const { op, causa } of premisas.lecturas) {
      const madre = (id) => { const t = plan.t.find((y) => y.id === id); return t?.madre ?? id; };
      const deSi = (c) => causa && c.k === 'act' && c.i >= g.i + causa.i && c.i < g.i + causa.i + causa.l && madre(c.v) === madre(op.t);
      for (let k = capsulas.length - 1; k >= 0; k -= 1) if (deSi(capsulas[k])) capsulas.splice(k, 1);
    }
    // Una frase llega hasta donde empieza la que ya se leyó aparte.
    const hastaAhi = (x) => { const p = suyo.find((y) => y.ini > (x.v?.i ?? x.ini) && y.ini < x.fin); return p ? { ...x, fin: p.ini } : x; };
    const leido = lector.leer(plan, premisas.resto, plan, g.i, g.tema);
    const todas = suyo.length ? conLoDeAntes([...leido.map(hastaAhi), ...suyo].sort((a, b) => a.ini - b.ini), enTexto) : leido;
    for (const x of todas) {
      const mias = anclas.filter((a) => a.i >= x.ini && a.i < x.fin);
      if (mias.some((a) => a.k === 'solo' && a.o === x.op.o)) continue;
      let { op } = x;
      if (op.o === 'quiza' && mias.some((a) => a.k === 'firme')) op = { o: op.c, t: op.t, k: op.k, v: op.v };
      const tipo = mias.find((a) => a.k === 'tipo');
      if (tipo && ES_TIPO.test(op.o)) {
        const deFuera = enTexto.find((z) => z.k === 'per' && z.i >= x.ini && z.i < x.fin && !plan.personas.some((q) => q.n === z.v));
        op = { o: tipo.a, q: op.q, v: op.v, r: op.r ?? null, de: op.de || deFuera?.v || '' };
      }
      if (op.o === 'pend') op = pulido([].concat(op.r ?? []).length ? op : conSuCargo(op, plan));
      if (ES_TIPO.test(op.o)) op = { ...op, id: `${op.o[0]}${gi}_${n}` };
      const queda = /^(?:fin|mover|ini|siguen)$/.test(op.o) && premisas.salvo.find((y) => x.ini < g.i + y.i && g.i + y.ini < x.fin);
      if (queda) op = { ...op, menos: queda.ids };
      agregar({ ...x, op });
    }
    // Lo que se escribe tras un punto y no cambia el plan es lo que se decidió:
    // hasta la primera oración que sí lo cambia.
    for (const { i, l, fin } of encabezados) {
      const dicho = g.t.slice(i + l, fin);
      const ini = g.i + i + l + dicho.search(/\S|$/);
      const leida = lecturas.filter((x) => x.pid === g.pid && x.op.o !== 'sobre' && x.fin > ini && x.ini < g.i + fin).reduce((m, x) => Math.min(m, x.ini), g.i + fin);
      const cortes = [...g.t.slice(ini - g.i, fin).matchAll(/[.;](?=\s|$)|$/g)].map((m) => ini + m.index);
      const hasta = leida >= g.i + fin ? g.i + fin : cortes.filter((c) => c < leida).at(-1) ?? ini;
      const q = texto.slice(ini, hasta).trim().replace(/[\s.;,]+$/, '');
      if (q.split(/\s+/).length < 2) continue;
      agregar({ op: { o: 'dec', id: `d${gi}_${n}`, q: may(q) }, ini, fin: hasta, v: { i: ini, l: q.match(/^\S+/)[0].length } });
    }
    // Una fecha suelta que la persona unió a mano con una actividad.
    for (const a of anclas) {
      if (a.k !== 'fin' || a.i < g.i || a.i >= g.i + g.t.length) continue;
      const fecha = enTexto.find((z) => z.k === 'fec' && z.i === a.i);
      if (!fecha) continue;
      const [ini, fin] = fraseEn(texto, a.i);
      agregar({ op: { o: 'fin', t: a.t, v: fecha.v }, ini, fin, f: { v: fecha.v, i: fecha.i - ini, l: fecha.l }, elegida: true });
    }
    const deAqui = [...capsulas, ...quietas].filter((c, k, todas) => c.pid === g.pid && todas.indexOf(c) === k && c.i >= g.i && c.i < g.i + g.t.length);
    // "La revisión de la propuesta" puede ser la del cliente y no la de quien escribe.
    const revisiones = revisionesDeOtro(texto.slice(0, g.i) + sinHoras, { capsulas: deAqui, plan, fijas });
    for (const { c, madre, suya, duda } of revisiones) c.v = duda || !suya ? madre : suya.id;
    const suyas = segunQuienRevisa(lecturas.splice(primera).map((x, _, todas) => (x.op.o === 'dec' ? decisionEntera(x, todas, texto) : x)), revisiones, { plan, hoy: taller.hoy, dif: taller.dif })
      .map((x) => (x.entera ? x : deSuRespuesta(x, { texto: texto.slice(0, g.i) + sinHoras, capsulas: deAqui, plan, equipo: plan.personas.map((p) => p.n) }))).filter(Boolean);
    const conHora = (x, _, lista) => { const h = horas.find((y) => y.i >= x.ini && y.i < x.fin && !lista.some((z) => z !== x && z.ini > x.ini && z.ini <= y.i)); return h ? ponHora(x, h.v, plan) : x; };
    const arma = (x) => ({ ...x, pid: g.pid, clave: `${gi}_s${x.ini}`, frase: texto.slice(x.ini, x.fin), oracion: oracionEn(x.ini), cerrada: x.fin < texto.trimEnd().length });
    const visible = texto.slice(0, g.i) + sinHoras;
    const conParecido = (x) => (aclarar && !ajena ? preguntarSiEsElMismo(x, { plan, anclas }) : x);
    const delPlan = conPreguntas(suyas, { taller, texto, visto: sinHoras, g, plan, anclas, revisiones, capsulas: deAqui, arma })
      .map((x) => conParecido(siYaEstaAnotado(preguntarSiYaSeDijo(x, { plan, texto, anclas, taller }), { plan }))).map(conHora);
    const propias = conTodoElProyecto(delPlan, visible, { g, taller, plan, capsulas: deAqui, anclas, arma });
    // `ajena`: ya se está leyendo una frase en el plan de otro. Buscar ahí de quién
    // es volvería al primero, y así sin fin.
    const antesDeLaReunion = ajena ? propias : conLoDeOtro(propias, visible, { g, taller, anclas, arma });
    const deLaFrase = (x) => ({ ...x, pid: g.pid, clave: `${gi}_f${x.ini}`, frase: texto.slice(x.ini, x.fin), oracion: oracionEn(x.ini), cerrada: /[.;!?]$/.test(texto.slice(x.ini, x.fin)) || x.fin < texto.trimEnd().length });
    const enFrases = { ini: g.i, fin: g.i + g.t.length, anclas };
    // Un entregable, la próxima reunión, un envío del cliente: lo que no está en el plan.
    const dicho = !aclarar ? { lecturas: VACIO, quita: new Set(), cubre: VACIO }
      : dichoEnReunion(texto.slice(0, g.i) + g.t, { ...enFrases, capsulas: deAqui, lecturas: antesDeLaReunion, plan, hoy: taller.hoy });
    const enElEntregable = (c) => c.k === 'act' && c.pid === g.pid && dicho.cubre.some(([a, b]) => c.i < b && a < c.i + c.l);
    for (let k = capsulas.length - 1; dicho.cubre.length && k >= 0; k -= 1) if (enElEntregable(capsulas[k])) capsulas.splice(k, 1);
    const leidas = !dicho.lecturas.length && !dicho.quita.size ? antesDeLaReunion
      : [...antesDeLaReunion.filter((x) => !dicho.quita.has(x)), ...dicho.lecturas.map((x) => ({ ...deLaFrase(x), clave: `${gi}_r${x.ini}` }))].sort((a, b) => a.ini - b.ini);
    const cierran = loQueCierra(visible, { ...enFrases, lecturas: leidas, notas: plan.notas ?? VACIO, hoy: taller.hoy });
    const deAgenda = loDeLaAgenda(visible, { ...enFrases, lecturas: [...leidas, ...cierran], capsulas: [...deAqui, ...horas], plan, hoy: taller.hoy, agenda: taller.agenda });
    const dudosas = !aclarar ? VACIO : loQueNoSeEntendio(visible, { ...enFrases, lecturas: [...leidas, ...cierran, ...deAgenda], capsulas: deAqui.filter((c) => !enElEntregable(c)), plan, hoy: taller.hoy });
    const nuevas = [...cierran, ...deAgenda, ...dudosas].map(deLaFrase);
    // Ya contestada, la frase no solo nombra la actividad. La que cierra un pendiente
    // habla de él: una sola línea hacia el plan.
    const quedan = leidas.filter((x) => x.op.o !== 'sobre' || !nuevas.some((y) => (y.elegida || y.op.c?.o === 'cierra') && y.ini < x.fin && x.ini < y.fin));
    const deEste = nuevas.length ? [...quedan, ...nuevas].sort((a, b) => a.ini - b.ini) : leidas;
    lecturas.push(...deEste.map((x) => conNombreAprendido(x, { texto, capsulas: deAqui, plan })).map((x) => {
      const a = x.elegida && anclas.find((y) => y.dicho && y.t === x.op.t && y.i >= x.ini && y.i < x.fin);
      return a ? { ...x, dicho: a.dicho } : x;
    }));
    const quienes = preguntarQuienEs(visible, { plan: obra.base, lecturas: lecturas.slice(primera), anclas });
    lecturas.push(...quienes.map((x) => { const [ini, fin] = fraseEn(texto, x.ini); return { ...arma({ ...x, ini, fin }), clave: `${gi}_q${x.ini}`, ini: x.ini, fin: x.fin }; }));
  });
  lecturas.push(...leccionesPorDecir(texto, partes, anclas));
  for (const x of lecturas) {
    if (x.v && capsulas.every((y) => separadoDe(x.v, y))) capsulas.push({ i: x.v.i, l: x.v.l, k: 'ver', v: loLeido(x).igual ? 'igual' : loLeido(x).o, pid: x.pid, ...(x.op.o === 'duda' ? { duda: true } : {}) });
  }
  // En qué macro va un encargo, si se eligió a mano.
  for (const x of lecturas) {
    const lugar = x.op.o === 'pend' && anclas.findLast((a) => a.k === 'en' && a.i >= x.ini && a.i < x.fin);
    if (lugar) x.op = { ...x.op, en: lugar.m };
  }
  // "El 28" puede ser de este mes o del que viene: la cápsula dice el que se leyó.
  for (const x of lecturas) {
    if (!Number.isFinite(x.f?.v)) continue;
    const c = capsulas.findIndex((y) => y.k === 'fec' && y.i === x.ini + x.f.i);
    if (c >= 0 && capsulas[c].v !== x.f.v) capsulas[c] = { ...capsulas[c], v: x.f.v, f: { ...capsulas[c].f, v: x.f.v } };
  }
  // La cápsula cubre el nombre entero, con lo que va entre paréntesis.
  for (const { i, l } of aclaraciones) {
    const c = capsulas.findIndex((x) => x.k === 'act' && x.i < i && !texto.slice(x.i + x.l, i).trim());
    if (c >= 0) capsulas[c] = { ...capsulas[c], l: i + l - capsulas[c].i };
  }
  capsulas.sort((a, b) => a.i - b.i);
  // "Lección: …" que se dejó solo como texto: no crea la lección al guardar.
  const soloTexto = conSuLugar(texto).filter(({ i, l }) => anclas.some((a) => a.k === 'solo' && a.o === 'leccion' && a.i >= i && a.i < i + l)).map(({ i, l }) => texto.slice(i, i + l));
  return { texto, partes, grupos, lecturas, capsulas, contextos, soloTexto };
}

// "Carla ya envió la base corregida" cierra lo que otra nota dejó por hacer.
function loQueCierra(texto, { ini, fin, lecturas, notas, hoy, anclas }) {
  if (!notas.length) return VACIO;
  return [...texto.slice(ini, fin).matchAll(/[^.;\n]+/g)].flatMap((m) => {
    const desde = ini + m.index + m[0].search(/\S|$/);
    const hasta = ini + m.index + m[0].trimEnd().length;
    if (hasta <= desde || lecturas.some((x) => (x.op.o !== 'sobre' || x.op.igual) && x.ini < hasta && desde < x.fin)) return [];
    const r = casillasTerminadas(texto.slice(desde, hasta), notas);
    const suya = r && anclas.findLast((a) => a.i >= desde && a.i < hasta && (a.k === 'solo' || (a.k === 'si' && a.o === 'cierra')));
    if (!r || suya?.k === 'solo') return [];
    const ops = r.cuales.map((c) => ({ o: 'cierra', id: c.id, v: hoy }));
    const x = { ini: desde, fin: hasta, v: { i: desde + r.v.i, l: r.v.l } };
    const elegida = suya && ops.find((o) => o.id === suya.id);
    return [elegida ? { ...x, op: elegida, elegida: true } : { ...x, op: { o: 'duda', id: ops[0].id, c: ops[0] }, opciones: ops }];
  });
}

// "Se decidió que no se codifican y van en un anexo": la decisión llega hasta el
// final de la oración si lo demás no se leyó como otra cosa.
function decisionEntera(x, todas, texto) {
  const q = x.op.q.replace(/^con (?:(?:la|el|los|las) )?[^\s,]+ que /i, '');
  const desde = texto.indexOf(q.slice(1), x.ini) + q.length - 1;
  const fin = desde + texto.slice(desde).search(/[.;](?=\s|$)|\n|$/);
  const cola = desde > x.ini + q.length - 2 ? texto.slice(desde, fin).trimEnd() : '';
  const sigue = /^,?\s+(?:y|e|ni|sino)\s/i.test(cola) && !todas.some((y) => y !== x && y.op.o !== 'sobre' && y.fin > desde && y.ini < fin);
  // "La codificación ya no se hace, al final van en un anexo": empieza antes.
  const [inicio] = fraseEn(texto, x.ini);
  const cabeza = texto.slice(inicio, x.ini);
  const abre = YA_NO.test(nor(cabeza)) && /,\s*$/.test(cabeza) && !todas.some((y) => y !== x && y.op.o !== 'sobre' && y.ini < x.ini && y.fin > inicio);
  const entera = abre ? texto.slice(inicio, desde).trim() : q;
  return { ...x, op: { ...x.op, q: may(sigue ? entera + cola : entera) }, ...(abre ? { ini: inicio + cabeza.search(/\S/) } : {}), ...(sigue ? { fin: Math.max(x.fin, fin) } : {}) };
}
// Lo que se deja de hacer es una decisión, y el plan no cambia por eso.
const YA_NO = /\bya\s+no\s+(?:se\s+)?(?:hace|hacen|hara|haran|(?:va|van|ira|iran)(?!\s+(?:a|al)\b)|realiza|realizan|realizara|realizaran|(?:va|van)\s+a\s+(?:hacer|realizar)|incluye|incluyen|incluira|incluiran|presenta|presentara|necesita|necesitan|requiere)\b|\bse\s+(?:cancela|cancelo|descarta|descarto|elimina|elimino|suspende|suspendio)\b|\bqued[ao]\s+(?:descartad|cancelad|eliminad)[oa]s?\b/;

// "Hoy se la mando a las 5 p. m.": lo que ya tocaba ese día queda con su hora.
const CON_HORA = new Set(['fin', 'ini', 'hecho', 'quiza', 'pend', 'espera', 'cambia']);
function ponHora(x, hora, plan) {
  if (CON_HORA.has(x.op.o)) return { ...x, op: { ...x.op, hora } };
  if (x.op.o === 'duda') return { ...x, op: { ...x.op, c: { ...x.op.c, hora } }, opciones: x.opciones.map((o) => (CON_HORA.has(o.o) ? { ...o, hora } : o)) };
  const t = x.op.o === 'sobre' && x.obvio && plan.t.find((y) => y.id === x.op.t);
  return t ? { ...x, op: { o: 'fin', t: t.id, v: t.b, hora } } : x;
}

// "Comparar con la anterior, a cargo de Rosa": el responsable va aparte.
function conSuCargo(op, plan) {
  const m = op.q?.match(/[\s,]*\(?\ba cargo de(?:l| la| el)?\s+([^,;()]+?)\)?\s*$/i);
  const quien = m && plan.personas.find((p) => nor(p.n) === nor(m[1]));
  return quien ? { ...op, q: op.q.slice(0, m.index).trim(), r: quien.n } : op;
}

// "Realizar un comparación de con la anterior desde hoy": el nombre queda sin el
// día en que empieza ni lo que se coló al teclear.
const DESDE = /\s+(?:a\s+partir\s+de|desde)\s+(?:hoy|ma[ñn]ana|ahora|ya|(?:el\s+|este\s+)?(?:lunes|martes|mi[eé]rcoles|jueves|viernes)|el\s+\d{1,2}(?:\s+de\s+[a-z]+)?)\s*$/i;
const pulido = (op) => ({ ...op, q: op.q && (Number.isFinite(op.v) ? op.q.replace(DESDE, '') : op.q).replace(/\bun(?=\s+[a-záéíóúñ]+(?:ci[oó]n|si[oó]n|dad)\b)/gi, 'una').replace(/\s+de(?=\s+con\s)/gi, '').replace(/\s+/g, ' ') });

// "No hay cambios, se entrega el 18" tampoco mueve nada.
const NADA_CAMBIA = /\b(?:(?:no\s+(?:hay|hubo|habra|tenemos)|sin)\s+(?:ningun\s+)?cambios?|nada\s+(?:ha\s+)?(?:cambia|cambio|cambiado)|(?:sigue|mantiene|queda)\s+(?:todo\s+)?igual)\b/;
const SE_MANTIENE = /^(?:se\s+)?(?:mantiene|mantienen|mantenemos|conserva|conservan)/;

const enDuda = (x, opciones) => ({ ...x, op: { o: 'duda', t: opciones[0].t, c: opciones[0] }, opciones });

// "Todo se corre una semana": lo vencido se queda, y se pregunta si también.
function conLoVencido(x, { plan, hoy, anclas, lecturas }) {
  if (x.op.o !== 'siguen' || x.op.v !== 'todos' || !(x.op.k > 0)) return [];
  const suya = (a) => a.o === 'vencidas' && a.i >= x.ini && a.i < x.fin;
  const cuales = vencidasDe(plan, hoy, [...(x.op.menos ?? []), ...lecturas.map((y) => y.op.t).filter(Boolean)]).map((t) => t.id);
  if (!cuales.length || anclas.some((a) => a.k === 'solo' && suya(a))) return [];
  const op = { o: 'vencidas', cuales, k: x.op.k };
  const q = { ...x, op, clave: `${x.clave}_v`, fuera: undefined };
  return [anclas.some((a) => a.k === 'si' && suya(a)) ? { ...q, elegida: true } : enDuda(q, [op])];
}

// "El proyecto se atrasa una semana": todo lo que falta, si se confirma.
function conTodoElProyecto(leidas, texto, { g, taller, plan, capsulas, anclas, arma }) {
  const p = taller.proyectos.find((x) => x.id === g.pid);
  const pendientes = plan.t.filter((t) => !t.hecho && !t.conHora && !t.madre && t.b >= taller.hoy);
  if (!p || !pendientes.length) return leidas;
  return mueveElProyecto(texto, { ini: g.i, fin: g.i + g.t.length, nombres: [...p.alias, ...p.apodos], capsulas }).reduce((todas, { k, ...donde }) => {
    const quedan = todas.filter((x) => !(x.ini < donde.fin && donde.ini < x.fin));
    const suya = anclas.findLast((a) => a.o === 'siguen' && a.i >= donde.ini && a.i < donde.fin);
    if (suya?.k === 'solo') return quedan;
    const op = { o: 'siguen', v: 'todos', k, total: Math.max(...pendientes.map((t) => t.b)) };
    const x = arma({ ...donde, op });
    const nuevas = suya ? [{ ...x, elegida: true }, ...conLoVencido(x, { plan, hoy: taller.hoy, anclas, lecturas: quedan })] : [enDuda(x, [op])];
    return [...quedan, ...nuevas].sort((a, b) => a.ini - b.ini);
  }, leidas);
}

// Una frase con el nombre de una actividad que solo tiene otro proyecto.
function conLoDeOtro(leidas, texto, { g, taller, anclas, arma }) {
  if (taller.proyectos.length < 2) return leidas;
  const leerEn = (pid, frase) => leerNota(taller, frase, { base: pid, ajena: true }).lecturas.filter((x) => x.pid === pid);
  return esDeOtro(texto, { ini: g.i, fin: g.i + g.t.length, pid: g.pid, taller, leerEn }).reduce((todas, x) => {
    if (anclas.some((a) => a.k === 'solo' && a.o === 'otro' && a.i >= x.ini && a.i < x.fin)) return todas;
    const [c] = x.opciones;
    return [...todas.filter((y) => !(y.ini < x.fin && x.ini < y.fin)), { ...arma({ ...x, v: { i: c.i, l: c.l } }), op: { o: 'duda', id: c.id, c } }].sort((a, b) => a.ini - b.ini);
  }, leidas);
}

// Lo que no es obvio no cambia el plan todavía: queda como `duda`, con lo más
// probable (`c`) y las opciones que caben, hasta que se confirma.
function conPreguntas(leido, { taller, texto, visto, g, plan, anclas, revisiones, capsulas, arma }) {
  const { hoy, dif } = taller;
  const visible = texto.slice(0, g.i) + visto + texto.slice(g.i + g.t.length);
  const suyas = rangosDelFinal(leido, { texto: visible, capsulas }).map((x) => conCondicion(x, visible));
  const conocidos = new Set([...plan.personas.map((p) => p.n), ...(plan.fuera ?? []), ...taller.proyectos.flatMap((p) => p.alias)].flatMap((n) => nor(String(n)).split(/[^a-zñ]+/)).filter((w) => w.length > 2));
  const confirmada = (x, o) => anclas.find((a) => a.k === 'si' && a.i >= x.ini && a.i < x.fin && a.o === o);
  const conAncla = (op, a) => {
    const fecha = a.f == null ? null : capsulas.find((c) => c.k === 'fec' && c.i === a.f);
    return { ...op, t: a.t, ...(Number.isFinite(a.v) ? { v: a.v } : {}), ...(fecha ? { v: diaDicho(visible, fecha, op.v) } : {}) };
  };
  // De quién se venía hablando: lo último que se nombró antes en la nota.
  const antesDe = (ini) => { const p = capsulas.filter((c) => c.k === 'per' && c.i < ini && plan.personas.some((y) => y.n === c.v)).at(-1); return p ? [p.v] : []; };
  // "A las tablas les falta un corte, Rosa las corrige": también cuenta lo que se nombra de paso.
  const nombradas = [...capsulas, ...taller.de(g.pid).lector.acts(nor(g.t), plan).map((x) => ({ k: 'act', i: g.i + x.i, l: x.l, v: x.t.id })).filter((x) => capsulas.every((c) => separadoDe(c, x)))].sort((a, b) => a.i - b.i);
  // "Me pasa mañana el libro y la matriz el lunes": ya se leyó cada cosa por su nombre.
  const repite = (x) => capsulas.filter((c) => c.k === 'act' && c.i >= x.ini && c.i < x.fin).some((c) => suyas.some((y) => y !== x && y.ini < x.fin && x.ini < y.fin && ['fin', 'mover', 'hecho'].includes(y.op.o) && y.op.t === c.v && nor(x.op.q).includes(nor(texto.slice(c.i, c.i + c.l)))));
  // De lo que termina ese día, lo que más se parece a lo dicho.
  const laDeEseDia = (dicho, v) => {
    const suyas = plan.t.filter((t) => !t.hecho && t.b === v).map((t) => ({ t, k: (nor(t.n).match(/[a-zñ]{4,}/g) ?? []).filter((w) => dicho.includes(w)).length }));
    return suyas.sort((a, b) => b.k - a.k).find((x) => x.k)?.t ?? null;
  };
  const rangoVacio = (x) => {
    const desde = capsulas.find((c) => c.k === 'fec' && Number.isFinite(c.v) && c.i >= x.ini && c.i < x.ini + x.f.i && /\bdesde\s+(?:el\s+)?$/.test(nor(visible.slice(x.ini, c.i)).concat(/^(?:desde)\b/.test(nor(visible.slice(c.i))) ? 'desde ' : '')));
    if (!desde || desde.v < x.op.v) return null;
    const d = dia(x.op.v);
    const v = deFecha(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    return dia(v).getUTCDate() === d.getUTCDate() ? v : null;
  };
  const nadaCambia = (x) => NADA_CAMBIA.test(nor(visible.slice(...fraseEn(visible, x.ini))));
  // "Los reviso mañana" es la revisión de lo que se nombró; con dos revisiones por delante se pregunta cuál.
  const delVerbo = (x) => {
    const con = { texto: visible, capsulas: nombradas, plan, hoy, dif };
    const pasos = x.op.o === 'fin' ? pasosDelVerbo(x, con) : x.op.o === 'pend' ? pasosDePendiente(x, con) : [];
    if (pasos.length > 1) return enDuda(x, pasos.slice(0, 3));
    return pasos.length ? { ...x, obvio: true, op: ES_TIPO.test(pasos[0].o) ? { ...pasos[0], id: `v${x.ini}` } : pasos[0] } : null;
  };
  const sueltas = sinNombrar(visible, { ini: g.i, fin: g.i + g.t.length, capsulas, lecturas: suyas, plan, hoy }).flatMap((q) => {
    const a = confirmada(q, q.op.o);
    if (a) return [arma({ ...q, op: conAncla(q.op, a), elegida: true })];
    if (anclas.some((y) => y.k === 'solo' && y.i >= q.ini && y.i < q.fin)) return [arma({ ...q, op: { o: 'texto' } })];
    if (q.op.o === 'fin' && nadaCambia(q) && plan.t.some((t) => !t.hecho && t.b === q.op.v)) return [];
    // "La oficina define las variables, quedó en mandarlas el 8": llega ese día.
    const espera = q.entrega && suyas.findLast((x) => x.op.o === 'espera' && x.op.v == null && x.ini < q.ini && !/[.;\n]/.test(visible.slice(x.ini, q.ini).trimEnd().slice(0, -1)));
    if (espera) { espera.op = { ...espera.op, v: q.op.v }; return []; }
    // "No llega con los formularios, se le da hasta el lunes": es lo que se acaba de nombrar.
    const deLoDicho = (q.plazo || q.pronombre) && plan.t.find((t) => !t.hecho && t.id === capsulas.filter((c) => c.k === 'act' && c.i < q.ini).at(-1)?.v);
    if (deLoDicho && q.plazo && !/[.;\n]\s*\S/.test(visible.slice(capsulas.filter((c) => c.k === 'act' && c.i < q.ini).at(-1).i, q.ini))) return [arma({ ...q, op: { ...q.op, t: deLoDicho.id } })];
    const paso = delVerbo(arma({ ...q, suelta: true }));
    if (paso) return [paso];
    const cuales = [...(deLoDicho ? [deLoDicho] : []), ...candidatas(plan, { ...q.op, cumple: q.cumple, entrega: q.entrega, palabras: q.palabras, de: q.de, antesDe: antesDe(q.ini), hoy, dif }).filter((t) => t !== deLoDicho)].slice(0, 3)
      .map((t) => ({ ...q.op, t: t.id })).sort((a, b) => mueveLejos(plan, a, dif) - mueveLejos(plan, b, dif));
    return cuales.length ? [enDuda(arma({ ...q, suelta: true }), cuales)] : [];
  });
  const quedan = suyas.filter((x) => !(x.op.o === 'pend' && (sueltas.some((q) => x.ini < q.fin && q.ini < x.fin) || repite(x))))
    .map((x) => {
      // "Los subsana para mañana" es un paso que el plan ya tiene.
      const igual = x.v && ((x.op.o === 'fin' && SE_MANTIENE.test(nor(visible.slice(x.v.i, x.v.i + x.v.l)))) || (/^(?:fin|pend)$/.test(x.op.o) && Number.isFinite(x.op.v) && nadaCambia(x)));
      // Confirmado: lo que parecía algo nuevo es ese paso del plan.
      const elegido = !x.entera && x.op.o === 'pend' && pasosDePendiente(x, { texto: visible, capsulas: nombradas, plan, hoy, dif }).map((o) => [o, confirmada(x, o.o)]).find(([o, a]) => a?.t === o.t);
      if (elegido) return { ...x, op: conAncla(elegido[0], elegido[1]), elegida: true };
      const suyo = !igual && !x.entera && !confirmada(x, 'fin') && delVerbo(x);
      if (suyo) return suyo;
      // "No entregó la matriz, se pospone al 28", y la matriz termina el 30: es el
      // paso que tocaba antes de ese día.
      const tocaba = !igual && !x.conSuFecha && !confirmada(x, 'fin') && x.op.o === 'fin' ? pasoQueTocaba(x, { texto: visible, plan }) : [];
      if (tocaba.length) return tocaba.length === 1 ? { ...x, obvio: true, op: tocaba[0] } : enDuda(x, tocaba.slice(0, 3));
      // "Se mantiene para el 18": lo que ya termina ese día no cambia.
      if (!igual) return x;
      const misma = laDeEseDia(nor(visible.slice(...fraseEn(visible, x.ini))), x.op.v);
      return misma ? { ...x, op: { o: 'sobre', t: misma.id, igual: true } } : x;
    });
  for (const q of pasosHechos(visible, { ini: g.i, fin: g.i + g.t.length, capsulas: nombradas, lecturas: [...quedan, ...sueltas], plan, hoy, dif })) {
    const a = confirmada(q, 'hecho');
    if (anclas.some((y) => y.k === 'solo' && y.i >= q.ini && y.i < q.fin)) continue;
    const x = arma({ ...q, suelta: true });
    sueltas.push(a ? { ...x, op: conAncla(q.op, a), elegida: true } : q.obvio ? x : enDuda(x, q.opciones));
  }
  for (const q of loRevisaronEllos(visible, { ini: g.i, fin: g.i + g.t.length, capsulas: nombradas, revisiones, lecturas: [...quedan, ...sueltas], plan, hoy, dif })) {
    const a = confirmada(q, 'hecho');
    if (anclas.some((y) => y.k === 'solo' && y.i >= q.ini && y.i < q.fin)) continue;
    const x = arma({ ...q, suelta: true });
    sueltas.push(a ? { ...x, op: conAncla(q.op, a), elegida: true } : q.obvio ? x : enDuda(x, q.opciones));
  }
  for (const q of loQueSubsana(visible, { ini: g.i, fin: g.i + g.t.length, capsulas: nombradas, lecturas: [...quedan, ...sueltas], plan, hoy, dif })) {
    const a = confirmada(q, q.op.o);
    if (anclas.some((y) => y.k === 'solo' && y.i >= q.ini && y.i < q.fin)) continue;
    const x = arma({ ...q, op: q.op.o === 'pend' ? { ...q.op, id: `s${q.ini}` } : q.op, obvio: true });
    sueltas.push(a?.t && a.t !== q.op.t ? { ...x, op: conAncla(q.op, a), elegida: true } : q.opciones.length > 1 ? enDuda(x, q.opciones) : x);
  }
  const leidas = quedan.map((x) => {
    if (x.elegida || x.obvio || x.op.o === 'duda') return x;
    if (x.op.o === 'pend' && Number.isFinite(confirmada(x, 'pend')?.v)) return { ...x, op: { ...x.op, v: confirmada(x, 'pend').v }, elegida: true };
    const aMover = x.op.o === 'pend' ? pideMover(plan, x.op) : [];
    if (aMover.length) {
      const a = confirmada(x, 'fin');
      return a ? { ...x, op: conAncla(aMover[0], a), elegida: true } : { ...enDuda(x, aMover), leidaComo: 'pend' };
    }
    // "Menos el informe": puede haber más de uno.
    if (x.op.o === 'siguen' && x.fuera?.length === 1) {
      const a = confirmada(x, 'siguen');
      if (a) return { ...x, op: { ...x.op, menos: [a.t] }, elegida: true };
      const cuales = seLlaman(plan, texto, x.fuera[0]).slice(0, 3);
      return cuales.length > 1 ? enDuda(x, cuales.map((t) => ({ ...x.op, t: t.id, menos: [t.id] }))) : x;
    }
    const a = confirmada(x, x.op.o);
    if (a) return { ...x, op: conAncla(x.op, a), elegida: true };
    // "La revisión de la propuesta pasa al 13": ¿la del equipo o la del cliente?
    if (x.entre) return enDuda(x, x.entre);
    // "El campo de Lima Norte ya terminó": falta el resto.
    if (soloUnaParte(x, { texto: visible, capsulas, plan, conocidos })) return enDuda(x, [{ ...x.op, completo: true }]);
    // "Desde hoy hasta el 22 de diciembre", dicho el 22: ¿de este mes o del que viene?
    const otroDia = x.op.o === 'pend' && x.f && rangoVacio(x);
    if (otroDia) return { ...enDuda(x, [x.op, { ...x.op, v: otroDia }]), op: { o: 'duda', id: x.op.id, c: x.op } };
    const pregunta = preguntaDe(x, { texto: visible, capsulas, lecturas: quedan, plan, antesDe: antesDe(x.ini), hoy, dif });
    // "Termina el sábado 9": ¿el viernes 8 o el lunes 11?
    const [primera, ...otras] = pregunta?.opciones ?? [x.op];
    const cercanos = primera.t === x.op.t && primera.v === x.op.v && !otras.some((o) => o.t === x.op.t) ? diasCercanos(x, { texto: visible, capsulas, taller }) : null;
    if (cercanos) return { ...enDuda(x, [...cercanos, ...otras].slice(0, 3)), ...(x.op.o === 'pend' ? { op: { o: 'duda', id: x.op.id, c: cercanos[0] } } : {}) };
    // "Conversar la posibilidad de tenerla el 7": todavía no está decidido.
    if (!pregunta) return x.tentativa ? enDuda(x, [x.op]) : x;
    const { opciones: todas, ...mas } = pregunta;
    // Lo que se dejó fuera ("menos la supervisión") no puede ser lo que se mueve.
    const opciones = x.op.menos ? todas.filter((o) => !x.op.menos.includes(o.t)) : todas;
    if (x.op.menos && opciones.length < 2 && opciones[0]?.t === x.op.t) return x;
    if (!opciones.length) return x;
    return { ...enDuda(x, x.soloEsta ? [x.op] : opciones), ...mas, leida: x.op.t };
  });
  sueltas.push(...leidas.flatMap((x) => conLoVencido(x, { plan, hoy, anclas, lecturas: [...leidas, ...sueltas] })));
  // "Se atrasa una semana. Mejor dos": vale lo último que se dijo.
  leidas.forEach((x, k) => {
    const nueva = !x.elegida && corregida(x, { texto: visible, capsulas, lecturas: [...leidas, ...sueltas], plan });
    if (nueva) leidas[k] = { ...x, op: nueva.op, tacha: nueva.tacha, corrige: nueva.hasta };
  });
  // "Se atrasa, no, se adelanta dos días": lo corregido no es un problema.
  for (let k = leidas.length - 1; k > 0; k -= 1) if (leidas[k].op.o === 'duda' && leidas[k - 1].op.o === 'riesgo' && leidas[k - 1].op.t === leidas[k].op.t && leidas[k - 1].oracion === leidas[k].oracion) leidas.splice(k - 1, 1);
  // "Se adelanta un día, se entrega el 29": la fecha repite lo que ya se movió.
  for (let k = leidas.length - 1; k > 0; k -= 1) {
    const [a, b] = [leidas[k - 1], leidas[k]];
    const repite = (op) => op.o === 'fin' && a.op.o === 'mover' && op.t === a.op.t && taller.mas(plan.t.find((t) => t.id === op.t).b, a.op.k) === op.v;
    if (a.oracion === b.oracion && (b.op.o === 'duda' ? b.opciones.some(repite) : repite(b.op))) leidas.splice(k, 1);
  }
  // "Todo va conforme a lo planeado": se dice que no cambia nada. Si la misma
  // oración cuenta un cambio, vale el cambio.
  for (const { ini, fin } of sinCambiosEn(visible.slice(g.i, g.i + g.t.length))) {
    const [desde, hasta] = fraseEn(visible, g.i + ini);
    if ([...leidas, ...sueltas].some((x) => (x.op.o !== 'sobre' || x.op.igual) && x.ini < hasta && desde < x.fin)) continue;
    // "La limpieza va según el plan", "no hay cambios en la limpieza", "sale el 18".
    const pegada = (c) => /^\s*:?\s*(?:ya\s+)?$/i.test(visible.slice(c.i + c.l, g.i + ini)) || /^\s+(?:en|de|con|para)\s+(?:(?:el|la|los|las)\s+)?$/i.test(visible.slice(g.i + fin, c.i));
    const act = capsulas.find((c) => c.k === 'act' && c.i >= desde && c.i < hasta && pegada(c) && plan.t.some((t) => t.id === c.v && !t.hecho))?.v;
    const dia = capsulas.find((c) => c.k === 'fec' && c.i >= desde && c.i < hasta && Number.isFinite(c.v));
    const t = act ?? (dia && laDeEseDia(nor(visible.slice(desde, hasta)), dia.v)?.id);
    sueltas.push(arma({ op: { o: 'sobre', igual: true, ...(t ? { t } : {}) }, obvio: true, ini: g.i + ini, fin: g.i + fin, v: { i: g.i + ini, l: fin - ini } }));
  }
  // "La codificación ya no se hace": con un día ("ya no va el 5") es otra cosa.
  for (const m of visible.slice(g.i, g.i + g.t.length).matchAll(/[^.;\n]+/g)) {
    const seDeja = nor(m[0]).match(YA_NO);
    const ini = g.i + m.index + m[0].search(/\S|$/);
    const fin = g.i + m.index + m[0].trimEnd().length;
    if (!seDeja || [...leidas, ...sueltas].some((x) => (x.op.o !== 'sobre' || x.op.igual) && x.ini < fin && ini < x.fin) || capsulas.some((c) => (c.k === 'fec' && c.i >= ini && c.i < fin) || (c.k === 'per' && c.i >= ini && c.i < g.i + m.index + seDeja.index))) continue;
    if (anclas.some((a) => a.k === 'solo' && a.i >= ini && a.i < fin)) continue;
    sueltas.push(arma({ op: { o: 'dec', id: `d${ini}`, q: may(texto.slice(ini, fin)) }, ini, fin, v: { i: g.i + m.index + seDeja.index, l: seDeja[0].length } }));
  }
  // Cada una en su lugar: un cambio parte de lo que dejó el anterior.
  for (const q of sueltas) {
    if (q.op.o === 'texto') continue;
    const k = leidas.findIndex((x) => x.ini > q.ini);
    leidas.splice(k < 0 ? leidas.length : k, 0, q);
  }
  // "Bruno terminó la base y hoy la mando": si el envío todavía falta, la base
  // no se cierra entera; lo que terminó es lo que iba antes.
  return leidas.flatMap((x, n) => {
    // "De ello depende el informe": lo que se acaba de decir, con su dueño y su día.
    if (!x.deLoAnterior) return [x];
    const de = leidas.slice(0, n).findLast((y) => ['pend', 'espera'].includes(loLeido(y).o));
    const { q, r, de: deQuien, v } = de ? loLeido(de) : {};
    return q ? [{ ...x, op: { ...x.op, q: min(q), de: [].concat(r ?? deQuien ?? [])[0] ?? '', ...(v != null && de.op.o !== 'duda' ? { v } : {}) } }] : [];
  }).map((x) => {
    const t = x.op.o === 'hecho' && !x.elegida && plan.t.find((y) => y.id === x.op.t && !y.madre);
    const falta = t && leidas.map((y) => y !== x && y.ini > x.ini && (['fin', 'ini'].includes(y.op.o) || (y.op.o === 'sobre' && y.obvio)) && plan.t.find((z) => z.id === y.op.t && z.madre === t.id && !z.hecho)).find(Boolean);
    if (!falta) return x;
    const antes = plan.t.filter((y) => y.madre === t.id && !y.hecho && y !== falta && y.b <= falta.b && y.tras !== falta.id && !PASO_APARTE.test(nor(y.n)));
    return antes.length ? enDuda(x, [...antes.slice(-2).reverse().map((y) => ({ ...x.op, t: y.id })), x.op]) : { ...x, op: { o: 'sobre', t: t.id } };
  });
}
const PASO_APARTE = /^avance\b/;

// Lo que la frase dice, confirmado o no.
export const loLeido = (x) => (x.op.o === 'duda' ? x.op.c : x.op);

// Lo que se recuerda al contestar una pregunta. `op`: la opción elegida, o null
// si la frase se queda como texto.
export const anclaDe = (x, op) => {
  const i = x.v?.i ?? x.ini;
  if (x.sinEntender) {
    return !op || op.o === 'comentario' ? { k: 'solo', i, o: 'comentario' }
      : { k: 'si', i, o: op.o, t: op.t, sinEntender: true, ...(op.v == null ? {} : { v: op.v }), ...(op.k == null ? {} : { k2: op.k }), ...(op.r ? { r: op.r } : {}) };
  }
  if (!op && x.op.c?.o === 'quien') return { k: 'solo', i, o: 'quien', dicho: x.op.c.dicho };
  if (!op) return { k: 'solo', i, o: x.suelta ? 'suelta' : x.leidaComo ?? loLeido(x).o };
  if (op.o === 'otro') return { k: 'de', i: op.i, pid: op.id, o: op.c.o, t: op.c.t };
  if (['cierra', 'ent', 'ausencia'].includes(op.o)) return { k: 'si', i, o: op.o, id: op.id };
  return { k: 'si', i, o: op.o, t: op.t, ...(op.o === 'pend' || op.porDia ? { v: op.v } : {}), ...(op.f == null ? {} : { f: op.f }), ...(op.ya ? { ya: op.ya } : {}) };
};

// Los renglones que empiezan con un punto de la reunión: { i, l, fin }, con `l`
// hasta los dos puntos y `fin` donde acaba el renglón.
function encabezadosDe(grupo, temas) {
  const salida = [];
  for (const tema of temas) {
    for (let i = grupo.t.indexOf(tema); i >= 0; i = grupo.t.indexOf(tema, i + tema.length)) {
      const antes = grupo.t.slice(grupo.t.lastIndexOf('\n', i - 1) + 1, i);
      const cierre = grupo.t.slice(i + tema.length).match(/^\s*:/);
      if (!/^[\s\-*•]*$/.test(antes) || !cierre) continue;
      const salto = grupo.t.indexOf('\n', i);
      salida.push({ i, l: tema.length + cierre[0].trimEnd().length, fin: salto < 0 ? grupo.t.length : salto });
    }
  }
  return salida;
}

// De dónde a dónde va la frase que contiene la letra `c`.
export function fraseEn(texto, c) {
  const antes = Math.max(...['. ', '\n', '; '].map((s) => { const i = texto.lastIndexOf(s, c - 1); return i < 0 || c === 0 ? 0 : i + s.length; }));
  const fin = texto.slice(c).search(/[.;](?:\s|$)|\n/);
  return [antes, fin < 0 ? texto.length : c + fin + 1];
}

// El proyecto del renglón donde está el cursor.
export function proyectoEn(lectura, c, base) {
  let pid = base;
  for (const t of lectura.partes) if (t.i <= c) pid = t.pid;
  return pid;
}

export const lecturasDe = (lectura, pid) => lectura.lecturas.filter((x) => x.pid === pid);
export const cambiosDe = (lectura, pid) => lecturasDe(lectura, pid).map((x) => ({ op: x.op }));

// ── Corregir al terminar la palabra ─────────────────────────────────────────
// Nombres, actividades y fechas mal tecleados o sin tilde; ⌘Z devuelve lo
// tecleado. Lo que no se reconoce se queda como está.
const CON_TILDE = new Map(
  'lunes martes miércoles jueves viernes sábado domingo enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre mañana días próxima también todavía reunión revisión decisión confirmación aprobación autorización códigos código codificación gráficos presentación limpieza informe tablas cuestionario semana semanas'
    .split(' ')
    .map((w) => [nor(w).replace('ñ', 'n'), w]),
);
export function corregirPalabra(obra, palabra, antes) {
  const n = nor(palabra);
  if (n === 'mas' && palabra === 'mas' && /(?:d[ií]as?|semanas?)\s+$/i.test(antes)) return 'más';
  const gente = obra.lector.quienes(obra.base);
  const c = corrige(n, obra.lector.vocabulario(obra.base));
  if (c === n && n === palabra.toLowerCase() && !CON_TILDE.has(c) && !gente.some((x) => nor(x) === c)) return null;
  const persona = gente.find((x) => nor(x) === c);
  if (persona) return /^[A-ZÁÉÍÓÚ]{2}/.test(palabra) || persona === palabra ? null : persona;
  const verbo = c !== n && VB.has(c) && VB.get(c).every((x) => /[pxisgd]/.test(x.t)) ? c : null;
  const bien = CON_TILDE.get(c) ?? verbo;
  if (!bien || bien.length < 4) return null;
  const salida = /^[A-ZÁÉÍÓÚ]/.test(palabra) ? may(bien) : bien;
  return salida === palabra ? null : salida;
}

// La frase que da por terminada una actividad. Con el nombre corto se lee mejor;
// si con él no queda claro cuál es ("el reporte de avance" de cada semana), va
// el nombre completo.
export function fraseDeTerminada(taller, pid, t) {
  const { completar } = taller.de(pid);
  const frases = [completar.terminada(t), completar.terminada({ ...t, c: t.n })];
  return frases.find((f) => leerNota(taller, f, { base: pid }).lecturas.some((x) => loLeido(x).o === 'hecho' && loLeido(x).t === t.id)) ?? frases[1];
}
