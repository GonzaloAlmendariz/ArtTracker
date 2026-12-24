// Una frase escrita en Hoy: "ya salió el primer entregable, el esqueleto pasa al
// miércoles" (dueño, 23 dic). La lee el mismo lector de las notas; aquí solo se
// decide de qué proyecto es cada pedazo, porque en Hoy están todos a la vez:
// 1. el que se nombra; 2. el único donde existe esa actividad; 3. si hay varios,
// el que la tiene en la lista de Hoy. Si siguen siendo varios, se pregunta.
import { deOtros } from './notas-plan/otros-proyectos.js';
import { aIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { cambiosDe, leerNota } from './notas-plan/nota.js';
import { nor } from './notas-plan/palabras.js';
import { encabezadoDe } from './reporte-del-dia.js';

const CORTE = /[.;](?=\s)|\n|,\s+(?=(?:y|pero|lo|el|la|los|las|ya|en)\s)|\s(?=y\s+(?:ya|lo|el|la|los|las|en)\s)/giu;
const PIDE_ACTIVIDAD = /\b(?:pasa|pasan|mueve|mueven|corre|corren|atras|adelant|termin|listo|lista|sali|envi|entreg)/;
export const sinY = (t) => t.replace(/^y\s+/i, '');
const lista = (v) => (Array.isArray(v) ? v : []);

function pedazos(texto) {
  const salida = [];
  let u = 0;
  for (const m of texto.matchAll(CORTE)) { salida.push(texto.slice(u, m.index)); u = m.index + m[0].length; }
  salida.push(texto.slice(u));
  return salida.map((t) => t.trim()).filter((t) => /[\p{L}\d]/u.test(t));
}

// Las actividades y los entregables que Hoy tiene a la vista: Set de ids.
export const idsALaVista = (grupos) => new Set(Object.values(grupos).flat().flatMap((item) => [
  item.lote?.id, item.lote?.entregableId, item.entrega?.entregableId, item.entrega?.microId, ...lista(item.siguientes).map((s) => s.id),
]).filter(Boolean));

// "Lo de clima", "la base de clima": una palabra que solo tiene el nombre de un
// proyecto, dicha después de "de" o "en".
const VAGAS = new Set('campo datos equipo estudio estudios encuesta encuestas proyecto programa general trabajo informe linea servicio sistema herramientas evaluacion'.split(' '));
const propiasDe = (p) => new Set(nor(p.proyecto.nombre).split(/[^a-zñ]+/).filter((w) => w.length > 4 && !VAGAS.has(w)));
function proyectoDicho(taller, t) {
  const dichas = [...nor(t).matchAll(/\b(?:de|del|en)\s+(?:la\s+|el\s+|los\s+|las\s+)?([a-zñ]{5,})/g)].map((m) => m[1]);
  if (!dichas.length) return null;
  const suyos = taller.proyectos.filter((p) => { const propias = propiasDe(p); return dichas.some((w) => propias.has(w)); });
  return suyos.length === 1 ? suyos[0].id : null;
}

// De qué proyecto es cada pedazo: [{ texto, pid, opciones }]. `elegidos`: lo que
// se contestó, por el texto del pedazo.
export function repartirFrase(taller, texto, { aLaVista = new Set(), elegidos = {} } = {}) {
  const nombra = (pid, t) => { const obra = taller.de(pid); return obra ? obra.lector.acts(t, obra.base) : []; };
  const nombraAlgo = (t) => taller.proyectos.some((p) => nombra(p.id, t).length > 0);
  // "…pasan al viernes 15, ajuste de preguntas listo": dos actividades, dos pedazos.
  const porComas = (t) => t.split(/,\s+/).reduce((sale, x) => {
    if (sale.length && !(nombraAlgo(x) && nombraAlgo(sale.at(-1)))) sale.push(`${sale.pop()}, ${x}`);
    else sale.push(x);
    return sale;
  }, []);
  let actual = null;
  return pedazos(texto).flatMap(porComas).map((t) => {
    const nombrado = deOtros(t, null, taller.proyectos, (pid, x) => nombra(pid, x).length > 0)[0]?.pid ?? null;
    const dicho = nombrado ?? proyectoDicho(taller, t);
    let pid = elegidos[t] ?? nombrado;
    let opciones = [];
    if (!pid) {
      const suyos = taller.proyectos.map((p) => ({ id: p.id, acts: nombra(p.id, t) })).filter((x) => x.acts.length);
      const mejor = Math.max(0, ...suyos.flatMap((x) => x.acts.map((a) => a.l)));
      // "El esqueleto de la presentación" gana a la "presentación" de otro proyecto.
      const largos = suyos.filter((x) => x.acts.some((a) => a.l === mejor) && (!dicho || x.id === dicho));
      const visibles = largos.filter((x) => x.acts.some((a) => aLaVista.has(a.ref ?? String(a.v ?? a.t).replace(/^\w+:/, ''))));
      const quedan = visibles.length ? visibles : largos;
      if (quedan.length === 1) pid = quedan[0].id;
      else if (quedan.length) opciones = quedan.map((x) => x.id);
      // "Y se envió ayer" sigue hablando de lo anterior; "y la capacitación pasa al
      // martes" habla de otra cosa que no se encontró.
      else pid = dicho ?? (/^(?:y\s+)?(?:el|la|los|las)\s/i.test(t) ? null : actual);
    }
    if (pid) actual = pid;
    return { texto: t, pid, opciones };
  });
}

// Las que se ofrecen cuando no se dijo cuál: las de la lista de Hoy o, si no hay,
// las que están en marcha o las que siguen.
function actividadesPara(taller, pid, aLaVista = new Set()) {
  const abiertas = taller.de(pid).base.t.filter((t) => !t.hecho && !t.conHora);
  const visibles = abiertas.filter((t) => aLaVista.has(t.ref));
  const enMarcha = abiertas.filter((t) => t.a <= taller.hoy);
  return [visibles, enMarcha, abiertas].find((x) => x.length)?.sort((a, b) => a.b - b.b).slice(0, 4) ?? [];
}

// { partes, nota, documento, doc, porElegir, sinActividad, dudas }
export function leerFrase(taller, texto, { aLaVista, elegidos, anclas = [] } = {}) {
  const partes = repartirFrase(taller, texto, { aLaVista, elegidos });
  const porProyecto = new Map();
  for (const p of partes) if (p.pid) porProyecto.set(p.pid, [...(porProyecto.get(p.pid) ?? []), p.texto]);
  const renglones = [...porProyecto].flatMap(([pid, dichos]) => [
    encabezadoDe(taller.proyectos.find((p) => p.id === pid).proyecto), dichos.map(sinY).map((d) => d[0].toUpperCase() + d.slice(1)).join('. '),
  ]);
  const doc = { type: 'doc', content: renglones.map((r) => ({ type: 'paragraph', content: [{ type: 'text', text: r }] })) };
  const documento = leerDocumento(doc);
  const nota = leerNota(taller, documento.texto, { base: null, anclas, aparte: true });
  const leidas = nota.lecturas.filter((x) => x.op.o !== 'sobre' || x.op.igual);
  const callado = nor(documento.texto);
  // "Lo de clima pasa al jueves" dice el proyecto y no la actividad.
  const sinActividad = partes.filter((p) => {
    if (!p.pid || !PIDE_ACTIVIDAD.test(nor(p.texto))) return false;
    const dicho = nor(sinY(p.texto));
    const donde = callado.indexOf(dicho);
    return !leidas.some((x) => x.pid === p.pid && x.ini < donde + dicho.length && x.fin > donde);
  }).map((p) => ({ ...p, actividades: actividadesPara(taller, p.pid, aLaVista) })).filter((p) => p.actividades.length);
  return {
    partes, nota, documento, doc, sinActividad,
    porElegir: partes.filter((p) => !p.pid),
    dudas: nota.lecturas.filter((x) => x.op.o === 'duda'),
  };
}

// El plan de un proyecto con lo que dice la frase.
export const planConFrase = (taller, nota, pid) => taller.conCambios(taller.de(pid).base, cambiosDe(nota, pid));

// "Lo de clima pasa al jueves" y la actividad elegida: la frase completa.
export function nombrarActividad(texto, parte, actividad) {
  const completa = /(?:^|\s)lo\s+de(?:l|\s+(?:la|el|los|las))?\s+[\p{L}\d]+/iu.test(parte.texto)
    ? parte.texto.replace(/(^|\s)lo\s+de(?:l|\s+(?:la|el|los|las))?\s+[\p{L}\d]+/iu, `$1${actividad.n}`)
    : `${actividad.n}: ${parte.texto}`;
  return texto.replace(parte.texto, completa);
}

// Lo que se guarda: una nota por proyecto y los cambios que dice.
export const guardarFrase = ({ data, taller, lectura, hoy }) => pedidosDeNota({ data, taller, doc: lectura.doc, documento: lectura.documento, nota: lectura.nota, hoy });

// Qué le pasa a cada actividad o espera: Map(id -> { que, fecha }), para que su
// fila responda mientras se escribe. `fecha`, solo si cambia de día.
export function filasQueResponden(lectura, taller) {
  const salida = new Map();
  for (const pid of new Set(lectura.nota.lecturas.map((x) => x.pid))) {
    const { base } = taller.de(pid);
    const plan = planConFrase(taller, lectura.nota, pid);
    for (const t of plan.t) {
      const antes = base.t.find((x) => x.id === t.id);
      if (antes && !antes.hecho && t.hecho) salida.set(t.ref, { que: 'hecho' });
      else if (antes && antes.b !== t.b) salida.set(t.ref, { que: 'fecha', fecha: aIso(t.b) });
    }
    for (const x of lectura.nota.lecturas) {
      if (x.pid !== pid || !['llego', 'hechop'].includes(x.op.o)) continue;
      const suelto = [...base.e, ...base.p].find((y) => y.id === x.op.id);
      if (suelto) salida.set(suelto.ref, { que: 'hecho' });
    }
  }
  return salida;
}
