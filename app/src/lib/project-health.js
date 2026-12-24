import { moduloActivo } from './modulos.js';
import {
  addDays, desdeCuandoCuenta, diffDays, entregableCerrado, fechaDeEntrega, fmtCorto, hoyISO, lunesDe, progresoProyecto, rangoMicro,
} from './domain.js';
import { analizarPlanCapacidad } from './capacity-planning.js';
import { planRecuperacion } from './health-actions.js';
import { analizarLineaBaseCronograma } from './schedule-baseline.js';
import { proyectosOperativos } from './project-lifecycle.js';
import { proyectosConCliente } from './frentes.js';
import { esperaActiva } from './esperas.js';
import { entregableVencido } from './revision.js';

const ESTADOS = [
  { min: 85, id: 'estable', label: 'Bien', descripcion: 'Plan bajo control' },
  { min: 70, id: 'vigilado', label: 'En observación', descripcion: 'Requiere seguimiento' },
  { min: 50, id: 'comprometido', label: 'En riesgo', descripcion: 'Necesita corrección' },
  { min: 0, id: 'critico', label: 'Crítico', descripcion: 'Exige intervención' },
];

const CONTROL_TERMINAL = new Set(['aprobado', 'no_aplica']);
const clamp = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));
const redondear = (valor) => Math.round(valor * 10) / 10;
const fechaValida = (valor) => /^\d{4}-\d{2}-\d{2}$/.test(valor ?? '');

function estadoPorPuntaje(puntaje) {
  return ESTADOS.find((estado) => puntaje >= estado.min) ?? ESTADOS.at(-1);
}

function rangoActividad(actividad) {
  if (actividad.kind === 'macro') return { inicio: actividad.inicio, fin: actividad.fin };
  return rangoMicro(actividad);
}

function avanceEsperado(actividad, hoy) {
  const rango = rangoActividad(actividad);
  if (!fechaValida(rango.inicio) || !fechaValida(rango.fin)) return null;
  if (hoy < rango.inicio) return 0;
  if (hoy > rango.fin) return 1;
  const duracion = Math.max(1, diffDays(rango.inicio, rango.fin) + 1);
  return clamp((diffDays(rango.inicio, hoy) + 1) / duracion, 0, 1);
}

function resumenAvance(data, proyectoId, hoy) {
  const actividades = [
    ...(data.macros ?? []).filter((item) => item.proyectoId === proyectoId).map((item) => ({ ...item, kind: 'macro' })),
    ...(data.micros ?? []).filter((item) => item.proyectoId === proyectoId && item.fecha).map((item) => ({ ...item, kind: 'micro' })),
  ];
  const esperados = actividades.map((actividad) => avanceEsperado(actividad, hoy)).filter((valor) => valor !== null);
  const esperado = esperados.length ? Math.round(esperados.reduce((total, valor) => total + valor, 0) / esperados.length * 100) : null;
  const real = progresoProyecto(data, proyectoId);
  return { real, esperado, brecha: esperado === null ? 0 : Math.max(0, esperado - real), actividades: actividades.length };
}

function agregarFactor(factores, factor) {
  if (factor.penalizacion <= 0) return;
  factores.push({ prioridad: factor.penalizacion, ...factor, penalizacion: Math.round(factor.penalizacion) });
}

export function contextoCapacidad(data, hoy) {
  const primera = lunesDe(hoy);
  const semanas = Array.from({ length: 4 }, (_, indice) => addDays(primera, indice * 7));
  return analizarPlanCapacidad({
    ...data,
    proyectos: data.proyectos ?? [], responsables: data.responsables ?? [],
    macros: data.macros ?? [], micros: data.micros ?? [],
  }, semanas, { desde: desdeCuandoCuenta(hoy) });
}

function presionProyecto(planCapacidad, proyectoId) {
  const celdas = planCapacidad.sobrecargas.filter((sobrecarga) =>
    sobrecarga.proyectos.some((proyecto) => proyecto.proyectoId === proyectoId && proyecto.dias > 0));
  if (!celdas.length) return { celdas: 0, personas: 0, maxExceso: 0, primeraSemana: null, pico: null };
  // La semana con más días de más (la primera si empatan): con ella el
  // consejo puede decir a quién y cuándo.
  const pico = [...celdas].sort((a, b) => b.exceso - a.exceso || a.semana.localeCompare(b.semana))[0];
  return {
    pico: { responsableId: pico.responsableId, semana: pico.semana, exceso: pico.exceso },
    celdas: celdas.length,
    personas: new Set(celdas.map((item) => item.responsableId)).size,
    maxExceso: Math.max(...celdas.map((item) => item.exceso)),
    primeraSemana: [...celdas].sort((a, b) => a.semana.localeCompare(b.semana))[0].semana,
  };
}

