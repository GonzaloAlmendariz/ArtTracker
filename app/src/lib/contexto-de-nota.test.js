import test from 'node:test';
import assert from 'node:assert/strict';
import { textoPlano } from './bitacora-format.js';
import { documentoATexto, textoADocumento } from './bitacora-richtext.js';
import { contextosEn, partesConContexto, sinAsteriscos, sinContexto } from './contexto-de-nota.js';

const dentro = (texto) => contextosEn(texto).map(({ i, l }) => texto.slice(i, i + l));

test('el contexto va de un asterisco al otro, o hasta el final del renglón', () => {
  assert.deepEqual(dentro('Bruno asume. * Rosa tiene exámenes. * Sigue igual.'), ['* Rosa tiene exámenes. *']);
  assert.deepEqual(dentro('* Rosa tiene exámenes * Bruno asume'), ['* Rosa tiene exámenes *']);
  assert.deepEqual(dentro('Bruno asume *Rosa tie\nOtra línea'), ['*Rosa tie']);
  assert.deepEqual(dentro('El informe 2025 *es del cliente* sigue'), ['*es del cliente*']);
  assert.deepEqual(dentro('- Rosa tiene exámenes *'), ['Rosa tiene exámenes *']);
});

test('viñetas, negritas y cuentas no son contexto', () => {
  for (const texto of ['* Revisar la base', 'Va **muy bien** todo', '3 * 4 * 5', '3*4', '*', 'nota* al pie', '*Trabajo de campo*\n- cierra el 17']) assert.deepEqual(contextosEn(texto), [], texto);
});

test('en blanco conserva el lugar de cada letra', () => {
  const texto = 'Bruno asume *Rosa no está* el informe';
  assert.equal(sinContexto(texto).length, texto.length);
  assert.equal(sinContexto(texto).indexOf('el informe'), texto.indexOf('el informe'));
});

test('al leerla no quedan asteriscos y al editarla vuelve igual', () => {
  const texto = 'Bruno asume. *Rosa tiene **dos** exámenes.*\n\n- Uno';
  assert.deepEqual(partesConContexto('a *b* c'), [{ texto: 'a ', contexto: false }, { texto: 'b', contexto: true }, { texto: ' c', contexto: false }]);
  assert.equal(sinAsteriscos('* Revisar la base'), '* Revisar la base');
  assert.equal(textoPlano('Bruno asume. *Rosa tiene exámenes.*'), 'Bruno asume. Rosa tiene exámenes.');
  assert.equal(documentoATexto(textoADocumento(texto)), texto);
});
