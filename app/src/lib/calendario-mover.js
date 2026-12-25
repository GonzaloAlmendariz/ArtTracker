// Mover algo del calendario a otro día (arrastrándolo o con «Mover»): qué se
// puede mover, qué cambio hace y si pide motivo. Las mismas reglas que el
// Cronograma: una fecha pactada con el cliente pide su motivo. Sin React.
import { addDays, diffDays, esTramoDeDias, fechasDeEvento, fmtCorto } from './domain.js';
import * as mut from './mutators.js';
import { pideMotivoCambio, pideMotivoFechaEntregable } from './motivo-cambio.js';

export function sePuedeMover(evento) {
  if (!evento || ['cancelado', 'hecha', 'completada', 'entregado', 'aprobado', 'cerrado'].includes(evento.estado)) return false;
  if (evento.sourceKind === 'evento') return !evento.esComite;
  return ['macro', 'micro', 'entregable'].includes(evento.sourceKind);
}
// Solo una reunión propia tiene hora que mover (la de una macro va con su día).
export const sePuedeMoverDeHora = (evento) => sePuedeMover(evento) && evento.sourceKind === 'evento';

const minutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
export const horaDeMinutos = (total) => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
export const PASO_MINUTOS = 15;
export const aPaso = (total, paso = PASO_MINUTOS) => Math.round(total / paso) * paso;

// Franja nueva de una reunión al llevarla a otra hora: conserva lo que dura y
// no se sale del día.
export function franjaMovida(evento, inicioNuevo) {
  const inicio = minutos(evento.horaInicio);
  const dura = evento.horaFin && evento.horaFin > evento.horaInicio ? minutos(evento.horaFin) - inicio : 60;
  const desde = Math.max(0, Math.min(1440 - PASO_MINUTOS - dura, aPaso(inicioNuevo)));
  return { horaInicio: horaDeMinutos(desde), horaFin: evento.horaFin ? horaDeMinutos(desde + dura) : '' };
}
export function franjaEstirada(evento, finNuevo) {
  const inicio = minutos(evento.horaInicio);
  const fin = Math.max(inicio + PASO_MINUTOS, Math.min(1440 - PASO_MINUTOS, aPaso(finNuevo)));
  return { horaInicio: evento.horaInicio, horaFin: horaDeMinutos(fin) };
}

/**
 * Plan del movimiento. `dias`: cuántos días se corre; `franja`: { horaInicio,
 * horaFin } si cambia de hora. Devuelve null si no hay nada que mover, o
 *  { formulario: campos }  → conviene confirmarlo en el formulario (con
 *                            invitados de Google o atado a un entregable);
 *  { actividad, … }        → macro o micro: se explica antes de guardarse;
 *  { serie }               → se repite: se pregunta si esa fecha o también las que siguen;
 *  { cambio(motivo), mensaje, pideMotivo, nombre, colecciones }.
 */
