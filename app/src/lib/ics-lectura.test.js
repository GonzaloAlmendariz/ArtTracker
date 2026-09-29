import test from 'node:test';
import assert from 'node:assert/strict';
import { direccionOculta, esDireccionGoogleCalendar, leerIcs } from './ics-lectura.js';

// Calendario armado a mano (no son datos de nadie).
const ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'BEGIN:VEVENT',
  'UID:uno@ejemplo',
  'DTSTART:20261005T140000Z',
  'DTEND:20261005T150000Z',
  'SUMMARY:Llamada con\\, el cliente',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:dos@ejemplo',
  'DTSTART;VALUE=DATE:20261010',
  'DTEND;VALUE=DATE:20261012',
  'SUMMARY:Viaje a Arequipa con un título largo que Google pliega en varias l',
  ' íneas del archivo',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:serie@ejemplo',
  'DTSTART;TZID=America/Lima:20261005T090000',
  'DTEND;TZID=America/Lima:20261005T093000',
  'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20261021T235959Z',
  'EXDATE;TZID=America/Lima:20261007T090000',
  'SUMMARY:Reunión de equipo',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:serie@ejemplo',
  'RECURRENCE-ID;TZID=America/Lima:20261012T090000',
  'DTSTART;TZID=America/Lima:20261012T110000',
  'DTEND;TZID=America/Lima:20261012T113000',
  'SUMMARY:Reunión de equipo (movida)',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:cancelado@ejemplo',
  'DTSTART;VALUE=DATE:20261006',
  'STATUS:CANCELLED',
  'SUMMARY:No va',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

test('leerIcs: hora UTC pasada a Lima, texto desescapado', () => {
  const [llamada] = leerIcs(ICS).filter((e) => e.id.includes('uno@'));
  assert.equal(llamada.titulo, 'Llamada con, el cliente');
  assert.equal(llamada.fechaInicio, '2026-10-05');
  assert.equal(llamada.horaInicio, '09:00');
  assert.equal(llamada.horaFin, '10:00');
});

test('leerIcs: todo el día con fin exclusivo y línea plegada', () => {
  const [viaje] = leerIcs(ICS).filter((e) => e.id.includes('dos@'));
  assert.equal(viaje.todoElDia, true);
  assert.equal(viaje.fechaInicio, '2026-10-10');
  assert.equal(viaje.fechaFin, '2026-10-11');
  assert.match(viaje.titulo, /varias líneas del archivo$/);
});

test('leerIcs: serie semanal con fecha excluida y ocurrencia movida', () => {
  const serie = leerIcs(ICS).filter((e) => e.id.includes('serie@'));
  assert.deepEqual(serie.map((e) => `${e.fechaInicio} ${e.horaInicio}`), [
    '2026-10-05 09:00', // lunes
    '2026-10-12 11:00', // movida
    '2026-10-14 09:00',
    '2026-10-19 09:00',
    '2026-10-21 09:00',
  ]);
});

test('leerIcs: cancelados fuera y ventana desde/hasta', () => {
  const todos = leerIcs(ICS);
  assert.equal(todos.some((e) => e.titulo === 'No va'), false);
  const ventana = leerIcs(ICS, { desde: '2026-10-11', hasta: '2026-10-13' });
  assert.deepEqual(ventana.map((e) => e.titulo), ['Viaje a Arequipa con un título largo que Google pliega en varias líneas del archivo', 'Reunión de equipo (movida)']);
});

test('leerIcs: texto vacío o roto no lanza', () => {
  assert.deepEqual(leerIcs(''), []);
  assert.deepEqual(leerIcs('BEGIN:VEVENT\nDTSTART:basura\nEND:VEVENT'), []);
});

test('esDireccionGoogleCalendar: solo https de calendar.google.com/calendar/ical/…ics', () => {
  assert.equal(esDireccionGoogleCalendar('https://calendar.google.com/calendar/ical/ana%40ejemplo.com/private-abc/basic.ics'), true);
  assert.equal(esDireccionGoogleCalendar('http://calendar.google.com/calendar/ical/x/basic.ics'), false);
  assert.equal(esDireccionGoogleCalendar('https://evil.com/calendar/ical/x/basic.ics'), false);
  assert.equal(esDireccionGoogleCalendar('https://calendar.google.com.evil.com/calendar/ical/x/basic.ics'), false);
  assert.equal(esDireccionGoogleCalendar('no es una url'), false);
});

test('direccionOculta: nunca muestra la parte secreta', () => {
  const texto = direccionOculta('https://calendar.google.com/calendar/ical/ana%40ejemplo.com/private-abc123/basic.ics');
  assert.equal(texto, 'Google Calendar de ana@ejemplo.com');
  assert.equal(texto.includes('abc123'), false);
});

test('guardarCalendarioExterno: guarda solo direcciones de Google y se puede quitar', async () => {
  const { guardarCalendarioExterno } = await import('./mutators.js');
  const buena = 'https://calendar.google.com/calendar/ical/ana%40ejemplo.com/private-abc/basic.ics';
  const con = guardarCalendarioExterno(` ${buena} `)({ ajustes: { miResponsableId: 'r1' } });
  assert.equal(con.ajustes.calendarioExternoUrl, buena);
  assert.equal(con.ajustes.miResponsableId, 'r1');
  assert.equal('calendarioExternoUrl' in guardarCalendarioExterno('https://evil.com/x.ics')(con).ajustes, false);
  assert.equal('calendarioExternoUrl' in guardarCalendarioExterno('')(con).ajustes, false);
});
