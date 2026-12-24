// El reporte del día: qué pasó hoy en cada proyecto y qué le toca, para tenerlo
// al lado mientras se escribe. Sale del plan, de los entregables, de lo que
// avisó cada persona del equipo y de las notas; no se guarda nada aparte. Lo
// que sí se guarda es una nota tipo reporte por proyecto.
import { textoPlano } from './bitacora-format.js';
import { diasHabilesPrevios } from './cierre-dia.js';
import { addDays, diasLaborables, feriadosSet } from './domain.js';
import { acuerdosDeSesion, insumoDeReunion, vieneHasta } from './insumo-reunion.js';
import { calendarioDe } from './notas-plan/desde-datos.js';
import { diaLocal } from './notas-plan/detras.js';
import { aIso, crearCalendario } from './notas-plan/dias.js';
import { esAparte } from './notas-plan/lector.js';
import { nor } from './notas-plan/palabras.js';
import { cambiosDelPlan, decisionesDeNota, planEntonces, sinMotivoRepetido } from './notas-plan/reunion.js';
import { AVANCE_LABEL } from './reporte-equipo.js';
import { nombreCorto, responsablesActivos } from './team-management.js';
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
      return [{ que: 'entregado', nombre: e.nombre, hecho: aprobado, dato: aprobado ? 'Con visto bueno' : 'Devuelto con comentarios' }];
    }
    return [{ que: 'entregado', nombre: e.nombre, dato: `Versión ${ronda.n} recibida`, quienes: [ronda.enviadoPor].filter(Boolean) }];
  });
}

// Cuántos días hábiles lleva una tarea igual, según lo que reportó su
// responsable. Un día sin reporte no corta la cuenta; dos seguidos, sí.
const DIAS_ATRAS = 40;
function diasIgual(data, fecha, responsableId, { clave, avance }) {
  let dias = 1;
  let sinDecir = 0;
  for (const dia of diasHabilesPrevios(data, fecha, DIAS_ATRAS).reverse()) {
    const antes = lista(lista(data.reportesDia).find((r) => r.fecha === dia && r.responsableId === responsableId)?.tareas).find((t) => t.clave === clave);
    if (antes && antes.avance !== avance) break;
    if (antes) { dias += sinDecir + 1; sinDecir = 0; } else if ((sinDecir += 1) > 1) break;
  }
  return dias;
}
// Desde el tercer día se dice cuántos lleva "En espera" o "Sin avance".
const DESDE_EL_DIA = 3;
const SE_CUENTAN = ['trabada', 'nada'];

// Lo que cada persona reportó de sus tareas, y lo que agregó.
function reportadoDelDia(data, fecha, proyectoId) {
  return lista(data.reportesDia).filter((r) => r.fecha === fecha).flatMap((r) => [
    ...lista(r.tareas).filter((t) => t.proyectoId === proyectoId)
      .map((t) => ({ ...t, lleva: SE_CUENTAN.includes(t.avance) ? diasIgual(data, fecha, r.responsableId, t) : 0 }))
      .filter((t) => t.nota || !['nada', undefined].includes(t.avance) || t.lleva >= DESDE_EL_DIA)
      .map((t) => ({ que: 'reportado', clave: t.clave, avance: t.avance, hecho: t.avance === 'terminada', nombre: t.titulo, dato: AVANCE_LABEL[t.avance] ? `${AVANCE_LABEL[t.avance]}${t.lleva >= DESDE_EL_DIA ? `, ${t.lleva} días` : ''}` : null, motivo: t.nota || null, ...(t.nuevaFecha ? { a: t.nuevaFecha } : {}), quienes: [r.responsableId] })),
    ...lista(r.extras).filter((x) => x.proyectoId === proyectoId && x.nota)
      .map((x) => ({ que: 'reportado', avance: 'extra', nombre: x.nota, dato: null, quienes: [r.responsableId] })),
  ]);
}

