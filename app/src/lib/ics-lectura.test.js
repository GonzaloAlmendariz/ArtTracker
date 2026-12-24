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

const evento = (...lineas) => ['BEGIN:VEVENT', 'UID:x@ejemplo', 'SUMMARY:Comité', ...lineas, 'END:VEVENT'].join('\r\n');
const fechas = (texto, desde, hasta) => leerIcs(texto, { desde, hasta }).map((e) => e.fechaInicio);

test('leerIcs: una serie que empezó hace años sigue saliendo', () => {
  assert.deepEqual(
    fechas(evento('DTSTART;TZID=America/Lima:20230102T090000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'), '2026-12-21', '2026-12-23'),
    ['2026-12-21', '2026-12-22', '2026-12-23'],
  );
  assert.deepEqual(fechas(evento('DTSTART;VALUE=DATE:19650310', 'RRULE:FREQ=YEARLY'), '2027-01-01', '2027-12-31'), ['2027-03-10']);
  assert.deepEqual(fechas(evento('DTSTART;VALUE=DATE:20261201', 'RRULE:FREQ=DAILY;COUNT=5'), '2026-12-04', '2026-12-31'), ['2026-12-04', '2026-12-05']);
  // De lunes a viernes: el 5 y el 6 de diciembre son fin de semana.
  assert.deepEqual(fechas(evento('DTSTART;VALUE=DATE:20261201', 'RRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR;COUNT=6'), '2026-12-03', '2026-12-31'), ['2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08']);
});

test('leerIcs: cada mes, y cada dos semanas en varios días', () => {
  const cada = (regla, inicio = '20261215') => fechas(evento(`DTSTART;TZID=America/Lima:${inicio}T090000`, `RRULE:${regla}`), '2026-12-01', '2027-03-31');
  assert.deepEqual(cada('FREQ=MONTHLY'), ['2026-12-15', '2027-01-15', '2027-02-15', '2027-03-15']);
  assert.deepEqual(cada('FREQ=MONTHLY;BYDAY=3TU'), ['2026-12-15', '2027-01-19', '2027-02-16', '2027-03-16']);
  assert.deepEqual(cada('FREQ=MONTHLY;BYDAY=-1FR', '20261225'), ['2026-12-25', '2027-01-29', '2027-02-26', '2027-03-26']);
  // Así lo manda Outlook: el tercer martes, y el último día de trabajo.
  assert.deepEqual(cada('FREQ=MONTHLY;BYDAY=TU;BYSETPOS=3'), ['2026-12-15', '2027-01-19', '2027-02-16', '2027-03-16']);
  assert.deepEqual(cada('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', '20261231'), ['2026-12-31', '2027-01-29', '2027-02-26', '2027-03-31']);
  // Empieza un miércoles: el lunes siguiente cae en la semana que se salta.
  assert.deepEqual(cada('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=4', '20261216'), ['2026-12-16', '2026-12-28', '2026-12-30', '2027-01-11']);
});

test('leerIcs: la hora de otro país se pasa a la de Lima, y el recordatorio no cambia el título', () => {
  const [uno, dos] = leerIcs(evento(
    'DTSTART;TZID=America/New_York:20270311T100000', 'DTEND;TZID=America/New_York:20270311T110000', 'RRULE:FREQ=WEEKLY;COUNT=2',
    'BEGIN:VALARM', 'ACTION:EMAIL', 'SUMMARY:Alarm notification', 'TRIGGER:-PT10M', 'END:VALARM',
  ));
  assert.deepEqual([uno.titulo, uno.horaInicio, uno.horaFin], ['Comité', '10:00', '11:00']);
  assert.equal(dos.horaInicio, '09:00', 'el 14 de marzo allá cambia la hora');
});

test('leerIcs: la fecha cancelada de una serie no sale', () => {
  const serie = evento('DTSTART;TZID=America/Lima:20261207T090000', 'RRULE:FREQ=WEEKLY;COUNT=3');
  const cancelada = evento('RECURRENCE-ID;TZID=America/Lima:20261214T090000', 'DTSTART;TZID=America/Lima:20261214T090000', 'STATUS:CANCELLED');
  assert.deepEqual(fechas(`${serie}\r\n${cancelada}`), ['2026-12-07', '2026-12-21']);
});

test('leerIcs: lo de otra zona sale en su día de Lima, sin final y en el último día pedido', () => {
  const [sinFinal] = leerIcs(evento('DTSTART;TZID=Pacific/Honolulu:20261223T233000'));
  assert.deepEqual([sinFinal.fechaInicio, sinFinal.fechaFin, sinFinal.horaInicio], ['2026-12-24', '2026-12-24', '04:30']);
  // Las 9:00 del 24 en Tokio son las 19:00 del 23 en Lima.
  const diario = evento('DTSTART;TZID=Asia/Tokyo:20261201T090000', 'DTEND;TZID=Asia/Tokyo:20261201T100000', 'RRULE:FREQ=DAILY');
  const [ultimo] = leerIcs(diario, { desde: '2026-12-23', hasta: '2026-12-23' });
  assert.deepEqual([ultimo.fechaInicio, ultimo.horaInicio, ultimo.horaFin], ['2026-12-23', '19:00', '20:00']);
});

test('un evento con una fecha o una hora que no existe no llega al calendario', () => {
  const con = (inicio) => leerIcs(`BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:x\nDTSTART:${inicio}\nSUMMARY:Prueba\nEND:VEVENT\nEND:VCALENDAR`);
  for (const malo of ['20261301', '20270229', '20261224T250000']) assert.deepEqual(con(malo), [], malo);
  assert.equal(con('20261224T090000')[0].horaInicio, '09:00');
});
