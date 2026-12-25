import {
  addDays, aportesCarga, diasLaborables, feriadosSet, lunesDe, matrizDesdeAportes, rangoMicro, responsableIdsOperativosProyecto,
  responsablesDeActividad, SOBRECARGA_DIAS,
} from './domain.js';
import { horasADias, horasPorDia } from './availability.js';
import { claveActividadCronograma } from './schedule-critical.js';
import { responsablesActivos } from './team-management.js';
import { proyectoEnPausa, proyectoOperativo } from './project-lifecycle.js';

// Días que puede trabajar en la semana. `desde`: solo los que quedan a partir
// de ese día (lib/domain.js, `desdeCuandoCuenta`).
export function capacidadDisponibleDias(data, responsableId, semana, { desde = null, feriados = feriadosSet(data) } = {}) {
  if (!responsableId || !semana) return SOBRECARGA_DIAS;
  let horas = 0;
  for (const [dia, h] of horasPorDia(data, responsableId, semana, feriados)) if (!desde || dia >= desde) horas += h;
  return Math.round(horasADias(horas) * 1000) / 1000;
}

// Capacidad efectiva del grupo por semana. Para cada semana devuelve la capacidad
// `derivada` (suma de la disponibilidad de cada persona), la `efectiva` (el
// override manual de esa semana si existe, si no la derivada), el `umbral` a
// partir del cual la semana se marca «sobre capacidad» (efectiva + tolerancia) y
// si tiene override. Es la fuente única para el KPI, el gráfico y el diálogo.
export function capacidadEfectivaPorSemana(data, responsables, semanas, { desde = null } = {}) {
  const ajustes = data?.ajustesCarga ?? {};
  const overrides = ajustes.capacidadSemanal ?? {};
  const tolerancia = Number.isFinite(ajustes.toleranciaGrupoDias) && ajustes.toleranciaGrupoDias > 0
    ? ajustes.toleranciaGrupoDias : 0;
  return new Map(semanas.map((semana) => {
    const suma = (opciones) => responsables.reduce((total, persona) => total + capacidadDisponibleDias(data, persona.id, semana, opciones), 0);
    const derivada = suma({ desde });
    // La anotada a mano es de toda la semana: se cuenta la parte que queda.
    const entera = desde && Number(overrides[semana]) ? suma() : 0;
    const override = Number(overrides[semana]) * (entera > 0 ? derivada / entera : 1);
    const tieneOverride = Number.isFinite(override) && override > 0;
    const efectiva = tieneOverride ? override : derivada;
    return [semana, { derivada, efectiva, tieneOverride, tolerancia, umbral: efectiva + tolerancia }];
  }));
}

