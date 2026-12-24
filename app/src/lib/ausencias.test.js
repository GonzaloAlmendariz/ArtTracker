import test from 'node:test';
import assert from 'node:assert/strict';
import { diasSinVenir, horasPorDia, textoDias } from './availability.js';
import { ausenciasALaVista, problemaDeAusencia, semanasDeAusencia } from './ausencias.js';
import { capacidadDisponibleDias } from './capacity-planning.js';
import { cambioDeshacible, COLECCIONES_OPERACION } from './deshacer.js';
import { desdeCuandoCuenta, matrizCarga } from './domain.js';
import { setHorasHabituales } from './mutators.js';
import { aplicarLote } from './operaciones/index.js';
import { vistaEquipo } from './operaciones/consultas.js';
import { permisoDelEquipo } from './operaciones/equipo.js';

// Semana del 9 de noviembre de 2026: cinco días de trabajo.
const L = '2026-11-09';
const base = (extra = {}) => ({
  version: 7, feriados: [], eventos: [], bitacora: [], disponibilidades: [], propuestas: [], ajustes: {}, gruposEquipo: [],
  responsables: [{ id: 'a', nombre: 'Ana', rol: 'practicante', estado: 'activo' }, { id: 'b', nombre: 'Beto', rol: 'practicante', estado: 'activo' }],
  proyectos: [{ id: 'p', nombre: 'Norte', estado: 'en_curso', asignaciones: [], entregables: [] }],
  macros: [{ id: 'm', proyectoId: 'p', nombre: 'Guía', estado: 'pendiente', inicio: L, fin: '2026-11-13', responsableIds: ['a'] }],
  micros: [], ...extra,
});
const dias = (d, desde = null) => matrizCarga(d, [L], { desde }).get(L).get('a')?.dias ?? 0;

test('desde el martes cuenta lo que queda; lunes y fin de semana, la semana entera', () => {
  assert.equal(desdeCuandoCuenta('2026-11-09'), null);
  assert.equal(desdeCuandoCuenta('2026-11-12'), '2026-11-12');
  assert.equal(desdeCuandoCuenta('2026-11-14'), null);
  const d = base();
  assert.deepEqual([dias(d), capacidadDisponibleDias(d, 'a', L)], [5, 5]);
  assert.deepEqual([dias(d, '2026-11-12'), capacidadDisponibleDias(d, 'a', L, { desde: '2026-11-12' })], [2, 2]);
});

test('un feriado se resta del trabajo y de los días disponibles', () => {
  const d = base({ feriados: [{ fecha: '2026-11-11', nombre: 'Local' }] });
  assert.deepEqual([dias(d), capacidadDisponibleDias(d, 'a', L)], [4, 4]);
  // Las horas anotadas para esa semana ya son las que quedan.
  d.disponibilidades = [{ responsableId: 'a', semana: L, horasDisponibles: 16 }];
  assert.equal(capacidadDisponibleDias(d, 'a', L), 2);
});

test('"los viernes" valen todas las semanas y lo que cruza ese día no suma', () => {
  const d = setHorasHabituales('a', 32, [5])(base());
  assert.deepEqual(d.responsables[0].diasLibres, [5]);
  assert.deepEqual([dias(d), capacidadDisponibleDias(d, 'a', L)], [4, 4]);
  assert.equal(horasPorDia(d, 'a', L).get('2026-11-13'), 0);
  // Lo que cae entero en su día libre sí suma: no cabe.
  d.macros = [{ ...d.macros[0], inicio: '2026-11-13' }];
  assert.equal(dias(d), 1);
  assert.equal('diasLibres' in setHorasHabituales('a', 40, [])(d).responsables[0], false);
});

test('una ausencia de jueves a martes toca dos semanas y conserva lo que ya decía cada una', () => {
  const d = base({ disponibilidades: [{ responsableId: 'a', semana: L, horasDisponibles: 32, dias: ['2026-11-09'], motivo: 'Clases', nota: 'x' }] });
  const [una, otra] = semanasDeAusencia(d, { responsableId: 'a', desde: '2026-11-12', hasta: '2026-11-17', motivo: 'Viaje' });
  assert.deepEqual([una.horasDisponibles, una.dias, una.motivo, una.nota], [16, ['2026-11-09', '2026-11-12', '2026-11-13'], 'Viaje', 'x']);
  assert.deepEqual([otra.semana, otra.horasDisponibles, otra.dias], ['2026-11-16', 24, ['2026-11-16', '2026-11-17']]);
  const [entera] = semanasDeAusencia(base(), { responsableId: 'a', desde: L, hasta: '2026-11-13' });
  assert.deepEqual([entera.horasDisponibles, 'dias' in entera], [0, false]);
});

test('la ausencia se avisa, coordinación la confirma y deshacer la quita', () => {
  const ctx = { canal: 'sesion', autorId: 'a', autor: 'Ana', hoy: L, ahora: `${L}T15:00:00.000Z` };
  const pedido = { op: 'equipo.avisar_ausencia', args: { desde: '2026-11-13', hasta: '2026-11-13', motivo: 'Cita médica' } };
  assert.equal(permisoDelEquipo(base(), 'a', pedido), null);
  const r = aplicarLote(base(), [pedido], ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  assert.equal(capacidadDisponibleDias(r.datos, 'a', L), 5, 'sin confirmar no cambia el horario');
  assert.match(problemaDeAusencia(r.datos, 'a', { desde: '2026-11-12', hasta: '2026-11-13' }, L), /Ya está avisado/);
  // Solo la lee quien la avisó, y sin el motivo.
  assert.deepEqual(vistaEquipo(r.datos, { personaId: 'b' }).ausencias, []);
  assert.doesNotMatch(JSON.stringify(vistaEquipo(r.datos, { personaId: 'b' })), /Cita médica/);
  assert.equal(ausenciasALaVista(vistaEquipo(r.datos, { personaId: 'a' }), 'a', L)[0].estado, 'pendiente');

  const { aplicar, deshacer } = cambioDeshacible((d) => aplicarLote(d, [{ op: 'propuestas.aceptar', args: { id: d.propuestas[0].id } }], { canal: 'interfaz', hoy: L }).datos, { colecciones: COLECCIONES_OPERACION });
  const lista = aplicar(r.datos);
  assert.equal(capacidadDisponibleDias(lista, 'a', L), 4);
  assert.deepEqual([...diasSinVenir(lista, 'a', L)], [['2026-11-13', 'Cita médica']]);
  assert.equal(ausenciasALaVista(lista, 'a', L)[0].estado, 'aceptada');
  const otra = { ...lista, disponibilidades: [...lista.disponibilidades, { responsableId: 'b', semana: L, horasDisponibles: 0, motivo: '', nota: '' }] };
  assert.deepEqual(deshacer(otra).disponibilidades.map((x) => x.responsableId), ['b'], 'deshacer no toca la de otra persona');
});

test('no se avisa hacia atrás, al revés ni en días sin trabajo', () => {
  const p = (desde, hasta) => problemaDeAusencia(base(), 'a', { desde, hasta }, '2026-11-11');
  assert.ok(p('2026-11-10', '2026-11-12'));
  assert.ok(p('2026-11-13', '2026-11-12'));
  assert.ok(p('2026-11-14', '2026-11-15'));
  assert.equal(p('2026-11-13', '2026-11-16'), null);
});

test('los días se dicen por su nombre', () => {
  assert.equal(textoDias([1, 3, 5]), 'los lunes, miércoles y viernes');
  assert.equal(textoDias(['2026-11-12']), 'el jueves');
});
