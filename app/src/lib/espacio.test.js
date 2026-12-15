import test from 'node:test';
import assert from 'node:assert/strict';
import { actualizarEspacio, espacioPublico, leerEspacio, nombreTipoCliente, opcionesTipoCliente } from './espacio.js';

test('sin ajustes, el espacio trae los valores de partida', () => {
  const e = leerEspacio({});
  assert.equal(e.organizacion, 'Pulso');
  assert.deepEqual(e.tiposCliente.map((t) => t.id), ['interno', 'externo']);
  assert.equal(e.plantillaCierre.length, 4);
  assert.equal(e.equipoAbierto, false);
});

test('actualizar guarda solo lo que cambia y conserva lo desconocido', () => {
  const d = actualizarEspacio({ organizacion: '  Acme  ', tiposCliente: [{ nombre: 'Público' }, { nombre: 'Privado' }, { nombre: 'Público' }] })({ ajustes: { espacio: { otro: 1 } } });
  assert.equal(d.ajustes.espacio.otro, 1);
  assert.equal(leerEspacio(d).organizacion, 'Acme');
  assert.deepEqual(leerEspacio(d).tiposCliente, [{ id: 'publico', nombre: 'Público' }, { id: 'privado', nombre: 'Privado' }]);
  assert.equal(leerEspacio(d).metodologia, 'Pulso');
});

test('el tipo de cliente de un proyecto se lee aunque ya no esté en la lista', () => {
  const d = actualizarEspacio({ tiposCliente: [{ nombre: 'Público' }] })({});
  assert.equal(nombreTipoCliente(d, 'publico'), 'Público');
  assert.equal(nombreTipoCliente(d, 'interno'), 'Interno');
  assert.deepEqual(opcionesTipoCliente(d, 'interno').map((t) => t.id), ['publico', 'interno']);
});

test('lo público del espacio no lleva la plantilla ni el interruptor', () => {
  assert.deepEqual(Object.keys(espacioPublico({})).sort(), ['estadoSemanal', 'jornada', 'metodologia', 'organizacion', 'plantillaObservaciones', 'tiposCliente', 'tiposEntregable']);
});
