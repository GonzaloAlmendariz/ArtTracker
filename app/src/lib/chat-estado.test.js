import test from 'node:test';
import assert from 'node:assert/strict';
import {
  esEstado, notaDeBitacora, OPCIONES_ESTADO, proyectoDePregunta, puedeResponder, respuestasPorPregunta, respuestaValida, textoDeRespuesta,
} from './chat-estado.js';
import { textoLegible } from './chat-piezas.js';

test('/estado: proyecto del mensaje o del canal', () => {
  assert.ok(esEstado('/estado'));
  assert.ok(!esEstado('el /estado'));
  assert.equal(proyectoDePregunta('/estado', { canal: 'p:x1' }), 'x1');
  assert.equal(proyectoDePregunta('/estado @[Clima](proyecto:x2)', { canal: 'general' }), 'x2');
  assert.equal(proyectoDePregunta('/estado', { canal: 'general' }), null);
});

test('responden quienes lo tienen a cargo o coordinación', () => {
  const p = { responsableIds: ['r1'] };
  assert.ok(puedeResponder(p, { personaId: 'r1' }));
  assert.ok(!puedeResponder(p, { personaId: 'r2' }));
  assert.ok(puedeResponder(p, { coordinacion: true }));
});

test('respuesta: opciones, nota, bitácora y mensaje', () => {
  assert.deepEqual(OPCIONES_ESTADO.map((o) => o.etiqueta), ['En avance', 'En espera', 'Sin avance']);
  assert.match(respuestaValida({ opcion: 'otra' }).error, /Elige/);
  assert.deepEqual(respuestaValida({ opcion: 'trabada', nota: '  esperando   la base ' }), { opcion: 'trabada', nota: 'esperando la base' });
  assert.equal(notaDeBitacora({ opcion: 'trabada', nota: 'esperando la base' }), '**Estado (respondido en el chat):** En espera. esperando la base');
  const texto = textoDeRespuesta({ opcion: 'avance', nota: '', preguntaId: 'm1' });
  assert.equal(texto, '@[En avance](estado:m1/avance)');
  assert.equal(textoLegible(texto), 'En avance');
  const mapa = respuestasPorPregunta([{ id: 'm2', texto }, { id: 'm3', texto: 'hola' }]);
  assert.deepEqual(mapa.get('m1').map((r) => r.opcion), ['avance']);
});
