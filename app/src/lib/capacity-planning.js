import {
  addDays, aportesCarga, diasLaborables, feriadosSet, lunesDe, matrizDesdeAportes, rangoMicro, responsableIdsOperativosProyecto,
  responsablesDeActividad, SOBRECARGA_DIAS,
} from './domain.js';
import { horasADias, leerDisponibilidadSemanal } from './availability.js';
import { responsablesActivos } from './team-management.js';
import { proyectoEnPausa, proyectoOperativo } from './project-lifecycle.js';

export const PRACTICANTES_CUANTITATIVOS = Object.freeze([
  { id: 'r-pulso-renzo', nombreFuente: 'Renzo', nombre: 'Renzo' },
  { id: 'r-pulso-kamila', nombreFuente: 'Kamila', nombre: 'Camila' },
  { id: 'r-pulso-ulises', nombreFuente: 'Ulises', nombre: 'Ulises' },
]);

export function datosEquipoCuantitativo(data) {
  const activos = responsablesActivos(data);
  const usados = new Set();
  const responsables = PRACTICANTES_CUANTITATIVOS.flatMap((miembro) => {
    const encontrado = activos.find((persona) => persona.id === miembro.id)
      ?? activos.find((persona) => String(persona.nombre).trim().toLocaleLowerCase('es')
        === miembro.nombreFuente.toLocaleLowerCase('es'));
    if (!encontrado || usados.has(encontrado.id)) return [];
    usados.add(encontrado.id);
    return [{ ...encontrado, nombre: miembro.nombre, rol: 'practicante' }];
  });
  const ids = new Set(responsables.map((persona) => persona.id));
  return {
    ...data,
    responsables,
    macros: (data?.macros ?? []).filter((actividad) => responsablesDeActividad(actividad).some((id) => ids.has(id))),
    micros: (data?.micros ?? []).filter((actividad) => responsablesDeActividad(actividad).some((id) => ids.has(id))),
  };
}

export function capacidadDisponibleDias(data, responsableId, semana) {
  const disponibilidad = leerDisponibilidadSemanal(data?.disponibilidades, responsableId, semana);
  return disponibilidad ? horasADias(disponibilidad.horasDisponibles) : SOBRECARGA_DIAS;
}

// Capacidad efectiva del grupo por semana. Para cada semana devuelve la capacidad
// `derivada` (suma de la disponibilidad de cada persona), la `efectiva` (el
// override manual de esa semana si existe, si no la derivada), el `umbral` a
// partir del cual la semana se marca «sobre capacidad» (efectiva + tolerancia) y
// si tiene override. Es la fuente única para el KPI, el gráfico y el diálogo.
export function capacidadEfectivaPorSemana(data, responsables, semanas) {
  const ajustes = data?.ajustesCarga ?? {};
  const overrides = ajustes.capacidadSemanal ?? {};
  const tolerancia = Number.isFinite(ajustes.toleranciaGrupoDias) && ajustes.toleranciaGrupoDias > 0
    ? ajustes.toleranciaGrupoDias : 0;
  return new Map(semanas.map((semana) => {
    const derivada = responsables.reduce((total, persona) =>
      total + capacidadDisponibleDias(data, persona.id, semana), 0);
    const override = Number(overrides[semana]);
    const tieneOverride = Number.isFinite(override) && override > 0;
    const efectiva = tieneOverride ? override : derivada;
    return [semana, { derivada, efectiva, tieneOverride, tolerancia, umbral: efectiva + tolerancia }];
  }));
}

export function nivelEsfuerzoActividad(diasEquivalentes) {
  if (diasEquivalentes <= 2) return { id: 'acotado', label: 'Acotado' };
  if (diasEquivalentes <= 5) return { id: 'moderado', label: 'Moderado' };
  if (diasEquivalentes <= 10) return { id: 'elevado', label: 'Elevado' };
  return { id: 'intensivo', label: 'Intensivo' };
}

