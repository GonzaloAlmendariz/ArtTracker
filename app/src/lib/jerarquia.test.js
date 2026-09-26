import test from 'node:test';
import assert from 'node:assert/strict';
import { aCargoDe, arbolEquipo, cadenaDeMando, hayCiclo, jefeDirecto, puedeReportarA } from './jerarquia.js';

// Caso del dueño: la jefa de proyectos dirige el equipo cualitativo y al
// analista; el analista dirige el equipo cuantitativo.
const caso = () => ({
  gruposEquipo: [
    { id: 'cuali', nombre: 'Equipo cualitativo', jefeId: 'jefa' },
    { id: 'cuanti', nombre: 'Equipo cuantitativo', jefeId: 'analista' },
  ],
  responsables: [
    { id: 'jefa', nombre: 'Jefa', rol: 'jefe_proyectos', grupoId: null },
    { id: 'analista', nombre: 'Gonzalo', rol: 'analista', grupoId: 'cuanti', jefeId: 'jefa' },
    { id: 'kamila', nombre: 'Kamila', rol: 'practicante', grupoId: 'cuanti' },
    { id: 'renzo', nombre: 'Renzo', rol: 'practicante', grupoId: 'cuanti' },
    { id: 'lucia', nombre: 'Lucía', rol: 'consultor', grupoId: 'cuali' },
    { id: 'ex', nombre: 'Ex', rol: 'practicante', grupoId: 'cuanti', estado: 'retirado' },
  ],
});

test('jefatura directa: la propia manda; si no, la del grupo; nadie es su propio jefe', () => {
  const d = caso();
  assert.strictEqual(jefeDirecto(d, 'kamila'), 'analista');
  assert.strictEqual(jefeDirecto(d, 'analista'), 'jefa');
  assert.strictEqual(jefeDirecto(d, 'lucia'), 'jefa');
  assert.strictEqual(jefeDirecto(d, 'jefa'), null);
});

test('jefatura indirecta: la jefa tiene a cargo al equipo cuantitativo a través del analista', () => {
  const d = caso();
  assert.deepStrictEqual(cadenaDeMando(d, 'kamila'), ['analista', 'jefa']);
  assert.deepStrictEqual([...aCargoDe(d, 'analista')].sort(), ['kamila', 'renzo']);
  assert.deepStrictEqual([...aCargoDe(d, 'jefa')].sort(), ['analista', 'kamila', 'lucia', 'renzo']);
  assert.strictEqual(aCargoDe(d, 'jefa').has('ex'), false);
});

test('ciclos: nadie puede reportar a alguien que tiene a cargo', () => {
  const d = caso();
  assert.strictEqual(puedeReportarA(d, 'jefa', 'kamila'), false);
  assert.strictEqual(puedeReportarA(d, 'analista', 'analista'), false);
  assert.strictEqual(puedeReportarA(d, 'lucia', 'analista'), true);
  assert.strictEqual(puedeReportarA(d, 'lucia', null), true);
  assert.strictEqual(hayCiclo(d), false);
  const ciclo = { ...d, responsables: d.responsables.map((p) => (p.id === 'jefa' ? { ...p, jefeId: 'kamila' } : p)) };
  assert.strictEqual(hayCiclo(ciclo), true);
});

test('árbol: la jefa arriba, con su grupo y el analista con el suyo', () => {
  const [raiz, ...otras] = arbolEquipo(caso());
  assert.strictEqual(otras.length, 0);
  assert.strictEqual(raiz.persona.id, 'jefa');
  assert.deepStrictEqual(raiz.grupos.map((g) => [g.grupo.id, g.integrantes.map((n) => n.persona.id)]), [['cuali', ['lucia']]]);
  assert.deepStrictEqual(raiz.reportes.map((n) => n.persona.id), ['analista']);
  assert.deepStrictEqual(raiz.reportes[0].grupos[0].integrantes.map((n) => n.persona.id), ['kamila', 'renzo']);
});
