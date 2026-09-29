import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicarMarcas, lineasParaSeguir, notasConMarcas } from './marcas-de-nota.js';
import { compromisosDeEntrada } from './compromisos.js';
import { reunionesPorAgendar } from './reuniones.js';

const NOTA = [
  '@[Ana](persona:r-1) @[Finalizar](accion:finalizar) informe para el @[2 oct](fecha:2026-10-02).',
  '',
  '@[Beto](persona:r-2) Ya se envió la base y estamos a la espera de su respuesta, antes del @[3 oct](fecha:2026-10-03).',
  '',
  'Mañana @[30 set](fecha:2026-09-30) es la reunión de retroalimentación a las 3pm.',
  '',
  '@[Ana](persona:r-1) En la reunión intersemanal del @[12 oct](fecha:2026-10-12) mencionarles el riesgo.',
  '',
  '@[Ana](persona:r-1) revisar la base de @[Encuestas](macro:ma-1) para el @[6 oct](fecha:2026-10-06).',
].join('\n');

test('las líneas para seguir llegan con su destino propuesto', () => {
  const filas = lineasParaSeguir([{ proyectoId: 'p-1', texto: NOTA }]);
  assert.deepEqual(filas.map((fila) => [fila.id, fila.destino]), [
    ['p-1:0', 'compromiso'], ['p-1:2', 'esperando'], ['p-1:4', 'evento'], ['p-1:6', 'tema'], ['p-1:8', 'plan'],
  ]);
});

test('al confirmar, la marca se agrega sin cambiar el texto ni el número de líneas', () => {
  const marcado = aplicarMarcas(NOTA, new Map([[0, 'compromiso'], [2, 'esperando'], [4, 'evento'], [6, 'tema']]), { hoy: '2026-09-29' });
  const lineas = marcado.split('\n');
  assert.equal(lineas.length, NOTA.split('\n').length);
  assert.ok(lineas[0].startsWith('- [ ] @[Ana](persona:r-1)'));
  assert.ok(lineas[2].endsWith('@[esperando](estado:esperando@2026-09-29)'));
  assert.ok(lineas[4].startsWith('**Reunión acordada:** Mañana'));
  assert.ok(lineas[6].startsWith('**Tema para reunión:** @[Ana]'));
  assert.equal(lineas[8], NOTA.split('\n')[8]);
  // Lo marcado lo leen los que ya existían: compromisos y reuniones por agendar.
  const compromisos = compromisosDeEntrada({ id: 'e-1', proyectoId: 'p-1', fecha: '2026-09-29', texto: marcado });
  assert.equal(compromisos.length, 2);
  assert.equal(compromisos[1].cierre.valor, 'esperando');
  const agendar = reunionesPorAgendar({ bitacora: [{ id: 'e-1', proyectoId: 'p-1', fecha: '2026-09-29', texto: marcado }], eventos: [] }, 'p-1');
  assert.equal(agendar.length, 1);
});

test('notasConMarcas solo toca las notas y líneas elegidas, y nunca las que van al plan', () => {
  const notas = [{ proyectoId: 'p-1', texto: NOTA }, { proyectoId: 'p-2', texto: 'sin cambios' }];
  const resultado = notasConMarcas(notas, new Map([['p-1:0', 'compromiso'], ['p-1:8', 'plan'], ['p-1:6', 'nada']]), { hoy: '2026-09-29' });
  assert.ok(resultado[0].texto.split('\n')[0].startsWith('- [ ] '));
  assert.equal(resultado[0].texto.split('\n')[8], NOTA.split('\n')[8]);
  assert.equal(resultado[0].texto.split('\n')[6], NOTA.split('\n')[6]);
  assert.equal(resultado[1], notas[1]);
});

test('una línea con verbo que cita el plan es un compromiso sobre eso, no algo nuevo para el plan', () => {
  const [fila] = lineasParaSeguir([{ proyectoId: 'p-1', texto: '@[Ana](persona:r-1) @[Preparar](accion:preparar) el @[Campo](macro:ma-1) para el @[2 oct](fecha:2026-10-02)' }]);
  assert.equal(fila.destino, 'compromiso');
  assert.equal(fila.accion.efecto, 'iniciar');
});

test('una línea numerada queda como casilla sin el número', () => {
  assert.equal(aplicarMarcas('1. @[Ana](persona:r-2) revisar', new Map([[0, 'compromiso']]), { hoy: '2026-09-29' }), '- [ ] @[Ana](persona:r-2) revisar');
});
