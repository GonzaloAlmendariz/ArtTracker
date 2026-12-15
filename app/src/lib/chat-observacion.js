// Observación desde el chat: un mensaje se guarda en la bitácora del proyecto
// como «observación» (coordinación) o llega como propuesta a la bandeja de
// coordinación (equipo, como /tarea). El mensaje queda marcado para no
// guardarlo dos veces.
import { esEstado, proyectoDePregunta, traePiezaReservada } from './chat-estado.js';
import { esTarea } from './chat-tareas.js';
import { textoLegible } from './chat-piezas.js';

export const MAX_TEXTO_OBSERVACION = 3000;

// El proyecto del mensaje: el que nombra (# proyecto o entregable) o el del canal.
export const proyectoDeMensaje = (texto, { canal = null } = {}) => proyectoDePregunta(texto, { canal });

// Si se puede guardar: { proyectoId } o { error }.
export function observacionPosible(mensaje, { canal = null } = {}) {
  const texto = mensaje?.texto;
  if (!mensaje || mensaje.borradoEn || typeof texto !== 'string' || !texto.trim()) return { error: 'Ese mensaje ya no está.' };
  if (mensaje.observacion) return { error: 'Ese mensaje ya se guardó como observación.' };
  if (esTarea(texto) || esEstado(texto) || traePiezaReservada(texto)) return { error: 'Los pendientes y las preguntas de estado ya quedan en la bitácora.' };
  const proyectoId = proyectoDeMensaje(texto, { canal });
  if (!proyectoId) return { error: 'Nombra el proyecto con # para guardarlo como observación.' };
  return { proyectoId };
}

// Lo que queda en la bitácora: el mensaje con sus piezas y quién lo escribió.
export function notaDeObservacion({ texto, autor }) {
  const cuerpo = String(texto ?? '').trim();
  const pie = ` (del chat${autor ? `, ${autor}` : ''})`;
  const tope = MAX_TEXTO_OBSERVACION - pie.length;
  return `${cuerpo.length > tope ? `${cuerpo.slice(0, tope - 1)}…` : cuerpo}${pie}`;
}

export const resumenDeObservacion = ({ texto, quien }) =>
  `${quien ?? 'Alguien del equipo'} propone una observación: ${textoLegible(texto)}`.slice(0, 300);

// Cómo se ve la marca en el globo.
export const ETIQUETA_OBSERVACION = {
  entrada: 'Guardado como observación',
  propuesta: 'Observación propuesta a coordinación',
};
export const etiquetaDeObservacion = (observacion) =>
  observacion?.entradaId ? ETIQUETA_OBSERVACION.entrada : observacion?.propuestaId ? ETIQUETA_OBSERVACION.propuesta : null;
