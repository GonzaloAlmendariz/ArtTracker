const test = require('node:test');
const assert = require('node:assert/strict');
const { MAX_CALENDAR_BYTES, safeCalendarName, validateCalendarExport } = require('./calendar-export.cjs');

test('acepta calendarios completos y sanea el nombre del archivo', () => {
  const content = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n';
  assert.equal(validateCalendarExport(content), content);
  assert.equal(safeCalendarName('Agenda: Pulso / julio'), 'agenda--pulso---julio.ics');
});

test('rechaza contenido incompleto, binario o demasiado grande', () => {
  assert.throws(() => validateCalendarExport('BEGIN:VCALENDAR\nEND:VCALENDAR\n'), /válido/);
  assert.throws(() => validateCalendarExport('BEGIN:VCALENDAR\r\n\0END:VCALENDAR\r\n'), /válido/);
  assert.throws(() => validateCalendarExport(`BEGIN:VCALENDAR\r\n${'x'.repeat(MAX_CALENDAR_BYTES)}END:VCALENDAR\r\n`), /5 MB/);
});
