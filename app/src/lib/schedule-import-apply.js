import { rangoMicro, uid } from './domain.js';
import { compararCronogramaImportado, normalizarTexto, recordarFasesElegidas } from './schedule-import.js';
import { proyectoFinalizado } from './project-lifecycle.js';
import { feriadosPeruEntre } from './feriados-peru.js';
import { nombreDeEntrega } from './serie-entregas.js';
import { padreDeMicro } from './schedule-import.js';
import { macroAMicro } from './convertir-actividad.js';
import { loQueTrae } from './schedule-import-conciliar.js';
import { claveActividadCronograma } from './schedule-critical.js';
import { diaDelRegistro } from './momento-dia.js';

const MODES = new Set(['create', 'integrate', 'replace']);
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

function hashText(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function fingerprintImportacionCronograma({ projectId, plan, mode, updateDeadline, preserveBaseline, createDeliverables }) {
  const payload = {
    projectId,
    mode,
    updateDeadline,
    preserveBaseline,
    createDeliverables,
    fuente: {
      fileName: plan?.fileName ?? '', sheet: plan?.sheet ?? '', version: plan?.version ?? null,
      format: plan?.format ?? '',
    },
    activities: (plan?.activities ?? []).filter((item) => item.include !== false).map((item) => ({
      key: item.key, signature: item.signature, name: item.name, phase: item.phase,
      start: item.start, end: item.end, responsibleId: item.responsibleId ?? null,
      microDe: padreDeMicro(plan.activities, item)?.key ?? null,
      product: item.product ?? '', deliverableCandidate: Boolean(item.deliverableCandidate),
      ...(item.serie ? { serie: item.serie.fechas } : {}),
    })),
  };
  return `imp-v1-${hashText(stableStringify(payload))}`;
}

function capturarPreimagenImportacion(data, project) {
  return {
    project: structuredClone(project),
    macros: structuredClone((data.macros ?? []).filter((item) => item.proyectoId === project.id)),
    micros: structuredClone((data.micros ?? []).filter((item) => item.proyectoId === project.id)),
  };
}

function captureCurrentSchedule(data, project, capturedAt) {
  const stages = (project.etapas ?? [])
    .filter((item) => item.id && ISO_RE.test(item.inicio ?? '') && ISO_RE.test(item.fin ?? ''))
    .map((item) => ({ kind: 'etapa', id: item.id, nombre: item.nombre, inicio: item.inicio, fin: item.fin }));
  const macros = (data.macros ?? [])
    .filter((item) => item.proyectoId === project.id && ISO_RE.test(item.inicio ?? '') && ISO_RE.test(item.fin ?? ''))
    .map((item) => ({ kind: 'macro', id: item.id, nombre: item.nombre, inicio: item.inicio, fin: item.fin }));
  const micros = (data.micros ?? [])
    .filter((item) => item.proyectoId === project.id && ISO_RE.test(item.fecha ?? ''))
    .map((item) => {
      const range = rangoMicro(item);
      return { kind: 'micro', id: item.id, nombre: item.nombre, inicio: range.inicio, fin: range.fin };
    });
  const items = [...stages, ...macros, ...micros];
  if (items.length === 0) return null;
  const dates = items.flatMap((item) => [item.inicio, item.fin]).sort();
  return {
    version: 1,
    capturadaEn: capturedAt,
    inicio: dates[0],
    fin: [dates.at(-1), project.deadline].filter((date) => ISO_RE.test(date ?? '')).sort().at(-1),
    items,
  };
}

function importedPhases(activities) {
  const names = [...new Set(activities.map((activity) => activity.phase).filter(Boolean))];
  return names.map((name) => {
    const items = activities.filter((activity) => activity.phase === name);
    return {
      name,
      inicio: items.map((item) => item.start).sort()[0],
      fin: items.map((item) => item.end).sort().at(-1),
      inferred: items.every((item) => item.phaseInferred),
    };
  });
}

// `quedan`: las macros que el Excel no trae y siguen en su fase.
function applyPhases(project, phasePlans, mode, importId, quedan = []) {
  const stages = mode === 'integrate' ? [...(project.etapas ?? [])] : [];
  const ids = new Map();
  for (const phase of phasePlans) {
    const existing = stages.find((item) => normalizarTexto(item.nombre) === normalizarTexto(phase.name));
    if (existing) {
      // Una fase marcada en ArtTracker no se acorta, y ninguna deja fuera lo que ya tiene.
      const suyas = quedan.filter((macro) => macro.etapaId === existing.id && macro.inicio && macro.fin);
      const propia = !existing.importSource && existing.inicio && existing.fin ? [existing] : [];
      const rangos = [phase, ...suyas, ...propia];
      stages[stages.indexOf(existing)] = {
        ...existing,
        inicio: rangos.map((x) => x.inicio).sort()[0],
        fin: rangos.map((x) => x.fin).sort().at(-1),
        ...(existing.importSource ? { importSource: { importId, inferred: phase.inferred } } : {}),
      };
      ids.set(phase.name, existing.id);
      continue;
    }
    const id = uid('e');
    stages.push({
      id,
      nombre: phase.name,
      inicio: phase.inicio,
      fin: phase.fin,
      importSource: { importId, inferred: phase.inferred },
    });
    ids.set(phase.name, id);
  }
  return { stages, ids };
}

function authorFor(project) {
  const coordinadores = [...new Set((project.asignaciones ?? [])
    .filter((item) => item.responsabilidad === 'coordina')
    .map((item) => item.responsableId).filter(Boolean))];
  if (coordinadores.length) return coordinadores.length === 1 ? coordinadores[0] : null;
  const responsables = [...new Set((project.responsableIds ?? []).filter(Boolean))];
  return responsables.length === 1 ? responsables[0] : null;
}

function deliverableName(activity) {
  const product = String(activity.product ?? '').trim();
  return product && !/^revisi[oó]n|resultado esperado$/i.test(product) ? product : activity.name;
}

// Feriados nacionales (calendario peruano) que caen en las fechas del
// cronograma y aún no están registrados. Las marcas «Feriado» del Excel solo se
// contrastan: las que no son feriado oficial se informan y no se agregan.
export function feriadosParaImportacion(data, { inicio, fin, feriadosExcel = [] }) {
  const registrados = new Set((data.feriados ?? []).map((item) => item.fecha));
  const oficiales = feriadosPeruEntre(inicio, fin);
  const oficialesSet = new Set(oficiales.map((item) => item.fecha));
  return {
    nuevos: oficiales.filter((item) => !registrados.has(item.fecha)),
    yaRegistrados: oficiales.filter((item) => registrados.has(item.fecha)).length,
    excelNoOficiales: feriadosExcel.filter((fecha) => !oficialesSet.has(fecha)),
  };
}

function sumarFeriados(feriados, nuevos) {
  const previos = feriados ?? [];
  const fechas = new Set(previos.map((item) => item.fecha));
  const agregados = nuevos.filter((item) => item?.fecha && !fechas.has(item.fecha));
  return {
    agregados,
    feriados: [...previos, ...agregados.map(({ fecha, nombre }) => ({ fecha, nombre: nombre ?? '' }))]
      .sort((a, b) => (a.fecha < b.fecha ? -1 : 1)),
  };
}

export function aplicarImportacionCronograma(data, {
  projectId,
  plan,
  mode = 'integrate',
  updateDeadline = true,
  preserveBaseline = true,
  createDeliverables = true,
  feriados = [],
  appliedAt = new Date().toISOString(),
}) {
  if (!MODES.has(mode)) throw new TypeError('El modo de importación no es válido.');
  const project = data.proyectos.find((item) => item.id === projectId);
  if (!project) throw new TypeError('El proyecto de destino no existe.');
  if (proyectoFinalizado(project)) throw new TypeError('No se puede importar un cronograma en un proyecto finalizado.');
  const existingIds = new Set((data.responsables ?? []).map((item) => item.id));
  const activities = (plan?.activities ?? []).filter((activity) =>
    activity.include !== false
    && activity.name
    && activity.phase
    && ISO_RE.test(activity.start ?? '')
    && ISO_RE.test(activity.end ?? '')
    && activity.end >= activity.start)
    .map((activity) => ({
      ...activity,
      responsibleId: existingIds.has(activity.responsibleId) ? activity.responsibleId : null,
    }));
  if (activities.length === 0) throw new TypeError('No hay macros ni micros confirmados para importar.');

  const fingerprint = fingerprintImportacionCronograma({
    projectId, plan: { ...plan, activities }, mode, updateDeadline, preserveBaseline, createDeliverables,
  });
  const comparison = compararCronogramaImportado(data, projectId, { activities });
  if (
    project.cronogramaImportaciones?.[0]?.fingerprint === fingerprint
    && comparison.newCount === 0
    && comparison.changedCount === 0
  ) return data;

  const importId = uid('imp');
  const preimage = capturarPreimagenImportacion(data, project);
  const baseline = preserveBaseline && !project.cronogramaBaseline
    ? captureCurrentSchedule(data, project, appliedAt)
    : null;
  const phases = importedPhases(activities);
  const comparisonByKey = new Map(comparison.items.map((item) => [item.key, item]));
  const existingMacros = (data.macros ?? []).filter((item) => item.proyectoId === projectId);
  // Filas que entraron como micro en una importación anterior (L5).
  const existingImportedMicros = (data.micros ?? []).filter((item) => item.proyectoId === projectId && item.importSource?.key);
  const otherProjectMacros = (data.macros ?? []).filter((item) => item.proyectoId !== projectId);
  const untouchedProjectMacros = mode === 'integrate'
    ? existingMacros.filter((item) => !comparison.items.some((candidate) => candidate.existingId === item.id))
    : [];
  const { stages, ids: phaseIds } = applyPhases(project, phases, mode, importId, untouchedProjectMacros);
  const sourceBase = {
    importId,
    fileName: plan.fileName,
    sheet: plan.sheet,
    version: plan.version ?? null,
    format: plan.format,
  };
  const importedMacros = activities.map((activity) => {
    const match = comparisonByKey.get(activity.key);
    const existing = mode === 'integrate' && match?.existingId
      ? existingMacros.find((item) => item.id === match.existingId)
        ?? existingImportedMicros.find((item) => item.id === match.existingId)
      : null;
    const { macroId: _m, fecha: _f, dias: _d, ...previo } = existing ?? {};
    return {
      ...previo,
      id: existing?.id ?? uid('m'),
      proyectoId: projectId,
      etapaId: phaseIds.get(activity.phase),
      nombre: activity.name,
      inicio: activity.start,
      fin: activity.end,
      responsableId: activity.responsibleId,
      ...(existing?.responsableIds && (existing.responsableId ?? null) !== (activity.responsibleId ?? null)
        ? { responsableIds: activity.responsibleId ? [activity.responsibleId] : [] } : {}),
      estado: existing?.estado ?? 'pendiente',
      predecesoraClave: existing?.predecesoraClave ?? null,
      importSource: {
        ...sourceBase,
        key: activity.key,
        signature: activity.signature,
        row: activity.row,
        wbs: activity.wbs,
        group: activity.group,
        responsibleRaw: activity.responsibleRaw,
        responsibilityType: activity.responsibilityType,
        product: activity.product,
        dateEvidence: activity.dateEvidence,
        dateConfidence: activity.dateConfidence,
        externalGate: activity.externalGate,
        traia: activity.traia ?? loQueTrae(activity),
      },
    };
  });
  const macros = mode === 'integrate'
    ? [
      ...otherProjectMacros,
      ...untouchedProjectMacros,
      ...importedMacros,
    ]
    : [...otherProjectMacros, ...importedMacros];
  // Una micro importada que vuelve en el archivo se rehace desde su fila.
  const importedIds = new Set(importedMacros.map((macro) => macro.id));
  const microsBase = mode !== 'integrate'
    ? (data.micros ?? []).filter((item) => item.proyectoId !== projectId)
    : (data.micros ?? []).filter((item) => !importedIds.has(item.id));

  const importedMacroByActivityKey = new Map(importedMacros.map((macro) => [macro.importSource?.key, macro]));
  // Series (reportes semanales): cada entrega es una micro de un día dentro de
  // la macro de la fila. Al reimportar, una entrega conocida conserva su micro
  // y solo cambia de fecha.
  const microsDeSerie = [];
  const seriesMicros = new Map();
  let micros = microsBase;
  for (const activity of activities.filter((item) => item.serie?.fechas?.length)) {
    const macro = importedMacroByActivityKey.get(activity.key);
    if (!macro) continue;
    const previas = micros.filter((micro) => micro.macroId === macro.id);
    const rangoAntes = existingMacros.find((item) => item.id === macro.id);
    const entregas = activity.serie.fechas.map((fecha, i) => {
      const n = i + 1;
      const nombre = nombreDeEntrega(activity.name, n, activity.serie.semanal);
      const previa = previas.find((micro) => micro.importSource?.activityKey === activity.key && micro.importSource?.entrega === n)
        ?? previas.find((micro) => micro.fecha === fecha);
      // La entrega se mueve si cambió en el Excel y nadie la movió en ArtTracker.
      const traia = previa?.importSource?.fecha;
      const seMueve = traia ? traia !== fecha && previa.fecha === traia : macro.inicio !== rangoAntes?.inicio || macro.fin !== rangoAntes?.fin;
      const micro = previa
        ? { ...previa, ...(seMueve ? { fecha, dias: 1 } : {}), ...(previa.importSource ? { importSource: { ...previa.importSource, fecha } } : {}) }
        : {
          id: uid('mi'), proyectoId: projectId, macroId: macro.id, nombre, fecha, dias: 1, estado: 'pendiente',
          responsableId: activity.responsibleId, responsableIds: activity.responsibleId ? [activity.responsibleId] : [],
          predecesoraClave: null,
          importSource: { importId, activityKey: activity.key, entrega: n, fecha },
        };
      return { n, micro };
    });
    micros = micros.map((micro) => entregas.find((e) => e.micro.id === micro.id)?.micro ?? micro);
    const nuevas = entregas.filter(({ micro }) => !previas.some((previa) => previa.id === micro.id)).map(({ micro }) => micro);
    micros = [...micros, ...nuevas];
    microsDeSerie.push(...nuevas);
    seriesMicros.set(activity.key, entregas);
  }
  const macroById = new Map(macros.filter((macro) => macro.proyectoId === projectId).map((macro) => [macro.id, macro]));
  const deliverables = (project.entregables ?? []).map((original) => {
    let deliverable = original;
    // El entregable de una fila que antes fue micro pasa a su macro; si la
    // fila vuelve a ser micro, la conversión de abajo lo devuelve.
    if (deliverable.microId && importedIds.has(deliverable.microId)) {
      const { microId, ...resto } = deliverable;
      deliverable = { ...resto, microId: null, macroId: microId };
    }
    const macro = deliverable.macroId ? macroById.get(deliverable.macroId) : null;
    return macro ? { ...deliverable, fecha: macro.fin } : deliverable;
  });
  let deliverablesAdded = 0;
  if (createDeliverables) {
    // Cada entrega de una serie trae su entregable, colgado de su micro.
    for (const [activityKey, entregas] of seriesMicros) {
      for (const { n, micro } of entregas) {
        const existingIndex = deliverables.findIndex((item) =>
          item.microId === micro.id
          || (item.importSource?.activityKey === activityKey && item.importSource?.entrega === n));
        if (existingIndex >= 0) {
          deliverables[existingIndex] = { ...deliverables[existingIndex], fecha: micro.fecha, microId: micro.id };
          continue;
        }
        deliverables.push({
          id: uid('d'), nombre: micro.nombre, fecha: micro.fecha, estado: 'pendiente', microId: micro.id,
          importSource: { importId, activityKey, entrega: n },
        });
        deliverablesAdded += 1;
      }
    }
    // Una macro con micros no lleva entregable propio: en una serie, los
    // entregables van en cada entrega.
    for (const activity of activities.filter((item) => item.deliverableCandidate && !seriesMicros.has(item.key))) {
      const name = deliverableName(activity);
      const macro = importedMacroByActivityKey.get(activity.key);
      const existingIndex = deliverables.findIndex((item) =>
        (macro && item.importSource && item.macroId === macro.id)
        || item.importSource?.activityKey === activity.key
        || (normalizarTexto(item.nombre) === normalizarTexto(name) && item.fecha === activity.end));
      if (existingIndex >= 0) {
        deliverables[existingIndex] = {
          ...deliverables[existingIndex],
          fecha: macro?.fin ?? activity.end,
          ...(macro ? { macroId: macro.id } : {}),
        };
        continue;
      }
      deliverables.push({
        id: uid('d'),
        nombre: name,
        fecha: macro?.fin ?? activity.end,
        estado: 'pendiente',
        ...(macro ? { macroId: macro.id } : {}),
        importSource: { importId, activityKey: activity.key },
      });
      deliverablesAdded += 1;
    }
  }

  const horizon = {
    start: activities.map((item) => item.start).sort()[0],
    end: activities.map((item) => item.end).sort().at(-1),
  };
  const feriadosSumados = sumarFeriados(data.feriados, feriados);
  const history = [{
    id: importId,
    appliedAt,
    fileName: plan.fileName,
    sheet: plan.sheet,
    version: plan.version ?? null,
    format: plan.format,
    confidence: plan.confidence,
    mode,
    horizon,
    counts: {
      imported: activities.length,
      added: comparison.newCount,
      updated: comparison.changedCount,
      unchanged: comparison.unchangedCount,
      retained: mode === 'integrate' ? comparison.retainedCount : 0,
      deliverables: deliverablesAdded,
      series: seriesMicros.size,
      microsDeSerie: microsDeSerie.length,
    },
    fingerprint,
    preimage,
    feriadosAgregados: feriadosSumados.agregados.map((item) => item.fecha),
  }, ...(project.cronogramaImportaciones ?? [])].slice(0, 10);
  const nextProject = {
    ...project,
    etapas: stages,
    entregables: deliverables,
    deadline: updateDeadline ? horizon.end : project.deadline,
    confianzaFin: updateDeadline ? 'estimada' : project.confianzaFin,
    cronogramaBaseline: project.cronogramaBaseline ?? baseline ?? undefined,
    cronogramaImportaciones: history,
    cronogramaFuenteActual: importId,
  };
  const action = mode === 'replace' ? 'reemplazó' : mode === 'create' ? 'creó' : 'actualizó';
  const logEntry = {
    id: uid('b'),
    proyectoId: projectId,
    tipo: 'decision',
    fecha: diaDelRegistro(appliedAt),
    autorId: authorFor(project),
    texto: `Se ${action} el cronograma desde "${plan.fileName}" (${plan.sheet}): ${activities.length} actividades, ${phases.length} fases, del ${horizon.start} al ${horizon.end}.${feriadosSumados.agregados.length ? ` Se registraron ${feriadosSumados.agregados.length === 1 ? '1 feriado nacional' : `${feriadosSumados.agregados.length} feriados nacionales`} del periodo.` : ''}`,
    importSource: { importId },
  };

  let resultado = {
    ...data,
    proyectos: data.proyectos.map((item) => item.id === projectId ? nextProject : item),
    macros,
    micros,
    // Lo que la app anota sola va al historial aparte, no a la bitácora
    // (decisión de Gonzalo, 12 dic): la bitácora es lo que escribe la persona.
    historialSistema: [...(data.historialSistema ?? []), logEntry],
    feriados: feriadosSumados.feriados,
    fasesImportacion: recordarFasesElegidas(data.fasesImportacion, activities, diaDelRegistro(appliedAt)),
  };
  // Una fila que fue micro vuelve como macro: las dependencias que apuntaban a
  // la micro apuntan ahora a la macro (la conversión de abajo las devuelve si
  // la fila sigue siendo micro).
  for (const micro of existingImportedMicros.filter((item) => importedIds.has(item.id))) {
    const vieja = claveActividadCronograma('micro', micro.id);
    const nueva = claveActividadCronograma('macro', micro.id);
    const cambiar = (a) => (a.predecesoraClave === vieja ? { ...a, predecesoraClave: nueva } : a);
    resultado = { ...resultado, macros: resultado.macros.map(cambiar), micros: resultado.micros.map(cambiar) };
  }
  // L5: las filas cortas marcadas como micro pasan a la macro que las contiene.
  for (const activity of activities) {
    const padre = padreDeMicro(activities, activity);
    const macro = importedMacroByActivityKey.get(activity.key);
    const destino = padre && importedMacroByActivityKey.get(padre.key);
    if (macro && destino) resultado = macroAMicro(macro.id, { padreId: destino.id, ajustarFechas: Boolean(activity.microManual) })(resultado);
  }
  // Una macro agregada al ordenar no viene del archivo: queda como creada a mano
  // (otra importación no la marca «ya no aplica»).
  const agregadas = new Set(activities.filter((a) => a.nueva).map((a) => a.key));
  if (agregadas.size) {
    resultado = {
      ...resultado,
      macros: resultado.macros.map((m) => {
        if (!agregadas.has(m.importSource?.key)) return m;
        const { importSource: _fuente, ...resto } = m;
        return resto;
      }),
    };
  }
  return soltarEntregablesSinActividad(resultado, projectId);
}

// Al reemplazar el plan, los entregables de las actividades que se fueron se
// conservan sueltos, con su fecha, como al eliminar una actividad a mano.
function soltarEntregablesSinActividad(data, projectId) {
  const macros = new Set(data.macros.map((item) => item.id));
  const micros = new Set(data.micros.map((item) => item.id));
  const soltar = (entregable) => {
    const sinMacro = entregable.macroId && !macros.has(entregable.macroId);
    const sinMicro = entregable.microId && !micros.has(entregable.microId);
    if (!sinMacro && !sinMicro) return entregable;
    return { ...entregable, ...(sinMacro ? { macroId: null } : {}), ...(sinMicro ? { microId: null } : {}) };
  };
  return {
    ...data,
    proyectos: data.proyectos.map((proyecto) => (proyecto.id === projectId
      ? { ...proyecto, entregables: (proyecto.entregables ?? []).map(soltar) }
      : proyecto)),
  };
}

// Lo que una importación cambia del proyecto. Lo demás (insumos, asignaciones,
// datos generales) se pudo tocar después y no vuelve atrás.
const CAMPOS_DE_IMPORTACION = [
  'etapas', 'deadline', 'confianzaFin', 'cronogramaBaseline', 'cronogramaImportaciones', 'cronogramaFuenteActual',
];
const ENLACES_DE_ENTREGABLE = ['fecha', 'macroId', 'microId'];
function conCampos(actual, antes, campos) {
  const salida = { ...actual };
  for (const campo of campos) {
    if (Object.hasOwn(antes, campo)) salida[campo] = antes[campo];
    else delete salida[campo];
  }
  return salida;
}
function proyectoSinLaImportacion(actual, antes, importId) {
  const previos = new Set((antes.entregables ?? []).map((item) => item.id));
  const ahora = new Map((actual.entregables ?? []).map((item) => [item.id, item]));
  // Cada entregable vuelve a su fecha y su actividad; las versiones enviadas y
  // el estado que tomó después se conservan.
  const entregables = [
    ...(antes.entregables ?? []).map((item) => (ahora.has(item.id) ? conCampos(ahora.get(item.id), item, ENLACES_DE_ENTREGABLE) : item)),
    ...(actual.entregables ?? []).filter((item) => !previos.has(item.id)
      && (item.importSource?.importId !== importId || item.rondas?.length)),
  ];
  return { ...conCampos(actual, antes, CAMPOS_DE_IMPORTACION), entregables };
}

export function revertirImportacionCronograma(data, {
  projectId,
  importId,
  revertedAt = new Date().toISOString(),
}) {
  const project = data.proyectos.find((item) => item.id === projectId);
  if (!project) throw new TypeError('El proyecto de destino no existe.');
  if (proyectoFinalizado(project)) throw new TypeError('No se puede revertir el cronograma de un proyecto finalizado.');
  const latest = project.cronogramaImportaciones?.[0];
  if (!latest || project.cronogramaFuenteActual !== latest.id || (importId && latest.id !== importId)) {
    throw new TypeError('Solo se puede revertir la última importación del proyecto.');
  }
  if (!latest.preimage?.project || !Array.isArray(latest.preimage.macros) || !Array.isArray(latest.preimage.micros)) {
    throw new TypeError('Esta importación no guardó el cronograma anterior, así que no se puede revertir.');
  }
  const restoredProject = proyectoSinLaImportacion(project, structuredClone(latest.preimage.project), latest.id);
  const macros = [
    ...(data.macros ?? []).filter((item) => item.proyectoId !== projectId),
    ...structuredClone(latest.preimage.macros),
  ];
  const micros = [
    ...(data.micros ?? []).filter((item) => item.proyectoId !== projectId),
    ...structuredClone(latest.preimage.micros),
  ];
  // Las entradas de una importación anterior a este cambio pueden seguir en
  // la bitácora: se quitan de las dos partes.
  const bitacora = (data.bitacora ?? []).filter((item) => item.importSource?.importId !== latest.id);
  const historialSistema = [
    ...(data.historialSistema ?? []).filter((item) => item.importSource?.importId !== latest.id),
    {
      id: uid('b'), proyectoId: projectId, tipo: 'decision', fecha: diaDelRegistro(revertedAt),
      autorId: authorFor(project),
      texto: `Se revirtió la importación de cronograma "${latest.fileName}" (${latest.sheet}).`,
      importSource: { importId: latest.id, reverted: true },
    },
  ];
  const feriadosAgregados = new Set(latest.feriadosAgregados ?? []);
  return soltarEntregablesSinActividad({
    ...data,
    proyectos: data.proyectos.map((item) => item.id === projectId ? restoredProject : item),
    macros,
    micros,
    bitacora,
    historialSistema,
    feriados: (data.feriados ?? []).filter((item) => !feriadosAgregados.has(item.fecha)),
  }, projectId);
}
