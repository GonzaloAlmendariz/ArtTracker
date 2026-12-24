// El reporte del día: qué pasó hoy en cada proyecto y qué le toca, para tenerlo
// al lado mientras se escribe. Sale del plan, de los entregables, de lo que
// avisó cada persona del equipo y de las notas; no se guarda nada aparte. Lo
// que sí se guarda es una nota tipo reporte por proyecto.
import { addDays } from './domain.js';
import { insumoDeReunion, vieneHasta } from './insumo-reunion.js';
import { calendarioDe } from './notas-plan/desde-datos.js';
import { diaLocal } from './notas-plan/detras.js';
import { aIso, crearCalendario } from './notas-plan/dias.js';
import { esAparte } from './notas-plan/lector.js';
import { nor } from './notas-plan/palabras.js';
import { cambiosDelPlan, decisionesDeNota, planEntonces, sinMotivoRepetido } from './notas-plan/reunion.js';
import { AVANCE_LABEL } from './reporte-equipo.js';
import { proyectoParecido } from './transcripcion.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const delDia = (cuando, fecha) => Boolean(cuando) && (String(cuando).length === 10 ? cuando === fecha : diaLocal(cuando) === fecha);

// De cada entregable vale lo último que le pasó en el día.
function entregablesDelDia(proyecto, fecha) {
  return lista(proyecto.entregables).flatMap((e) => {
    if (e.estado === 'entregado' && delDia(lista(e.transiciones).filter((t) => t.a === 'entregado').at(-1)?.fecha, fecha)) return [{ que: 'entregado', nombre: e.nombre, hecho: true, dato: 'Entregado' }];
    const ronda = lista(e.rondas).findLast((r) => delDia(r.cerradaEn, fecha) || delDia(r.enviadoEn, fecha));
    if (!ronda) return [];
    if (delDia(ronda.cerradaEn, fecha)) {
      const aprobado = ronda.resultado === 'visto_bueno';
      return [{ que: 'entregado', nombre: e.nombre, hecho: aprobado, dato: aprobado ? 'Aprobado' : 'Devuelto con comentarios' }];
    }
    return [{ que: 'entregado', nombre: e.nombre, dato: `Versión ${ronda.n} recibida`, quienes: [ronda.enviadoPor].filter(Boolean) }];
  });
}

// Lo que cada persona reportó de sus tareas, y lo que agregó.
function reportadoDelDia(data, fecha, proyectoId) {
  return lista(data.reportesDia).filter((r) => r.fecha === fecha).flatMap((r) => [
    ...lista(r.tareas).filter((t) => t.proyectoId === proyectoId && (t.nota || !['nada', undefined].includes(t.avance)))
      .map((t) => ({ que: 'reportado', clave: t.clave, avance: t.avance, hecho: t.avance === 'terminada', nombre: t.titulo, dato: AVANCE_LABEL[t.avance] ?? null, motivo: t.nota || null, quienes: [r.responsableId] })),
    ...lista(r.extras).filter((x) => x.proyectoId === proyectoId && x.nota)
      .map((x) => ({ que: 'reportado', avance: 'extra', nombre: x.nota, dato: null, quienes: [r.responsableId] })),
  ]);
}

// La "Nota general" de cada persona: [{ responsableId, texto }].
export const notasGenerales = (data, fecha) => lista(data.reportesDia)
  .filter((r) => r.fecha === fecha && r.general?.trim())
  .map((r) => ({ responsableId: r.responsableId, texto: r.general.trim() }));

// Lo mismo dicho por dos lados se cuenta una vez, con quién y su nota.
function juntar(items) {
  const salida = [];
  for (const x of items) {
    const previo = x.nombre && salida.find((y) => y.nombre && nor(y.nombre) === nor(x.nombre) && (x.que !== 'fecha' && y.que !== 'fecha'));
    if (!previo) salida.push(x);
    else Object.assign(previo, { motivo: previo.motivo ?? x.motivo, ...(x.avance ? { avance: x.avance } : {}), quienes: previo.quienes?.length ? previo.quienes : x.quienes });
  }
  return salida;
}

export function pasoEnElDia(data, proyecto, fecha) {
  const { dif } = crearCalendario(calendarioDe(data));
  // Desde el fin del día anterior y sin lo que vino después de ese día.
  const ayer = { id: '', fecha: addDays(fecha, -1), notas: [] };
  const delPlan = cambiosDelPlan(planEntonces(data, proyecto.id, ayer, { sin: (h) => diaLocal(h.cuando) > fecha }), { aIso, dif });
  const llegaron = lista(proyecto.insumos).filter((i) => i.estado === 'recibido' && delDia(i.llegoEn, fecha)).map((i) => ({ que: 'llego', nombre: i.nombre }));
  const decisiones = lista(data.bitacora).filter((n) => n.proyectoId === proyecto.id && n.fecha === fecha && n.tipo !== 'reporte')
    .flatMap(decisionesDeNota).map((texto) => ({ que: 'decision', texto }));
  return sinMotivoRepetido(juntar([
    ...entregablesDelDia(proyecto, fecha),
    ...delPlan.filter((c) => c.que === 'hecha'), ...llegaron,
    ...delPlan.filter((c) => c.que === 'fecha'),
    ...reportadoDelDia(data, fecha, proyecto.id),
    ...decisiones,
  ]));
}

