// Agregaciones puras para el tablero de Coordinación del Panorama.
// Solo lee datos persistidos (plan de trabajo, entregables, realización
// confirmada, historial de etapas); nunca fabrica historia ni estima fechas.
import { moduloActivo } from './modulos.js';
import {
  ETAPAS_ESTUDIO, diffDays, entregableNoAplica, fechaDeEntrega, hoyISO, lunesDe, rangoMicro,
  responsablesDeActividad, responsablesMedibles,
} from './domain.js';
import { proyectoEnPausa, proyectoOperativo } from './project-lifecycle.js';
import { leerRealizacionActividad } from './activity-completion.js';
import { esperaActiva } from './esperas.js';
import { fechasClaveAbiertas } from './fechas-clave.js';
import { actividadEnCurso } from './en-curso.js';
import { diaDelRegistro } from './momento-dia.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

// Mediana entera de una serie de días. Devuelve null sin datos: el consumidor
// declara el vacío en lugar de mostrar un cero fabricado.
export function medianaDias(valores) {
  const orden = valores.filter((valor) => Number.isFinite(valor)).sort((a, b) => a - b);
  if (!orden.length) return null;
  const mitad = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[mitad] : Math.round((orden[mitad - 1] + orden[mitad]) / 2);
}

export function proyectosEnMarcha(data) {
  return new Map(lista(data?.proyectos)
    .filter((proyecto) => proyectoOperativo(proyecto) && !proyectoEnPausa(proyecto))
    .map((proyecto) => [proyecto.id, proyecto]));
}

// Controles Pulso, etiquetas y responsables de la fecha final viven en
// fechas-clave.js: la ficha y este tablero leen las mismas fechas clave.
export { CONTROL_PULSO_LABEL } from './fechas-clave.js';

const fechaDeIso = (valor) => diaDelRegistro(valor) || null;

// 1) Quién está haciendo qué: medición acotada al equipo cuantitativo. El
// roster son solo los responsables medibles; una actividad multi-persona
// aparece en la fila de CADA asignado medible. Lo asignado exclusivamente a
// integrantes no medibles no se oculta con ceros: se declara en
// `fueraDeMedicion`. La persona sin actividad en curso conserva lista vacía.
export function trabajoEnCursoPorPersona(data, hoy = hoyISO()) {
  const activos = proyectosEnMarcha(data);
  const porPersona = new Map(responsablesMedibles(data).map((persona) => [persona.id, []]));
  const sinResponsable = [];
  let fueraDeMedicion = 0;
  const registrar = (actividad, kind, rango) => {
    if (!actividadEnCurso(actividad, hoy, rango) || !activos.has(actividad.proyectoId)) return;
    const registro = {
      id: actividad.id,
      kind,
      nombre: actividad.nombre,
      proyectoId: actividad.proyectoId,
      inicio: rango.inicio,
      fin: rango.fin,
      // Sin fecha real de inicio persistida, la única lectura honesta es la
      // posición de hoy dentro de la ventana planificada de la actividad.
      diasDesdeInicioPlan: diffDays(rango.inicio, hoy),
      diasAlFinPlan: diffDays(hoy, rango.fin),
      vencida: rango.fin < hoy && !esperaActiva(actividad),
      enEspera: esperaActiva(actividad),
    };
    const asignados = responsablesDeActividad(actividad);
    if (!asignados.length) {
      sinResponsable.push(registro);
      return;
    }
    const medibles = asignados.filter((id) => porPersona.has(id));
    if (!medibles.length) {
      fueraDeMedicion += 1;
      return;
    }
    for (const responsableId of medibles) porPersona.get(responsableId).push(registro);
  };
  for (const macro of lista(data?.macros)) registrar(macro, 'macro', { inicio: macro.inicio, fin: macro.fin });
  for (const micro of lista(data?.micros)) registrar(micro, 'micro', rangoMicro(micro));

  const personas = [...porPersona.entries()].map(([responsableId, actividades]) => ({
    responsableId,
    actividades: actividades.sort((a, b) => a.fin.localeCompare(b.fin) || a.nombre.localeCompare(b.nombre, 'es')),
  })).sort((a, b) => b.actividades.length - a.actividades.length || a.responsableId.localeCompare(b.responsableId));
  return { personas, sinResponsable, fueraDeMedicion };
}