export function planDeMovimiento(data, evento, { dias = 0, franja = null } = {}) {
  if (!sePuedeMover(evento)) return null;
  const seMueve = Boolean(franja) && (franja.horaInicio !== evento.horaInicio || franja.horaFin !== evento.horaFin);
  if (!dias && !seMueve) return null;
  if (evento.sourceKind === 'evento') {
    const original = data.eventos.find((item) => item.id === evento.sourceId);
    if (!original) return null;
    // Se guarda la hora que decía la etiqueta, aunque otra persona la haya
    // cambiado durante el arrastre.
    const cambiaHora = seMueve || (Boolean(franja) && (franja.horaInicio !== original.horaInicio || franja.horaFin !== original.horaFin));
    const campos = { fecha: addDays(original.fecha, dias), ...(cambiaHora ? franja : {}) };
    const corrido = original.recurrenciaHasta ? { recurrenciaHasta: addDays(original.recurrenciaHasta, dias) } : {};
    const fechas = fechasDeEvento(original);
    if (fechas.length > 1 && !esTramoDeDias(original) && !original.google?.eventoId) {
      const de = evento.fechaInicio;
      return { serie: { id: original.id, nombre: original.titulo, de, fecha: addDays(de, dias), siguientes: fechas.filter((f) => f > de).length, ...(cambiaHora ? franja : {}) } };
    }
    // "Del 11 al 13" es una sola barra: se mueve entera.
    Object.assign(campos, corrido);
    if (original.google?.eventoId || (original.origenEntregable && dias)) {
      return {
        formulario: {
          ...original, ...campos,
        },
      };
    }
    const donde = dias
      ? `pasa al ${fmtCorto(campos.fecha)}${cambiaHora ? `, ${franja.horaInicio}` : ''}`
      : `ahora es ${franja.horaFin ? `de ${franja.horaInicio} a ${franja.horaFin}` : `a las ${franja.horaInicio}`}`;
    return { nombre: original.titulo, pideMotivo: false, cambio: () => mut.updEvento(original.id, campos), mensaje: `"${original.titulo}" ${donde}`, colecciones: ['eventos'] };
  }
  if (!dias) return null;
  const proyecto = data.proyectos.find((item) => item.id === evento.proyectoId) ?? null;
  if (evento.sourceKind === 'entregable') {
    const entregable = proyecto?.entregables?.find((item) => item.id === evento.sourceId);
    if (!entregable) return null;
    const fecha = addDays(entregable.fecha, dias);
    return {
      nombre: entregable.nombre,
      pideMotivo: pideMotivoFechaEntregable(data, proyecto, entregable),
      cambio: (motivo) => mut.updSub(proyecto.id, 'entregables', entregable.id, { fecha }, motivo ? { motivo } : {}),
      mensaje: `"${entregable.nombre}" pasa al ${fmtCorto(fecha)}`,
      colecciones: ['proyectos'],
    };
  }
  const esMacro = evento.sourceKind === 'macro';
  const actual = data[esMacro ? 'macros' : 'micros'].find((item) => item.id === evento.sourceId);
  if (!actual) return null;
  const campos = esMacro
    ? { inicio: addDays(actual.inicio, dias), fin: addDays(actual.fin, dias) }
    : { fecha: addDays(actual.fecha, dias) };
  // Las fechas del plan se explican, como en el Cronograma (ExplicarCambio).
  const actividad = { kind: evento.sourceKind, id: actual.id, ahora: campos };
  const mensaje = esMacro && campos.inicio !== campos.fin
    ? `"${actual.nombre}" ahora va del ${fmtCorto(campos.inicio)} al ${fmtCorto(campos.fin)}`
    : `"${actual.nombre}" pasa al ${fmtCorto(esMacro ? campos.inicio : campos.fecha)}`;
  return {
    actividad,
    nombre: actual.nombre,
    pideMotivo: pideMotivoCambio(proyecto, actual, evento.sourceKind),
    cambio: (motivo) => (esMacro ? mut.updMacro : mut.updMicro)(actual.id, campos, motivo ? { motivo } : {}),
    mensaje,
    // Sus entregables siguen la fecha nueva: también se devuelven al deshacer.
    colecciones: ['macros', 'micros', 'proyectos'],
  };
}

// Del día en que empieza al día en que termina si se suelta ahí. Una actividad del
// plan pasa de largo los días que no se trabajan (`comoQueda`, de useCambioPropuesto).
export function quedaAlMover(data, evento, dias, comoQueda) {
  const actividad = dias ? planDeMovimiento(data, evento, { dias })?.actividad : null;
  return actividad ? comoQueda(actividad) : { inicio: addDays(evento.fechaInicio, dias), fin: addDays(evento.fechaFin, dias) };
}

// El cambio de una serie, una vez elegido el alcance.
export function planDeSerie({ id, nombre, de, fecha, horaInicio, horaFin }, alcance) {
  const cuando = `${de === fecha ? '' : `pasa al ${fmtCorto(fecha)}`}${horaInicio ? `${de === fecha ? 'pasa a las' : ','} ${horaInicio}` : ''}`;
  return {
    nombre, pideMotivo: false, colecciones: ['eventos'],
    cambio: () => mut.pasarFechaDeEvento(id, de, { fecha, horaInicio, horaFin, alcance }),
    mensaje: `"${nombre}" ${cuando}${alcance === 'siguientes' ? ', con las que siguen' : ''}`,
  };
}

export const diasEntre = (desde, hasta) => diffDays(desde, hasta);
