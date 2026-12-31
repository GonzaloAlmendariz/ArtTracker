// Los pedidos de más plazo de quien entrega (23 dic): se guardan como una
// propuesta para coordinación (lib/operaciones/propuestas.js) con un campo
// `plazo` que dice de qué son. Quien pide los ve en su fila hasta que se
// respondan, y no puede pedir dos veces lo mismo.
//
//   plazo: { tipo: 'entregable' | 'macro' | 'micro', id, proyectoId, fecha, antes }
//
// En los datos completos se leen de `propuestas`; en la vista del equipo
// llegan solo los de quien la abre, en `pedidosPlazo`.
import { diffDays, entregableCerrado, fechaDeEntrega, fmtCorto, MAX_DIAS_MICRO, rangoMicro, responsablesDeActividad } from './domain.js';
import { microHasta } from './pasos-del-producto.js';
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

// La pieza de un pedido: { nombre, actual }, con la fecha que el pedido movería.
// Una corrección que ya se envió no tiene fecha que mover: `actual` es null. Si
// se pidió para la entrega y después se devolvió, `vence` es el plazo que dio
// coordinación al devolver.
function piezaDe(data, p) {
  const plazo = plazoDe(p);
  if (plazo.tipo !== 'entregable') {
    const act = lista(data?.[`${plazo.tipo}s`]).find((a) => a.id === plazo.id);
    return act ? { nombre: act.nombre ?? '', actual: (plazo.tipo === 'micro' ? rangoMicro(act).fin : act.fin) ?? null } : null;
  }
  const e = lista(lista(data?.proyectos).find((x) => x.id === plazo.proyectoId)?.entregables).find((x) => x.id === plazo.id);
  if (!e) return null;
  const ronda = p.operaciones?.[0]?.args?.ronda;
  const termino = !enCorreccion(e) || (ronda && ronda !== e.rondas.length);
  if (plazo.correccion) return { nombre: e.nombre ?? '', actual: termino ? null : fechaQueVence(e) };
  return { nombre: e.nombre ?? '', actual: fechaDeEntrega(e), vence: enCorreccion(e) ? fechaQueVence(e) : null };
}

// Un pedido se cierra solo cuando la pieza ya tiene la fecha pedida, o más
// plazo del que se pidió (dueño, 30 dic). Cuenta también el plazo de una
// devolución posterior: quien pidió ya tiene hasta ese día. Se calcula al leer,
// así vuelve si la fecha se deshace.
export function estadoDelPedido(data, p) {
  const estado = p.estado ?? 'pendiente';
  const plazo = estado === 'pendiente' ? plazoDe(p) : null;
  const pieza = plazo && piezaDe(data, p);
  if (!pieza) return { estado };
  if (!pieza.actual) return plazo.correccion ? { estado: 'sin_efecto' } : { estado };
  const alcanza = (f) => Boolean(f) && (plazo.antes && plazo.fecha > plazo.antes ? f >= plazo.fecha : f === plazo.fecha);
  const quedo = [pieza.vence, pieza.actual].find(alcanza);
  return quedo ? { estado: 'cumplido', quedo } : { estado };
}

// Lo que coordinación lee de un pedido por responder: quién, qué pieza, de qué
// fecha a cuál y por qué. null si la propuesta no es un pedido de plazo o ya no
// espera respuesta.
export function lecturaDelPedido(data, p) {
  const plazo = plazoDe(p);
  if (!plazo || estadoDelPedido(data, p).estado !== 'pendiente') return null;
  const pieza = piezaDe(data, p);
  if (!pieza) return null;
  const motivo = String(p.operaciones?.[0]?.args?.motivo ?? '').trim();
  return {
    id: p.id,
    persona: lista(data?.responsables).find((r) => r.id === p.autorId) ?? null,
    proyecto: lista(data?.proyectos).find((x) => x.id === plazo.proyectoId) ?? null,
    nombre: pieza.nombre,
    correccion: Boolean(plazo.correccion),
    antes: pieza.actual,
    fecha: plazo.fecha,
    que: pieza.actual && plazo.fecha < pieza.actual ? 'pide otra fecha' : 'pide más plazo',
    // Sin motivo, la operación guarda uno de relleno para el registro.
    motivo: motivo.startsWith('Más plazo para ') ? '' : motivo,
  };
}

// "del 30 al 31 dic", "del 30 dic al 4 ene".
export const deFechaAFecha = (antes, fecha) => (!antes ? `al ${fmtCorto(fecha)}`
  : `del ${antes.slice(0, 7) === fecha.slice(0, 7) ? Number(antes.slice(8)) : fmtCorto(antes)} al ${fmtCorto(fecha)}`);

export function pedidosDePlazo(data) {
  const deLaVista = lista(data?.pedidosPlazo);
  if (deLaVista.length) return deLaVista;
  return lista(data?.propuestas).flatMap((p) => {
    const plazo = plazoDe(p);
    return plazo ? [{
      ...plazo, pedidoId: p.id, autorId: p.autorId ?? null, ...estadoDelPedido(data, p), creadoEn: p.creadaEn ?? null,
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

// Lo que la fila dice de ese pedido: esperando respuesta, no aceptado o ya con
// la fecha pedida. Lo aceptado ya se ve en la fecha nueva.
export function pedidoALaVista(data, personaId, tipo, id, hoy) {
  const pedido = pedidoDe(data, personaId, tipo, id);
  if (!pedido) return null;
  if (pedido.estado === 'pendiente') return pedido;
  if (pedido.estado === 'cumplido') return pedido.quedo >= hoy ? pedido : null;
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

// La operación que mueve la pieza si se acepta. Una micro se corre entera hasta
// terminar en la fecha pedida, con los mismos días de trabajo.
export function operacionDelPedido({ tipo, actividad = null, entregable = null, proyectoId, fecha, motivo, feriados }) {
  const nota = motivo ? { motivo } : {};
  if (tipo === 'entregable' && enCorreccion(entregable)) return { op: 'entregable.mover_correccion', args: { proyectoId, entregableId: entregable.id, ronda: entregable.rondas.length, fecha, ...nota } };
  if (tipo === 'entregable') return { op: 'entregable.mover_fecha', args: { proyectoId, entregableId: entregable.id, fecha, ...nota } };
  if (tipo === 'micro') {
    const quedaria = microHasta(actividad, fecha, MAX_DIAS_MICRO, feriados);
    return { op: 'actividad.mover', args: { tipo, id: actividad.id, fecha: quedaria.fecha, ...(quedaria.dias !== (actividad.dias ?? 1) ? { dias: quedaria.dias } : {}), ...nota } };
  }
  return { op: 'actividad.mover', args: { tipo, id: actividad.id, fin: fecha, ...nota } };
}
