// Lo que ya se sabe de una reunión por las anteriores con el mismo nombre o
// del mismo proyecto: su gente, lo que dura y el enlace. Se propone solo si hubo
// al menos dos, y manda la última: si ahí se cambió algo, vale lo cambiado.
import { fechasDeEvento } from './domain.js';

const plano = (texto) => String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const minutos = (hora) => (/^\d{2}:\d{2}$/.test(hora ?? '') ? Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3)) : null);

function ultimaDe(eventos, hoy) {
  let veces = 0;
  let ultima = null;
  let cuando = '';
  for (const evento of eventos) {
    const pasadas = fechasDeEvento(evento).filter((fecha) => fecha < hoy);
    if (!pasadas.length) continue;
    veces += pasadas.length;
    const fin = pasadas[pasadas.length - 1];
    if (fin >= cuando) { cuando = fin; ultima = evento; }
  }
  return veces >= 2 ? ultima : null;
}

/** { cambios, personas, dura, enlace, proyectoId } o null si no hay nada nuevo que proponer. */
export function sugerenciaDeReuniones(data, form, { hoy }) {
  if (form.id || (form.tipo ?? 'reunion') !== 'reunion') return null;
  const activas = new Set((data.responsables ?? []).filter((r) => r.estado !== 'retirado').map((r) => r.id));
  const previas = (data.eventos ?? []).filter((e) => (e.tipo ?? 'reunion') === 'reunion' && e.estado !== 'cancelado'
    && (!form.proyectoId || e.proyectoId === form.proyectoId));
  const titulo = plano(form.titulo);
  const mismoNombre = titulo ? ultimaDe(previas.filter((e) => plano(e.titulo) === titulo), hoy) : null;
  const ultima = mismoNombre ?? (form.proyectoId ? ultimaDe(previas, hoy) : null);
  if (!ultima) return null;
  const personas = (ultima.responsableIds ?? []).filter((id) => activas.has(id) && !(form.responsableIds ?? []).includes(id));
  const enlace = !form.enlace && ultima.enlace && !ultima.google?.eventoId ? ultima.enlace : '';
  const inicio = minutos(form.horaInicio);
  const suya = mismoNombre && minutos(ultima.horaFin) != null ? minutos(ultima.horaFin) - minutos(ultima.horaInicio) : null;
  const ahora = inicio != null && minutos(form.horaFin) != null ? minutos(form.horaFin) - inicio : null;
  const dura = suya > 0 && inicio != null && suya !== ahora && inicio + suya < 1440 ? suya : null;
  const proyectoId = mismoNombre && !form.proyectoId && (data.proyectos ?? []).some((p) => p.id === ultima.proyectoId) ? ultima.proyectoId : null;
  return personas.length || enlace || dura || proyectoId ? { personas, enlace, dura, proyectoId } : null;
}