// Las notas del reporte de un día, en el orden en que van los proyectos.
export function notasDelReporte(data, fecha) {
  const lugar = new Map(lista(data.proyectos).map((p, i) => [p.id, i]));
  return lista(data.bitacora).filter((n) => n.tipo === 'reporte' && n.fecha === fecha)
    .sort((a, b) => (lugar.get(a.proyectoId) ?? 99) - (lugar.get(b.proyectoId) ?? 99));
}

// Cada proyecto con lo de ese día: [{ id, proyecto, paso, viene, conNota }].
// Van en el orden en que se recorren en la reunión; los que no tienen nada que
// contar quedan al final.
export function diaPorProyecto(data, { fecha }) {
  const insumo = insumoDeReunion(data, { hoy: fecha, fecha });
  const conNota = new Set(notasDelReporte(data, fecha).map((n) => n.proyectoId));
  const filas = insumo.proyectos.map((fila) => {
    const vencidas = fila.paso.filter((c) => c.que === 'vencida').map((c) => ({ ...c, tarde: !c.fase }));
    return { id: fila.id, proyecto: fila.proyecto, conNota: conNota.has(fila.id), paso: pasoEnElDia(data, fila.proyecto, fecha), viene: [...vencidas, ...vieneHasta(fila, insumo.hasta)] };
  });
  return [...filas.filter((f) => f.paso.length || f.viene.length), ...filas.filter((f) => !f.paso.length && !f.viene.length)];
}

// ── Lo que no dice de qué proyecto es ─────────────────────────────────────────
// Lo escrito en una parte, también lo que va entre asteriscos.
export const escritoEn = (nota, p) => nota.texto.slice(p.i, p.i + p.t.length).trim();
// Ya se escribió algo de un proyecto (o de alguno): un título solo no cuenta.
export const conAlgoEscrito = (nota, pid = null) => nota.partes.some((p) => !p.cab && (!pid || p.pid === pid) && escritoEn(nota, p));
// La primera parte escrita sin proyecto: { i, rotulo, frase }, con `rotulo` si
// empieza con "Adicionales:" o parecido.
export function loSuelto(nota) {
  const n = nota.partes.findIndex((p) => !p.pid && escritoEn(nota, p));
  if (n < 0) return null;
  const bloque = [];
  for (const p of nota.partes.slice(n)) { if (p.pid) break; bloque.push(p); }
  const rotulo = esAparte(escritoEn(nota, bloque[0]));
  const dicho = (rotulo ? bloque.slice(1) : bloque).map((p) => escritoEn(nota, p)).find(Boolean);
  return dicho ? { i: bloque[0].i, rotulo, frase: dicho.replace(/^[-*•]\s+/, '') } : null;
}

// ── Un reporte pegado ────────────────────────────────────────────────────────
// Quien pega un reporte entero pone títulos a su manera ("1. Proyecto Hábitos
// digitales", "**SATISFACCIÓN**"): cada uno pasa a ser el nombre con que la hoja
// separa los proyectos. El resto queda como se escribió.
export const encabezadoDe = (proyecto) => `${proyecto.codigo || proyecto.nombre}:`;
const ADORNO = /^[\s#>*_-]*(?:\d+[.)-]\s*)?[*_]*(?:(?:proyecto|estudio)\s*:?\s+)?/iu;
export function conEncabezados(texto, proyectos) {
  const suyo = (dicho) => {
    const limpio = dicho.replace(/[*_]+/g, '').trim();
    if (!limpio) return null;
    return proyectos.find((p) => [p.codigo, p.nombre].filter(Boolean).some((n) => nor(n) === nor(limpio))) ?? proyectoParecido(limpio, proyectos);
  };
  return String(texto ?? '').split('\n').flatMap((linea) => {
    if (!linea.trim()) return [linea];
    const sinAdorno = linea.replace(ADORNO, '');
    const [, titulo, resto] = sinAdorno.match(/^([^:\n]{2,80}?)[*_\s]*:[*_\s]*(.*)$/) ?? [null, sinAdorno.length <= 80 ? sinAdorno : '', ''];
    const proyecto = /[.;]$/.test(titulo.trim()) ? null : suyo(titulo);
    if (!proyecto) return [linea];
    return [encabezadoDe(proyecto), ...(resto.trim() ? [resto.trim()] : [])];
  }).join('\n');
}

// Lo que quedó a medio escribir en la vista anterior, que guardaba un texto por
// proyecto y aparte lo que no era de ninguno.
export function desdeBorradorAnterior(borrador, proyectos) {
  if (!borrador) return '';
  const bloques = [];
  const ids = [...new Set([...lista(borrador.proyectoIds), ...Object.keys(borrador.textos ?? {})])];
  for (const id of ids) {
    const proyecto = proyectos.find((p) => p.id === id);
    const suyo = String(borrador.textos?.[id] ?? '').trim();
    if (proyecto && suyo) bloques.push(`${encabezadoDe(proyecto)}\n${suyo}`);
  }
  if (String(borrador.texto ?? '').trim()) bloques.push(conEncabezados(borrador.texto.trim(), proyectos));
  for (const s of lista(borrador.sinProyecto)) if (String(s?.texto ?? '').trim()) bloques.push(`${s.titulo || 'Adicionales'}:\n${s.texto.trim()}`);
  return bloques.join('\n\n');
}
