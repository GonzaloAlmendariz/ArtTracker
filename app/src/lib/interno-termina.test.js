// Un documento interno no se envía: termina con el visto bueno (dueño, 24 dic 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as mut from './mutators.js';
import { entregableCerrado } from './domain.js';
import { bandejaRevision } from './revision.js';
import { etapasDelCiclo } from './ciclo-a-la-vista.js';
import { recorridoDeEntregable } from './recorrido-entregable.js';
import { caminoDeEntregable } from './graficos-trabajo.js';
import { urgenciasDeHoy } from './hoy.js';
import { aplicar } from './operaciones/index.js';

const HOY = '2026-12-23';
const ids = { proyectoId: 'p1', entregableId: 'e1' };
const base = ({ clase, ...extra } = {}) => ({
  ajustes: { miResponsableId: 'yo' }, eventos: [], bitacora: [], propuestas: [],
  responsables: [{ id: 'ana', nombre: 'Ana' }, { id: 'yo', nombre: 'Yo' }],
  proyectos: [{
    id: 'p1', nombre: 'Estudio', estado: 'iniciado', etapas: [], insumos: [], asignaciones: [],
    entregables: [{
      id: 'e1', nombre: 'Formulario', fecha: HOY, estado: 'en_revision', microId: 'c', responsableIds: ['ana'], ...(clase ? { clase } : {}),
      rondas: [{ n: 1, enviadoEn: '2026-12-22T15:00:00.000Z', enviadoPor: 'ana', revisionDesde: '2026-12-22T16:00:00.000Z' }], ...extra,
    }],
  }],
  macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Instrumento', inicio: '2026-12-14', fin: HOY, estado: 'en_curso' }],
  micros: [
    { id: 'a', nombre: 'Borrador', fecha: '2026-12-21', estado: 'hecha', responsableIds: ['ana'] },
    { id: 'b', nombre: 'Revisión', fecha: '2026-12-22', estado: 'en_curso', responsableIds: ['yo'], predecesoraClave: 'micro:a' },
    { id: 'c', nombre: 'Entrega', fecha: HOY, estado: 'pendiente', responsableIds: ['yo'], predecesoraClave: 'micro:b' },
  ].map((mi) => ({ proyectoId: 'p1', macroId: 'm1', dias: 1, ...mi })),
});
const producto = (d) => d.proyectos[0].entregables[0];
const pasos = (d) => Object.fromEntries(d.micros.map((mi) => [mi.id, mi.estado]));
const visto = mut.darVistoBueno({ ...ids, fecha: '2026-12-23T15:00:00.000Z' });
const enHoy = (d) => Object.values(urgenciasDeHoy(d, HOY)).flat().filter((x) => x?.clave);

test('interno: el visto bueno lo termina, con sus pasos y su macro, y no queda nada por enviar', () => {
  const d = visto(base({ clase: 'interno' }));
  assert.equal(producto(d).estado, 'aprobado');
  assert.ok(entregableCerrado(producto(d)));
  assert.deepEqual(pasos(d), { a: 'hecha', b: 'hecha', c: 'hecha' });
  assert.equal(d.macros[0].estado, 'hecha');
  assert.equal(bandejaRevision(d, HOY).por_enviar.length, 0);
  assert.deepEqual(enHoy(d), []);
  assert.ok(!etapasDelCiclo(producto(d), HOY).some((x) => x.id === 'entrega'));
  assert.equal(recorridoDeEntregable(producto(d), { hoy: HOY }).ahora, null);
  assert.equal(caminoDeEntregable(d, producto(d), '2026-12-30').hasta, HOY);
});

test('al retirar el visto bueno, el plan y la macro vuelven a como estaban', () => {
  const antes = base({ clase: 'interno' });
  const vuelta = mut.pasarEntregableA({ ...ids, estado: 'en_revision' })(visto(antes));
  assert.equal(producto(vuelta).estado, 'en_revision');
  assert.deepEqual(pasos(vuelta), pasos(antes));
  assert.equal(vuelta.macros[0].estado, 'en_curso');
});

test('al cliente, o sin marcar, sigue por enviar', () => {
  for (const clase of ['cliente', undefined]) {
    const d = visto(base({ clase }));
    assert.ok(!entregableCerrado(producto(d)));
    assert.equal(pasos(d).c, 'en_curso');
    assert.equal(bandejaRevision(d, HOY).por_enviar.length, 1);
  }
});

test('marcarlo como interno después lo termina, y pasarlo al cliente lo deja por enviar', () => {
  const aprobado = visto(base());
  const interno = mut.updSub('p1', 'entregables', 'e1', { clase: 'interno' })(aprobado);
  assert.equal(pasos(interno).c, 'hecha');
  assert.equal(interno.macros[0].estado, 'hecha');
  const porLote = aplicar(aprobado, { op: 'entregable.marcar_al_cliente', args: { proyectoId: 'p1', entregableIds: [] } }, { canal: 'interfaz' });
  assert.equal(pasos(porLote.datos).c, 'hecha');
  const cliente = mut.updSub('p1', 'entregables', 'e1', { clase: 'cliente' })(interno);
  assert.ok(!entregableCerrado(producto(cliente)));
  assert.equal(pasos(cliente).c, 'en_curso');
  assert.equal(cliente.macros[0].estado, 'en_curso');
});

test('sin versiones, el visto bueno de uno interno también cierra su actividad', () => {
  const d = base({ clase: 'interno', estado: 'pendiente', rondas: [] });
  d.micros = [d.micros[2]];
  const r = mut.pasarEntregableA({ ...ids, estado: 'aprobado' })(d);
  assert.equal(pasos(r).c, 'hecha');
  assert.equal(r.macros[0].estado, 'hecha');
});
