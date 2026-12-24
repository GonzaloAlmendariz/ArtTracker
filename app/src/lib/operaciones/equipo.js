// Lista corta de lo que el equipo puede hacer (tanda 7, «abrir la app al
// equipo»; plan v1 › tanda 4). El servidor la exige en POST
// /api/equipo/operaciones: cualquier otra operación se rechaza, y cada una
// pasa además por permisoDelEquipo, que mira los datos del momento.
//
// Reglas del plan:
//   - enviar versión, retirarla y marcar observaciones: solo en lo que la
//     persona tiene a cargo (lo nombra a ella o a la actividad de la que sale);
//   - comentar: en cualquier producto de un proyecto en marcha;
//   - pedir más plazo: en lo suyo, producto o actividad; llega a la bandeja de
//     coordinación (C5) y se puede retirar mientras no tenga respuesta;
//   - avisar qué días no estará (24 dic): llega a coordinación, que lo confirma;
//   - marcar los pasos de una actividad y avisar que la terminó (o retirar el
//     aviso): solo en las suyas (23 dic). La cierra coordinación. Lo que lleva
//     un producto no se avisa así: se entrega y pasa por revisión;
//   - avance de campo: en un proyecto en que participa;
//   - pregunta semanal y reporte del día (versión 2, tanda 12): lo suyo; la
//     operación misma comprueba que la pregunta esté abierta, que participe
//     en el proyecto y que el reporte le toque hoy.
// Nada se borra ni cambia fechas directamente.
import { productoEsDe, tareaDelEquipo } from '../que-te-toca.js';
import { responsablesDeActividad } from '../domain.js';
import { proyectoOperativo } from '../project-lifecycle.js';

export const OPERACIONES_EQUIPO = Object.freeze([
  'equipo.enviar_version',
  'equipo.retirar_envio',
  'equipo.marcar_atendida',
  'equipo.pedir_plazo',
  'equipo.retirar_pedido',
  'equipo.avisar_ausencia',
  'equipo.marcar_paso',
  'equipo.en_ello',
  'equipo.anotar_apoyo',
  'equipo.avisar_terminada',
  'equipo.retirar_aviso',
  'entregable.comentar',
  'campo.registrar_avance',
  'equipo.responder_semana',
  'equipo.enviar_reporte',
]);
const SOBRE_SU_ACTIVIDAD = new Set(['equipo.marcar_paso', 'equipo.en_ello', 'equipo.anotar_apoyo', 'equipo.avisar_terminada', 'equipo.retirar_aviso']);
const SOBRE_LO_SUYO = new Set(['equipo.enviar_version', 'equipo.retirar_envio', 'equipo.marcar_atendida', 'equipo.pedir_plazo']);

const lista = (v) => (Array.isArray(v) ? v : []);

export function personaActiva(datos, personaId) {
  return Boolean(personaId) && lista(datos?.responsables).some((r) => r.id === personaId && r.estado !== 'retirado');
}

// ¿La persona participa en el proyecto? Alguna actividad o producto la nombra.
export function participaEn(datos, proyecto, personaId) {
  if (!proyecto || !personaId) return false;
  const actividades = [...lista(datos?.macros), ...lista(datos?.micros)].filter((a) => a.proyectoId === proyecto.id);
  return actividades.some((a) => responsablesDeActividad(a).includes(personaId))
    || lista(proyecto.entregables).some((e) => productoEsDe(datos, e, personaId));
}

// null si puede; si no, el motivo en una frase.
export function permisoDelEquipo(datos, personaId, pedido) {
  const op = pedido?.op;
  if (!OPERACIONES_EQUIPO.includes(op)) return `"${op}" no está entre lo que el equipo puede hacer.`;
  if (!personaActiva(datos, personaId)) return 'Tu correo no corresponde a una persona activa del equipo.';
  const args = pedido.args ?? {};
  if (op === 'equipo.enviar_reporte' || op === 'equipo.avisar_ausencia') return null;
  if (op === 'equipo.retirar_pedido') {
    const suyo = lista(datos?.propuestas).some((p) => p.id === args.pedidoId && p.autorId === personaId);
    return suyo ? null : 'Solo retiras un pedido tuyo.';
  }
  if (SOBRE_SU_ACTIVIDAD.has(op) || (op === 'equipo.pedir_plazo' && !args.entregableId)) {
    const tarea = tareaDelEquipo(datos, personaId, `${args.tipo}:${args.id}`);
    if (!tarea) return 'Solo puedes hacerlo en una actividad que tienes a cargo.';
    if (!proyectoOperativo(tarea.proyecto)) return 'Ese proyecto está cerrado.';
    if (op === 'equipo.en_ello' && !tarea.puedeEmpezar) return 'Esa actividad ya empezó o no depende de ti.';
    if (op === 'equipo.avisar_terminada' && !tarea.puedeAvisar) {
      if (tarea.producto) return `Se entrega con "${tarea.producto.nombre}".`;
      return tarea.hecha ? 'Esa actividad ya está cerrada.' : tarea.avisada ? 'Ya avisaste que la terminaste.' : `${tarea.motivo}.`;
    }
    if (op === 'equipo.pedir_plazo' && !tarea.puedePedirPlazo) return tarea.pedido?.estado === 'pendiente' ? 'Ese pedido ya está enviado.' : 'Esa actividad no admite otra fecha ahora.';
    if (op === 'equipo.retirar_aviso' && !tarea.puedeRetirar) return 'Solo retiras un aviso tuyo que siga abierto.';
    return null;
  }
  const proyecto = lista(datos?.proyectos).find((p) => p.id === args.proyectoId);
  if (!proyecto) return 'No existe ese proyecto.';
  if (!proyectoOperativo(proyecto)) return 'Ese proyecto está cerrado.';
  if (op === 'equipo.responder_semana') {
    return participaEn(datos, proyecto, personaId) ? null : 'Solo respondes por un proyecto en que participas.';
  }
  if (op === 'campo.registrar_avance') {
    return participaEn(datos, proyecto, personaId) ? null : 'Solo registras el avance de campo de un proyecto en que participas.';
  }
  const producto = lista(proyecto.entregables).find((e) => e.id === args.entregableId);
  if (!producto) return 'No existe ese producto en el proyecto.';
  if (SOBRE_LO_SUYO.has(op) && !productoEsDe(datos, producto, personaId)) return 'Solo puedes hacerlo en lo que tienes a cargo.';
  return null;
}