// 2) Qué se viene: macros/micros por terminar, entregables comprometidos,
// fecha final de cada proyecto y fecha límite de cada control Pulso abierto,
// en un horizonte de días agrupado por semana (lunes ISO). Lo vencido se
// separa. `clave: true` marca las fechas que importan al dueño (fecha final,
// entregables al cliente y controles); macros y micros son operativas.
export function compromisosHorizonte(data, hoy = hoyISO(), horizonteDias = 30) {
  const activos = proyectosEnMarcha(data);
  const items = [];
  const registrar = (item) => {
    if (activos.has(item.proyectoId) && typeof item.fecha === 'string' && item.fecha) items.push(item);
  };
  // Lo que espera a alguien de fuera no está vencido: sin fecha por delante, no sale.
  const fuera = (actividad, fin) => actividad.estado === 'hecha' || actividad.noAplica || (fin < hoy && esperaActiva(actividad));
  for (const macro of lista(data?.macros)) {
    if (fuera(macro, macro.fin)) continue;
    const asignados = responsablesDeActividad(macro);
    registrar({
      tipo: 'actividad', kind: 'macro', clave: false, id: macro.id, nombre: macro.nombre,
      proyectoId: macro.proyectoId, responsableId: asignados[0] ?? null,
      responsableIds: asignados,
      fecha: macro.fin, dias: diffDays(hoy, macro.fin),
    });
  }
  for (const micro of lista(data?.micros)) {
    const rango = rangoMicro(micro);
    if (fuera(micro, rango.fin)) continue;
    const asignados = responsablesDeActividad(micro);
    registrar({
      tipo: 'actividad', kind: 'micro', clave: false, id: micro.id, nombre: micro.nombre,
      proyectoId: micro.proyectoId, responsableId: asignados[0] ?? null,
      responsableIds: asignados,
      fecha: rango.fin, dias: diffDays(hoy, rango.fin),
    });
  }
  for (const proyecto of activos.values()) {
    for (const item of fechasClaveAbiertas(proyecto, hoy, { conControles: moduloActivo(data?.ajustes, 'riesgos') })) {
      registrar({
        tipo: item.tipo, kind: item.tipo, clave: true, id: item.id, nombre: item.titulo,
        proyectoId: proyecto.id, responsableId: item.responsableIds[0] ?? null,
        responsableIds: item.responsableIds,
        fecha: item.fecha, dias: item.dias,
      });
    }
  }

  return {
    ...agruparHorizonte(items, horizonteDias),
    // Misma lectura acotada a las fechas clave, para el conmutador de la vista.
    clave: agruparHorizonte(items.filter((item) => item.clave), horizonteDias),
  };
}

function agruparHorizonte(items, horizonteDias) {
  const ordenar = (a, b) => a.fecha.localeCompare(b.fecha)
    || a.nombre.localeCompare(b.nombre, 'es')
    || a.proyectoId.localeCompare(b.proyectoId);
  const vencidos = items.filter((item) => item.dias < 0).sort(ordenar);
  const proximos = items.filter((item) => item.dias >= 0 && item.dias <= horizonteDias).sort(ordenar);
  const porSemana = new Map();
  for (const item of proximos) {
    const semana = lunesDe(item.fecha);
    if (!porSemana.has(semana)) porSemana.set(semana, []);
    porSemana.get(semana).push(item);
  }
  return {
    vencidos,
    proximos,
    semanas: [...porSemana.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([semana, delGrupo]) => ({ semana, items: delGrupo })),
    en7: proximos.filter((item) => item.dias <= 7).length,
    en14: proximos.filter((item) => item.dias <= 14).length,
    en30: proximos.length,
  };
}

// 3) En qué van: reparto pendiente / en curso / hecha del plan por proyecto.
export function flujoPlanPorProyecto(data, hoy = hoyISO()) {
  const activos = proyectosEnMarcha(data);
  const conteos = new Map([...activos.keys()].map((id) => [id, { pendiente: 0, enCurso: 0, hecha: 0 }]));
  const acumular = (actividad, rango) => {
    const celda = conteos.get(actividad.proyectoId);
    if (!celda) return;
    if (actividad.estado === 'hecha') celda.hecha += 1;
    else if (actividadEnCurso(actividad, hoy, rango)) celda.enCurso += 1;
    else celda.pendiente += 1;
  };
  for (const macro of lista(data?.macros)) acumular(macro, { inicio: macro.inicio, fin: macro.fin });
  for (const micro of lista(data?.micros)) acumular(micro, rangoMicro(micro));
  return [...conteos.entries()].map(([proyectoId, celda]) => ({
    proyectoId,
    ...celda,
    total: celda.pendiente + celda.enCurso + celda.hecha,
  })).sort((a, b) => b.total - a.total || a.proyectoId.localeCompare(b.proyectoId));
}