// La "Nota general" de cada persona y lo que hizo fuera de los proyectos:
// [{ responsableId, texto }].
export const notasGenerales = (data, fecha) => lista(data.reportesDia)
  .filter((r) => r.fecha === fecha)
  .map((r) => ({ responsableId: r.responsableId, texto: [...lista(r.extras).filter((x) => !x.proyectoId).map((x) => x.nota), r.general].map((t) => t?.trim()).filter(Boolean).join('\n') }))
  .filter((n) => n.texto);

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

// Lo que se anotó ese día en una reunión y no se ve en el plan: los encargos, lo
// que se espera y los problemas, en una línea que se abre.
const DE_LA_REUNION = [
  [['encargo', 'pendiente'], 'encargo', 'encargos'],
  [['espera', 'en_espera'], 'en espera', 'en espera'],
  [['riesgo'], 'problema', 'problemas'],
];
function reunionDelDia(data, proyectoId, fecha) {
  const notas = lista(data.bitacora).filter((n) => n.tipo === 'reunion' && n.fecha === fecha);
  const equipo = responsablesActivos(data);
  // La nota guarda el nombre corto de quien quedó a cargo.
  const conCara = (c) => (c.quienes || c.que !== 'pendiente' ? c : { ...c, quienes: equipo.filter((r) => String(c.de ?? '').split(', ').includes(nombreCorto(r, equipo))).map((r) => r.id) });
  const acuerdos = notas.length ? acuerdosDeSesion({ notas }, proyectoId).map(conCara) : [];
  const grupos = DE_LA_REUNION.map(([que, uno, varios]) => ({ uno, varios, items: acuerdos.filter((c) => que.includes(c.que)) })).filter((g) => g.items.length);
  if (!grupos.length) return [];
  const items = grupos.flatMap((g) => g.items);
  return [{
    que: 'reunion', nombre: 'Reunión', items, quienes: [...new Set(items.flatMap((c) => c.quienes ?? []))],
    dato: grupos.map((g) => `${g.items.length} ${g.items.length === 1 ? g.uno : g.varios}`).join(', '),
  }];
}

// Primero lo que cambia algo: lo que espera, lo que pasó a otro día, lo
// terminado, lo devuelto y lo recibido. Lo que sigue en avance va después.
const ORDEN = ['trabada', 'reprogramada', 'terminada', 'devuelto', 'recibido', 'decision', 'reunion', 'avance', 'extra', 'nada'];
function claseDe(c) {
  if (c.que === 'fecha') return 'reprogramada';
  if (c.que === 'decision' || c.que === 'reunion') return c.que;
  if (c.que === 'reportado') return c.avance;
  if (c.que === 'entregado' && !c.hecho) return /^Versión/.test(c.dato ?? '') ? 'recibido' : 'devuelto';
  return c.que === 'llego' ? 'recibido' : 'terminada';
}
const lugarDe = (c) => { const i = ORDEN.indexOf(claseDe(c)); return i < 0 ? ORDEN.length : i; };
// Lo que pide mirar o decidir algo no se esconde bajo "N más".
export const pideAlgo = (c) => lugarDe(c) <= ORDEN.indexOf('recibido');

export function pasoEnElDia(data, proyecto, fecha) {
  const { dif } = crearCalendario(calendarioDe(data));
  // Desde el fin del día anterior y sin lo que vino después de ese día.
  const ayer = { id: '', fecha: addDays(fecha, -1), notas: [] };
  const delPlan = cambiosDelPlan(planEntonces(data, proyecto.id, ayer, { sin: (h) => diaLocal(h.cuando) > fecha }), { aIso, dif });
  const llegaron = lista(proyecto.insumos).filter((i) => i.estado === 'recibido' && delDia(i.llegoEn, fecha)).map((i) => ({ que: 'llego', nombre: i.nombre }));
  const decisiones = lista(data.bitacora).filter((n) => n.proyectoId === proyecto.id && n.fecha === fecha && n.tipo !== 'reporte')
    .flatMap(decisionesDeNota).map((texto) => ({ que: 'decision', texto }));
  return [...sinMotivoRepetido(juntar([
    ...entregablesDelDia(proyecto, fecha),
    ...delPlan.filter((c) => c.que === 'hecha'), ...llegaron,
    ...delPlan.filter((c) => c.que === 'fecha'),
    ...reportadoDelDia(data, fecha, proyecto.id),
    ...decisiones,
  ])), ...reunionDelDia(data, proyecto.id, fecha)].sort((a, b) => lugarDe(a) - lugarDe(b));
}

