import test from 'node:test';
import assert from 'node:assert/strict';
import { gruposDeCelda, tiraDeDias } from './tira-dias.js';

const hoy = '2026-12-22'; // martes
const grupos = {
  atrasado: [{ clave: 'a', proyectoId: 'p1', fecha: '2026-12-10' }],
  hoy: [{ clave: 'b', proyectoId: 'p1', fecha: '2026-12-23' }, { clave: 'c', proyectoId: 'p1', fecha: hoy }],
  semana: [{ clave: 'd', proyectoId: 'p2', fecha: '2026-12-23' }, { clave: 'e', proyectoId: 'p1', fecha: '2026-12-28' }],
  sinFecha: [{ clave: 'f', proyectoId: 'p1', fecha: null }],
};

test('tiraDeDias: cada fila cae en una celda, sin fines de semana vacíos y con feriados', () => {
  const celdas = tiraDeDias(grupos, { hoy, feriados: new Map([['2026-12-25', 'Navidad']]) });
  assert.deepEqual(celdas.map((c) => [c.etiqueta, c.valor]), [
    ['Atrasado', 1], ['Hoy', 2], ['Mié 23', 1], ['Jue 24', 0], ['Vie 25', 0], ['Lun 28', 1], ['Sin fecha', 1],
  ]);
  assert.equal(celdas.find((c) => c.etiqueta === 'Vie 25').feriado, 'Navidad');
  assert.deepEqual(celdas.find((c) => c.id === 'hoy').proyectos, ['p1']);
  assert.equal(celdas.reduce((n, c) => n + c.valor, 0), 6);
});

test('tiraDeDias: un sábado con algo sí sale; sin nada atrasado ni sin fecha, no hay celda', () => {
  const celdas = tiraDeDias({ semana: [{ clave: 'x', fecha: '2026-12-26' }] }, { hoy });
  assert.deepEqual(celdas.map((c) => c.id), ['hoy', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-28']);
});

test('gruposDeCelda: deja solo lo del día elegido; lo que está en curso va en su celda', () => {
  assert.deepEqual(gruposDeCelda(grupos, '2026-12-28').semana.map((i) => i.clave), ['e']);
  assert.deepEqual(gruposDeCelda(grupos, '2026-12-28').hoy, []);
  assert.equal(gruposDeCelda({ curso: [{ clave: 'z', orden: '2027-01-05' }] }, 'curso').curso.length, 1);
  const celdas = tiraDeDias({ hoy: [{ clave: 'a' }], curso: [{ clave: 'z' }], semana: [] }, { hoy: '2026-12-23' });
  assert.deepEqual(celdas.slice(0, 2).map((c) => [c.id, c.valor]), [['hoy', 1], ['curso', 1]]);
  assert.equal(gruposDeCelda(grupos, null), grupos);
});
