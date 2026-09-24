const test = require('node:test');
const assert = require('node:assert/strict');
const { safeExternalUrl } = require('./security.cjs');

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