// El nivel se mide respecto a la capacidad diaria de la persona; los márgenes
// (configurables por el usuario) definen cuándo un día pasa a "alto" o "crítico".
// Sin opciones, replica el criterio histórico (margenAlto 0, margenCritico 1).
export function nivelCargaDiaria(esfuerzo, capacidad = 1, opciones = {}) {
  const margenAlto = opciones.margenAlto ?? 0;
  const margenCritico = opciones.margenCritico ?? 1;
  if (esfuerzo <= 0) return 0;
  if (esfuerzo <= capacidad + margenAlto) return esfuerzo < capacidad ? 1 : 2;
  if (esfuerzo <= capacidad + margenCritico) return 3;
  return 4;
}

// Proyecta cada actividad sobre sus días laborables reales. Una macro aporta
// una unidad diaria mientras está activa; una micro aporta otra unidad y, por
// tanto, hace visible el esfuerzo adicional cuando coincide con su macro.
export function diagnosticoEsfuerzoDiario(data, responsableIds, inicio, fin) {
  const ids = new Set(responsableIds);
  const feriados = feriadosSet(data);
  // El eje muestra TODOS los días hábiles L–V, incluidos los feriados, para que
  // el mapa los pinte en gris como "no laborable" en vez de omitirlos (omitirlos
  // desalineaba las semanas, que asumen 5 columnas). La carga sí los neutraliza:
  // el `registrar` usa el set de feriados, así que la celda del feriado queda en
  // cero.
  const dias = diasLaborables(inicio, fin);
  const diasEnHorizonte = new Set(dias);
  const proyectos = new Map((data?.proyectos ?? []).map((proyecto) => [proyecto.id, proyecto]));
  const porResponsable = new Map(responsableIds.map((responsableId) => [
    responsableId,
    new Map(dias.map((dia) => [dia, { esfuerzo: 0, macros: 0, micros: 0, actividades: [] }])),
  ]));

  const registrar = (tarea, kind, rango) => {
    if (!ids.has(tarea.responsableId) || tarea.estado === 'hecha') return;
    const proyecto = proyectos.get(tarea.proyectoId);
    if (!proyectoOperativo(proyecto) || proyectoEnPausa(proyecto)) return;
    const diasActividad = diasLaborables(rango.inicio, rango.fin, feriados);
    const actividad = {
      id: tarea.id,
      kind,
      nombre: tarea.nombre,
      proyectoId: tarea.proyectoId,
      proyectoNombre: proyecto?.nombre ?? 'Proyecto sin nombre',
      proyectoCodigo: proyecto?.codigo ?? '',
      proyectoColor: proyecto?.color ?? null,
      proyectoIcono: proyecto?.icono ?? null,
      inicio: rango.inicio,
      fin: rango.fin,
      diasEquivalentes: diasActividad.length,
      nivel: nivelEsfuerzoActividad(diasActividad.length),
    };
    for (const dia of diasActividad) {
      if (!diasEnHorizonte.has(dia)) continue;
      const celda = porResponsable.get(tarea.responsableId)?.get(dia);
      if (!celda) continue;
      celda.esfuerzo += 1;
      celda[kind === 'macro' ? 'macros' : 'micros'] += 1;
      celda.actividades.push(actividad);
    }
  };

  for (const macro of data?.macros ?? []) {
    registrar(macro, 'macro', { inicio: macro.inicio, fin: macro.fin });
  }
  for (const micro of data?.micros ?? []) {
    registrar(micro, 'micro', rangoMicro(micro));
  }

  return { dias, porResponsable, feriados };
}

function excesoCelda(data, responsableId, semana, dias) {
  return Math.max(0, dias - capacidadDisponibleDias(data, responsableId, semana));
}

// `capacidad(responsableId, semana)` opcional: la del plan, ya memorizada (solo
// depende de las disponibilidades, que una simulación no cambia).
function resumenMatriz(data, matriz, capacidad = (responsableId, semana) => capacidadDisponibleDias(data, responsableId, semana)) {
  let excesoTotal = 0;
  let celdasSobrecargadas = 0;
  for (const [semana, porResponsable] of matriz.entries()) {
    for (const [responsableId, carga] of porResponsable.entries()) {
      const exceso = Math.max(0, carga.dias - capacidad(responsableId, semana));
      excesoTotal += exceso;
      if (exceso) celdasSobrecargadas += 1;
    }
  }
  return { excesoTotal, celdasSobrecargadas };
}

