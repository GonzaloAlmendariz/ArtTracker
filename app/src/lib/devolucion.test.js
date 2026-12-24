import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_DETALLE, alMarcarEnLaDevolucion, devolucionConPendientes, devolucionVacia, enunciadoYDetalle, limpiarMensaje, observacionesEscritas, repartirDevolucion } from './devolucion.js';
import { observacionesDeRonda } from './ciclo-a-la-vista.js';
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

test('lo que no se dio por resuelto abre la devolución siguiente', () => {
  const ronda = (observaciones) => normalizarRondas([{ enviadoEn: '2026-12-20T15:00:00Z', resultado: 'comentarios', cerradaEn: '2026-12-21T15:00:00Z', observaciones }])[0];
  const observado = observacionesDeRonda(ronda([
    { id: 'a', texto: 'Falta la fuente', detalle: 'En la tabla 3', estado: 'pendiente' },
    { id: 'b', texto: 'Corregir el título', estado: 'resuelta' },
    { id: 'c', texto: 'Revisar la muestra', estado: 'pendiente', atendidaEn: '2026-12-22T15:00:00Z' },
  ]));
  const inicial = devolucionConPendientes(observado);
  assert.deepEqual(observacionesEscritas(inicial.observaciones), [{ texto: 'Falta la fuente', detalle: 'En la tabla 3' }, { texto: 'Revisar la muestra' }]);
  assert.deepEqual(inicial.observaciones.map((o) => o.deRonda), [1, 1]);
  // Marcar con la lista abierta la quita; desmarcar la devuelve.
  const [a, b] = observado.puntos;
  const sinA = alMarcarEnLaDevolucion(inicial, a, 1);
  assert.deepEqual(sinA.observaciones.map((o) => o.texto), ['Revisar la muestra']);
  assert.deepEqual(alMarcarEnLaDevolucion(sinA, b, 1).observaciones.map((o) => o.texto), ['Revisar la muestra', 'Corregir el título']);
  // Sin nada pendiente, o sin lista que marcar, empieza vacía.
  assert.deepEqual(devolucionConPendientes(observacionesDeRonda(ronda([{ id: 'a', texto: 'Ya', estado: 'resuelta' }]))), devolucionVacia());
  assert.deepEqual(devolucionConPendientes(null), devolucionVacia());
});

test('los guiones bajo un número son su detalle, y el saludo con nombre va al mensaje', () => {
  const r = repartirDevolucion('Carla, gracias por el avance.\n1. Revisar la carátula\n2. Corregir las tablas\n- La base de la tabla 3\n- El total de la tabla 4\n3. Agregar la bibliografía');
  assert.equal(r.mensaje, 'Carla, gracias por el avance.');
  assert.deepEqual(r.observaciones.map((o) => o.texto), ['Revisar la carátula', 'Corregir las tablas', 'Agregar la bibliografía']);
  assert.equal(r.observaciones[1].detalle, '- La base de la tabla 3\n- El total de la tabla 4');
});

test('el borrador de una devolución pierde lo que se verificó mientras tanto', async () => {
  const { conBorradorDeDevolucion, mismaDevolucion, devolucionConPendientes } = await import('./devolucion.js');
  const punto = (id, resuelta) => ({ ids: [id], texto: `Punto ${id}`, detalle: '', resuelta });
  const antes = { marcable: true, ronda: 1, puntos: [punto('a', false), punto('b', false)] };
  const borrador = { mensaje: 'Hola', observaciones: [...devolucionConPendientes(antes).observaciones, { texto: 'Falta la base', detalle: '' }] };
  const ahora = { ...antes, puntos: [punto('a', true), punto('b', false)] };
  assert.deepEqual(conBorradorDeDevolucion(borrador, ahora).observaciones.map((o) => o.texto), ['Punto b', 'Falta la base']);
  assert.ok(mismaDevolucion(devolucionConPendientes(antes), devolucionConPendientes(antes)));
  assert.ok(!mismaDevolucion(borrador, devolucionConPendientes(antes)));
});