// Lo último que queda por hacer: el fin más lejano de lo que sigue abierto. Las
// fases solo cuentan cuando son todo el plan.
function finDelPlan(proyecto, actividades) {
  const abiertas = [
    ...actividades.filter((item) => item.estado !== 'hecha').map((item) => item.fin ?? (item.fecha ? rangoMicro(item).fin : null)),
    ...(proyecto.entregables ?? []).filter((item) => !entregableCerrado(item)).map(fechaDeEntrega),
    ...(actividades.length ? [] : (proyecto.etapas ?? []).map((fase) => fase.fin)),
  ].filter(fechaValida).sort();
  return abiertas.at(-1) ?? null;
}

// Una entrega vencida y la actividad que la produce son un solo atraso, y
// también una micro vencida y su macro.
function contarAtrasos(vencidas, entregablesVencidos, microPorId) {
  const cubiertas = new Set();
  for (const entregable of entregablesVencidos) {
    cubiertas.add(entregable.microId).add(entregable.macroId).add(microPorId.get(entregable.microId)?.macroId);
  }
  for (const item of vencidas) if (item.macroId) cubiertas.add(item.macroId);
  return entregablesVencidos.length + vencidas.filter((item) => !cubiertas.has(item.id)).length;
}

export function evaluarSaludProyecto(data, proyectoId, hoy = hoyISO(), opciones = {}) {
  const proyecto = (data.proyectos ?? []).find((item) => item.id === proyectoId);
  if (!proyecto) throw new TypeError('El proyecto a evaluar no existe.');
  const factores = [];
  const actividades = [
    ...(data.macros ?? []).filter((item) => item.proyectoId === proyectoId),
    ...(data.micros ?? []).filter((item) => item.proyectoId === proyectoId),
  ];
  const vencidas = actividades.filter((item) => {
    const fin = item.fin ?? (item.fecha ? rangoMicro(item).fin : null);
    // Lo que espera a otra persona no es un atraso propio, como en Hoy.
    return item.estado !== 'hecha' && !esperaActiva(item) && fin && fin < hoy;
  });
  // En tu revisión no hay atraso del equipo (revision.js, plazoVigente).
  const entregablesVencidos = (proyecto.entregables ?? []).filter((item) => entregableVencido(item, hoy));
  // Lo opcional apagado (Ajustes › Módulos) no pesa en la salud: sin el
  // módulo de riesgos no cuentan controles ni riesgos.
  const conRiesgos = moduloActivo(data.ajustes, 'riesgos');
  const controles = conRiesgos ? (proyecto.controles ?? []) : [];
  const bloqueos = controles.filter((item) => item.estado === 'bloqueado');
  const controlesFueraDeFecha = controles.filter((item) =>
    !CONTROL_TERMINAL.has(item.estado) && item.estado !== 'bloqueado' && item.fechaObjetivo && item.fechaObjetivo < hoy);
  const riesgosAltos = (conRiesgos ? (proyecto.riesgos ?? []) : []).filter((riesgo) => {
    if (riesgo.estado === 'cerrado') return false;
    const exposicion = Number(riesgo.probabilidad ?? (riesgo.nivel === 'alto' ? 3 : riesgo.nivel === 'bajo' ? 1 : 2))
      * Number(riesgo.impacto ?? 2);
    return exposicion >= 15 || riesgo.nivel === 'alto';
  });
  const diasPlazo = fechaValida(proyecto.deadline) ? diffDays(hoy, proyecto.deadline) : null;
  const avance = resumenAvance(data, proyectoId, hoy);
  const lineaBase = analizarLineaBaseCronograma({
    ...data, proyectos: data.proyectos ?? [], macros: data.macros ?? [], micros: data.micros ?? [],
  }, proyectoId);
  // La sobrecarga es de una persona, no del proyecto: se informa aparte y no
  // baja el estado de todos los proyectos en los que participa.
  const planCapacidad = opciones.planCapacidad ?? contextoCapacidad(data, hoy);
  const capacidad = moduloActivo(data.ajustes, 'equipo')
    ? presionProyecto(planCapacidad, proyectoId)
    : { celdas: 0, personas: 0, maxExceso: 0, primeraSemana: null, pico: null };

  agregarFactor(factores, {
    id: 'bloqueos', label: 'Controles bloqueados', valor: bloqueos.length,
    penalizacion: Math.min(28, bloqueos.length * 16),
    detalle: `${bloqueos.length} ${bloqueos.length === 1 ? 'control impide' : 'controles impiden'} continuar con normalidad.`,
    accion: planRecuperacion('bloqueos').accion,
  });

  const vencimientos = contarAtrasos(vencidas, entregablesVencidos,
    new Map(actividades.filter((item) => item.fecha !== undefined).map((item) => [item.id, item])));
  const penalizacionVencimientos = Math.min(22, vencimientos * 6);
  const penalizacionBrecha = avance.brecha > 8 ? Math.min(22, (avance.brecha - 5) * 0.65) : 0;
  if (Math.max(penalizacionVencimientos, penalizacionBrecha) > 0) {
    const textoVencimientos = `${vencimientos} ${vencimientos === 1 ? 'atraso' : 'atrasos'}`;
    agregarFactor(factores, {
      id: 'ejecucion', label: 'Va por detrás del plan',
      valor: avance.esperado === null || avance.brecha <= 0 ? textoVencimientos : `${avance.brecha} ${avance.brecha === 1 ? 'punto' : 'puntos'} bajo lo esperado`,
      penalizacion: Math.max(penalizacionVencimientos, penalizacionBrecha),
      detalle: avance.esperado === null
        ? `${textoVencimientos} permanece${vencimientos === 1 ? '' : 'n'} pendiente${vencimientos === 1 ? '' : 's'} fuera de fecha.`
        : `Avance ${avance.real}% frente a ${avance.esperado}% esperado.${vencimientos ? ` ${textoVencimientos}.` : ''}`,
      accion: planRecuperacion('ejecucion').accion,
    });
  }

  agregarFactor(factores, {
    id: 'plazo', label: 'Fecha final vencida', valor: diasPlazo == null ? 'Sin fecha' : diasPlazo,
    penalizacion: diasPlazo != null && diasPlazo < 0 ? Math.min(30, 20 + Math.abs(diasPlazo) / 2) : 0,
    detalle: `${Math.abs(diasPlazo ?? 0)} ${Math.abs(diasPlazo ?? 0) === 1 ? 'día' : 'días'} fuera del cierre previsto.`,
    accion: planRecuperacion('plazo').accion,
  });

  // Un plan que termina después de la fecha final no va bien aunque hoy no haya
  // nada atrasado. Pasada la fecha final, ya lo dice el factor de arriba.
  const terminaElPlan = finDelPlan(proyecto, actividades);
  const pasaLaFechaFinal = diasPlazo != null && diasPlazo >= 0 && terminaElPlan > proyecto.deadline;
  agregarFactor(factores, {
    id: 'plan-excede', valor: pasaLaFechaFinal ? diffDays(proyecto.deadline, terminaElPlan) : 0,
    label: `El plan termina el ${pasaLaFechaFinal ? fmtCorto(terminaElPlan) : ''}, después de la fecha final`,
    penalizacion: pasaLaFechaFinal ? 16 : 0,
    detalle: pasaLaFechaFinal ? `El plan termina el ${fmtCorto(terminaElPlan)} y la fecha final es el ${fmtCorto(proyecto.deadline)}.` : '',
    accion: planRecuperacion('plan-excede').accion,
  });

  agregarFactor(factores, {
    id: 'riesgos', label: 'Riesgos altos abiertos', valor: riesgosAltos.length,
    penalizacion: Math.min(20, riesgosAltos.length * 10),
    detalle: `${riesgosAltos.length} ${riesgosAltos.length === 1 ? 'riesgo alto permanece abierto' : 'riesgos altos permanecen abiertos'}.`,
    accion: planRecuperacion('riesgos').accion,
  });

  // Cronograma flexible: los ajustes de macros y micros no penalizan; solo
  // postergar la fecha final.
  const postergacionFinal = Math.max(0, lineaBase.variacionFechaFinal ?? 0);
  agregarFactor(factores, lineaBase.flexible ? {
    id: 'linea-base', label: 'Fecha final postergada', valor: postergacionFinal,
    penalizacion: lineaBase.existe ? Math.min(18, postergacionFinal * 0.8) : 0,
    detalle: `La fecha final se movió ${postergacionFinal} ${postergacionFinal === 1 ? 'día' : 'días'} frente al plan aprobado.`,
    accion: planRecuperacion('linea-base').accion,
  } : {
    id: 'linea-base', label: 'Fechas atrasadas frente al plan aprobado', valor: lineaBase.maxAtraso,
    penalizacion: lineaBase.existe ? Math.min(18, lineaBase.atrasadas * 3 + lineaBase.maxAtraso * 0.8 + lineaBase.eliminadas * 2 + postergacionFinal * 0.8) : 0,
    detalle: `${[
      lineaBase.atrasadas > 0 && `${lineaBase.atrasadas} ${lineaBase.atrasadas === 1 ? 'actividad atrasada' : 'actividades atrasadas'}. Atraso mayor: ${lineaBase.maxAtraso} ${lineaBase.maxAtraso === 1 ? 'día' : 'días'}`,
      lineaBase.eliminadas > 0 && `${lineaBase.eliminadas} ${lineaBase.eliminadas === 1 ? 'actividad retirada' : 'actividades retiradas'} del plan aprobado`,
      postergacionFinal > 0 && `La fecha final se movió ${postergacionFinal} ${postergacionFinal === 1 ? 'día' : 'días'}`,
    ].filter(Boolean).join('. ')}.`,
    accion: planRecuperacion('linea-base').accion,
  });

  agregarFactor(factores, {
    id: 'control', label: 'Control fuera de fecha', valor: controlesFueraDeFecha.length,
    penalizacion: Math.min(10, controlesFueraDeFecha.length * 4),
    detalle: `${controlesFueraDeFecha.length} ${controlesFueraDeFecha.length === 1 ? 'control necesita' : 'controles necesitan'} actualización.`,
    accion: planRecuperacion('control').accion,
  });

  const tieneEquipo = (proyecto.responsableIds ?? []).length > 0 || (proyecto.asignaciones ?? []).length > 0;
  agregarFactor(factores, {
    id: 'gobernanza', label: 'Sin equipo asignado', valor: 0, penalizacion: tieneEquipo ? 0 : 10,
    detalle: 'El proyecto no tiene un equipo responsable registrado.',
    accion: planRecuperacion('gobernanza').accion,
  });

  factores.sort((a, b) => b.prioridad - a.prioridad || a.label.localeCompare(b.label));
  const deduccion = Math.min(100, factores.reduce((total, factor) => total + factor.penalizacion, 0));
  const puntaje = Math.max(0, Math.round(100 - deduccion));
  const nivel = estadoPorPuntaje(puntaje);
  const cobertura = lineaBase.existe && avance.actividades >= 2 ? 'alta' : avance.actividades ? 'media' : 'basica';
  const principal = factores[0] ?? null;
  return {
    proyectoId, puntaje,
    nivelSalud: nivel.id,
    nivelSaludLabel: nivel.label,
    nivelSaludDescripcion: nivel.descripcion,
    // Alias de compatibilidad para lectores anteriores a nivelSalud.
    estado: nivel.id,
    estadoLabel: nivel.label,
    estadoDescripcion: nivel.descripcion,
    factores, principal,
    accionSiguiente: principal?.accion ?? 'Mantener el plan y revisar semanalmente avance, riesgos y capacidad.',
    // Sin fases, macros, micros ni entregables no hay con qué decir que va bien.
    sinPlan: !actividades.length && !(proyecto.entregables ?? []).length && !(proyecto.etapas ?? []).length,
    avance, lineaBase, capacidad, cobertura,
    resumen: principal ? principal.detalle : 'Nada relevante que corregir por ahora.',
  };
}