function rangoTarea(tarea) {
  if (tarea.kind === 'macro') return { inicio: tarea.inicio, fin: tarea.fin };
  return rangoMicro(tarea);
}

// La tarea desplazada (sin copiar las colecciones: la simulación solo
// necesita esa actividad; las disponibilidades no cambian).
function tareaMovida(tarea, desplazamientoDias) {
  const { kind, ...item } = tarea;
  return kind === 'macro'
    ? { ...item, inicio: addDays(item.inicio, desplazamientoDias), fin: addDays(item.fin, desplazamientoDias) }
    : { ...item, fecha: addDays(item.fecha, desplazamientoDias) };
}

// Lo que el plan calcula una vez para simular: los aportes de cada actividad,
// qué aportes cae en cada celda (semana y persona, en orden de suma), la matriz
// y la capacidad memorizada.
function prepararSimulacion(data, semanas) {
  const aportes = aportesCarga(data, semanas);
  const indice = new Map(aportes.map((aporte, i) => [`${aporte.kind}:${aporte.id}`, i]));
  const celdas = new Map();
  aportes.forEach(({ filas }, i) => filas.forEach(([semana, responsableId, proyectoId, peso], j) => {
    const clave = `${semana}|${responsableId}`;
    if (!celdas.has(clave)) celdas.set(clave, []);
    celdas.get(clave).push({ i, j, proyectoId, peso });
  }));
  const memo = new Map();
  const capacidad = (responsableId, semana) => {
    const clave = `${semana}|${responsableId}`;
    if (!memo.has(clave)) memo.set(clave, capacidadDisponibleDias(data, responsableId, semana));
    return memo.get(clave);
  };
  return { aportes, indice, celdas, capacidad, matriz: matrizDesdeAportes(semanas, aportes), simulaciones: new Map() };
}

// La carga con una sola actividad cambiada, idéntica a recalcularla entera:
// solo se rehacen las celdas que toca esa actividad (antes o después), sumando
// sus aportes en el mismo orden, y cada semana tocada conserva el orden de
// personas de la suma completa (por el primer aporte de cada una). Antes se
// rearmaba la matriz entera por simulación y el plan crecía de forma cuadrática.
// La base no cambia entre sobrecargas y una tarea larga cae en varias: cada
// simulación (tarea + cambio) se calcula una sola vez por plan.
function matrizConCambio(data, semanas, base, tarea, cambiada, cambio) {
  const memo = `${tarea.kind}:${tarea.id}:${cambio}`;
  if (!base.simulaciones.has(memo)) base.simulaciones.set(memo, calcularMatrizConCambio(data, semanas, base, tarea, cambiada));
  return base.simulaciones.get(memo);
}

