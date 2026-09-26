import test from 'node:test';
import assert from 'node:assert/strict';
import {
  coincideConConsulta, gruposDelSelector, opcionesEnOrden, registrarReciente,
} from './selector-objeto.js';

const proyectos = [
  { id: 'p-sat', codigo: 'SAT-2026', nombre: 'Encuesta de satisfacción', cliente: 'Municipalidad de Lima', estado: 'ejecucion' },
  { id: 'p-dig', codigo: 'DIG-2026', nombre: 'Hábitos digitales', cliente: 'Fundación Norte', estado: 'planificacion' },
  { id: 'p-soc', codigo: 'SOC-2026', nombre: 'Evaluación social', estado: 'iniciado' },
  { id: 'p-cli', codigo: 'CLI-2025', nombre: 'Diagnóstico de clima', estado: 'finalizado' },
  { id: 'p-leg', codigo: 'ACT-2026', nombre: 'Actualización', estado: 'activo' },
];

test('agrupa por estado con lo operativo arriba y el histórico al final', () => {
  const grupos = gruposDelSelector(proyectos);
  assert.deepEqual(grupos.map((grupo) => grupo.id), ['ejecucion', 'planificacion', 'iniciado', 'finalizado']);
  assert.deepEqual(grupos[0].proyectos.map((p) => p.id), ['p-leg', 'p-sat'], 'los estados heredados se normalizan');
  assert.equal(grupos.at(-1).label, 'Histórico');
});

test('los recientes operativos encabezan sin repetirse en su grupo', () => {
  const grupos = gruposDelSelector(proyectos, { recientes: ['p-soc', 'p-cli', 'p-sat', 'p-inexistente'] });
  assert.equal(grupos[0].id, 'recientes');
  assert.deepEqual(grupos[0].proyectos.map((p) => p.id), ['p-soc', 'p-sat'], 'el histórico no entra a recientes');
  assert.ok(!grupos.some((grupo) => grupo.id === 'iniciado'), 'el grupo que quedó vacío desaparece');
  const orden = opcionesEnOrden(grupos).map((p) => p.id);
  assert.equal(new Set(orden).size, proyectos.length, 'cada proyecto aparece una sola vez');
});

test('la búsqueda ignora tildes y mayúsculas, y exige cada palabra', () => {
  assert.ok(coincideConConsulta(proyectos[0], 'satisfaccion lima'));
  assert.ok(coincideConConsulta(proyectos[1], 'HABITOS'));
  assert.ok(!coincideConConsulta(proyectos[0], 'sat norte'));
  const grupos = gruposDelSelector(proyectos, { recientes: ['p-sat'], consulta: 'dig' });
  assert.deepEqual(opcionesEnOrden(grupos).map((p) => p.id), ['p-dig']);
  assert.ok(!grupos.some((grupo) => grupo.id === 'recientes'), 'al buscar no se muestran recientes');
});

test('registrar un reciente lo lleva al frente sin duplicados', () => {
  assert.deepEqual(registrarReciente(['a', 'b', 'c'], 'c'), ['c', 'a', 'b']);
  assert.deepEqual(registrarReciente(['a', 'b'], null), ['a', 'b']);
  assert.deepEqual(registrarReciente(['a', 'b', 'c'], 'd', 3), ['d', 'a', 'b']);
});

test('los fijados van primero, sin repetirse en recientes ni en su estado, y no agrupan al buscar', () => {
  const grupos = gruposDelSelector(proyectos, { fijados: ['p-cli', 'p-inexistente', 'p-soc'], recientes: ['p-soc', 'p-sat'] });
  assert.deepEqual(grupos.map((grupo) => grupo.id).slice(0, 2), ['fijados', 'recientes']);
  assert.deepEqual(grupos[0].proyectos.map((p) => p.id), ['p-cli', 'p-soc'], 'un fijado histórico también encabeza');
  assert.deepEqual(grupos[1].proyectos.map((p) => p.id), ['p-sat']);
  const orden = opcionesEnOrden(grupos).map((p) => p.id);
  assert.equal(new Set(orden).size, proyectos.length);
  assert.ok(!gruposDelSelector(proyectos, { fijados: ['p-sat'], consulta: 'sat' }).some((grupo) => grupo.id === 'fijados'));
});
