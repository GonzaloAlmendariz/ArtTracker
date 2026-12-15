import { addDays } from './domain.js';

const CRLF = '\r\n';
const TZID = 'America/Lima';

const limpiarLinea = (valor = '') => String(valor).replace(/[\r\n]+/g, ' ').trim();
const escaparTexto = (valor = '') => String(valor)
  .replace(/\\/g, '\\\\')
  .replace(/\r?\n/g, '\\n')
  .replace(/;/g, '\\;')
  .replace(/,/g, '\\,');
const fechaICS = (iso = '') => iso.replaceAll('-', '');
const fechaHoraICS = (iso, hora) => `${fechaICS(iso)}T${hora.replace(':', '')}00`;
const selloUTC = (valor) => new Date(valor).toISOString()
  .replaceAll('-', '').replaceAll(':', '').replace(/\.\d{3}Z$/, 'Z');

// RFC 5545 limita cada línea de contenido a 75 octetos. Se pliega por puntos
// de código para no cortar vocales acentuadas o nombres propios en UTF-8.
function plegarLinea(linea) {
  const encoder = new TextEncoder();
  const partes = [];
  let actual = '';
  let limite = 75;
  for (const caracter of linea) {
    if (encoder.encode(actual + caracter).length > limite && actual) {
      partes.push(actual);
      actual = ` ${caracter}`;
      limite = 75;
    } else actual += caracter;
  }
  if (actual) partes.push(actual);
  return partes.join(CRLF);
}

const bloqueFecha = (evento) => {
  if (!evento.horaInicio) return [
    `DTSTART;VALUE=DATE:${fechaICS(evento.fechaInicio)}`,
    `DTEND;VALUE=DATE:${fechaICS(addDays(evento.fechaFin, 1))}`,
  ];
  const horaFin = evento.horaFin || evento.horaInicio;
  return [
    `DTSTART;TZID=${TZID}:${fechaHoraICS(evento.fechaInicio, evento.horaInicio)}`,
    `DTEND;TZID=${TZID}:${fechaHoraICS(evento.fechaFin, horaFin)}`,
  ];
};

const minutosTrigger = (minutos) => {
  if (minutos % 1440 === 0) return `-P${minutos / 1440}D`;
  if (minutos % 60 === 0) return `-PT${minutos / 60}H`;
  return `-PT${minutos}M`;
};

export function generarCalendarioICS(eventos, {
  nombre = 'ArtTracker · Agenda operativa',
  ahora = new Date(),
  proyectos = [],
  responsables = [],
} = {}) {
  const proyectoPorId = new Map(proyectos.map((p) => [p.id, p]));
  const responsablePorId = new Map(responsables.map((r) => [r.id, r]));
  const dtstamp = selloUTC(ahora);
  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'PRODID:-//ArtTracker//ArtTracker 1.0//ES',
    `X-WR-CALNAME:${escaparTexto(nombre)}`,
    `X-WR-TIMEZONE:${TZID}`,
    'BEGIN:VTIMEZONE',
    `TZID:${TZID}`,
    `X-LIC-LOCATION:${TZID}`,
    'BEGIN:STANDARD',
    'TZOFFSETFROM:-0500',
    'TZOFFSETTO:-0500',
    'TZNAME:-05',
    'DTSTART:19700101T000000',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  for (const evento of eventos.filter((e) => e?.id && e?.titulo && e?.fechaInicio && e?.fechaFin)) {
    const proyecto = proyectoPorId.get(evento.proyectoId);
    const personas = (evento.responsableIds ?? [])
      .map((id) => responsablePorId.get(id)?.nombre)
      .filter(Boolean);
    lineas.push(
      'BEGIN:VEVENT',
      `UID:${limpiarLinea(evento.id)}@arttracker.pulso.pe`,
      `DTSTAMP:${dtstamp}`,
      ...bloqueFecha(evento),
      `SUMMARY:${escaparTexto(evento.titulo)}`,
    );
    if (evento.estado === 'cancelado') lineas.push('STATUS:CANCELLED');
    if (evento.descripcion) lineas.push(`DESCRIPTION:${escaparTexto(evento.descripcion)}`);
    if (evento.ubicacion) lineas.push(`LOCATION:${escaparTexto(evento.ubicacion)}`);
    if (evento.enlace) lineas.push(`URL:${limpiarLinea(evento.enlace)}`);
    if (proyecto) {
      lineas.push(`CATEGORIES:${escaparTexto(proyecto.codigo || proyecto.nombre)}`);
      lineas.push(`X-ARTTRACKER-PROYECTO:${escaparTexto(proyecto.nombre)}`);
    }
    if (personas.length) lineas.push(`X-ARTTRACKER-RESPONSABLES:${escaparTexto(personas.join(', '))}`);
    const recordatorio = Number(evento.recordatorioMinutos) || 0;
    if (recordatorio > 0) lineas.push(
      'BEGIN:VALARM',
      `TRIGGER:${minutosTrigger(recordatorio)}`,
      'ACTION:DISPLAY',
      `DESCRIPTION:${escaparTexto(evento.titulo)}`,
      'END:VALARM',
    );
    lineas.push('END:VEVENT');
  }
  lineas.push('END:VCALENDAR');
  return `${lineas.map(plegarLinea).join(CRLF)}${CRLF}`;
}

export function nombreArchivoCalendario(vista, inicio, fin) {
  const rango = inicio === fin ? inicio : `${inicio}_${fin}`;
  return `arttracker-${vista}-${rango}.ics`.replace(/[^a-z0-9._-]/gi, '-').toLowerCase();
}