function calcularMatrizConCambio(data, semanas, base, tarea, cambiada) {
  const key = tarea.kind === 'macro' ? 'macros' : 'micros';
  const [nuevo] = aportesCarga({ ...data, macros: [], micros: [], [key]: [cambiada] }, semanas);
  const k = base.indice.get(`${tarea.kind}:${tarea.id}`);
  const nuevas = new Map();
  nuevo.filas.forEach(([semana, responsableId, proyectoId, peso], j) => {
    const clave = `${semana}|${responsableId}`;
    if (!nuevas.has(clave)) nuevas.set(clave, []);
    nuevas.get(clave).push({ i: k, j, proyectoId, peso });
  });
  const celdasTocadas = new Set([
    ...base.aportes[k].filas.map(([semana, responsableId]) => `${semana}|${responsableId}`),
    ...nuevas.keys(),
  ]);
  const tocadas = new Set([...celdasTocadas].map((clave) => clave.slice(0, clave.indexOf('|'))));
  const matriz = new Map(base.matriz);
  for (const semana of tocadas) {
    const personas = new Set([...base.matriz.get(semana).keys()]);
    for (const clave of nuevas.keys()) if (clave.startsWith(`${semana}|`)) personas.add(clave.slice(semana.length + 1));
    const filas = [];
    for (const responsableId of personas) {
      const clave = `${semana}|${responsableId}`;
      const previas = base.celdas.get(clave) ?? [];
      if (!celdasTocadas.has(clave)) {
        filas.push({ responsableId, celda: base.matriz.get(semana).get(responsableId), primera: previas[0] });
        continue;
      }
      // Los aportes de la celda ya van en orden (i, j): se quita la actividad
      // cambiada y se intercalan sus aportes nuevos en su lugar.
      const agregadas = nuevas.get(clave) ?? [];
      const entradas = [];
      let puesto = false;
      for (const entrada of previas) {
        if (entrada.i === k) continue;
        if (!puesto && entrada.i > k) { entradas.push(...agregadas); puesto = true; }
        entradas.push(entrada);
      }
      if (!puesto) entradas.push(...agregadas);
      if (!entradas.length) continue;
      const celda = { dias: 0, porProyecto: new Map() };
      for (const { proyectoId, peso } of entradas) {
        celda.dias += peso;
        celda.porProyecto.set(proyectoId, (celda.porProyecto.get(proyectoId) ?? 0) + peso);
      }
      filas.push({ responsableId, celda, primera: entradas[0] });
    }
    filas.sort((a, b) => a.primera.i - b.primera.i || a.primera.j - b.primera.j);
    matriz.set(semana, new Map(filas.map(({ responsableId, celda }) => [responsableId, celda])));
  }
  return matriz;
}

function tareaReasignada(tarea, responsableDestinoId) {
  const { kind, ...item } = tarea;
  return { ...item, responsableId: responsableDestinoId };
}

function tareasMovibles(data, responsableId, semana) {
  const finSemana = addDays(semana, 6);
  const proyectosActivos = new Set(data.proyectos
    .filter((proyecto) => proyectoOperativo(proyecto) && !proyectoEnPausa(proyecto))
    .map((proyecto) => proyecto.id));
  return [
    ...data.macros.map((tarea) => ({ ...tarea, kind: 'macro' })),
    ...data.micros.map((tarea) => ({ ...tarea, kind: 'micro' })),
  ].filter((tarea) => {
    if (tarea.responsableId !== responsableId || tarea.estado !== 'pendiente' || !proyectosActivos.has(tarea.proyectoId)) return false;
    const rango = rangoTarea(tarea);
    return rango.inicio <= finSemana && rango.fin >= semana
      && diasLaborables(rango.inicio > semana ? rango.inicio : semana, rango.fin < finSemana ? rango.fin : finSemana, feriadosSet(data)).length > 0;
  });
}

