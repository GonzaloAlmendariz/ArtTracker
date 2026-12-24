import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { retirarResponsable } from './mutators.js';
import { pasarOtros, pasarProyecto, sugeridaParaRecibir, trabajoPorPasar } from './relevo-persona.js';

const hoy = '2026-12-24';

test('pasar proyecto por proyecto deja a la persona sin nada y se puede retirar', () => {
  const data = demoDataset({ hoy });
  const de = data.responsables.find((p) => p.nombre === 'Bruno').id;
  const { proyectos, total } = trabajoPorPasar(data, de);
  assert.ok(total > 0 && proyectos.length > 1);
  assert.equal(retirarResponsable(de, '2026-12-24T15:00:00Z')(data), data, 'con trabajo no se retira');

  let d = data;
  for (const { proyecto, candidatos } of proyectos) {
    const antes = trabajoPorPasar(d, de).proyectos.length;
    d = pasarProyecto({ proyectoId: proyecto.id, de, a: candidatos[0].id, fecha: hoy })(d);
    assert.equal(trabajoPorPasar(d, de).proyectos.length, antes - 1, 'cada paso toca un solo proyecto');
    const funciones = d.proyectos.find((p) => p.id === proyecto.id).asignaciones ?? [];
    assert.ok(!funciones.some((x) => x.responsableId === de));
  }
  d = pasarOtros({ de, a: proyectos[0].candidatos[0].id })(d);
  assert.equal(trabajoPorPasar(d, de).total, 0);
  assert.equal(retirarResponsable(de, '2026-12-24T15:00:00Z')(d).responsables.find((p) => p.id === de).estado, 'retirado');
  assert.deepEqual(d.macros.filter((m) => m.estado === 'hecha'), data.macros.filter((m) => m.estado === 'hecha'), 'lo terminado conserva quién lo hizo');
});

test('a quien no está activo no se le pasa nada', () => {
  const data = demoDataset({ hoy });
  const [{ id: de }] = data.responsables;
  const { proyectos: [{ proyecto }] } = trabajoPorPasar(data, de);
  assert.equal(pasarProyecto({ proyectoId: proyecto.id, de, a: 'nadie', fecha: hoy })(data), data);
  assert.equal(pasarProyecto({ proyectoId: proyecto.id, de, a: de, fecha: hoy })(data), data);
});

test('se propone a quien tiene espacio, no a quien ya está con carga de más', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id }));
  assert.equal(sugeridaParaRecibir([a, b, c], new Map([['a', -7], ['b', 0], ['c', 2]])), c);
  assert.equal(sugeridaParaRecibir([a, b], new Map([['a', -7], ['b', -1]])), b);
  assert.equal(sugeridaParaRecibir([], new Map()), null);
});

test('una reunión que ya pasó no impide retirar a nadie ni cambia de asistente', () => {
  const evento = (id, fecha, extra = {}) => ({ id, titulo: id, fecha, estado: 'programado', responsableIds: ['a'], ...extra });
  const d = {
    responsables: [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Beto' }], proyectos: [], macros: [], micros: [], bitacora: [], oportunidades: [],
    eventos: [evento('pasada', '2020-01-10'), evento('serie', '2020-01-10', { recurrencia: 'mensual', recurrenciaHasta: '2020-06-10' })],
  };
  assert.equal(trabajoPorPasar(d, 'a').total, 0);
  assert.deepEqual(pasarOtros({ de: 'a', a: 'b' })(d).eventos, d.eventos);
  const conFutura = { ...d, eventos: [...d.eventos, evento('futura', '2099-01-10')] };
  assert.equal(trabajoPorPasar(conFutura, 'a').otros.agenda, 1);
  assert.deepEqual(pasarOtros({ de: 'a', a: 'b' })(conFutura).eventos.map((e) => e.responsableIds[0]), ['a', 'a', 'b']);
});

test('los riesgos y controles abiertos también pasan a quien recibe el proyecto', () => {
  const data = demoDataset({ hoy });
  const [de, a] = data.responsables.map((p) => p.id);
  const pid = trabajoPorPasar(data, de).proyectos[0].proyecto.id;
  const con = { ...data, proyectos: data.proyectos.map((p) => (p.id === pid ? { ...p,
    riesgos: [{ id: 'r1', estado: 'abierto', responsableId: de }, { id: 'r2', estado: 'cerrado', responsableId: de }],
    controles: [{ id: 'c1', estado: 'pendiente', responsableId: de }, { id: 'c2', estado: 'aprobado', responsableId: de }],
  } : p)) };
  const p = pasarProyecto({ proyectoId: pid, de, a, fecha: hoy })(con).proyectos.find((x) => x.id === pid);
  assert.deepEqual(p.riesgos.map((r) => r.responsableId), [a, de]);
  assert.deepEqual(Object.fromEntries(p.controles.map((c) => [c.id, c.responsableId])), { c1: a, c2: de });
});
