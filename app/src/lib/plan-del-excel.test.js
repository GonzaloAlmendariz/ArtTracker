import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fechasSinTrabajo, personasPorElegir } from './plan-del-excel.js';

const data = { proyectos: [], feriados: [{ fecha: '2027-03-08', nombre: 'Prueba' }] };

describe('plan-del-excel', () => {
  it('avisa de lo de un día que cae en fin de semana o feriado y ofrece el día de trabajo de antes y el de después', () => {
    const [fila, ...otras] = fechasSinTrabajo([
      { key: 'a', name: 'Entrega final', start: '2027-03-06', end: '2027-03-06' },
      { key: 'b', name: 'Campo', start: '2027-03-06', end: '2027-03-20' },
      { key: 'c', name: 'Fuera', start: '2027-03-06', end: '2027-03-06', include: false },
      { key: 'd', name: 'Normal', start: '2027-03-05', end: '2027-03-05' },
    ], data);
    assert.deepEqual(otras, []);
    // El lunes 8 es feriado: el siguiente día de trabajo es el martes 9.
    assert.equal(fila.key, 'a');
    assert.equal(fila.feriado, false);
    assert.deepEqual(fila.opciones, ['2027-03-05', '2027-03-09']);
  });
  it('pide solo a quien el Excel nombra y no está en el equipo', () => {
    const filas = [{ responsibleRaw: 'Campo' }, { responsibleRaw: 'Campo' }, { responsibleRaw: 'Rita' }, { responsibleRaw: 'Otra', include: false }, {}];
    assert.deepEqual(personasPorElegir(filas, { Rita: 'r1' }), [{ nombre: 'Campo', actividades: 2 }]);
  });
});