function propuestasParaSobrecarga(data, semanas, base, resumen, sobrecarga) {
  const proyectoPorId = new Map(data.proyectos.map((proyecto) => [proyecto.id, proyecto]));
  const semanasSet = new Set(semanas);
  const candidatas = [];
  for (const tarea of tareasMovibles(data, sobrecarga.responsableId, sobrecarga.semana)) {
    const proyecto = proyectoPorId.get(tarea.proyectoId);
    if (!proyecto?.deadline) continue;
    const original = rangoTarea(tarea);
    // Una propuesta automática solo puede absorber variación táctica. Más de
    // dos semanas requiere una decisión de alcance o renegociación explícita.
    for (let desplazamientoDias = 7; desplazamientoDias <= Math.min(14, semanas.length * 7); desplazamientoDias += 7) {
      const propuesta = {
        inicio: addDays(original.inicio, desplazamientoDias),
        fin: addDays(original.fin, desplazamientoDias),
      };
      if (propuesta.fin > proyecto.deadline || !semanasSet.has(lunesDe(propuesta.inicio))) break;
      const matrizSimulada = matrizConCambio(data, semanas, base, tarea, tareaMovida(tarea, desplazamientoDias), `mover:${desplazamientoDias}`);
      const resumenSimulado = resumenMatriz(data, matrizSimulada, base.capacidad);
      const cargaPersonaDespues = matrizSimulada.get(sobrecarga.semana)?.get(sobrecarga.responsableId)?.dias ?? 0;
      if (
        resumenSimulado.excesoTotal >= resumen.excesoTotal
        || resumenSimulado.celdasSobrecargadas > resumen.celdasSobrecargadas
        || cargaPersonaDespues >= sobrecarga.dias
      ) continue;
      candidatas.push({
        id: `capacidad:${tarea.kind}:${tarea.id}:${desplazamientoDias}`,
        tipoAjuste: 'mover',
        kind: tarea.kind,
        tareaId: tarea.id,
        tareaNombre: tarea.nombre,
        proyectoId: tarea.proyectoId,
        proyectoCodigo: proyecto.codigo,
        responsableId: tarea.responsableId,
        semanaOrigen: sobrecarga.semana,
        semanaDestino: lunesDe(propuesta.inicio),
        original,
        propuesta,
        desplazamientoDias,
        lineaBaseAfectada: !!proyecto.cronogramaBaseline,
        excesoPersonaAntes: sobrecarga.exceso,
        excesoPersonaDespues: excesoCelda(data, sobrecarga.responsableId, sobrecarga.semana, cargaPersonaDespues),
        excesoPortafolioAntes: resumen.excesoTotal,
        excesoPortafolioDespues: resumenSimulado.excesoTotal,
        beneficio: resumen.excesoTotal - resumenSimulado.excesoTotal,
      });
    }
  }
  return candidatas.sort((a, b) =>
    b.beneficio - a.beneficio
    || Number(a.lineaBaseAfectada) - Number(b.lineaBaseAfectada)
    || (a.kind === 'micro' ? -1 : 1) - (b.kind === 'micro' ? -1 : 1)
    || a.desplazamientoDias - b.desplazamientoDias
    || a.tareaNombre.localeCompare(b.tareaNombre)
  );
}

function reasignacionesParaSobrecarga(data, semanas, base, resumen, sobrecarga) {
  const proyectoPorId = new Map(data.proyectos.map((proyecto) => [proyecto.id, proyecto]));
  const activos = responsablesActivos(data);
  const responsablePorId = new Map(activos.map((responsable) => [responsable.id, responsable]));
  const candidatas = [];
  for (const tarea of tareasMovibles(data, sobrecarga.responsableId, sobrecarga.semana)) {
    const proyecto = proyectoPorId.get(tarea.proyectoId);
    const responsableOrigen = responsablePorId.get(tarea.responsableId);
    if (!proyecto || !responsableOrigen?.rol) continue;
    const equipoIds = new Set(responsableIdsOperativosProyecto(proyecto));
    const alternativas = activos.filter((responsable) =>
      responsable.id !== responsableOrigen.id
      && responsable.rol === responsableOrigen.rol
      && equipoIds.has(responsable.id)
    );
    for (const responsableDestino of alternativas) {
      const matrizSimulada = matrizConCambio(data, semanas, base, tarea, tareaReasignada(tarea, responsableDestino.id), `reasignar:${responsableDestino.id}`);
      const resumenSimulado = resumenMatriz(data, matrizSimulada, base.capacidad);
      const cargaPersonaDespues = matrizSimulada.get(sobrecarga.semana)?.get(sobrecarga.responsableId)?.dias ?? 0;
      const cargasDestino = semanas.map((semana) => ({
        semana,
        dias: matrizSimulada.get(semana)?.get(responsableDestino.id)?.dias ?? 0,
      }));
      const cargaDestinoMaxima = Math.max(0, ...cargasDestino.map((item) => item.dias));
      const destinoSobrecargado = cargasDestino.some((item) =>
        item.dias > capacidadDisponibleDias(data, responsableDestino.id, item.semana));
      if (
        resumenSimulado.excesoTotal >= resumen.excesoTotal
        || resumenSimulado.celdasSobrecargadas > resumen.celdasSobrecargadas
        || cargaPersonaDespues >= sobrecarga.dias
        || destinoSobrecargado
      ) continue;
      const rango = rangoTarea(tarea);
      candidatas.push({
        id: `capacidad:reasignar:${tarea.kind}:${tarea.id}:${responsableDestino.id}`,
        tipoAjuste: 'reasignar',
        kind: tarea.kind,
        tareaId: tarea.id,
        tareaNombre: tarea.nombre,
        proyectoId: tarea.proyectoId,
        proyectoCodigo: proyecto.codigo,
        responsableId: responsableOrigen.id,
        responsableDestinoId: responsableDestino.id,
        responsableDestinoNombre: responsableDestino.nombre,
        semanaOrigen: sobrecarga.semana,
        semanaDestino: sobrecarga.semana,
        original: rango,
        propuesta: rango,
        desplazamientoDias: 0,
        lineaBaseAfectada: false,
        excesoPersonaAntes: sobrecarga.exceso,
        excesoPersonaDespues: excesoCelda(data, sobrecarga.responsableId, sobrecarga.semana, cargaPersonaDespues),
        cargaDestinoDespues: cargaDestinoMaxima,
        capacidadDestinoDias: capacidadDisponibleDias(data, responsableDestino.id, sobrecarga.semana),
        excesoPortafolioAntes: resumen.excesoTotal,
        excesoPortafolioDespues: resumenSimulado.excesoTotal,
        beneficio: resumen.excesoTotal - resumenSimulado.excesoTotal,
      });
    }
  }
  return candidatas;
}

