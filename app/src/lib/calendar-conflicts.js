import { fechasDeEvento } from './domain.js';
import { proyectoFinalizado } from './project-lifecycle.js';

const minutos = (hora) => {
  const match = /^(\d{2}):(\d{2})$/.exec(hora ?? '');
  if (!match) return null;
  const value = Number(match[1]) * 60 + Number(match[2]);
  return value >= 0 && value < 1440 ? value : null;
};

const ocurrenciaId = (evento, fecha) => fecha === evento.fecha
  ? `evento:${evento.id}` : `evento:${evento.id}:${fecha}`;

// Una entrada por persona y por fecha de cada evento con hora que sigue en pie.
export function bloquesConHora(data) {
  const bloques = [];
  const proyectos = new Map((data?.proyectos ?? []).map((proyecto) => [proyecto.id, proyecto]));
  for (const evento of data?.eventos ?? []) {
    if (['cancelado', 'completado'].includes(evento.estado) || !evento.horaInicio) continue;
    if (evento.proyectoId && proyectoFinalizado(proyectos.get(evento.proyectoId))) continue;
    const inicio = minutos(evento.horaInicio);
    if (inicio == null) continue;
    const finDeclarado = minutos(evento.horaFin);
    const fin = finDeclarado != null && finDeclarado > inicio ? finDeclarado : Math.min(1440, inicio + 60);
    const responsables = [...new Set((evento.responsableIds ?? []).filter(Boolean))];
    for (const fecha of fechasDeEvento(evento)) {
      for (const responsableId of responsables) {
        bloques.push({
          occurrenceId: ocurrenciaId(evento, fecha),
          eventId: evento.id,
          title: evento.titulo || 'Evento sin título',
          fecha,
          inicio,
          fin,
          horaInicio: evento.horaInicio,
          horaFin: evento.horaFin || '',
          responsableId,
        });
      }
    }
  }
  return bloques;
}

export function calcularConflictosCalendario(data) {
  const grupos = new Map();
  for (const bloque of bloquesConHora(data)) {
    const key = `${bloque.fecha}:${bloque.responsableId}`;
    if (!grupos.has(key)) grupos.set(key, []);
    grupos.get(key).push(bloque);
  }

  const conflictos = [];
  for (const grupo of grupos.values()) {
    grupo.sort((a, b) => a.inicio - b.inicio || a.fin - b.fin || a.eventId.localeCompare(b.eventId));
    for (let i = 0; i < grupo.length; i += 1) {
      for (let j = i + 1; j < grupo.length && grupo[j].inicio < grupo[i].fin; j += 1) {
        if (grupo[i].eventId === grupo[j].eventId) continue;
        conflictos.push({
          id: `${grupo[i].responsableId}:${grupo[i].occurrenceId}:${grupo[j].occurrenceId}`,
          fecha: grupo[i].fecha,
          responsableId: grupo[i].responsableId,
          occurrenceIds: [grupo[i].occurrenceId, grupo[j].occurrenceId],
          eventos: [grupo[i], grupo[j]],
          inicio: Math.max(grupo[i].inicio, grupo[j].inicio),
          fin: Math.min(grupo[i].fin, grupo[j].fin),
        });
      }
    }
  }

  return conflictos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.inicio - b.inicio || a.id.localeCompare(b.id));
}

export function calcularConflictosParaEvento(data, evento) {
  if (!evento?.fecha || !evento?.horaInicio || !(evento.responsableIds ?? []).length) return [];
  const draftId = evento.id || '__arttracker_draft__';
  const eventos = (data?.eventos ?? []).filter((actual) => actual.id !== evento.id);
  const conflictos = calcularConflictosCalendario({
    ...data,
    eventos: [...eventos, { ...evento, id: draftId }],
  });
  const prefijo = `evento:${draftId}`;
  return conflictos.filter((conflicto) => conflicto.occurrenceIds.some((id) => id === prefijo || id.startsWith(`${prefijo}:`)));
}

// La primera hora del mismo día en que todos están libres, con la misma
// duración: de media en media hora desde el cruce hasta el fin de la jornada, y
// si no hay, antes. null si el día está lleno. `ahora` ("HH:MM"), si el evento
// es de hoy: una hora que ya pasó no sirve.
export function primeraHoraLibre(data, evento, { desde = 8 * 60, hasta = 18 * 60, ahora = null } = {}) {
  const inicio = minutos(evento?.horaInicio);
  if (inicio == null) return null;
  const fin = minutos(evento.horaFin);
  const dura = fin != null && fin > inicio ? fin - inicio : 60;
  const hora = (total) => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  const candidatas = [];
  for (let m = Math.ceil((inicio + 1) / 30) * 30; m + dura <= hasta; m += 30) candidatas.push(m);
  for (let m = Math.floor((inicio - 1) / 30) * 30; m >= Math.max(desde, minutos(ahora) ?? 0); m -= 30) candidatas.push(m);
  for (const m of candidatas) {
    const franja = { horaInicio: hora(m), horaFin: hora(m + dura) };
    if (!calcularConflictosParaEvento(data, { ...evento, ...franja }).length) return franja;
  }
  return null;
}