// Cuánto pesa cada día de alguien en esa semana, con las mismas reglas que la
// cifra de la semana: Map(día → días de trabajo).
export function cargaPorDia(data, responsableId, semana) {
  const porDia = new Map();
  for (const { filas } of aportesCarga(data, [semana])) {
    for (const [, persona, , peso, dia] of filas) if (persona === responsableId) porDia.set(dia, (porDia.get(dia) ?? 0) + peso);
  }
  return porDia;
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


// `capacidad(responsableId, semana)` opcional: la del plan, ya memorizada (solo
// depende de las disponibilidades, que una simulación no cambia).
function resumenMatriz(matriz, capacidad) {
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
function prepararSimulacion(data, semanas, desde) {
  const aportes = aportesCarga(data, semanas, { desde });
  const feriados = feriadosSet(data);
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
    if (!memo.has(clave)) memo.set(clave, capacidadDisponibleDias(data, responsableId, semana, { desde, feriados }));
    return memo.get(clave);
  };
  return { desde, aportes, indice, celdas, capacidad, matriz: matrizDesdeAportes(semanas, aportes), simulaciones: new Map() };
}

// La carga con una sola actividad cambiada, idéntica a recalcularla entera:
// solo se rehacen las celdas que toca esa actividad (antes o después), sumando
// sus aportes en el mismo orden, y cada semana tocada conserva el orden de
// personas de la suma completa (por el primer aporte de cada una). Antes se
// rearmaba la matriz entera por simulación y el plan crecía de forma cuadrática.
// La base no cambia entre sobrecargas y una tarea larga cae en varias: cada
// simulación (tarea + cambio) se calcula una sola vez por plan.
function matrizConCambio(data, semanas, base, tarea, cambiadas, cambio) {
  const memo = `${tarea.kind}:${tarea.id}:${cambio}`;
  if (!base.simulaciones.has(memo)) base.simulaciones.set(memo, calcularMatrizConCambio(data, semanas, base, cambiadas));
  return base.simulaciones.get(memo);
}

// `cambiadas`: la actividad y, si es una macro que se mueve, sus micros. Con
// ellas va el resto de su macro: el día de una micro ya no cuenta en la macro.
function calcularMatrizConCambio(data, semanas, base, cambiadas) {
  const nueva = new Map(cambiadas.map((x) => [`${x.kind}:${x.actividad.id}`, x.actividad]));
  const familias = new Set(cambiadas.map((x) => (x.kind === 'macro' ? x.actividad.id : x.actividad.macroId)).filter(Boolean));
  const de = (kind) => data[`${kind}s`]
    .filter((x) => nueva.has(`${kind}:${x.id}`) || familias.has(kind === 'macro' ? x.id : x.macroId))
    .map((x) => nueva.get(`${kind}:${x.id}`) ?? x);
  const nuevas = new Map();
  const fuera = new Set();
  const celdasTocadas = new Set();
  for (const { kind, id, filas } of aportesCarga({ ...data, macros: de('macro'), micros: de('micro') }, semanas, { desde: base.desde })) {
    const k = base.indice.get(`${kind}:${id}`);
    fuera.add(k);
    base.aportes[k].filas.forEach(([semana, responsableId]) => celdasTocadas.add(`${semana}|${responsableId}`));
    filas.forEach(([semana, responsableId, proyectoId, peso], j) => {
      const clave = `${semana}|${responsableId}`;
      if (!nuevas.has(clave)) nuevas.set(clave, []);
      nuevas.get(clave).push({ i: k, j, proyectoId, peso });
      celdasTocadas.add(clave);
    });
  }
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
      // Los aportes de la celda van en orden (i, j): se quitan los de lo que
      // cambió y se ponen los nuevos en su lugar.
      const entradas = [...previas.filter((entrada) => !fuera.has(entrada.i)), ...(nuevas.get(clave) ?? [])]
        .sort((a, b) => a.i - b.i || a.j - b.j);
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

// Cambia a la persona donde manda, que es la lista, con el esfuerzo que tenía.
function tareaReasignada(tarea, origenId, destinoId) {
  const { kind, ...item } = tarea;
  const { [origenId]: esfuerzo, ...esfuerzos } = item.esfuerzoPorResponsable ?? {};
  const responsableIds = responsablesDeActividad(tarea).map((id) => (id === origenId ? destinoId : id));
  return {
    ...item, responsableIds, responsableId: responsableIds[0],
    ...(esfuerzo === undefined ? {} : { esfuerzoPorResponsable: { ...esfuerzos, [destinoId]: esfuerzo } }),
  };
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
    if (!responsablesDeActividad(tarea).includes(responsableId) || tarea.estado !== 'pendiente' || !proyectosActivos.has(tarea.proyectoId)) return false;
    const rango = rangoTarea(tarea);
    return rango.inicio <= finSemana && rango.fin >= semana
      && diasLaborables(rango.inicio > semana ? rango.inicio : semana, rango.fin < finSemana ? rango.fin : finSemana, feriadosSet(data)).length > 0;
  });
}

