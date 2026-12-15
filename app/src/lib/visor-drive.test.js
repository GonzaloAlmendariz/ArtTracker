import test from 'node:test';
import assert from 'node:assert/strict';
import { claseDeArchivo, urlAbrirEnDrive, urlVistaPrevia } from './visor-drive.js';

test('la vista previa usa Docs para documentos de Google y Drive para el resto', () => {
  assert.equal(urlVistaPrevia({ id: 'abcdefghij12', nombre: 'Informe.docx' }), 'https://drive.google.com/file/d/abcdefghij12/preview');
  assert.equal(urlVistaPrevia({ id: 'abcdefghij12', enlace: 'https://docs.google.com/document/d/abcdefghij12/edit?usp=drivesdk' }), 'https://docs.google.com/document/d/abcdefghij12/preview');
  assert.equal(urlVistaPrevia({ nombre: 'sin id' }), null);
  assert.equal(urlVistaPrevia({ id: 'malo/../x' }), null);
  assert.equal(urlVistaPrevia(null), null);
});

test('abrir en Drive usa el enlace guardado o arma uno con el id', () => {
  assert.equal(urlAbrirEnDrive({ id: 'abcdefghij12', modificado: '2026-12-01T00:00:00Z', enlace: 'https://drive.google.com/file/d/abcdefghij12/view' }), 'https://drive.google.com/file/d/abcdefghij12/view');
  assert.equal(urlAbrirEnDrive({ id: 'abcdefghij12' }), 'https://drive.google.com/file/d/abcdefghij12/view');
  assert.equal(urlAbrirEnDrive({ enlace: 'https://otro.com/x' }), null);
});

test('la clase del archivo sale de su nombre', () => {
  assert.equal(claseDeArchivo('Informe final.PDF'), 'PDF');
  assert.equal(claseDeArchivo('Instrumento v3.docx'), 'Word');
  assert.equal(claseDeArchivo('base.xlsx'), 'Excel');
  assert.equal(claseDeArchivo('sin extensión'), null);
});
