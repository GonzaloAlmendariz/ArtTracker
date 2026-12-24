import test from 'node:test';
import assert from 'node:assert/strict';
import { crucesAlMover, diasOcupados } from './cruces.js';

const micro = (id, fecha, mas = {}) => ({ id, nombre: id, proyectoId: 'p1', macroId: 'm1', fecha, dias: 1, responsableIds: ['a'], ...mas });
const datos = (micros, mas = {}) => ({ proyectos: [{ id: 'p1', estado: 'iniciado' }, { id: 'p2', estado: 'iniciado' }], macros: [{ id: 'm1', proyectoId: 'p1', inicio: '2027-02-01', fin: '2027-02-12' }], micros, ajustes: {}, feriados: [], ...mas });

test('dice con qué se cruza, también en otro proyecto, y el primer día libre', () => {
  const piloto = micro('Piloto', '2027-02-01');
  const d = datos([piloto, micro('Base', '2027-02-04', { proyectoId: 'p2', macroId: null }), micro('Acta', '2027-02-05')]);
  const r = crucesAlMover(d, piloto, { fecha: '2027-02-04' });
  assert.deepEqual(r.cruces, [{ responsableId: 'a', nombres: ['Base'] }]);
  assert.equal(r.libre, '2027-02-08'); // el 5 está Acta y siguen sábado y domingo
});

test('no cuenta lo hecho, lo de otra persona ni el cruce que ya tenía', () => {
  const piloto = micro('Piloto', '2027-02-03', { dias: 2 });
  const d = datos([piloto, micro('Hecha', '2027-02-05', { estado: 'hecha' }), micro('Otra', '2027-02-05', { responsableIds: ['b'] }), micro('Previa', '2027-02-04')]);
  assert.deepEqual(crucesAlMover(d, piloto, { fecha: '2027-02-04' }).cruces, []);
  assert.equal(diasOcupados(d, ['a'], ['Piloto']).size, 1);
});

test('no ofrece un día fuera de su macro', () => {
  const piloto = micro('Piloto', '2027-02-01');
  const d = datos([piloto, micro('Cierre', '2027-02-12')]);
  const r = crucesAlMover(d, piloto, { fecha: '2027-02-12' });
  assert.equal(r.cruces.length, 1);
  assert.equal(r.libre, null);
});
