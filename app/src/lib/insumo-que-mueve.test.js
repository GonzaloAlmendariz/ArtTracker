import test from 'node:test';
import assert from 'node:assert/strict';
import { actividadPropuesta, efectoEnEntregas, margenDelInsumo, moverPorInsumo } from './insumo-que-mueve.js';
import { aplicar } from './operaciones/index.js';

const HOY = '2026-08-12'; // miércoles
const datos = (insumo = {}) => ({
  responsables: [], bitacora: [], feriados: [],
  proyectos: [{
    id: 'p', nombre: 'Estudio', estado: 'activo', etapas: [], insumos: [{ id: 'i', nombre: 'Base de contactos', estado: 'pendiente', esperadoPara: '2026-08-13', ...insumo }],
    entregables: [{ id: 'e', nombre: 'Reporte', fecha: '2026-08-21', estado: 'pendiente', macroId: 'm2' }],
  }],
  macros: [
    { id: 'm1', proyectoId: 'p', nombre: 'Diseño', inicio: '2026-08-03', fin: '2026-08-10', estado: 'hecha' },
    { id: 'm2', proyectoId: 'p', nombre: 'Encuestas', inicio: '2026-08-18', fin: '2026-08-21', estado: 'pendiente' },
  ],
  micros: [],
});
const insumoDe = (d) => d.proyectos[0].insumos[0];
const operar = (d, op, args) => { const r = aplicar(d, { op, args }, { canal: 'interfaz' }); assert.ok(r.ok, r.error); return r.datos; };

test('propone la primera actividad que empieza después de la fecha esperada', () => {
  assert.equal(actividadPropuesta(datos(), 'p', insumoDe(datos())).clave, 'macro:m2');
  for (const x of [{ esperadoPara: null }, { estado: 'recibido' }, { actividadClave: 'macro:m2' }]) assert.equal(actividadPropuesta(datos(x), 'p', insumoDe(datos(x))), null);
});

test('el margen se cuenta en días hábiles y se acaba el día en que empieza', () => {
  const d = operar(datos(), 'insumo.vincular_actividad', { proyectoId: 'p', insumoId: 'i', tipo: 'macro', id: 'm2' });
  assert.deepEqual([margenDelInsumo(d, 'p', insumoDe(d), HOY).dias, margenDelInsumo(d, 'p', insumoDe(d), HOY).agotado], [3, false]);
  assert.equal(moverPorInsumo(d, 'p', insumoDe(d), HOY), null);
  assert.equal(margenDelInsumo(d, 'p', insumoDe(d), '2026-08-18').agotado, true);
});

test('sin margen, la actividad empieza al día hábil siguiente, dura lo mismo y su entrega la sigue', () => {
  const d = datos({ actividadClave: 'macro:m2', esperadoPara: '2026-08-21' });
  const args = moverPorInsumo(d, 'p', insumoDe(d), HOY);
  assert.deepEqual([args.inicio, args.fin], ['2026-08-24', '2026-08-27']);
  const despues = operar(d, 'actividad.mover', args);
  assert.deepEqual(efectoEnEntregas(d, despues, 'p', HOY), [{ id: 'e', nombre: 'Reporte', antes: '2026-08-21', ahora: '2026-08-27', noLlega: false }]);
});

test('"se mantiene" vale mientras no cambie el inicio, y la unión se quita', () => {
  const base = { proyectoId: 'p', insumoId: 'i' };
  const d = operar(datos(), 'insumo.vincular_actividad', { ...base, tipo: 'macro', id: 'm2', seMantiene: '2026-08-18' });
  assert.equal(insumoDe(d).seMantiene, '2026-08-18');
  const sin = insumoDe(operar(d, 'insumo.vincular_actividad', base));
  assert.equal('actividadClave' in sin || 'seMantiene' in sin, false);
  assert.equal(aplicar(d, { op: 'insumo.vincular_actividad', args: { ...base, tipo: 'macro', id: 'otra' } }, { canal: 'interfaz' }).ok, false);
});