// Las notas del reporte de un día, en el orden en que van los proyectos.
export function notasDelReporte(data, fecha) {
  const lugar = new Map(lista(data.proyectos).map((p, i) => [p.id, i]));
  return lista(data.bitacora).filter((n) => n.tipo === 'reporte' && n.fecha === fecha)
    .sort((a, b) => (lugar.get(a.proyectoId) ?? 99) - (lugar.get(b.proyectoId) ?? 99));
}

// El día completo como texto, para pegarlo en un correo o en el chat.
export function reporteEnTexto(data, fecha) {
  const nombre = new Map(lista(data.proyectos).map((p) => [p.id, p.nombre]));
  const notas = notasDelReporte(data, fecha);
  return [...new Set(notas.map((n) => n.proyectoId))]
    .map((id) => [`${nombre.get(id) ?? 'Proyecto'}:`, ...notas.filter((n) => n.proyectoId === id).map((n) => textoPlano(n.texto))].join('\n')).join('\n\n');
}

// Los días del reporte, de cinco en cinco: [{ fecha, estado }], con el elegido
// dentro. `estado`: "listo" si tiene reporte, "falta" si pasó sin él. Van los
// días hábiles, hoy y cualquier otro que tenga reporte. `antes` y `despues`: el
// día al que llevan las flechas.
const POR_TANDA = 5;
export function diasDelReporte(data, { fecha, hoy }) {
  const conReporte = new Set(lista(data.bitacora).filter((n) => n.tipo === 'reporte').map((n) => n.fecha));
  const primero = [...conReporte].sort()[0] ?? hoy;
  const desde = addDays([fecha, primero].sort()[0], -21);
  const dias = [...new Set([...diasLaborables(desde, hoy, feriadosSet(data)), ...[...conReporte].filter((d) => d >= desde && d <= hoy), fecha, hoy])].sort();
  const lugar = dias.length - 1 - dias.indexOf(fecha);
  const fin = dias.length - Math.floor(lugar / POR_TANDA) * POR_TANDA;
  const estado = (d) => (conReporte.has(d) ? 'listo' : d < hoy && d > primero ? 'falta' : null);
  return {
    dias: dias.slice(Math.max(0, fin - POR_TANDA), fin).map((d) => ({ fecha: d, estado: estado(d) })),
    antes: dias[fin - POR_TANDA - 1] ?? null,
    despues: dias[Math.min(fin + POR_TANDA, dias.length) - 1] > dias[fin - 1] ? dias[Math.min(fin + POR_TANDA, dias.length) - 1] : null,
  };
}

// Cada proyecto con lo de ese día: [{ id, proyecto, paso, viene, conNota }].
// Van en el orden en que se recorren en la reunión; los que no tienen nada que
// contar quedan al final.
export function diaPorProyecto(data, { fecha }) {
  const insumo = insumoDeReunion(data, { hoy: fecha, fecha });
  const conNota = new Set(notasDelReporte(data, fecha).map((n) => n.proyectoId));
  const filas = insumo.proyectos.map((fila) => {
    const vencidas = fila.paso.filter((c) => c.que === 'vencida').map((c) => ({ ...c, tarde: !c.fase }));
    const paso = pasoEnElDia(data, fila.proyecto, fecha);
    // Lo que el equipo ya terminó o pasó a otro día no se anuncia con la fecha anterior.
    const resueltas = new Set(paso.filter((c) => c.que === 'reportado' && (c.avance === 'terminada' || c.a)).map((c) => c.clave));
    const viene = [...vencidas, ...vieneHasta(fila, insumo.hasta)].filter((v) => !resueltas.has(v.id));
    return { id: fila.id, proyecto: fila.proyecto, conNota: conNota.has(fila.id), paso, viene };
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
