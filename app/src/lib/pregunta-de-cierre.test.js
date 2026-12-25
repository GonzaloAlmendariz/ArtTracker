import test from 'node:test';
import assert from 'node:assert/strict';
import { claveDePregunta, entregaPorConfirmar, preguntaDeMacro, responderCierre } from './pregunta-de-cierre.js';

const HOY = '2026-12-22';
const base = () => ({
  ajustes: { miResponsableId: 'r1' }, eventos: [], bitacora: [],
  responsables: [{ id: 'r1', nombre: 'Persona Uno', estado: 'activo' }],
  proyectos: [{ id: 'p1', nombre: 'Estudio', estado: 'ejecucion', entregables: [], etapas: [], riesgos: [], controles: [] }],
  macros: [
    { id: 'm1', proyectoId: 'p1', nombre: 'Diseño', inicio: '2026-12-01', fin: '2026-12-10', estado: 'en_curso', responsableIds: ['r1'] },
    { id: 'm2', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-12-14', fin: '2026-12-18', estado: 'hecha', responsableIds: ['r1'] },
  ],
  micros: [
    { id: 'b', proyectoId: 'p1', macroId: 'm1', nombre: 'Ajuste', fecha: '2026-12-09', dias: 1, estado: 'pendiente', responsableIds: ['r1'] },
    { id: 'a', proyectoId: 'p1', macroId: 'm1', nombre: 'Lectura', fecha: '2026-12-03', dias: 1, estado: 'pendiente', responsableIds: ['r1'] },
  ],
});
const p1 = (d) => d.proyectos[0];

test('se pregunta por un paso a la vez, el más antiguo, y queda el día real', () => {
  const data = base();
  const p = preguntaDeMacro(data, p1(data), 'm1', HOY);
  assert.equal(p.pregunta, '¿Se hizo "Lectura"?');
  const listo = responderCierre(p, '2026-12-04', HOY)(data);
  const lectura = listo.micros.find((m) => m.id === 'a');
  assert.equal(lectura.estado, 'hecha');
  assert.equal(lectura.realizacion.confirmadoEn, '2026-12-04T17:00:00.000Z');
  assert.equal(preguntaDeMacro(listo, p1(listo), 'm1', HOY).nombre, 'Ajuste');
  assert.equal(preguntaDeMacro(data, p1(data), 'm1', HOY, [claveDePregunta(p)]).nombre, 'Ajuste');
});

test('no pregunta por lo hecho, lo que espera ni lo que aún no vence', () => {
  const data = base();
  assert.equal(preguntaDeMacro(data, p1(data), 'm2', HOY), null);
  assert.equal(preguntaDeMacro(data, p1(data), 'm1', '2026-12-03'), null);
  for (const m of data.micros) m.espera = { de: 'Lucía', que: 'la base', desde: '2026-12-01' };
  assert.equal(preguntaDeMacro(data, p1(data), 'm1', HOY), null);
});

test('una entrega antigua se pregunta solo si el plan ya siguió', () => {
  const data = base();
  p1(data).entregables = [{ id: 'e1', nombre: 'Instrumento', fecha: '2026-12-11', estado: 'pendiente' }];
  const p = entregaPorConfirmar(data, p1(data), HOY);
  assert.equal(p.pregunta, '¿Ya se entregó "Instrumento"?');
  assert.equal(entregaPorConfirmar(data, p1(data), HOY, [claveDePregunta(p)]), null);
  const listo = p1(responderCierre(p, '2026-12-11', HOY)(data)).entregables[0];
  assert.equal(listo.estado, 'entregado');
  assert.equal(listo.transiciones.at(-1).fecha.slice(0, 10), '2026-12-11');
  data.macros[1].estado = 'en_curso';
  assert.equal(entregaPorConfirmar(data, p1(data), HOY), null);
});

test('sin borrador ni visto bueno no se ofrece darla por entregada', () => {
  const data = base();
  p1(data).entregables = [{ id: 'e1', nombre: 'Instrumento', fecha: '2026-12-11', estado: 'pendiente', microId: 'b' }];
  data.micros.unshift({ id: 'z', proyectoId: 'p1', macroId: 'm1', nombre: 'Borrador', fecha: '2026-12-08', dias: 1, estado: 'pendiente' });
  data.micros.find((m) => m.id === 'b').predecesoraClave = 'micro:z';
  assert.equal(entregaPorConfirmar(data, p1(data), HOY), null);
});
