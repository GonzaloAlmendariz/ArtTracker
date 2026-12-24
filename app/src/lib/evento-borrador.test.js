import test from 'node:test';
import assert from 'node:assert/strict';
import { camposEscritos, esBorrador, ID_BORRADOR } from './evento-borrador.js';

const contexto = {
  hoy: '2026-12-01', ahora: null, data: { feriados: [] },
  responsables: [{ id: 'a', nombre: 'Ana Prueba' }],
  proyectos: [{ id: 'p', nombre: 'Estudio Norte', codigo: 'NOR' }],
};
const base = { titulo: '', fecha: '2026-12-02', horaInicio: '09:00', horaFin: '10:00', responsableIds: [], proyectoId: '', recurrencia: null, recurrenciaDias: [] };

test('lo escrito manda sobre el día y la hora que ya estaban', () => {
  const { campos } = camposEscritos({ texto: 'Taller el viernes 15:00', base }, contexto);
  assert.equal(campos.fecha, '2026-12-04');
  assert.equal(campos.horaInicio, '15:00');
  assert.equal(campos.titulo, 'Taller');
});

test('sin fecha ni hora, se queda lo que se estaba mirando', () => {
  const { campos } = camposEscritos({ texto: 'Taller', base }, contexto);
  assert.equal(campos.fecha, '2026-12-02');
  assert.equal(campos.horaInicio, '09:00');
});

test('con dos días posibles se pregunta, y el que se toca vale', () => {
  const antes = camposEscritos({ texto: 'Taller el martes o jueves', base }, contexto);
  assert.equal(antes.opciones?.length, 2);
  const elegida = antes.opciones[1];
  const despues = camposEscritos({ texto: 'Taller el martes o jueves', base, elegida }, contexto);
  assert.equal(despues.opciones, null);
  assert.equal(despues.campos.fecha, elegida);
});

test('el borrador se reconoce entre los demás eventos', () => {
  assert.equal(esBorrador({ sourceKind: 'evento', sourceId: ID_BORRADOR }), true);
  assert.equal(esBorrador({ sourceKind: 'evento', sourceId: 'otro' }), false);
});

test('"todo el día" quita la hora que venía puesta', () => {
  for (const texto of ['Feria todo el día el lunes', 'Feria todo el día 5 de enero', 'Feria el 5 de enero todo el día']) {
    const { campos } = camposEscritos({ texto, base: { ...base, horaInicio: '09:00', horaFin: '10:00' } }, contexto);
    assert.deepEqual([campos.titulo, campos.horaInicio, campos.horaFin], ['Feria', '', ''], texto);
  }
});
