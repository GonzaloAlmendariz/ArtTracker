const test = require('node:test');
const assert = require('node:assert/strict');
const { plantillaMenuContextual } = require('./menu-contextual.cjs');

const acciones = { reemplazar: () => {}, agregarAlDiccionario: () => {} };

test('una palabra mal escrita ofrece sus correcciones y agregarla al diccionario', () => {
  const plantilla = plantillaMenuContextual({
    misspelledWord: 'repsuestas', dictionarySuggestions: ['respuestas', 'repuestas'],
    isEditable: true, editFlags: { canCut: false, canCopy: false, canPaste: true },
  }, acciones);
  assert.deepEqual(plantilla.slice(0, 3).map((item) => item.label), ['respuestas', 'repuestas', 'Agregar "repsuestas" al diccionario']);
  assert.ok(plantilla.some((item) => item.role === 'paste' && item.enabled));
});

test('sin sugerencias lo dice, y en un texto que no se edita solo ofrece copiar lo seleccionado', () => {
  const sin = plantillaMenuContextual({ misspelledWord: 'qwrtz', dictionarySuggestions: [], isEditable: true, editFlags: {} }, acciones);
  assert.equal(sin[0].label, 'Sin sugerencias');
  assert.equal(sin[0].enabled, false);
  assert.deepEqual(plantillaMenuContextual({ isEditable: false, selectionText: 'hola' }, acciones).map((item) => item.role), ['copy']);
  assert.deepEqual(plantillaMenuContextual({ isEditable: false, selectionText: '' }, acciones), []);
});
