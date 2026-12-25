// Las notas de todos los proyectos, día por día, y lo que dejaron pendiente.
// Lectura pura: la pantalla Notas (modules/bitacora/notas/) solo dibuja esto.
import { textoPlano } from './bitacora-format.js';
import { compromisosDelArea } from './compromisos.js';
import { fmtCorto, fmtLargo, rangoMicro } from './domain.js';
import { registroDeDecisiones } from './decisiones.js';
import { loQueEsperoDeOtros } from './esperas.js';
import { pendientesSinDia } from './plan-de-nota.js';
import { proyectoFinalizado } from './project-lifecycle.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const nor = (texto) => String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Qué se puede ver por separado. Un filtro que no traería nada no se ofrece.
export const VER_NOTAS = Object.freeze([
  { id: 'todas', label: 'Todas' },
  { id: 'decisiones', label: 'Decisiones' },
  { id: 'reuniones', label: 'Reuniones' },
  { id: 'reportes', label: 'Reportes' },
]);
const ES_DE = { reuniones: (e) => e.tipo === 'reunion', reportes: (e) => e.tipo === 'reporte' };

const deProyecto = (proyectoId) => (item) => !proyectoId || item.proyectoId === proyectoId;

export function verConAlgo(data, { proyectoId = null } = {}) {
  const notas = lista(data?.bitacora).filter(deProyecto(proyectoId));
  const hay = {
    todas: true,
    decisiones: registroDeDecisiones(data).some(deProyecto(proyectoId)),
    reuniones: notas.some(ES_DE.reuniones),
    reportes: notas.some(ES_DE.reportes),
  };
  return VER_NOTAS.filter(({ id }) => hay[id]);
}

// Todas las palabras buscadas, en cualquier orden y sin tildes.
function contiene(partes, buscar) {
  const palabras = nor(buscar).split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const texto = nor(partes.filter(Boolean).join(' '));
  return palabras.every((palabra) => texto.includes(palabra));
}

const porId = (items) => new Map(lista(items).map((item) => [item.id, item]));

function enDias(items, fechaDe) {
  const dias = new Map();
  for (const item of items) {
    const fecha = fechaDe(item);
    if (!dias.has(fecha)) dias.set(fecha, []);
    dias.get(fecha).push(item);
  }
  return [...dias].sort(([a], [b]) => String(b).localeCompare(String(a)));
}

// [{ fecha, hojas: [{ clave, que, titulo, autorId, notas }] }]: lo más nuevo
// primero. Las notas de una misma reunión van juntas, y las del reporte de un
// día también: se escribieron de una sola vez. Las sueltas de un proyecto se
// juntan bajo su nombre, la más nueva primero. `que`: nota, reunion o reporte.
export function notasPorDia(data, { proyectoId = null, ver = 'todas', buscar = '' } = {}) {
  const proyectos = porId(data?.proyectos);
  const personas = porId(data?.responsables);
  const notas = lista(data?.bitacora)
    .map((nota, orden) => ({ nota, orden }))
    .filter(({ nota }) => deProyecto(proyectoId)(nota) && (ES_DE[ver]?.(nota) ?? true))
    .filter(({ nota }) => {
      const proyecto = proyectos.get(nota.proyectoId);
      return contiene([textoPlano(nota.texto), nota.titulo, proyecto?.nombre, proyecto?.codigo, personas.get(nota.autorId)?.nombre], buscar);
    });
  return enDias(notas, ({ nota }) => nota.fecha).map(([fecha, delDia]) => {
    const hojas = new Map();
    for (const { nota, orden } of delDia) {
      const que = { reunion: 'reunion', reporte: 'reporte' }[nota.tipo] ?? 'nota';
      const clave = que === 'reunion' && nota.reunionId ? `reunion:${nota.reunionId}`
        : que === 'reporte' ? `reporte:${nota.autorId ?? ''}` : `nota:${nota.proyectoId}`;
      const hoja = hojas.get(clave) ?? { clave, que, titulo: null, autorId: nota.autorId ?? null, notas: [], orden };
      if (que === 'nota') hoja.notas.unshift(nota); else hoja.notas.push(nota);
      hoja.orden = Math.max(hoja.orden, orden);
      hoja.titulo ??= String(nota.titulo ?? '').trim() || null;
      hojas.set(clave, hoja);
    }
    return { fecha, hojas: [...hojas.values()].sort((a, b) => b.orden - a.orden).map(({ orden: _, ...hoja }) => hoja) };
  });
}

// [{ fecha, decisiones }]: las decisiones de las notas y de las reuniones.
export function decisionesPorDia(data, { proyectoId = null, buscar = '', eventoId = null } = {}) {
  const proyectos = porId(data?.proyectos);
  const personas = porId(data?.responsables);
  const decisiones = registroDeDecisiones(data)
    .filter(deProyecto(proyectoId))
    .filter((item) => !eventoId || item.reunion?.id === eventoId)
    .filter((item) => {
      const proyecto = proyectos.get(item.proyectoId);
      return contiene([item.texto, ...lista(item.puntos), item.tema, proyecto?.nombre, proyecto?.codigo, ...lista(item.responsableIds).map((id) => personas.get(id)?.nombre)], buscar);
    });
  return enDias(decisiones, (item) => item.fecha).map(([fecha, items]) => ({ fecha, decisiones: items }));
}

// ── Pendiente ────────────────────────────────────────────────────────────────

export const estadoDeSeguimiento = (nota) => nota?.seguimientoEstado ?? (nota?.tipo === 'dificultad' ? 'requiere_accion' : 'registrado');
const PIDE_ATENCION = ['requiere_accion', 'en_seguimiento'];
const LARGO_DE_ASUNTO = 180;