// 3b) Avance por integrante (inicio del dueño, U18 del loop de usabilidad):
// por persona medible, cuántas actividades de proyectos en marcha tiene
// hechas, en curso y pendientes, y cuántas abiertas ya pasaron su fin. Una
// actividad multi-persona cuenta para cada asignado. `ids` recorta a un
// conjunto (Mi equipo); sin él, todo el equipo cuantitativo.
export function avancePorPersona(data, hoy = hoyISO(), ids = null) {
  const activos = proyectosEnMarcha(data);
  const personas = responsablesMedibles(data).filter((persona) => !ids || ids.has(persona.id));
  const conteos = new Map(personas.map((persona) => [persona.id, { hecha: 0, enCurso: 0, pendiente: 0, vencidas: 0 }]));
  const acumular = (actividad, inicio, fin) => {
    if (!activos.has(actividad.proyectoId)) return;
    for (const id of responsablesDeActividad(actividad)) {
      const celda = conteos.get(id);
      if (!celda) continue;
      if (actividad.estado === 'hecha') celda.hecha += 1;
      else {
        if (actividadEnCurso(actividad, hoy, { inicio, fin })) celda.enCurso += 1;
        else celda.pendiente += 1;
        if (fin && fin < hoy && !esperaActiva(actividad)) celda.vencidas += 1;
      }
    }
  };
  for (const macro of lista(data?.macros)) acumular(macro, macro.inicio, macro.fin);
  for (const micro of lista(data?.micros)) { const rango = rangoMicro(micro); acumular(micro, rango.inicio, rango.fin); }
  return [...conteos.entries()].map(([responsableId, celda]) => ({
    responsableId,
    ...celda,
    total: celda.hecha + celda.enCurso + celda.pendiente,
  })).sort((a, b) => b.vencidas - a.vencidas || b.total - a.total || a.responsableId.localeCompare(b.responsableId));
}

// 4) Cuánto demoran: realización confirmada (activity-completion) frente al fin
// planificado. Desvío > 0 = confirmada después del plan; < 0 = antes.
// Medición acotada: los tiempos de realización solo se miden para actividades
// con al menos un asignado del equipo cuantitativo (responsablesMedibles); las
// confirmaciones de integrantes no medibles no entran al agregado.
export function desempenoRealizacion(data) {
  const items = [];
  const medibles = new Set(responsablesMedibles(data).map((persona) => persona.id));
  const registrar = (actividad, kind, finPlan) => {
    if (!responsablesDeActividad(actividad).some((id) => medibles.has(id))) return;
    const realizacion = leerRealizacionActividad(actividad);
    const fechaConfirmada = fechaDeIso(realizacion?.confirmadoEn);
    if (!fechaConfirmada || !finPlan) return;
    items.push({
      id: actividad.id,
      kind,
      nombre: actividad.nombre,
      proyectoId: actividad.proyectoId,
      finPlan,
      fechaConfirmada,
      desvioDias: diffDays(finPlan, fechaConfirmada),
    });
  };
  for (const macro of lista(data?.macros)) registrar(macro, 'macro', macro.fin);
  for (const micro of lista(data?.micros)) registrar(micro, 'micro', rangoMicro(micro).fin);
  return {
    confirmadas: items.length,
    adelantadas: items.filter((item) => item.desvioDias < 0).length,
    aTiempo: items.filter((item) => item.desvioDias === 0).length,
    conAtraso: items.filter((item) => item.desvioDias > 0).length,
    medianaDesvioDias: medianaDias(items.map((item) => item.desvioDias)),
    items: items.sort((a, b) => b.fechaConfirmada.localeCompare(a.fechaConfirmada) || a.nombre.localeCompare(b.nombre, 'es')),
  };
}

