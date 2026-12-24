import { filtrarAlertasPorModulos } from './modulos.js';
import { addDays, contar, desdeCuandoCuenta, diffDays, fechasDeEvento, fmtCorto, hoyISO, lunesDe, rangoMicro, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { analizarPlanCapacidad } from './capacity-planning.js';
import { analizarLineaBaseCronograma } from './schedule-baseline.js';
import { evaluarGobernanzaCartera } from './responsibility-governance.js';
import { proyectoEnPausa, proyectoFinalizado } from './project-lifecycle.js';
import { compromisosVencidos } from './compromisos.js';
import { esperaActiva, esperaVencida, loQueEsperoDeOtros } from './esperas.js';
import { vencioAhora } from './momento-dia.js';
import { riesgosDeCascadaCartera } from './cascada.js';
import { cronogramaDicho } from './reuniones.js';
import { plazoVigente } from './revision.js';
import { textoPlano } from './bitacora-format.js';

// Primera letra en mayúscula: los detalles son frases.
const mayuscula = (texto) => (texto ? texto[0].toUpperCase() + texto.slice(1) : texto);

const cifra = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const enDias = (n) => `${cifra(n)} ${n === 1 ? 'día' : 'días'}`;
const loQueFalta = (n, para = '') => (n === 0 ? 'Vence hoy.' : `${n === 1 ? 'Falta' : 'Faltan'} ${enDias(n)}${para}.`);

export const PRIORIDAD_ATENCION = ['critica', 'alta', 'media'];
export const PRIORIDAD_ATENCION_LABEL = {
  critica: 'Crítica', alta: 'Alta', media: 'Media',
};

const TERMINALES_OPORTUNIDAD = new Set(['ganada', 'no_continuar', 'no_ganada']);
const TERMINALES_CONTROL = new Set(['aprobado', 'no_aplica']);
const ABIERTOS_SEGUIMIENTO = new Set(['requiere_accion', 'en_seguimiento']);
const ORDEN_PRIORIDAD = { critica: 0, alta: 1, media: 2 };
const CONTROL_LABEL = {
  transferencia: 'Transferencia y asignación',
  planificacion: 'Planificación inicial',
  instrumentos: 'Instrumentos y muestra',
  campo: 'Piloto y trabajo de campo',
  productos: 'Productos y observaciones',
  cierre: 'Conformidad y cierre',
};

function estadoSeguimiento(entrada) {
  return entrada.seguimientoEstado ?? (entrada.tipo === 'dificultad' ? 'requiere_accion' : 'registrado');
}

function prioridadFecha(fecha, hoy, { vencida = 'critica', alta = 7, media = 21 } = {}) {
  if (!fecha) return null;
  const dias = diffDays(hoy, fecha);
  if (dias < 0) return { prioridad: vencida, dias };
  if (dias <= alta) return { prioridad: 'alta', dias };
  if (dias <= media) return { prioridad: 'media', dias };
  return null;
}

function responsabilidadDeProyecto(proyecto) {
  const asignaciones = Array.isArray(proyecto?.asignaciones) ? proyecto.asignaciones : [];
  const coordinadores = [...new Set(asignaciones
    .filter((item) => item?.responsabilidad === 'coordina')
    .map((item) => item.responsableId).filter(Boolean))];
  const responsableIds = coordinadores.length ? coordinadores : [...new Set(
    (asignaciones.length ? asignaciones.map((item) => item.responsableId) : proyecto?.responsableIds ?? [])
      .filter(Boolean)
  )];
  return { responsableIds, responsableId: responsableIds.length === 1 ? responsableIds[0] : null };
}

function referenciaYDestinoAtencion(item) {
  const proyecto = item.proyectoId ? encodeURIComponent(item.proyectoId) : null;
  const seccionProyecto = (seccion, search = '') => ({
    path: `/proyectos/${proyecto}/${seccion}${search}`,
  });
  if (item.tipo === 'control') {
    const controlId = item.id.split(':').at(-1);
    return { sourceRef: { kind: 'control', id: controlId }, target: seccionProyecto('control-riesgos', `?control=${encodeURIComponent(controlId)}`) };
  }
  if (item.tipo === 'riesgo') {
    const riesgoId = item.id.split(':').at(-1);
    return { sourceRef: { kind: 'riesgo', id: riesgoId }, target: seccionProyecto('control-riesgos', `?riesgo=${encodeURIComponent(riesgoId)}`) };
  }
  if (item.tipo === 'entregable') {
    const entregableId = item.id.split(':').at(-1);
    return { sourceRef: { kind: 'entregable', id: entregableId }, target: seccionProyecto('insumos-entregables', `?entregable=${encodeURIComponent(entregableId)}`) };
  }
  if (item.tipo === 'dependencia') return { sourceRef: { kind: 'dependencia', id: item.id }, target: seccionProyecto('cronograma') };
  if (['actividad', 'espera', 'cascada'].includes(item.tipo)) {
    const a = item.actividadMasAtrasada;
    return a
      ? { sourceRef: { kind: a.kind, id: a.id }, target: seccionProyecto('plan-trabajo', `?actividad=${encodeURIComponent(`${a.kind}:${a.id}`)}`) }
      : { sourceRef: { kind: 'plan-trabajo', id: item.proyectoId }, target: seccionProyecto('plan-trabajo') };
  }
  if (item.tipo === 'proyecto' || item.tipo === 'linea-base') return { sourceRef: { kind: item.tipo, id: item.proyectoId }, target: seccionProyecto('cronograma') };
  if (item.tipo === 'gobernanza') return { sourceRef: { kind: 'gobernanza', id: item.proyectoId ?? item.responsableId }, target: item.proyectoId ? seccionProyecto('roles') : { path: '/equipo/cobertura' } };
  if (item.tipo === 'bitacora') {
    const entradaId = item.id.split(':').at(-1);
    return { sourceRef: { kind: 'bitacora', id: entradaId }, target: { path: `/gestion-area/bitacora?modo=pendientes&entrada=${encodeURIComponent(entradaId)}` } };
  }
  if (item.tipo === 'compromiso') {
    return { sourceRef: { kind: 'compromiso', id: item.compromisoId }, target: { path: `/calendario/calendario?evento=${encodeURIComponent(item.compromisoId)}` } };
  }
  if (item.tipo === 'oportunidad') {
    const oportunidadId = item.id.split(':').at(-1);
    return { sourceRef: { kind: 'oportunidad', id: oportunidadId }, target: { path: `/panorama/indicadores?panel=oportunidades&oportunidad=${encodeURIComponent(oportunidadId)}` } };
  }
  if (['carga', 'capacidad-futura'].includes(item.tipo)) return { sourceRef: { kind: 'capacidad', id: item.responsableId }, target: { path: '/equipo/proyeccion-carga?modo=aliviar' } };
  if (item.tipo === 'agenda') return { sourceRef: { kind: 'evento', id: item.eventoId }, target: { path: `/calendario/calendario?evento=${encodeURIComponent(item.eventoId)}` } };
  return { sourceRef: { kind: item.tipo, id: item.id }, target: null };
}

// Qué elemento señalar al llegar desde una alerta (R2): el tipo y el id que
// llevan los data-destacable del destino. Null si la alerta no es de uno.
const TIPO_DESTACABLE = { macro: 'macro', micro: 'micro', entregable: 'entregable', control: 'control', riesgo: 'riesgo', bitacora: 'entrada', evento: 'evento', oportunidad: 'oportunidad' };
export function destacarDeAtencion(item) {
  const tipo = TIPO_DESTACABLE[item?.sourceRef?.kind];
  if (!tipo || !item.sourceRef.id) return null;
  const nombre = item.actividadMasAtrasada?.nombre
    ?? String(item.titulo ?? '').replace(/^[^:]*:\s*/, '').trim();
  return { tipo, id: item.sourceRef.id, nombre: nombre || null };
}

// `planCapacidad` (opcional): el plan ya calculado para las 4 semanas desde el
// lunes de `hoy`, para no rearmarlo cuando el llamador también lo necesita.
// `ahora` (opcional): el instante para los plazos con momento del día («hasta
// el mediodía»); por defecto, el reloj si `hoy` es hoy.
export function calcularAtenciones(data, hoy = hoyISO(), { planCapacidad: planDado = null, ahora: ahoraDado } = {}) {
  const items = [];
  const ahora = ahoraDado !== undefined ? ahoraDado : (hoy === hoyISO() ? new Date() : null);
  const vencida = (fin, momento) => vencioAhora({ fecha: fin, momento, hoy, ahora, data });
  const proyectos = Array.isArray(data.proyectos) ? data.proyectos : [];
  const responsables = Array.isArray(data.responsables) ? data.responsables : [];
  const proyectoPorId = new Map(proyectos.map((p) => [p.id, p]));
  const agregar = (item) => {
    // Un proyecto en pausa no pide atención mientras espera. Lo que se
    // anotó para darle seguimiento, lo que se espera de otros y sus reuniones sí.
    if (!['agenda', 'bitacora', 'compromiso', 'dependencia', 'espera'].includes(item.tipo) && proyectoEnPausa(proyectoPorId.get(item.proyectoId))) return;
    const responsableIds = [...new Set([
      ...(item.responsableIds ?? []),
      item.responsableId,
    ].filter(Boolean))];
    const responsableId = item.responsableId ?? (responsableIds.length === 1 ? responsableIds[0] : null);
    items.push({ fecha: null, proyectoId: null, ...item, responsableIds, responsableId });
  };

  for (const proyecto of proyectos.filter((item) => !proyectoFinalizado(item))) {
    const responsabilidad = responsabilidadDeProyecto(proyecto);
    const { responsableId, responsableIds } = responsabilidad;
    const plazo = prioridadFecha(proyecto.deadline, hoy);
    if (plazo) agregar({
      id: `proyecto:${proyecto.id}`, tipo: 'proyecto', origen: 'Cronograma',
      proyectoId: proyecto.id, responsableId, responsableIds, fecha: proyecto.deadline, ...plazo,
      titulo: plazo.dias < 0 ? `Proyecto vencido: ${proyecto.nombre}` : `Fecha final próxima: ${proyecto.nombre}`,
      detalle: plazo.dias < 0 ? `${enDias(Math.abs(plazo.dias))} fuera del plazo contractual.` : loQueFalta(plazo.dias, ' para la fecha final'),
    });

    const lineaBase = analizarLineaBaseCronograma(data, proyecto.id);
    // La fecha final es compromiso en los dos tipos de cronograma.
    if (lineaBase.existe && lineaBase.variacionFechaFinal !== 0) {
      const dias = Math.abs(lineaBase.variacionFechaFinal);
      agregar({
        id: `fecha-final-movida:${proyecto.id}`, tipo: 'linea-base', origen: 'Plan aprobado',
        proyectoId: proyecto.id, responsableId, responsableIds,
        prioridad: lineaBase.variacionFechaFinal >= 7 ? 'alta' : 'media',
        titulo: lineaBase.variacionFechaFinal > 0 ? 'La fecha final se postergó' : 'La fecha final se adelantó',
        detalle: `${dias} ${dias === 1 ? 'día' : 'días'} frente al plan aprobado.`,
      });
    }
    // Cronograma flexible: mover macros y micros es un ajuste, no una alerta.
    if (lineaBase.existe && !lineaBase.flexible && lineaBase.desviadas > 0) {
      const partes = [
        lineaBase.atrasadas && `${lineaBase.atrasadas} ${lineaBase.atrasadas === 1 ? 'frente atrasado' : 'frentes atrasados'}`,
        lineaBase.adelantadas && contar(lineaBase.adelantadas, 'adelantado', 'adelantados'),
        lineaBase.nuevas && contar(lineaBase.nuevas, 'nuevo', 'nuevos'),
        lineaBase.eliminadas && contar(lineaBase.eliminadas, 'retirado', 'retirados'),
      ].filter(Boolean);
      if (!partes.length) partes.push(`${lineaBase.desviadas} ${lineaBase.desviadas === 1 ? 'frente reprogramado' : 'frentes reprogramados'}`);
      agregar({
        id: `linea-base:${proyecto.id}`, tipo: 'linea-base', origen: 'Plan aprobado',
        proyectoId: proyecto.id, responsableId, responsableIds, prioridad: lineaBase.maxAtraso >= 7 || lineaBase.atrasadas >= 3 ? 'alta' : 'media',
        titulo: `${lineaBase.desviadas} ${lineaBase.desviadas === 1 ? 'desviación' : 'desviaciones'} frente al plan aprobado`,
        detalle: `${mayuscula(partes.join(', '))}${lineaBase.maxAtraso ? `. Atraso máximo: ${lineaBase.maxAtraso} ${lineaBase.maxAtraso === 1 ? 'día' : 'días'}` : ''}.`,
      });
    }

    for (const entregable of proyecto.entregables ?? []) {
      // Corre el plazo de quien lo tiene: en tu revisión no hay atraso del
      // equipo; al corregirlo, cuenta el plazo de la devolución.
      const plazo = plazoVigente(entregable);
      const ventana = plazo && prioridadFecha(plazo.fecha, hoy);
      if (!ventana) continue;
      const suyos = responsablesDeEntregable(entregable);
      const que = plazo.tipo === 'correccion' ? 'Corrección' : 'Entregable';
      agregar({
        id: `entregable:${proyecto.id}:${entregable.id}`, tipo: 'entregable', origen: 'Entregables',
        proyectoId: proyecto.id,
        ...(suyos.length ? { responsableIds: suyos } : responsabilidad),
        fecha: plazo.fecha, ...ventana,
        titulo: `${que} ${ventana.dias < 0 ? 'vencid' : 'próxim'}${que === 'Corrección' ? 'a' : 'o'}: ${entregable.nombre || 'sin nombre'}`,
        detalle: ventana.dias < 0
          ? `${enDias(Math.abs(ventana.dias))} de atraso.`
          : loQueFalta(ventana.dias),
      });
    }

    for (const control of proyecto.controles ?? []) {
      if (TERMINALES_CONTROL.has(control.estado)) continue;
      if (control.estado === 'bloqueado') {
        agregar({
          id: `control:${proyecto.id}:${control.id}`, tipo: 'control', origen: 'Control',
          proyectoId: proyecto.id, responsableId: control.responsableId ?? responsableId,
          responsableIds: control.responsableId ? [control.responsableId] : responsableIds,
          fecha: control.fechaObjetivo || null, prioridad: 'critica', dias: control.fechaObjetivo ? diffDays(hoy, control.fechaObjetivo) : null,
          titulo: `Control bloqueado: ${CONTROL_LABEL[control.id] ?? control.id}`,
          detalle: `${proyecto.nombre} necesita una decisión o un sustento para continuar.`,
        });
      } else if (control.fechaObjetivo && control.fechaObjetivo < hoy) {
        agregar({
          id: `control:${proyecto.id}:${control.id}`, tipo: 'control', origen: 'Control',
          proyectoId: proyecto.id, responsableId: control.responsableId ?? responsableId,
          responsableIds: control.responsableId ? [control.responsableId] : responsableIds,
          fecha: control.fechaObjetivo, prioridad: 'alta', dias: diffDays(hoy, control.fechaObjetivo),
          titulo: `Control fuera de fecha: ${CONTROL_LABEL[control.id] ?? control.id}`,
          detalle: `${proyecto.nombre} aún figura como ${control.estado?.replace('_', ' ') ?? 'pendiente'}.`,
        });
      }
    }

    for (const riesgo of proyecto.riesgos ?? []) {
      if (riesgo.estado === 'cerrado') continue;
      const probabilidad = Number(riesgo.probabilidad ?? (riesgo.nivel === 'alto' ? 3 : riesgo.nivel === 'bajo' ? 1 : 2));
      const impacto = Number(riesgo.impacto ?? 2);
      const exposicion = probabilidad * impacto;
      const revisionVencida = riesgo.fechaRevision && riesgo.fechaRevision < hoy;
      if (exposicion < 5 && !revisionVencida) continue;
      agregar({
        id: `riesgo:${proyecto.id}:${riesgo.id}`, tipo: 'riesgo', origen: 'Riesgos',
        proyectoId: proyecto.id, responsableId: riesgo.responsableId ?? responsableId,
        responsableIds: riesgo.responsableId ? [riesgo.responsableId] : responsableIds,
        fecha: riesgo.fechaRevision || null,
        prioridad: exposicion >= 15 || revisionVencida ? 'alta' : 'media',
        dias: riesgo.fechaRevision ? diffDays(hoy, riesgo.fechaRevision) : null,
        titulo: `${revisionVencida ? 'Revisión vencida' : 'Riesgo abierto'}: ${riesgo.titulo}`,
        detalle: `Nivel de riesgo: ${exposicion} de 25, ${riesgo.mitigacion ? 'con' : 'sin'} mitigación registrada.`,
      });
    }

    // Lo que espera a alguien de fuera no es atraso propio: avisa aparte,
    // cuando pasa el día en que debía llegar la respuesta. Una micro vence
    // al terminar su último día, no al empezar; con momento del día, a esa
    // hora («hasta el mediodía»).
    const actividadesVencidas = [
      ...(data.macros ?? []).filter((a) => a.proyectoId === proyecto.id && a.estado !== 'hecha' && !esperaActiva(a) && a.fin && vencida(a.fin, a.momento)).map((a) => ({ ...a, kind: 'macro' })),
      ...(data.micros ?? []).filter((a) => a.proyectoId === proyecto.id && a.estado !== 'hecha' && !esperaActiva(a) && a.fecha)
        .map((a) => ({ ...a, fin: a.fin ?? rangoMicro(a).fin, kind: 'micro' }))
        .filter((a) => vencida(a.fin, a.momento)),
    ];
    if (actividadesVencidas.length) {
      const fechaMasAntigua = actividadesVencidas.reduce((min, a) => {
        const fecha = a.fin ?? a.fecha;
        return !min || fecha < min ? fecha : min;
      }, null);
      const actividadResponsableIds = [...new Set(actividadesVencidas.flatMap(responsablesDeActividad))];
      agregar({
        id: `actividades:${proyecto.id}`, tipo: 'actividad', origen: 'Plan',
        proyectoId: proyecto.id,
        responsableIds: actividadResponsableIds.length ? actividadResponsableIds : responsableIds,
        responsableId: actividadResponsableIds.length === 1
          ? actividadResponsableIds[0] : actividadResponsableIds.length ? null : responsableId,
        fecha: fechaMasAntigua,
        prioridad: actividadesVencidas.length >= 3 ? 'critica' : 'alta', dias: diffDays(hoy, fechaMasAntigua),
        titulo: `${actividadesVencidas.length} ${actividadesVencidas.length === 1 ? 'actividad atrasada' : 'actividades atrasadas'}`,
        detalle: `${proyecto.nombre} tiene actividades pendientes con la fecha vencida.`,
        // Cuáles son, de la más atrasada a la menos: quien lee la alerta no
        // tiene que ir a buscarlas.
        ejemplos: [...actividadesVencidas]
          .sort((a, b) => ((a.fin ?? a.fecha) < (b.fin ?? b.fecha) ? -1 : 1))
          .map((a) => a.nombre),
        // La más atrasada: a ella lleva «Ir a …».
        actividadMasAtrasada: (() => {
          const a = [...actividadesVencidas].sort((x, y) => ((x.fin ?? x.fecha) < (y.fin ?? y.fecha) ? -1 : 1))[0];
          return { kind: a.kind, id: a.id, nombre: a.nombre };
        })(),
      });
    }
  }

  for (const entrada of data.bitacora ?? []) {
    if (!ABIERTOS_SEGUIMIENTO.has(estadoSeguimiento(entrada))) continue;
    const proyecto = proyectoPorId.get(entrada.proyectoId);
    if (proyecto && proyectoFinalizado(proyecto)) continue;
    const ventana = entrada.seguimientoFecha
      ? prioridadFecha(entrada.seguimientoFecha, hoy)
      : { prioridad: 'media', dias: null };
    if (!ventana) continue;
    agregar({
      id: `bitacora:${entrada.id}`, tipo: 'bitacora', origen: 'Bitácora',
      proyectoId: entrada.proyectoId, responsableId: entrada.seguimientoResponsableId ?? entrada.autorId,
      fecha: entrada.seguimientoFecha || null, ...ventana,
      titulo: entrada.seguimientoFecha && entrada.seguimientoFecha < hoy ? 'Seguimiento vencido' : 'Seguimiento abierto en bitácora',
      // Lo escrito, sin sus marcas: decía "**Decisión:** @[Ana](persona:…)".
      detalle: textoPlano(entrada.texto, { unaLinea: true }),
    });
  }

  // Algo externo dicho en una reunión («el comunicado del 19 condiciona la
  // capacitación») que llega después de que la actividad empiece.
  for (const proyecto of proyectos.filter((item) => !proyectoFinalizado(item))) {
    for (const dependencia of cronogramaDicho(data, proyecto.id).dependencias) {
      if (!dependencia.llegaTarde) continue;
      const macroOMicro = (dependencia.clase === 'macro' ? data.macros : data.micros)
        ?.find((item) => item.id === dependencia.actividadId);
      const faltan = diffDays(hoy, dependencia.inicioPlan);
      agregar({
        id: `dependencia:${dependencia.entradaId}:${dependencia.actividadId}`, tipo: 'dependencia', origen: 'Reunión',
        proyectoId: proyecto.id, responsableIds: macroOMicro?.responsableIds ?? [],
        fecha: dependencia.inicioPlan, dias: faltan, prioridad: faltan <= 7 ? 'critica' : 'alta',
        titulo: `Dependencia tardía: ${dependencia.nombre}`,
        detalle: `${dependencia.texto || 'Dependencia externa'} llega el ${fmtCorto(dependencia.fechaExterna)}, ${dependencia.dias} ${dependencia.dias === 1 ? 'día' : 'días'} después del inicio planificado.`,
      });
    }
  }

  // Una cadena atrasada que alcanza una fecha fija (C2): lo que se pasa o se
  // queda sin margen, y por qué.
  for (const riesgo of riesgosDeCascadaCartera(data, hoy)) {
    const { causa } = riesgo;
    const porQue = causa.motivo === 'espera'
      ? causa.espera?.abierta ? `"${causa.nombre}" sigue hasta ${causa.espera.que}` : `"${causa.nombre}" espera${causa.espera?.de ? ` a ${causa.espera.de}` : ' una respuesta'}${causa.espera?.hasta ? ` hasta el ${fmtCorto(causa.espera.hasta)}` : ''}`
      : `"${causa.nombre}" está atrasada`;
    const efecto = riesgo.margen < 0
      ? `se pasa ${-riesgo.margen} ${riesgo.margen === -1 ? 'día hábil' : 'días hábiles'}`
      : 'queda sin margen';
    const primero = riesgo.porMover[0] ?? riesgo;
    agregar({
      id: `cascada:${riesgo.proyectoId}:${riesgo.clave}`, tipo: 'cascada', origen: 'Cronograma',
      proyectoId: riesgo.proyectoId,
      fecha: riesgo.inicio, dias: diffDays(hoy, riesgo.inicio), prioridad: riesgo.margen < 0 ? 'critica' : 'alta',
      titulo: `${riesgo.margen < 0 ? 'Se pasa' : 'Sin margen'}: ${riesgo.nombre}`,
      detalle: `${porQue}. Por eso, "${riesgo.nombre}" del ${fmtCorto(riesgo.inicio)} ${efecto}.`,
      actividadMasAtrasada: { kind: primero.kind, id: primero.id, nombre: primero.nombre },
    });
  }

  // Una respuesta que no llegó a tiempo: insistir o mover la fecha.
  for (const espera of loQueEsperoDeOtros(data, hoy)) {
    if (espera.kind === 'compromiso' || !espera.vencida) continue;
    const actividad = (espera.kind === 'macro' ? data.macros : data.micros)?.find((item) => item.id === espera.actividadId);
    if (!actividad || !esperaVencida(actividad.espera, hoy)) continue;
    const ventana = prioridadFecha(espera.hasta, hoy);
    agregar({
      id: `espera:${espera.kind}:${espera.actividadId}`, tipo: 'espera', origen: 'Plan',
      proyectoId: espera.proyectoId, responsableIds: espera.responsableIds,
      fecha: espera.hasta, ...ventana,
      titulo: `Sin respuesta${espera.de ? ` de ${espera.de}` : ''}: ${actividad.nombre}`,
      detalle: `${espera.que ? `${espera.que}. ` : ''}Debía llegar el ${fmtCorto(espera.hasta)}.`,
      actividadMasAtrasada: { kind: espera.kind, id: actividad.id, nombre: actividad.nombre },
    });
  }

  // Lo que se comprometió en una nota o reunión y ya pasó su día. Va uno por
  // uno: cada compromiso tiene su dueño y su propia conversación pendiente.
  for (const compromiso of compromisosVencidos(data, hoy)) {
    const proyecto = proyectoPorId.get(compromiso.proyectoId);
    if (!proyecto || proyectoFinalizado(proyecto)) continue;
    const ventana = prioridadFecha(compromiso.fecha, hoy);
    if (!ventana) continue;
    agregar({
      id: `compromiso:${compromiso.id}`, tipo: 'compromiso', origen: compromiso.reunionId ? 'Reunión' : 'Bitácora',
      compromisoId: compromiso.id, proyectoId: compromiso.proyectoId,
      responsableIds: compromiso.responsableIds, fecha: compromiso.fecha, ...ventana,
      titulo: `${compromiso.estado === 'en_espera' ? 'Sin respuesta' : 'Compromiso vencido'}: ${compromiso.titulo ?? compromiso.etiqueta}`,
      detalle: `${Math.abs(ventana.dias)} ${Math.abs(ventana.dias) === 1 ? 'día' : 'días'} fuera de plazo${compromiso.responsableColectivo === 'equipo' ? ', a cargo del equipo' : ''}.`,
    });
  }

  for (const oportunidad of data.oportunidades ?? []) {
    if (TERMINALES_OPORTUNIDAD.has(oportunidad.estado)) continue;
    const ventana = prioridadFecha(oportunidad.fechaLimitePropuesta, hoy, { vencida: 'alta', alta: 7, media: 21 });
    if (!ventana) continue;
    agregar({
      id: `oportunidad:${oportunidad.id}`, tipo: 'oportunidad', origen: 'Oportunidades',
      responsableId: oportunidad.responsableId, fecha: oportunidad.fechaLimitePropuesta, ...ventana,
      titulo: ventana.dias < 0 ? `Propuesta fuera de fecha: ${oportunidad.nombre}` : `Propuesta próxima: ${oportunidad.nombre}`,
      detalle: `${oportunidad.cliente || 'Cliente por definir'}: ${ventana.dias < 0 ? `vencida hace ${enDias(Math.abs(ventana.dias))}.` : loQueFalta(ventana.dias).toLowerCase()}`,
    });
  }

  // La agenda editable entra en la cola solo dentro de una ventana accionable.
  // Las series se proyectan desde un único registro persistido para no crear
  // duplicados ni perder la trazabilidad al editar la reunión completa.
  for (const evento of data.eventos ?? []) {
    if (['cancelado', 'completado'].includes(evento.estado) || evento.origenSalud?.bitacoraId) continue;
    for (const fecha of fechasDeEvento(evento)) {
      const dias = diffDays(hoy, fecha);
      if (dias < 0 || dias > 7) continue;
      const proyecto = proyectoPorId.get(evento.proyectoId);
      const horario = evento.horaInicio
        ? `${evento.horaInicio}${evento.horaFin ? `–${evento.horaFin}` : ''}`
        : 'Todo el día';
      agregar({
        // El enlace «Abrir» y su señal al llegar necesitan saber qué evento es.
        id: `agenda:${evento.id}:${fecha}`, tipo: 'agenda', origen: 'Agenda', eventoId: evento.id,
        proyectoId: evento.proyectoId ?? null,
        responsableIds: evento.responsableIds ?? [],
        responsableId: (evento.responsableIds ?? []).length === 1 ? evento.responsableIds[0] : null,
        fecha, dias, prioridad: dias <= 1 ? 'alta' : 'media',
        // «Compromiso» es lo acordado en una nota; esto es un evento del calendario.
        titulo: dias === 0 ? `Evento hoy: ${evento.titulo}` : `Próximo evento: ${evento.titulo}`,
        detalle: `${horario}${proyecto?.nombre ? `, ${proyecto.nombre}` : ''}.${evento.descripcion ? ` ${evento.descripcion}` : ''}`,
      });
    }
  }

  const semana = lunesDe(hoy);
  const semanasCapacidad = Array.from({ length: 4 }, (_, indice) => addDays(semana, indice * 7));
  const planCapacidad = planDado ?? analizarPlanCapacidad({ ...data, proyectos }, semanasCapacidad, { desde: desdeCuandoCuenta(hoy) });
  for (const carga of planCapacidad.sobrecargas.filter((item) => item.semana === semana)) {
    const responsableId = carga.responsableId;
    const responsable = responsables.find((r) => r.id === responsableId);
    agregar({
      id: `carga:${semana}:${responsableId}`, tipo: 'carga', origen: 'Capacidad',
      responsableId, fecha: semana, prioridad: carga.dias >= 8 ? 'alta' : 'media', dias: 0,
      titulo: `Sobrecarga semanal: ${responsable?.nombre ?? 'Responsable'}`,
      detalle: `${enDias(carga.dias)} de carga para una capacidad de ${enDias(carga.capacidadDias)}.`,
    });
  }

  // Un pico futuro se resume una sola vez por persona: la cola muestra la
  // semana de máxima presión, no una cascada de alertas redundantes.
  const picoFuturoPorResponsable = new Map();
  for (const sobrecarga of planCapacidad.sobrecargas.filter((item) => item.semana > semana)) {
    const actual = picoFuturoPorResponsable.get(sobrecarga.responsableId);
    if (!actual || sobrecarga.exceso > actual.exceso || (sobrecarga.exceso === actual.exceso && sobrecarga.semana < actual.semana)) {
      picoFuturoPorResponsable.set(sobrecarga.responsableId, sobrecarga);
    }
  }
  for (const pico of [...picoFuturoPorResponsable.values()].sort((a, b) => b.exceso - a.exceso).slice(0, 3)) {
    const responsable = responsables.find((item) => item.id === pico.responsableId);
    const ajuste = planCapacidad.sugerencias.find((item) => item.responsableId === pico.responsableId);
    agregar({
      id: `capacidad-futura:${pico.semana}:${pico.responsableId}`,
      tipo: 'capacidad-futura', origen: 'Capacidad futura', responsableId: pico.responsableId,
      fecha: pico.semana, dias: diffDays(hoy, pico.semana), prioridad: pico.exceso >= 3 ? 'alta' : 'media',
      titulo: `Sobrecarga prevista: ${responsable?.nombre ?? 'Responsable'}`,
      detalle: `Semana del ${fmtCorto(pico.semana)}: ${enDias(pico.dias)} de trabajo para ${cifra(pico.capacidadDias)} disponibles (${enDias(pico.exceso)} de más). ${ajuste ? `Un ajuste sugerido libera ${enDias(ajuste.beneficio)}.` : 'Sin ajuste sugerido por ahora.'}`,
    });
  }

  const gobernanza = evaluarGobernanzaCartera(data);
  for (const lectura of gobernanza.proyectos) {
    const proyecto = proyectoPorId.get(lectura.proyectoId);
    const coordinacion = lectura.esperadas.find((funcion) => funcion.id === 'coordina');
    if (lectura.modo === 'implicito') {
      agregar({
        id: `gobernanza:formalizar:${lectura.proyectoId}`, tipo: 'gobernanza', origen: 'Responsabilidades',
        proyectoId: lectura.proyectoId,
        responsableId: coordinacion?.sugerido?.responsableId ?? responsabilidadDeProyecto(proyecto).responsableId,
        responsableIds: coordinacion?.sugerido?.responsableId
          ? [coordinacion.sugerido.responsableId] : responsabilidadDeProyecto(proyecto).responsableIds,
        prioridad: 'media', titulo: `Funciones sin asignar: ${proyecto?.nombre ?? 'Proyecto'}`,
        detalle: 'Falta asignar quién coordina y quién ejecuta en este proyecto.',
      });
    } else if (!coordinacion?.cubierta) {
      agregar({
        id: `gobernanza:coordina:${lectura.proyectoId}`, tipo: 'gobernanza', origen: 'Responsabilidades',
        proyectoId: lectura.proyectoId,
        responsableId: coordinacion?.sugerido?.responsableId ?? responsabilidadDeProyecto(proyecto).responsableId,
        responsableIds: coordinacion?.sugerido?.responsableId
          ? [coordinacion.sugerido.responsableId] : responsabilidadDeProyecto(proyecto).responsableIds,
        prioridad: lectura.estado === 'sin_conduccion' ? 'critica' : 'alta',
        titulo: `Coordinación sin asignar: ${proyecto?.nombre ?? 'Proyecto'}`,
        detalle: 'Falta asignar a la persona responsable de las decisiones, los plazos y la comunicación.',
      });
    }
  }

  // Los módulos opcionales apagados (Ajustes › Módulos) no alertan.
  return filtrarAlertasPorModulos(items, data.ajustes).sort((a, b) =>
    (ORDEN_PRIORIDAD[a.prioridad] ?? 9) - (ORDEN_PRIORIDAD[b.prioridad] ?? 9)
    || (a.fecha ?? '9999-12-31').localeCompare(b.fecha ?? '9999-12-31')
    || a.titulo.localeCompare(b.titulo)
  ).map((item) => ({ ...item, ...referenciaYDestinoAtencion(item) }));
}