// Lo pactado con el cliente (vino de su cronograma, se marcó como oficial o es
// una entrega suya) y los eventos no se proponen mover.
export function fechaPactada(proyecto, tarea) {
  if (tarea.evento === true || tarea.oficial === true) return true;
  if ((proyecto.entregables ?? []).some((e) => e.clase === 'cliente' && e[`${tarea.kind}Id`] === tarea.id)) return true;
  return tarea.oficial !== false && Boolean(tarea.importSource?.importId);
}

// Todo lo que se mueve si se corre esta actividad: ella y, si es una macro, sus
// micros. null si correrla rompe algo: una fecha pactada, una micro fuera de su
// macro, un avance ya empezado o lo que viene después.
function grupoMovible(data, proyecto, tarea, desplazamientoDias) {
  const micros = tarea.kind === 'macro'
    ? data.micros.filter((m) => m.macroId === tarea.id).map((m) => ({ ...m, kind: 'micro' })) : [];
  if ([tarea, ...micros].some((x) => fechaPactada(proyecto, x)) || micros.some((m) => m.estado !== 'pendiente')) return null;
  const claves = new Set();
  const feriados = feriadosSet(data);
  for (const x of [tarea, ...micros]) {
    const { inicio, fin } = rangoTarea(x);
    const nuevo = { inicio: addDays(inicio, desplazamientoDias), fin: addDays(fin, desplazamientoDias) };
    if (nuevo.fin > proyecto.deadline || feriados.has(nuevo.inicio)) return null;
    if (x === tarea && tarea.kind === 'micro') {
      const macro = data.macros.find((m) => m.id === tarea.macroId);
      if (macro && (nuevo.inicio < macro.inicio || nuevo.fin > macro.fin)) return null;
    }
    claves.add(claveActividadCronograma(x.kind, x.id));
  }
  const finDe = new Map([tarea, ...micros].map((x) => [claveActividadCronograma(x.kind, x.id), addDays(rangoTarea(x).fin, desplazamientoDias)]));
  const choca = [...data.macros.map((m) => ({ ...m, kind: 'macro' })), ...data.micros.map((m) => ({ ...m, kind: 'micro' }))]
    .some((x) => x.estado !== 'hecha' && finDe.has(x.predecesoraClave) && !claves.has(claveActividadCronograma(x.kind, x.id))
      && rangoTarea(x).inicio <= finDe.get(x.predecesoraClave));
  return choca ? null : [tarea, ...micros];
}

