import { fechasDeEvento } from './domain.js';
import { proyectoFinalizado } from './project-lifecycle.js';
import { ajustesCierreDia, esDiaDeCierre, resumenDelCierre } from './cierre-dia.js';
import { ajustesReporteEquipo } from './reporte-equipo.js';
import { moduloActivo } from './modulos.js';

export const HORIZONTE_RECORDATORIOS_DIAS = 21;
const MAX_RECORDATORIOS = 200;
const LIMA_OFFSET = '-05:00';

const limitarTexto = (valor, maximo) => String(valor ?? '').trim().slice(0, maximo);

function instanteLima(fecha, hora) {
  const timestamp = Date.parse(`${fecha}T${hora || '09:00'}:00${LIMA_OFFSET}`);
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function construirRecordatorios(data, {
  ahora = new Date(),
  horizonteDias = HORIZONTE_RECORDATORIOS_DIAS,
} = {}) {
  const ahoraMs = ahora instanceof Date ? ahora.getTime() : Number(ahora);
  if (!Number.isFinite(ahoraMs)) throw new TypeError('La fecha base de recordatorios no es válida.');
  const limiteMs = ahoraMs + Math.max(1, Math.min(horizonteDias, HORIZONTE_RECORDATORIOS_DIAS)) * 86400000;
  const proyectos = new Map((data?.proyectos ?? []).map((proyecto) => [proyecto.id, proyecto]));
  const salida = [];

  for (const evento of data?.eventos ?? []) {
    const anticipacion = Number(evento.recordatorioMinutos);
    if (!Number.isFinite(anticipacion) || anticipacion <= 0 || ['cancelado', 'completado'].includes(evento.estado)) continue;
    const proyecto = proyectos.get(evento.proyectoId);
    if (proyectoFinalizado(proyecto)) continue;
    for (const fecha of fechasDeEvento(evento)) {
      const inicioMs = instanteLima(fecha, evento.horaInicio || '09:00');
      if (inicioMs == null) continue;
      const avisoMs = inicioMs - Math.min(anticipacion, 10080) * 60000;
      if (avisoMs <= ahoraMs || avisoMs > limiteMs) continue;
      const horario = evento.horaInicio ? `${evento.horaInicio}${evento.horaFin ? `–${evento.horaFin}` : ''}` : 'Todo el día';
      salida.push({
        id: limitarTexto(`${evento.id}:${fecha}`, 180),
        title: limitarTexto(evento.titulo || 'Compromiso de ArtTracker', 120),
        body: limitarTexto([horario, proyecto?.codigo, evento.descripcion].filter(Boolean).join(' · '), 280),
        when: new Date(avisoMs).toISOString(),
        eventDate: fecha,
      });
      if (salida.length >= MAX_RECORDATORIOS) break;
    }
    if (salida.length >= MAX_RECORDATORIOS) break;
  }

  salida.push(...recordatoriosCierreDia(data, { ahoraMs, limiteMs }).slice(0, Math.max(0, MAX_RECORDATORIOS - salida.length)));
  return salida.sort((a, b) => a.when.localeCompare(b.when) || a.title.localeCompare(b.title));
}

// Cierre del día: un aviso por día hábil a la hora elegida (5:30 pm por
// defecto) durante la semana que viene. Hoy solo avisa si falta revisar a
// alguien; los días siguientes se recalculan con cada cambio de datos.
const DIAS_AVISO_CIERRE = 7;
const fechaLima = (ms) => new Date(ms - 5 * 3600000).toISOString().slice(0, 10);
// Con el reporte del equipo encendido, el aviso lo da su propio reloj
// (reporte-equipo-sync.js), que dice quién envió y quién no.
export function recordatoriosCierreDia(data, { ahoraMs, limiteMs }) {
  const { aviso, hora } = ajustesCierreDia(data);
  if (!aviso || !moduloActivo(data?.ajustes, 'cierre-dia') || ajustesReporteEquipo(data).activo) return [];
  const salida = [];
  const hoy = fechaLima(ahoraMs);
  for (let i = 0; i < DIAS_AVISO_CIERRE; i += 1) {
    const fecha = fechaLima(Date.parse(`${hoy}T12:00:00${LIMA_OFFSET}`) + i * 86400000);
    if (!esDiaDeCierre(data, fecha)) continue;
    const cuandoMs = instanteLima(fecha, hora);
    if (cuandoMs == null || cuandoMs <= ahoraMs || cuandoMs > limiteMs) continue;
    const resumen = resumenDelCierre(data, fecha);
    if (!resumen.total) continue;
    if (fecha === hoy && !resumen.faltan) continue;
    const body = fecha === hoy
      ? `Faltan ${resumen.faltan} de ${resumen.total} tareas por revisar con el equipo.`
      : 'Pregunta a cada persona cómo va con sus tareas.';
    salida.push({
      id: `cierre-dia:${fecha}`,
      title: 'Cierre del día',
      body: limitarTexto(body, 280),
      when: new Date(cuandoMs).toISOString(),
      eventDate: fecha,
    });
  }
  return salida;
}
