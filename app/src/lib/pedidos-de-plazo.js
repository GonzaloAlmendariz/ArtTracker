// Los pedidos de más plazo de quien entrega (23 dic): se guardan como una
// propuesta para coordinación (lib/operaciones/propuestas.js) con un campo
// `plazo` que dice de qué son. Quien pide los ve en su fila hasta que se
// respondan, y no puede pedir dos veces lo mismo.
//
//   plazo: { tipo: 'entregable' | 'macro' | 'micro', id, proyectoId, fecha, antes }
//
// En los datos completos se leen de `propuestas`; en la vista del equipo
// llegan solo los de quien la abre, en `pedidosPlazo`.
import { addDays, diffDays, entregableCerrado, esFinDeSemana, fechaDeEntrega, rangoMicro, responsablesDeActividad } from './domain.js';
import { sumarHabiles } from './rondas.js';
import { cicloDe } from './revision.js';
import { diaDelRegistro } from './momento-dia.js';

const lista = (v) => (Array.isArray(v) ? v : []);
// Una respuesta se ve en la fila unos días; después queda solo en Novedades.
const DIAS_DE_RESPUESTA = 3;

// Los pedidos hechos antes de guardar `plazo` se reconocen por su operación.
function plazoDe(p) {
  if (p?.plazo?.id && p.plazo.fecha) return p.plazo;
  const op = lista(p?.operaciones).length === 1 ? p.operaciones[0] : null;
  if (!p?.autorId || op?.op !== 'entregable.mover_fecha' || !op.args?.fecha) return null;
  return { tipo: 'entregable', id: op.args.entregableId, proyectoId: op.args.proyectoId, fecha: op.args.fecha, antes: null };
}

// Lo que está por vencer en un producto devuelto es su corrección, no la entrega.
export const enCorreccion = (entregable) => {
  const ciclo = cicloDe(entregable);
  return ciclo.fase === 'comentarios' && Boolean(ciclo.plazo);
};
export const fechaQueVence = (entregable) => (enCorreccion(entregable) ? cicloDe(entregable).plazo : fechaDeEntrega(entregable));

export function pedidosDePlazo(data) {
  const deLaVista = lista(data?.pedidosPlazo);
  if (deLaVista.length) return deLaVista;
  return lista(data?.propuestas).flatMap((p) => {
    const plazo = plazoDe(p);
    return plazo ? [{
      ...plazo, pedidoId: p.id, autorId: p.autorId ?? null, estado: p.estado ?? 'pendiente', creadoEn: p.creadaEn ?? null,
      ...(p.resueltaEn ? { resueltoEn: p.resueltaEn } : {}), ...(p.motivo ? { respuesta: p.motivo } : {}), ...(p.retirada ? { retirado: true } : {}),
    }] : [];
  });
}

// El último pedido de la persona sobre esa pieza; lo retirado no cuenta.
export function pedidoDe(data, personaId, tipo, id) {
  return pedidosDePlazo(data)
    .filter((p) => p.tipo === tipo && p.id === id && p.autorId === personaId && !p.retirado)
    .sort((a, b) => String(b.creadoEn).localeCompare(String(a.creadoEn)))[0] ?? null;
}

// Lo que la fila dice de ese pedido: esperando respuesta o no aceptado. Lo
// aceptado ya se ve en la fecha nueva.
export function pedidoALaVista(data, personaId, tipo, id, hoy) {
  const pedido = pedidoDe(data, personaId, tipo, id);
  if (!pedido) return null;
  if (pedido.estado === 'pendiente') return pedido;
  if (pedido.estado !== 'descartada' || !pedido.resueltoEn) return null;
  return diffDays(diaDelRegistro(pedido.resueltoEn), hoy) <= DIAS_DE_RESPUESTA ? pedido : null;
}

// Tres días hábiles para elegir de un toque: los siguientes a la fecha de hoy
// de la pieza, o a hoy si ya pasó.
export function diasParaPedir(fecha, hoy, feriados) {
  const desde = fecha && fecha > hoy ? fecha : hoy;
  return [1, 2, 3].map((n) => sumarHabiles(desde, n, feriados));
}

// Qué más entrega la persona ese día, por su nombre.
export function tambienEseDia(data, personaId, fecha, { proyectos, esSuyo, salvo }) {
  const suyos = lista(proyectos).flatMap((p) => lista(p.entregables)
    .filter((e) => !entregableCerrado(e) && fechaDeEntrega(e) === fecha && !salvo.includes(`entregable:${e.id}`) && esSuyo(e))
    .map((e) => ({ nombre: e.nombre, padre: e.microId ? `micro:${e.microId}` : e.macroId ? `macro:${e.macroId}` : null })));
  const ids = new Set(lista(proyectos).map((p) => p.id));
  const conProducto = new Set(suyos.map((s) => s.padre).filter(Boolean));
  const tareas = lista(data?.micros)
    .filter((m) => ids.has(m.proyectoId) && m.estado !== 'hecha' && !m.noAplica && m.fecha && rangoMicro(m).fin === fecha
      && responsablesDeActividad(m).includes(personaId) && !salvo.includes(`micro:${m.id}`) && !conProducto.has(`micro:${m.id}`))
    .map((m) => ({ nombre: m.nombre }));
  return [...new Set([...suyos, ...tareas].map((x) => x.nombre))];
}

// La operación que mueve la pieza si se acepta. Una micro conserva cuántos
// días dura: se corre entera hasta terminar en la fecha pedida, contando hacia
// atrás los mismos días de lunes a viernes que cuenta rangoMicro.
function inicioParaTerminar(micro, fin) {
  let inicio = fin;
  for (let restantes = (micro.dias ?? 1) - 1; restantes > 0;) {
    inicio = addDays(inicio, -1);
    if (!esFinDeSemana(inicio)) restantes -= 1;
  }
  return inicio;
}

export function operacionDelPedido({ tipo, actividad = null, entregable = null, proyectoId, fecha, motivo }) {
  const nota = motivo ? { motivo } : {};
  if (tipo === 'entregable' && enCorreccion(entregable)) return { op: 'entregable.mover_correccion', args: { proyectoId, entregableId: entregable.id, ronda: entregable.rondas.length, fecha, ...nota } };
  if (tipo === 'entregable') return { op: 'entregable.mover_fecha', args: { proyectoId, entregableId: entregable.id, fecha, ...nota } };
  if (tipo === 'micro') return { op: 'actividad.mover', args: { tipo, id: actividad.id, fecha: inicioParaTerminar(actividad, fecha), ...nota } };
  return { op: 'actividad.mover', args: { tipo, id: actividad.id, fin: fecha, ...nota } };
}