// Aliviar una semana cargando otra no alivia: ninguna celda queda más pasada
// de lo que estaba.
function cargaOtraSemana(antes, despues, capacidad) {
  for (const [semana, personas] of despues) {
    if (personas === antes.get(semana)) continue;
    for (const [responsableId, { dias }] of personas) {
      if (dias > capacidad(responsableId, semana) && dias > (antes.get(semana)?.get(responsableId)?.dias ?? 0)) return true;
    }
  }
  return false;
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
      const grupo = grupoMovible(data, proyecto, tarea, desplazamientoDias);
      if (!grupo) continue;
      const matrizSimulada = matrizConCambio(data, semanas, base, tarea,
        grupo.map((x) => ({ kind: x.kind, actividad: tareaMovida(x, desplazamientoDias) })), `mover:${desplazamientoDias}`);
      const resumenSimulado = resumenMatriz(matrizSimulada, base.capacidad);
      const cargaPersonaDespues = matrizSimulada.get(sobrecarga.semana)?.get(sobrecarga.responsableId)?.dias ?? 0;
      if (
        resumenSimulado.excesoTotal >= resumen.excesoTotal
        || cargaPersonaDespues >= sobrecarga.dias
        || cargaOtraSemana(base.matriz, matrizSimulada, base.capacidad)
      ) continue;
      candidatas.push({
        id: `capacidad:${tarea.kind}:${tarea.id}:${desplazamientoDias}`,
        tipoAjuste: 'mover',
        kind: tarea.kind,
        tareaId: tarea.id,
        tareaNombre: tarea.nombre,
        proyectoId: tarea.proyectoId,
        proyectoCodigo: proyecto.codigo,
        responsableId: sobrecarga.responsableId,
        semanaOrigen: sobrecarga.semana,
        semanaDestino: lunesDe(propuesta.inicio),
        original,
        propuesta,
        desplazamientoDias,
        // Sus micros abiertas, que se corren los mismos días.
        tambien: grupo.slice(1).map((x) => ({ id: x.id, nombre: x.nombre, fecha: x.fecha })),
        lineaBaseAfectada: !!proyecto.cronogramaBaseline,
        excesoPersonaAntes: sobrecarga.exceso,
        excesoPersonaDespues: Math.max(0, cargaPersonaDespues - base.capacidad(sobrecarga.responsableId, sobrecarga.semana)),
        excesoPortafolioAntes: resumen.excesoTotal,
        excesoPortafolioDespues: resumenSimulado.excesoTotal,
        beneficio: resumen.excesoTotal - resumenSimulado.excesoTotal,
        matriz: matrizSimulada,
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
    const responsableOrigen = responsablePorId.get(sobrecarga.responsableId);
    if (!proyecto || !responsableOrigen?.rol) continue;
    const equipoIds = new Set(responsableIdsOperativosProyecto(proyecto));
    const alternativas = activos.filter((responsable) =>
      responsable.id !== responsableOrigen.id
      && responsable.rol === responsableOrigen.rol
      && equipoIds.has(responsable.id)
      && !responsablesDeActividad(tarea).includes(responsable.id)
    );
    for (const responsableDestino of alternativas) {
      const matrizSimulada = matrizConCambio(data, semanas, base, tarea,
        [{ kind: tarea.kind, actividad: tareaReasignada(tarea, responsableOrigen.id, responsableDestino.id) }], `reasignar:${responsableOrigen.id}:${responsableDestino.id}`);
      const resumenSimulado = resumenMatriz(matrizSimulada, base.capacidad);
      const cargaPersonaDespues = matrizSimulada.get(sobrecarga.semana)?.get(sobrecarga.responsableId)?.dias ?? 0;
      const cargasDestino = semanas.map((semana) => ({
        semana,
        dias: matrizSimulada.get(semana)?.get(responsableDestino.id)?.dias ?? 0,
      }));
      const cargaDestinoMaxima = Math.max(0, ...cargasDestino.map((item) => item.dias));
      const destinoSobrecargado = cargasDestino.some((item) =>
        item.dias > base.capacidad(responsableDestino.id, item.semana));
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
        excesoPersonaDespues: Math.max(0, cargaPersonaDespues - base.capacidad(sobrecarga.responsableId, sobrecarga.semana)),
        cargaDestinoDespues: cargaDestinoMaxima,
        capacidadDestinoDias: base.capacidad(responsableDestino.id, sobrecarga.semana),
        excesoPortafolioAntes: resumen.excesoTotal,
        excesoPortafolioDespues: resumenSimulado.excesoTotal,
        beneficio: resumen.excesoTotal - resumenSimulado.excesoTotal,
        matriz: matrizSimulada,
      });
    }
  }
  return candidatas;
}

export function analizarPlanCapacidad(data, semanas, { desde = null } = {}) {
  const base = prepararSimulacion(data, semanas, desde);
  const { matriz } = base;
  const resumen = resumenMatriz(matriz, base.capacidad);
  const sobrecargas = [];
  for (const semana of semanas) {
    for (const [responsableId, carga] of matriz.get(semana)?.entries() ?? []) {
      const capacidadDias = base.capacidad(responsableId, semana);
      if (carga.dias <= capacidadDias) continue;
      const recuperaEn = semanas.find((candidata) => candidata > semana
        && (matriz.get(candidata)?.get(responsableId)?.dias ?? 0) <= base.capacidad(responsableId, candidata)) ?? null;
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