// 5) Ciclo de revisión de entregables a partir del historial `transiciones`
// {de, a, fecha}. Sin historial persistido, todo queda en cero y el consumidor
// declara que el registro empieza desde hoy.
export function cicloRevisionEntregables(data, hoy = hoyISO()) {
  let conHistorial = 0;
  let entregablesRevisados = 0;
  let pasesARevision = 0;
  let reincidencias = 0;
  const duraciones = [];
  const enRevision = [];
  for (const proyecto of lista(data?.proyectos)) {
    if (!proyectoOperativo(proyecto)) continue;
    for (const entregable of lista(proyecto.entregables)) {
      const transiciones = lista(entregable.transiciones)
        .filter((paso) => typeof paso?.fecha === 'string');
      const pases = transiciones.filter((paso) => paso.a === 'en_revision');
      if (transiciones.length) conHistorial += 1;
      if (pases.length) {
        entregablesRevisados += 1;
        pasesARevision += pases.length;
        if (pases.length > 1) reincidencias += 1;
      }
      transiciones.forEach((paso, indice) => {
        if (paso.a !== 'en_revision') return;
        const salida = transiciones.slice(indice + 1)
          .find((siguiente) => ['aprobado', 'entregado'].includes(siguiente.a));
        if (salida) duraciones.push(Math.max(0, diffDays(fechaDeIso(paso.fecha), fechaDeIso(salida.fecha))));
      });
      if (entregable.estado === 'en_revision' && !entregableNoAplica(entregable)) {
        const ultimaEntrada = [...transiciones].reverse().find((paso) => paso.a === 'en_revision');
        enRevision.push({
          id: entregable.id,
          nombre: entregable.nombre,
          proyectoId: proyecto.id,
          fecha: fechaDeEntrega(entregable),
          responsableId: entregable.responsableId ?? null,
          // null = el entregable ya figura en revisión pero sin transición
          // registrada (dato importado); no se inventa una fecha de entrada.
          diasEnRevision: ultimaEntrada ? Math.max(0, diffDays(fechaDeIso(ultimaEntrada.fecha), hoy)) : null,
        });
      }
    }
  }
  return {
    conHistorial,
    entregablesRevisados,
    pasesARevision,
    reincidencias,
    revisionesCerradas: duraciones.length,
    medianaDiasRevision: medianaDias(duraciones),
    enRevision: enRevision.sort((a, b) => (b.diasEnRevision ?? -1) - (a.diasEnRevision ?? -1) || a.nombre.localeCompare(b.nombre, 'es')),
  };
}

// 6) Permanencia por fase del estudio: agrega los tramos reales que registra
// `historialEtapasEstudio` de cada proyecto. El tramo vigente cierra en hoy.
export function permanenciaPorFase(data, hoy = hoyISO()) {
  const porEtapa = new Map();
  let proyectosConHistorial = 0;
  for (const proyecto of lista(data?.proyectos)) {
    const historial = lista(proyecto.historialEtapasEstudio)
      .filter((mov) => typeof mov?.fecha === 'string' && ETAPAS_ESTUDIO.includes(mov?.hacia))
      .sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (!historial.length) continue;
    proyectosConHistorial += 1;
    historial.forEach((mov, indice) => {
      const cierre = historial[indice + 1] ?? null;
      const vigente = !cierre
        && proyectoOperativo(proyecto)
        && !proyectoEnPausa(proyecto)
        && proyecto.etapaEstudio === mov.hacia;
      const fin = cierre ? cierre.fecha : vigente ? hoy : null;
      if (!fin || fin < mov.fecha) return;
      const registro = porEtapa.get(mov.hacia)
        ?? { estancias: 0, abiertas: 0, duraciones: [] };
      registro.duraciones.push(diffDays(mov.fecha, fin));
      if (cierre) registro.estancias += 1;
      else registro.abiertas += 1;
      porEtapa.set(mov.hacia, registro);
    });
  }
  return {
    proyectosConHistorial,
    etapas: ETAPAS_ESTUDIO.filter((etapa) => porEtapa.has(etapa)).map((etapa) => {
      const registro = porEtapa.get(etapa);
      return {
        etapa,
        estancias: registro.estancias,
        abiertas: registro.abiertas,
        medianaDias: medianaDias(registro.duraciones),
        maxDias: Math.max(...registro.duraciones),
      };
    }),
  };
}
