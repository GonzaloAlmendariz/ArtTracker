import test from 'node:test';
import assert from 'node:assert/strict';
import { hayAlgoAMedias, reportePorEscribir } from './recordatorio-reporte.js';
import { actualizarEspacio, leerEspacio } from './espacio.js';

const lima = (dia, hora) => new Date(`${dia}T${hora}:00-05:00`);
const base = { ajustes: {}, bitacora: [], responsables: [], proyectos: [] };

test('el recordatorio sale a las 4:30 p. m. de Lima, no antes', () => {
  assert.equal(reportePorEscribir(base, lima('2027-01-12', '16:29')), null);
  assert.equal(reportePorEscribir(base, lima('2027-01-12', '16:30')), '2027-01-12');
});

test('de madrugada sigue faltando el del día anterior', () => {
  assert.equal(reportePorEscribir(base, lima('2027-01-13', '01:00')), '2027-01-12');
});

test('no sale si ya está escrito, en fin de semana, en feriado o apagado', () => {
  const escrito = { ...base, bitacora: [{ tipo: 'reporte', fecha: '2027-01-12', texto: 'Listo' }] };
  assert.equal(reportePorEscribir(escrito, lima('2027-01-12', '17:00')), null);
  assert.equal(reportePorEscribir(base, lima('2027-01-16', '17:00')), null);
  assert.equal(reportePorEscribir(base, lima('2026-12-25', '17:00')), null);
  const apagado = actualizarEspacio({ reporteDia: { aviso: false, hora: '16:30' } })(base);
  assert.equal(reportePorEscribir(apagado, lima('2027-01-12', '17:00')), null);
});

test('la hora se cambia en Ajustes; una inválida vuelve a las 4:30', () => {
  const tarde = actualizarEspacio({ reporteDia: { aviso: true, hora: '18:00' } })(base);
  assert.equal(reportePorEscribir(tarde, lima('2027-01-12', '17:00')), null);
  assert.equal(leerEspacio({ ajustes: { espacio: { reporteDia: { hora: '99:99' } } } }).reporteDia.hora, '16:30');
});

test('espera si hay un diálogo abierto o un campo con el cursor', () => {
  const documento = (dialogo, activo) => ({
    querySelector: () => (dialogo ? {} : null),
    activeElement: { matches: (selector) => selector.split(', ').includes(activo) },
  });
  assert.equal(hayAlgoAMedias(documento(true, 'body')), true);
  assert.equal(hayAlgoAMedias(documento(false, 'textarea')), true);
  assert.equal(hayAlgoAMedias(documento(false, 'button')), false);
});
