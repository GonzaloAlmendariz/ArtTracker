import test from 'node:test';
import assert from 'node:assert/strict';
import { fechasProbables, riesgosDeCascada } from './cascada.js';
import { moverCadenaAContinuacion } from './mutators.js';
import { calcularAtenciones } from './attention.js';

// Juventud Activa, 2 oct: la aprobación del instrumento espera al equipo
// investigador; después van las impresiones (internas) y la capacitación del
// miércoles 7 (oficial, importada del cronograma del cliente).
const base = (espera = { de: 'Equipo investigador', que: 'Aprobación del instrumento final', desde: '2026-10-02', hasta: '2026-10-05' }) => ({
  proyectos: [{ id: 'p-sa', nombre: 'Juventud Activa', estado: 'ejecucion', entregables: [], riesgos: [], controles: [], controlHistorial: [] }],
  responsables: [{ id: 'r-g', nombre: 'Gonzalo' }],
  macros: [
    { id: 'm-edicion', proyectoId: 'p-sa', nombre: 'Edición final de cuestionario post piloto', inicio: '2026-10-02', fin: '2026-10-05', estado: 'en_curso', responsableIds: ['r-g'] },
    { id: 'm-impresion', proyectoId: 'p-sa', nombre: 'Fotocopias e impresiones para campo', inicio: '2026-10-05', fin: '2026-10-06', estado: 'pendiente', responsableIds: ['r-g'], predecesoraClave: 'micro:mi-aprobacion', oficial: false },
    { id: 'm-capacitacion', proyectoId: 'p-sa', nombre: 'Capacitación del equipo de campo', inicio: '2026-10-07', fin: '2026-10-07', estado: 'pendiente', evento: true, oficial: true, responsableIds: ['r-g'], predecesoraClave: 'macro:m-impresion' },
  ],
  micros: [
    { id: 'mi-aprobacion', proyectoId: 'p-sa', macroId: 'm-edicion', nombre: 'Aprobación del equipo investigador', fecha: '2026-10-02', dias: 1, estado: 'pendiente', responsableIds: ['r-g'], espera },
  ],
  bitacora: [], eventos: [], oportunidades: [],
});

test('una espera hasta el lunes empuja las impresiones y deja la capacitación del miércoles en riesgo', () => {
  const probables = fechasProbables(base(), 'p-sa', '2026-10-02');
  assert.equal(probables.get('micro:mi-aprobacion').fin, '2026-10-05');
  assert.equal(probables.get('micro:mi-aprobacion').motivo, 'espera');
  assert.deepEqual([probables.get('macro:m-impresion').inicio, probables.get('macro:m-impresion').fin], ['2026-10-06', '2026-10-07']);
  assert.equal(probables.get('macro:m-capacitacion').inicio, '2026-10-09', 'el 8 es feriado');

  const [riesgo] = riesgosDeCascada(base(), 'p-sa', '2026-10-02');
  assert.equal(riesgo.clave, 'macro:m-capacitacion');
  assert.equal(riesgo.margen, -1);
  assert.equal(riesgo.causa.nombre, 'Aprobación del equipo investigador');
  assert.deepEqual(riesgo.porMover.map((p) => p.clave), ['macro:m-impresion']);
});

test('la alerta dice qué se pasa y por qué', () => {
  const alerta = calcularAtenciones(base(), '2026-10-02', { ahora: null }).find((i) => i.tipo === 'cascada');
  assert.equal(alerta.titulo, 'Se pasa: Capacitación del equipo de campo');
  assert.equal(alerta.prioridad, 'critica');
  assert.equal(alerta.detalle, '"Aprobación del equipo investigador" espera a Equipo investigador hasta el 5 oct. Por eso, "Capacitación del equipo de campo" del 7 oct se pasa 1 día hábil.');
  assert.equal(alerta.target.path, '/proyectos/p-sa/plan-trabajo?actividad=macro%3Am-impresion');
});

test('si la aprobación llega a primera hora del lunes, las impresiones caben y la capacitación queda sin margen', () => {
  const data = base();
  data.micros[0].momento = 'primera_hora';
  const [riesgo] = riesgosDeCascada(data, 'p-sa', '2026-10-02');
  assert.equal(riesgo.margen, 0);
  assert.equal(calcularAtenciones(data, '2026-10-02', { ahora: null }).find((i) => i.tipo === 'cascada').titulo, 'Sin margen: Capacitación del equipo de campo');
});

test('sin atraso no hay alerta', () => {
  assert.deepEqual(riesgosDeCascada(base(null), 'p-sa', '2026-10-02'), []);
  const llego = base({ de: 'Equipo investigador', que: 'Aprobación', desde: '2026-10-02', llegoEn: '2026-10-02' });
  assert.deepEqual(riesgosDeCascada(llego, 'p-sa', '2026-10-02'), []);
});

test('"Mover a continuación" corre lo interno y no toca lo oficial', () => {
  const movido = moverCadenaAContinuacion({ proyectoId: 'p-sa', clave: 'macro:m-capacitacion', hoy: '2026-10-02' })(base());
  const impresion = movido.macros.find((m) => m.id === 'm-impresion');
  assert.deepEqual([impresion.inicio, impresion.fin], ['2026-10-06', '2026-10-07']);
  assert.equal(movido.macros.find((m) => m.id === 'm-capacitacion').inicio, '2026-10-07');
});
