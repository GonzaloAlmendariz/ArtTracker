import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_DETALLE, enunciadoYDetalle, limpiarMensaje, observacionesEscritas, repartirDevolucion } from './devolucion.js';
import { devolverConComentarios } from './mutators.js';
import { normalizarRondas, observacionesAVerificar } from './revision.js';

test('el saludo y la despedida van al mensaje, no a la lista', () => {
  assert.deepEqual(repartirDevolucion('Hola, Ana. Buen trabajo.\r\n\r\nFalta la hoja de etiquetas.\nFalta codificar 35 variables. En el apartado 3 falta casi todo.\n\nSaludos,\nEva'), {
    mensaje: 'Hola, Ana. Buen trabajo.\nSaludos,\nEva',
    observaciones: [
      { texto: 'Falta la hoja de etiquetas.', detalle: '' },
      { texto: 'Falta codificar 35 variables.', detalle: 'En el apartado 3 falta casi todo.' },
    ],
  });
});

test('las viñetas detallan el párrafo de arriba; tras un saludo, cada una es una observación', () => {
  assert.deepEqual(repartirDevolucion('Hay algunas que sería mejor cambiar:\n- la 15\n- la 80\n\nFaltaría quitar los nombres.').observaciones, [
    { texto: 'Hay algunas que sería mejor cambiar:', detalle: '- la 15\n- la 80' },
    { texto: 'Faltaría quitar los nombres.', detalle: '' },
  ]);
  assert.deepEqual(repartirDevolucion('Hola, estos son mis comentarios:\n- la hoja\n  - con etiquetas\n2) el libro'), {
    mensaje: 'Hola, estos son mis comentarios:',
    observaciones: [{ texto: 'la hoja', detalle: '- con etiquetas' }, { texto: 'el libro', detalle: '' }],
  });
});

test('un saludo solo no crea observaciones y lo largo no se pierde', () => {
  assert.deepEqual(repartirDevolucion('Hola, Ana.\nGracias por todo.').observaciones, []);
  const largo = `Falta esto. ${'Palabra '.repeat(1500).trim()}`;
  const { observaciones } = repartirDevolucion(largo);
  assert.ok(observaciones.every((o) => o.detalle.length <= MAX_DETALLE));
  assert.equal(observaciones.map((o) => `${o.texto} ${o.detalle}`.trim()).join(' '), largo);
});

test('se guarda el enunciado en una línea y el detalle con sus párrafos', () => {
  assert.deepEqual(observacionesEscritas([{ texto: ' Falta  la hoja ', detalle: 'Uno\n\nDos ' }, { texto: '', detalle: '' }, { texto: '', detalle: 'Solo detalle' }, 'De la API\ncon detalle']), [
    { texto: 'Falta la hoja', detalle: 'Uno\n\nDos' }, { texto: 'Solo detalle' }, { texto: 'De la API', detalle: 'con detalle' },
  ]);
  assert.equal(limpiarMensaje('  Hola \nAna '), 'Hola\nAna');
  assert.deepEqual(enunciadoYDetalle('Aprox. 3.5 casos'), { texto: 'Aprox. 3.5 casos', detalle: '' });
});

test('devolver guarda el mensaje aparte y cuenta solo la lista', () => {
  const d = { responsables: [], macros: [], micros: [], feriados: [], proyectos: [{ id: 'p', estado: 'ejecucion', etapas: [], insumos: [], entregables: [{ id: 'e', nombre: 'Base', fecha: '2026-12-22', estado: 'en_curso', rondas: [{ enviadoEn: '2026-12-22T10:00:00.000Z' }] }] }] };
  const e = devolverConComentarios({ proyectoId: 'p', entregableId: 'e', mensaje: 'Hola, Ana', observaciones: [{ texto: 'Falta la hoja', detalle: 'En el libro' }], plazo: '2026-12-23' })(d).proyectos[0].entregables[0];
  assert.equal(normalizarRondas(e.rondas)[0].comentarios, 'Falta la hoja');
  const v = observacionesAVerificar(e);
  assert.equal(v.mensaje, 'Hola, Ana');
  assert.deepEqual(v.observaciones, [{ id: 'o1', texto: 'Falta la hoja', detalle: 'En el libro', estado: 'pendiente' }]);
  // Solo el mensaje no devuelve nada.
  assert.equal(devolverConComentarios({ proyectoId: 'p', entregableId: 'e', mensaje: 'Hola' })(d), d);
});
