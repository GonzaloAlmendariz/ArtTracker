import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ignorarArchivosFuera } from './archivo-fuera.js';

test('soltar un archivo fuera del recuadro no lo abre en lugar de la app', () => {
  const oyentes = {};
  ignorarArchivosFuera({ addEventListener: (tipo, f) => { oyentes[tipo] = f; } });
  const suelta = (extra = {}) => {
    const evento = { dataTransfer: { types: ['Files'], dropEffect: 'copy' }, defaultPrevented: false, target: { closest: () => null }, preventDefault() { this.frenado = true; }, ...extra };
    oyentes.dragover(evento);
    oyentes.drop(evento);
    return Boolean(evento.frenado);
  };
  assert.equal(suelta(), true);
  // El recuadro ya lo recibió, un campo de archivo lo recibe solo, y mover filas no es un archivo.
  assert.equal(suelta({ defaultPrevented: true }), false);
  assert.equal(suelta({ target: { closest: () => ({}) } }), false);
  assert.equal(suelta({ dataTransfer: { types: ['text/plain'] } }), false);
});