// De qué se trata una nota que quedó por atender: los pendientes sin fecha que
// dejó o, si no los hay, lo que dice (sus casillas ya salen en "Por hacer").
function asuntoDe(nota) {
  const sinFecha = pendientesSinDia(nota);
  if (sinFecha.length) return sinFecha.map((c) => c.nombre);
  const texto = textoPlano(String(nota.texto ?? '').split('\n').filter((linea) => !/^\s*[-*]\s+\[[ xX]\]/.test(linea)).join('\n'), { unaLinea: true })
    || textoPlano(nota.texto, { unaLinea: true });
  if (texto.length <= LARGO_DE_ASUNTO) return [texto];
  return [`${texto.slice(0, LARGO_DE_ASUNTO).replace(/\s+\S*$/, '').replace(/[,;:.]$/, '')}…`];
}

// "Envía la base corregida el 25 dic 2026": la fecha se dice aparte.
export function sinSuFecha(texto, fecha) {
  const dicha = fecha && [fmtLargo(fecha), fmtCorto(fecha)].find((f) => texto.endsWith(f));
  if (!dicha) return texto;
  return texto.slice(0, -dicha.length).replace(/[\s,]+(?:(?:para|hasta|antes)\s+)?(?:del?|el)?\s*$/i, '').trim() || texto;
}

const SIN_FECHA = '9999-12-31';
const porFecha = (a, b) => (a.fecha ?? SIN_FECHA).localeCompare(b.fecha ?? SIN_FECHA) || String(a.id).localeCompare(String(b.id));

// { hacer, espera, resolver, resueltos, personas }. Cada línea lleva su clase
// (micro, compromiso, macro, insumo o nota), que dice cómo se da por cerrada.
export function pendienteDeNotas(data, { proyectoId = null, personaId = null, hoy }) {
  const vivos = new Set(lista(data?.proyectos).filter((p) => !proyectoFinalizado(p)).map((p) => p.id));
  const notas = porId(data?.bitacora);
  const es = (item) => vivos.has(item.proyectoId) && deProyecto(proyectoId)(item);
  const conPlazo = (item) => ({ ...item, tarde: Boolean(item.fecha && item.fecha < hoy) });

  // Lo que una nota dejó en el plan, con día y responsable, sigue pendiente
  // hasta que se marca; si espera a alguien, sale en "En espera".
  const enEspera = loQueEsperoDeOtros(data, hoy);
  const esperando = new Set(enEspera.map((item) => item.id));
  const micros = lista(data?.micros)
    .filter((m) => m.origen?.entradaId && notas.has(m.origen.entradaId) && m.estado !== 'hecha' && !esperando.has(`micro:${m.id}`))
    .map((m) => ({
      id: `micro:${m.id}`, clase: 'micro', ref: m.id, textos: [m.nombre], proyectoId: m.proyectoId, entradaId: m.origen.entradaId, fecha: m.fecha ? rangoMicro(m).fin : null,
      quienes: lista(m.responsableIds).length ? m.responsableIds : [m.responsableId].filter(Boolean),
    }));
  const compromisos = compromisosDelArea(data, hoy).abiertos
    .filter((c) => c.estado !== 'en_espera')
    .map((c) => ({
      id: c.id, clase: 'compromiso', compromiso: c, textos: [sinSuFecha(c.titulo || c.etiqueta, c.fecha)], proyectoId: c.proyectoId, entradaId: c.entradaId, fecha: c.fecha ?? null, quienes: c.responsableIds,
    }));
  const espera = enEspera.map((x) => ({
    id: x.id, clase: x.kind, ref: x.actividadId ?? x.insumoId ?? null, textos: [sinSuFecha(x.que || x.destraba, x.hasta)], de: x.de, proyectoId: x.proyectoId,
    entradaId: x.entradaId ?? null, linea: x.linea ?? null, fecha: x.hasta ?? null, quienes: lista(x.responsableIds),
  }));
  const deNotas = lista(data?.bitacora).map((nota) => ({ nota, estado: estadoDeSeguimiento(nota) }));
  const comoAsunto = ({ nota, estado }) => ({
    id: `nota:${nota.id}`, clase: 'nota', ref: nota.id, estado, textos: asuntoDe(nota), proyectoId: nota.proyectoId, entradaId: nota.id,
    fecha: nota.seguimientoFecha ?? null, quienes: [nota.seguimientoResponsableId].filter(Boolean),
  });
  const grupos = {
    hacer: [...micros, ...compromisos],
    espera,
    resolver: deNotas.filter(({ estado }) => PIDE_ATENCION.includes(estado)).map(comoAsunto),
  };
  const abiertos = Object.values(grupos).flat().filter(es);
  const suyo = (item) => !personaId || item.quienes.includes(personaId);
  const listos = (items) => items.filter(es).filter(suyo).map(conPlazo).sort(porFecha);
  return {
    hacer: listos(grupos.hacer),
    espera: listos(grupos.espera),
    resolver: listos(grupos.resolver),
    resueltos: deNotas.filter(({ estado }) => estado === 'resuelto').map(comoAsunto).filter(es).filter(suyo).reverse(),
    // Quiénes tienen algo, para verlo por persona: quien más tiene, primero.
    personas: [...abiertos.flatMap((item) => item.quienes).reduce((cuenta, id) => cuenta.set(id, (cuenta.get(id) ?? 0) + 1), new Map())]
      .sort((a, b) => b[1] - a[1]).map(([id]) => id),
  };
}
