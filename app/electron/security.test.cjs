const test = require('node:test');
const assert = require('node:assert/strict');
const { safeExternalUrl, safeGoogleIcalUrl, leerCalendarioExterno } = require('./security.cjs');

test('acepta únicamente destinos web explícitos sin credenciales', () => {
  assert.equal(safeExternalUrl('https://drive.google.com/file/d/abc'), 'https://drive.google.com/file/d/abc');
  assert.equal(safeExternalUrl('http://localhost:5199/qa'), 'http://localhost:5199/qa');
  assert.equal(safeExternalUrl('https://user:secret@example.com'), null);
});

test('rechaza protocolos ejecutables, rutas locales y entradas malformadas', () => {
  for (const value of ['javascript:alert(1)', 'file:///tmp/data', 'data:text/html,test', '//example.com', 'not a url']) {
    assert.equal(safeExternalUrl(value), null);
  }
});

test('calendario externo: solo iCal de calendar.google.com por https', () => {
  const buena = 'https://calendar.google.com/calendar/ical/ana%40ejemplo.com/private-abc/basic.ics';
  assert.equal(safeGoogleIcalUrl(buena), buena);
  for (const value of [
    'http://calendar.google.com/calendar/ical/x/basic.ics',
    'https://calendar.google.com.evil.com/calendar/ical/x/basic.ics',
    'https://evil.com/calendar/ical/x/basic.ics',
    'https://calendar.google.com/calendar/embed?src=x',
    'https://u:p@calendar.google.com/calendar/ical/x/basic.ics',
    'https://calendar.google.com:8443/calendar/ical/x/basic.ics',
    'file:///tmp/basic.ics',
  ]) assert.equal(safeGoogleIcalUrl(value), null, value);
});

test('calendario externo: no pide nada si la dirección no es válida y no lanza', async () => {
  let llamadas = 0;
  const falso = async () => { llamadas += 1; return { ok: true, text: async () => 'BEGIN:VCALENDAR' }; };
  assert.equal((await leerCalendarioExterno('https://evil.com/x.ics', { fetchImpl: falso })).ok, false);
  assert.equal(llamadas, 0);
  const bien = await leerCalendarioExterno('https://calendar.google.com/calendar/ical/x/private-y/basic.ics', { fetchImpl: falso });
  assert.equal(bien.ok, true);
  const roto = await leerCalendarioExterno('https://calendar.google.com/calendar/ical/x/private-y/basic.ics', { fetchImpl: async () => { throw new Error('red'); } });
  assert.deepEqual(roto, { ok: false, error: 'No se pudo conectar con Google Calendar.' });
});
