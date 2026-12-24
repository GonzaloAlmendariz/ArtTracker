import test from 'node:test';
import assert from 'node:assert/strict';
import {
  esEstado, notaDeBitacora, preguntaEscrita, traePiezaReservada, OPCIONES_ESTADO, proyectoDePregunta, puedeResponder, respuestasPorPregunta, respuestaValida, textoDeRespuesta,
} from './chat-estado.js';
import { textoLegible } from './chat-piezas.js';

test('/estado: proyecto del mensaje o del canal', () => {
  assert.ok(esEstado('/estado'));
  assert.ok(!esEstado('el /estado'));
  assert.equal(proyectoDePregunta('/estado', { canal: 'p:x1' }), 'x1');
  assert.equal(proyectoDePregunta('/estado @[Clima](proyecto:x2)', { canal: 'general' }), 'x2');
  assert.equal(proyectoDePregunta('/estado', { canal: 'general' }), null);
});

test('/estado: la tarjeta muestra la pregunta escrita', () => {
  assert.equal(preguntaEscrita('/estado ¿cómo va el libro de códigos?'), '¿Cómo va el libro de códigos?');
  assert.equal(preguntaEscrita('/estado @[Clima](proyecto:x2) ¿ya salió el piloto?'), '¿Ya salió el piloto?');
  assert.equal(preguntaEscrita('/estado ¿ya salió el piloto? @[Clima](proyecto:x2)'), '¿Ya salió el piloto?');
  assert.equal(preguntaEscrita('/estado @[Base limpia](entregable:x2/e1)'), '¿Cómo va Base limpia?');
  assert.equal(preguntaEscrita('/estado falta algo de @[Base limpia](entregable:x2/e1)?'), 'Falta algo de Base limpia?');
  for (const sin of ['/estado', '/estado  ', '/estado @[Clima](proyecto:x2)', '/estado ?']) assert.equal(preguntaEscrita(sin), null, sin);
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
  assert.equal(notaDeBitacora({ opcion: 'trabada', nota: 'esperando la base' }), '**Estado:** En espera. esperando la base (respondido en el chat)');
  const texto = textoDeRespuesta({ opcion: 'avance', nota: '', preguntaId: 'm1' });
  assert.equal(texto, '@[En avance](estado:m1/avance)');
  assert.equal(textoLegible(texto), 'En avance');
  const mapa = respuestasPorPregunta([{ id: 'm2', texto }, { id: 'm3', texto: 'hola' }]);
  assert.deepEqual(mapa.get('m1').map((r) => r.opcion), ['avance']);
});

test('las piezas de pendiente, propuesta y estado no van en un mensaje común', () => {
  assert.equal(traePiezaReservada('@[En avance](estado:m1/avance)'), true);
  assert.equal(traePiezaReservada('hola\n@[Pendiente](tarea:t1)'), true);
  assert.equal(traePiezaReservada('ver @[Propuesta](propuesta:x)'), true);
  assert.equal(traePiezaReservada('hola @[Ana](persona:r1) en @[Estudio](proyecto:p1)'), false);
  assert.equal(traePiezaReservada(undefined), false);
});