export function analizarPlanCapacidad(data, semanas) {
  const base = prepararSimulacion(data, semanas);
  const { matriz } = base;
  const resumen = resumenMatriz(data, matriz, base.capacidad);
  const sobrecargas = [];
  for (const semana of semanas) {
    for (const [responsableId, carga] of matriz.get(semana)?.entries() ?? []) {
      const capacidadDias = capacidadDisponibleDias(data, responsableId, semana);
      if (carga.dias <= capacidadDias) continue;
      const recuperaEn = semanas.find((candidata) => candidata > semana
        && (matriz.get(candidata)?.get(responsableId)?.dias ?? 0) <= capacidadDisponibleDias(data, responsableId, candidata)) ?? null;
      sobrecargas.push({
        responsableId,
        semana,
        dias: carga.dias,
        capacidadDias,
        exceso: carga.dias - capacidadDias,
        recuperaEn,
        proyectos: [...carga.porProyecto.entries()].map(([proyectoId, dias]) => ({ proyectoId, dias })),
      });
    }
  }
  sobrecargas.sort((a, b) => b.exceso - a.exceso || a.semana.localeCompare(b.semana) || a.responsableId.localeCompare(b.responsableId));

  const sugerencias = [];
  const tareasUsadas = new Set();
  for (const sobrecarga of sobrecargas) {
    const propuesta = [
      ...reasignacionesParaSobrecarga(data, semanas, base, resumen, sobrecarga),
      ...propuestasParaSobrecarga(data, semanas, base, resumen, sobrecarga),
    ].sort((a, b) => b.beneficio - a.beneficio
      || (a.tipoAjuste === 'reasignar' ? -1 : 1) - (b.tipoAjuste === 'reasignar' ? -1 : 1)
      || a.desplazamientoDias - b.desplazamientoDias
      || a.tareaNombre.localeCompare(b.tareaNombre))
      .find((candidata) => !tareasUsadas.has(`${candidata.kind}:${candidata.tareaId}`));
    if (!propuesta) continue;
    tareasUsadas.add(`${propuesta.kind}:${propuesta.tareaId}`);
    sugerencias.push(propuesta);
  }

  sugerencias.sort((a, b) => b.beneficio - a.beneficio
    || a.desplazamientoDias - b.desplazamientoDias
    || a.tareaNombre.localeCompare(b.tareaNombre));
  return { matriz, ...resumen, sobrecargas, sugerencias };
}
