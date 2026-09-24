import { calcularConflictosParaEvento } from './calendar-conflicts.js';

const lista = (valor) => Array.isArray(valor) ? valor : [];

export function evaluarPreparacionComite(data, eventoId) {
  const evento = lista(data?.eventos).find((item) => item.id === eventoId);
  const agenda = evento?.origenComite?.agenda;
  if (evento?.origenComite?.tipo !== 'cartera' || !lista(agenda).length) return null;
  const personas = new Set(lista(data?.responsables).map((item) => item.id));
  const proyectos = new Set(lista(data?.proyectos).map((item) => item.id));
  const participantes = new Set(lista(evento.responsableIds).filter((id) => personas.has(id)));
  const respuestas = new Map(lista(evento.origenComite.confirmaciones)
    .filter((item) => participantes.has(item?.responsableId))
    .map((item) => [item.responsableId, item.estado]));
  const confirmadas = [...participantes].filter((id) => respuestas.get(id) === 'confirmada').length;
  const conductores = agenda.map((item) => item.responsableId).filter(Boolean);
  const decisionesConConductor = agenda.filter((item) =>
    item.responsableId && participantes.has(item.responsableId) && respuestas.get(item.responsableId) !== 'declinada').length;
  const proyectosReferidos = agenda.map((item) => item.proyectoId).filter(Boolean);
  const cruces = evento.estado === 'pendiente' ? calcularConflictosParaEvento(data, evento) : [];
  const controles = [
    { id: 'agenda', label: 'Agenda congelada', peso: 2, cumple: agenda.length > 0 && agenda.length <= 6, detalle: `${agenda.length} decisiones` },
    { id: 'conductores', label: 'Conductores confirmados', peso: 2, cumple: decisionesConConductor === agenda.length, detalle: decisionesConConductor === agenda.length ? 'Cada decisión tiene conductor disponible' : `${agenda.length - decisionesConConductor} decisiones sin conductor disponible` },
    { id: 'participantes', label: 'Convocatoria confirmada', peso: 1, cumple: participantes.size > 0 && participantes.size === lista(evento.responsableIds).length && confirmadas === participantes.size, detalle: confirmadas === participantes.size ? `${confirmadas} participantes confirmados` : `${confirmadas}/${participantes.size} confirmaciones` },
    { id: 'proyectos', label: 'Contexto enlazado', peso: 1, cumple: proyectosReferidos.every((id) => proyectos.has(id)), detalle: proyectosReferidos.length ? `${proyectosReferidos.length} referencias de proyecto` : 'Agenda transversal' },
    { id: 'disponibilidad', label: 'Bloque sin cruces', peso: 2, cumple: cruces.length === 0, detalle: cruces.length ? `${cruces.length} cruces detectados` : 'Disponibilidad validada' },
    { id: 'recordatorio', label: 'Aviso configurado', peso: 1, cumple: Number(evento.recordatorioMinutos) > 0, detalle: Number(evento.recordatorioMinutos) > 0 ? `${Number(evento.recordatorioMinutos)} min antes` : 'Sin recordatorio' },
    { id: 'logistica', label: 'Logística definida', peso: 1, cumple: Boolean(String(evento.ubicacion ?? '').trim() || String(evento.enlace ?? '').trim()), detalle: evento.enlace ? 'Enlace remoto disponible' : evento.ubicacion ? 'Ubicación registrada' : 'Falta ubicación o enlace' },
  ];
  const total = controles.reduce((suma, control) => suma + control.peso, 0);
  const obtenido = controles.filter((control) => control.cumple).reduce((suma, control) => suma + control.peso, 0);
  const puntaje = Math.round((obtenido / total) * 100);
  return {
    puntaje,
    estado: puntaje === 100 ? 'listo' : puntaje >= 80 ? 'por_completar' : 'incompleto',
    estadoLabel: puntaje === 100 ? 'Listo para sesión' : puntaje >= 80 ? 'Por completar' : 'Preparación insuficiente',
    controles,
    faltantes: controles.filter((control) => !control.cumple),
    cruces: cruces.length,
    declinadas: [...respuestas.values()].filter((estado) => estado === 'declinada').length,
    decisionesSinConductor: agenda.length - decisionesConConductor,
  };
}
