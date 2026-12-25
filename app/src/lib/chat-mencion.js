// La novedad de quien fue nombrado con @ en el chat (25 dic 2026, CH3): solo en la
// app, sin correo. Sin React.
import { sinMiNombre } from './chat-para-mi.js';

// `autor`: { personaId, nombre }; `nombrados`: ids elegidos con @ que ven ese canal.
export function novedadesDeMencion({ mensaje, autor, datos = null, nombrados = [] }) {
  const proyecto = mensaje.canal.startsWith('p:') ? (datos?.proyectos ?? []).find((p) => `p:${p.id}` === mensaje.canal) : null;
  const quien = autor?.nombre ?? 'Coordinación';
  return nombrados.filter((id) => id !== autor?.personaId).map((para) => ({
    id: `mencion-${mensaje.id}-${para}`.slice(0, 80),
    en: mensaje.en,
    para,
    tipo: 'mencion',
    texto: `${quien} te nombró`,
    detalle: sinMiNombre(mensaje.texto, para).replace(/\s+/g, ' '),
    ...(proyecto ? { proyectoId: proyecto.id, proyecto: proyecto.nombre } : {}),
    ruta: `/equipo/chat?canal=${encodeURIComponent(mensaje.canal)}&mensaje=${encodeURIComponent(mensaje.id)}`,
    autor: quien,
    objetivo: { tipo: 'mensaje', id: mensaje.id },
  }));
}