export function evaluarSaludCartera(data, hoy = hoyISO()) {
  // Los frentes internos no tienen cliente ni fecha final: no entran en la
  // salud de la cartera, pero sí en la capacidad (contextoCapacidad usa todo).
  const proyectos = proyectosConCliente(proyectosOperativos(data.proyectos ?? []));
  const planCapacidad = contextoCapacidad(data, hoy);
  const proyectosEvaluados = proyectos.map((proyecto) => evaluarSaludProyecto(data, proyecto.id, hoy, { planCapacidad }))
    .sort((a, b) => a.puntaje - b.puntaje || a.proyectoId.localeCompare(b.proyectoId));
  const promedio = proyectosEvaluados.length
    ? Math.round(proyectosEvaluados.reduce((total, proyecto) => total + proyecto.puntaje, 0) / proyectosEvaluados.length)
    : 100;
  const nivel = estadoPorPuntaje(promedio);
  return {
    puntaje: promedio,
    nivelSalud: nivel.id,
    nivelSaludLabel: nivel.label,
    nivelSaludDescripcion: nivel.descripcion,
    // Alias de compatibilidad para UI e históricos todavía no migrados.
    estado: nivel.id,
    estadoLabel: nivel.label,
    estadoDescripcion: nivel.descripcion,
    proyectos: proyectosEvaluados,
    conteo: Object.fromEntries(ESTADOS.map((item) => [
      item.id,
      proyectosEvaluados.filter((proyecto) => proyecto.nivelSalud === item.id).length,
    ])),
    factoresActivos: proyectosEvaluados.reduce((total, proyecto) => total + proyecto.factores.length, 0),
    calculadoEn: hoy,
    planCapacidad: {
      excesoTotal: redondear(planCapacidad.excesoTotal),
      celdasSobrecargadas: planCapacidad.celdasSobrecargadas,
    },
  };
}
