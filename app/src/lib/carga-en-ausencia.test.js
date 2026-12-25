import test from 'node:test';
import assert from 'node:assert/strict';
import { ausenciasDe, textoDeAusencias } from './ausencias.js';
import { actividadesEnAusencia, ausenciaDeSemana, pasarAlVolver } from './carga-en-ausencia.js';

const hoy = '2026-08-03'; // lunes
const persona = (id, mas = {}) => ({ id, nombre: id.toUpperCase(), rol: 'practicante', estado: 'activo', grupoId: 'g', ...mas });
const macro = (id, inicio, fin, mas = {}) => ({ id, proyectoId: 'p', nombre: `Actividad ${id}`, estado: 'pendiente', inicio, fin, responsableIds: ['a'], responsableId: 'a', ...mas });
const libre = (semana, mas = {}) => ({ responsableId: 'a', semana, horasDisponibles: 0, motivo: 'Vacaciones', ...mas });
const datos = (macros, mas = {}) => ({
  proyectos: [{ id: 'p', nombre: 'Alfa', estado: 'activo', deadline: '2026-12-01', etapas: [], entregables: [], asignaciones: [{ responsableId: 'b', responsabilidad: 'ejecuta' }] }],
  gruposEquipo: [{ id: 'g', nombre: 'Equipo cuantitativo' }],
  responsables: [persona('a'), persona('b'), persona('c')],
  macros, micros: [], eventos: [], bitacora: [], ajustes: { feriados: [] },
  disponibilidades: [libre('2026-08-10'), libre('2026-08-17')], ...mas,
});

test('dos semanas seguidas con el mismo motivo son una ausencia, y un día suelto también cuenta', () => {
  const d = datos([], { disponibilidades: [libre('2026-08-10'), libre('2026-08-17'), libre('2026-08-24', { horasDisponibles: 32, dias: ['2026-08-28'], motivo: 'Permiso' })] });
  assert.deepEqual(ausenciasDe(d, 'a', '2026-08-01', '2026-08-31'), [
    { inicio: '2026-08-10', fin: '2026-08-21', motivo: 'Vacaciones' }, { inicio: '2026-08-28', fin: '2026-08-28', motivo: 'Permiso' },
  ]);
  assert.equal(textoDeAusencias(d, 'a', '2026-08-12'), 'Vacaciones del 10 al 21 ago');
  assert.equal(textoDeAusencias(d, 'a', '2026-08-28'), 'Permiso el 28 ago');
  assert.equal(textoDeAusencias(d, 'a', '2026-08-24', '2026-08-27'), '');
  assert.equal(textoDeAusencias(d, 'b', '2026-08-12'), '');
});

test('separa lo que cae entero de lo que solo cruza, y ofrece quién la ve y la vuelta', () => {
  const d = datos([macro('1', '2026-08-12', '2026-08-14'), macro('2', '2026-08-06', '2026-08-12')]);
  const lo = actividadesEnAusencia(d, 'a', '2026-08-10', { hoy });
  assert.deepEqual([lo.inicio, lo.fin, lo.motivo], ['2026-08-10', '2026-08-21', 'Vacaciones']);
  assert.deepEqual(lo.enteras.map((x) => [x.id, x.personas.map((p) => [p.persona.id, p.enProyecto]), x.alVolver]), [['1', [['b', true]], { inicio: '2026-08-24', fin: '2026-08-26' }]]);
  assert.deepEqual(lo.cruzan.map((x) => x.id), ['2']);
  assert.equal(actividadesEnAusencia(d, 'a', '2026-08-24', { hoy }), null);
  assert.equal(ausenciaDeSemana(d, 'b', '2026-08-10'), null);
});

test('no ofrece la vuelta si rompe algo: el fin del proyecto o lo que viene después', () => {
  const corto = datos([macro('1', '2026-08-12', '2026-08-14')]);
  corto.proyectos[0].deadline = '2026-08-25';
  assert.equal(actividadesEnAusencia(corto, 'a', '2026-08-10', { hoy }).enteras[0].alVolver, null);
  const cadena = datos([macro('1', '2026-08-12', '2026-08-14'), macro('3', '2026-08-24', '2026-08-28', { responsableIds: ['b'], responsableId: 'b', predecesoraClave: 'macro:1' })]);
  assert.equal(actividadesEnAusencia(cadena, 'a', '2026-08-10', { hoy }).enteras[0].alVolver, null);
});

test('pasarla a la vuelta cambia sus fechas, y nada si ya cambió', () => {
  const d = datos([macro('1', '2026-08-12', '2026-08-14')]);
  const [x] = actividadesEnAusencia(d, 'a', '2026-08-10', { hoy }).enteras;
  const m = pasarAlVolver(x, 'a', 'Vacaciones')(d).macros[0];
  assert.deepEqual([m.inicio, m.fin], ['2026-08-24', '2026-08-26']);
  const otra = datos([macro('1', '2026-08-13', '2026-08-14')]);
  assert.equal(pasarAlVolver(x, 'a', 'Vacaciones')(otra), otra);
});
