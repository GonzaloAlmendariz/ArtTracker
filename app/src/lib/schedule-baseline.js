import { cronogramaFlexible, rangoMicro, rangoProyecto } from './domain.js';
import { esOficial } from './cronograma-oficial.js';

const dayNumber = (iso) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86400000;
};

export const diasEntre = (from, to) => {
  const start = dayNumber(from);
  const end = dayNumber(to);
  return start === null || end === null ? 0 : end - start;
};

export const claveCronograma = (projectId, kind, id) => `${projectId}:${kind}:${id}`;

function currentScheduleItems(data, projectId) {
  const project = data.proyectos.find((item) => item.id === projectId);
  if (!project) throw new TypeError('El proyecto de la línea base no existe.');
  const stages = (project.etapas ?? [])
    .filter((item) => item.id && item.inicio && item.fin)
    .map((item) => ({ kind: 'etapa', id: item.id, nombre: item.nombre, inicio: item.inicio, fin: item.fin }));
  const macros = data.macros
    .filter((item) => item.proyectoId === projectId && item.inicio && item.fin)
    .map((item) => ({ kind: 'macro', id: item.id, nombre: item.nombre, inicio: item.inicio, fin: item.fin, oficial: esOficial(item, { proyecto: project, kind: 'macro' }) }));
  const micros = data.micros
    .filter((item) => item.proyectoId === projectId && item.fecha)
    .map((item) => {
      const range = rangoMicro(item);
      return { kind: 'micro', id: item.id, nombre: item.nombre, inicio: range.inicio, fin: range.fin, oficial: esOficial(item, { proyecto: project, kind: 'micro' }) };
    });
  return [...stages, ...macros, ...micros];
}

export function capturarLineaBaseCronograma(data, projectId, capturedAt = new Date().toISOString()) {
  const project = data.proyectos.find((item) => item.id === projectId);
  if (!project) throw new TypeError('El proyecto de la línea base no existe.');
  const range = rangoProyecto(data, project);
  return {
    version: 1,
    capturadaEn: capturedAt,
    inicio: range.inicio,
    fin: project.deadline > range.fin ? project.deadline : range.fin,
    // La fecha final comprometida: en un cronograma flexible es lo único cuyo
    // movimiento cuenta como desviación.
    fechaFinal: project.deadline || null,
    items: currentScheduleItems(data, projectId),
  };
}

export function analizarLineaBaseCronograma(data, projectId) {
  const project = data.proyectos.find((item) => item.id === projectId);
  const baseline = project?.cronogramaBaseline;
  if (!baseline || !Array.isArray(baseline.items)) {
    return {
      existe: false,
      capturadaEn: null,
      items: [],
      total: 0,
      desviadas: 0,
      atrasadas: 0,
      adelantadas: 0,
      eliminadas: 0,
      nuevas: 0,
      maxAtraso: 0,
      flexible: cronogramaFlexible(project),
      ajustes: 0,
      variacionFechaFinal: 0,
      desviacionesQueCuentan: 0,
    };
  }

  const current = currentScheduleItems(data, projectId);
  const currentByKey = new Map(current.map((item) => [`${item.kind}:${item.id}`, item]));
  const baselineKeys = new Set();
  const details = baseline.items.map((base) => {
    const itemKey = `${base.kind}:${base.id}`;
    baselineKeys.add(itemKey);
    const now = currentByKey.get(itemKey);
    if (!now) return { ...base, existeAhora: false, desviada: true, variacionInicio: 0, variacionFin: 0 };
    const startDelta = diasEntre(base.inicio, now.inicio);
    const endDelta = diasEntre(base.fin, now.fin);
    return {
      ...base,
      existeAhora: true,
      inicioActual: now.inicio,
      finActual: now.fin,
      variacionInicio: startDelta,
      variacionFin: endDelta,
      // Lo interno se mueve sin que sea un desvío del plan pactado (1 oct).
      desviada: now.oficial !== false && (startDelta !== 0 || endDelta !== 0),
    };
  });
  // Solo lo oficial agregado después cuenta como nuevo frente al plan; lo
  // interno (macros que nacen de acuerdos, avances) es manejo del equipo.
  const newItems = current.filter((item) => !baselineKeys.has(`${item.kind}:${item.id}`) && item.oficial !== false);
  const existingChanged = details.filter((item) => item.existeAhora && item.desviada);
  const endDeltas = existingChanged.map((item) => item.variacionFin);
  const desviadas = details.filter((item) => item.desviada).length + newItems.length;
  // Cronograma flexible: mover macros y micros es un ajuste normal, no una
  // desviación. Lo que cuenta es si la fecha final se movió.
  const flexible = cronogramaFlexible(project);
  const variacionFechaFinal = baseline.fechaFinal && project.deadline ? diasEntre(baseline.fechaFinal, project.deadline) : 0;
  return {
    existe: true,
    capturadaEn: baseline.capturadaEn ?? null,
    inicio: baseline.inicio ?? null,
    fin: baseline.fin ?? null,
    items: details,
    total: details.length,
    desviadas,
    atrasadas: existingChanged.filter((item) => item.variacionFin > 0).length,
    adelantadas: existingChanged.filter((item) => item.variacionFin < 0).length,
    eliminadas: details.filter((item) => !item.existeAhora).length,
    nuevas: newItems.length,
    maxAtraso: Math.max(0, ...endDeltas),
    flexible,
    ajustes: desviadas,
    variacionFechaFinal,
    // Lo que se muestra como desviación frente al plan aprobado.
    desviacionesQueCuentan: flexible ? (variacionFechaFinal !== 0 ? 1 : 0) : desviadas,
  };
}

export function aceptarCambiosLineasBaseCronograma(data, projectIds, capturedAt = new Date().toISOString()) {
  const ids = new Set(Array.isArray(projectIds) ? projectIds.filter(Boolean) : []);
  if (ids.size === 0) return data;
  const afectados = new Map();
  for (const projectId of ids) {
    const analysis = analizarLineaBaseCronograma(data, projectId);
    if (!analysis.existe || (analysis.desviadas === 0 && analysis.variacionFechaFinal === 0)) continue;
    afectados.set(projectId, capturarLineaBaseCronograma(data, projectId, capturedAt));
  }
  if (afectados.size === 0) return data;
  return {
    ...data,
    proyectos: data.proyectos.map((project) => afectados.has(project.id)
      ? { ...project, cronogramaBaseline: afectados.get(project.id) }
      : project),
  };
}
