import test from 'node:test';
import assert from 'node:assert/strict';
import { cargaPorDia, analizarPlanCapacidad } from './capacity-planning.js';
import { carrilesDeSemana } from './carriles-semana.js';
import { diasPorTerminar, matrizCarga, porTerminarVigente } from './domain.js';
import { actividadesAbiertasDe, ausenciasDe, resumenCarga, semanasDePersona, sinAtrasosRepetidos, sinTerminarDe } from './equipo-semanas.js';
import { aplicarReprogramacionCarga, decirCuantoFalta, retirarResponsable } from './mutators.js';

const hoy = '2026-09-02'; // miércoles; la semana empieza el 31 de agosto, sin feriados nacionales cerca
const lunes = '2026-08-31';
const con = (cambios = {}) => ({
  proyectos: [{ id: 'p', nombre: 'Norte', codigo: 'N', estado: 'en_curso', deadline: '2026-12-31', etapas: [], entregables: [] }],
  responsables: [{ id: 'u', nombre: 'Uno', rol: 'analista' }, { id: 'v', nombre: 'Dos', rol: 'analista' }],
  macros: [], micros: [], eventos: [], bitacora: [], oportunidades: [], feriados: [], disponibilidades: [], ...cambios,
});
const macro = (id, inicio, fin, mas = {}) => ({ id, proyectoId: 'p', nombre: id, inicio, fin, estado: 'pendiente', responsableIds: ['u'], responsableId: 'u', ...mas });
const dias = (d, semana = lunes) => matrizCarga(d, [semana]).get(semana)?.get('u')?.dias ?? 0;

test('lo vencido no deja a nadie "con espacio", y solo suma lo que se dijo que falta', () => {
  const d = con({ macros: [macro('m', '2026-08-17', '2026-08-21')] });
  assert.equal(dias(d), 0);
  const { total, porPreguntar } = sinTerminarDe(actividadesAbiertasDe(d, 'u'), hoy);
  assert.deepEqual([total, porPreguntar.length], [1, 1]);
  assert.equal(resumenCarga([{ dias: 0, capacidad: 5, sinTerminar: total }], [], hoy).conEspacio, 0);
  const dicho = decirCuantoFalta({ kind: 'macro', id: 'm', dias: 2, hoy })(d);
  assert.equal(dias(dicho), 2);
  assert.equal(dicho.macros[0].fin, '2026-08-21', 'el plan no cambia');
  assert.equal(sinTerminarDe(actividadesAbiertasDe(dicho, 'u'), '2026-09-03').porPreguntar.length, 0);
  assert.equal(sinTerminarDe(actividadesAbiertasDe(dicho, 'u'), '2026-09-04').porPreguntar.length, 1, 'pasó el plazo: se vuelve a preguntar');
  assert.equal(decirCuantoFalta({ kind: 'macro', id: 'm', dias: 99, hoy })(d), d);
});

test('un paso vencido y su actividad son un solo atraso, en Personas y en Carga', () => {
  const paso = { ...macro('paso'), macroId: 'm', fecha: '2026-08-19', dias: 2 };
  const d = con({ macros: [macro('m', '2026-08-17', '2026-08-21'), macro('otra', '2026-08-17', '2026-08-20')], micros: [paso] });
  const abiertas = actividadesAbiertasDe(d, 'u');
  assert.equal(sinTerminarDe(abiertas, hoy).total, 2);
  assert.equal(resumenCarga([], abiertas, hoy).vencidas, 2);
  assert.deepEqual(semanasDePersona(d, 'u', { hoy }).vencidas.map((x) => x.nombre), ['otra', 'paso']);
  assert.deepEqual(sinAtrasosRepetidos(abiertas, hoy).map((x) => x.a.id), ['otra', 'paso']);
  assert.deepEqual(sinTerminarDe(abiertas, hoy).porPreguntar.map((x) => x.a.id), ['otra', 'paso']);
});

test('lo que falta se salta fines de semana y feriados, y no suma dos veces si la fecha se corre', () => {
  assert.deepEqual(diasPorTerminar({ porTerminar: { dias: 2, desde: '2026-09-04' } }, new Set(['2026-09-07'])), [['2026-09-04', 1], ['2026-09-08', 1]]);
  assert.deepEqual(diasPorTerminar({ porTerminar: { dias: 0.5, desde: '2026-09-05' } }), [['2026-09-07', 0.5]]);
  assert.equal(porTerminarVigente({}, hoy), false);
  assert.equal(dias(con({ macros: [macro('m', '2026-08-31', '2026-09-04', { porTerminar: { dias: 2, desde: hoy } })] })), 5);
});

test('en espera de otro no suma ni vence; abierta hasta llenar cuotas sí suma', () => {
  const espera = { de: 'Lucía', que: 'permiso', desde: '2026-08-29' };
  const d = con({ macros: [macro('m', '2026-08-31', '2026-09-01', { espera })] });
  assert.equal(dias(d), 0);
  assert.equal(sinTerminarDe(actividadesAbiertasDe(d, 'u'), hoy).total, 0);
  assert.equal(semanasDePersona(d, 'u', { hoy }).atrasadas, 0);
  const [c] = carrilesDeSemana(actividadesAbiertasDe(d, 'u'), { lunes, hoy })[0].carriles;
  assert.deepEqual([c.vencida, c.enEspera, c.desde, c.hasta], [false, true, 0, 4]);
  assert.equal(dias(con({ macros: [macro('m', '2026-08-31', '2026-09-04', { espera: { ...espera, abierta: true } })] })), 5);
  assert.equal(dias(con({ macros: [macro('m', '2026-08-31', '2026-09-01', { espera: { ...espera, llegoEn: '2026-09-01' } })] })), 2);
});

test('el nivel de un día sale del esfuerzo, no de cuántas actividades hay', () => {
  const d = con({ macros: ['a', 'b', 'c'].map((id) => macro(id, '2026-08-31', '2026-08-31', { esfuerzoPorResponsable: { u: 1 } })) });
  const lunesPesa = cargaPorDia(d, 'u', lunes).get('2026-08-31');
  assert.ok(lunesPesa < 1, `tres de un rato: ${lunesPesa}`);
  assert.equal(lunesPesa, dias(d));
});

test('las vacaciones dicen el motivo y el primer día hábil de vuelta', () => {
  const sin = (semana) => ({ responsableId: 'u', semana, horasDisponibles: 0, motivo: 'Vacaciones', nota: '' });
  const d = con({ disponibilidades: [sin('2026-08-31'), sin('2026-09-07')], feriados: [{ fecha: '2026-09-14', nombre: 'Feriado' }] });
  assert.deepEqual(ausenciasDe(d, 'u', { hoy }), [{ motivo: 'Vacaciones', desde: '2026-08-31', hasta: '2026-09-11', columna: 0, columnas: 10, vuelve: '2026-09-15' }]);
  assert.deepEqual(ausenciasDe(d, 'v', { hoy }), []);
});

test('no se retira a quien comparte una actividad o tiene una entrega abierta', () => {
  const en = '2026-09-02T12:00:00.000Z';
  const compartida = con({ macros: [macro('m', '2026-08-31', '2026-09-04', { responsableIds: ['u', 'v'] })] });
  assert.equal(retirarResponsable('v', en)(compartida), compartida);
  const conEntrega = con();
  conEntrega.proyectos[0].entregables = [{ id: 'e', nombre: 'Informe', estado: 'pendiente', fecha: '2026-09-17', responsableIds: ['u', 'v'] }];
  assert.equal(retirarResponsable('v', en)(conEntrega), conEntrega);
  assert.notEqual(retirarResponsable('v', en)(con()), con());
});

const semanas = ['2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21'];
const cargado = (mas) => con({ macros: [macro('fija', '2026-08-31', '2026-09-04', { estado: 'en_curso' }), macro('m', '2026-09-02', '2026-09-03', mas)] });

test('una macro se corre con sus micros, y sus entregas también', () => {
  const d = cargado();
  d.micros = [{ id: 'x', proyectoId: 'p', macroId: 'm', nombre: 'x', fecha: '2026-09-02', dias: 1, estado: 'pendiente', responsableId: 'v', responsableIds: ['v'] }];
  d.proyectos[0].entregables = [{ id: 'e', nombre: 'e', microId: 'x', fecha: '2026-09-02', estado: 'pendiente' }];
  const s = analizarPlanCapacidad(d, semanas).sugerencias.find((x) => x.tareaId === 'm');
  assert.deepEqual(s.tambien.map((x) => x.id), ['x']);
  const nuevo = aplicarReprogramacionCarga(s, hoy)(d);
  assert.deepEqual([nuevo.macros[1].inicio, nuevo.micros[0].fecha, nuevo.proyectos[0].entregables[0].fecha], ['2026-09-09', '2026-09-09', '2026-09-09']);
  assert.match(nuevo.bitacora[0].texto, /con su micro/);
  const cambio = { ...d, micros: [{ ...d.micros[0], fecha: '2026-09-03' }] };
  assert.equal(aplicarReprogramacionCarga(s, hoy)(cambio), cambio, 'si una micro cambió, la propuesta es vieja');
});

test('no se propone lo pactado, lo que rompe lo que sigue ni lo que carga otra semana', () => {
  const mover = (d) => analizarPlanCapacidad(d, semanas).sugerencias.filter((s) => s.tareaId === 'm');
  assert.equal(mover(cargado()).length, 1);
  assert.equal(mover(cargado({ importSource: { importId: 'i' } })).length, 0, 'vino del cronograma del cliente');
  assert.equal(mover(cargado({ evento: true })).length, 0);
  const sigue = cargado();
  sigue.macros.push(macro('despues', '2026-09-04', '2026-09-04', { predecesoraClave: 'macro:m', responsableIds: ['v'], responsableId: 'v' }));
  assert.equal(mover(sigue).length, 0, 'la que sigue empezaría antes');
  const lleno = cargado();
  lleno.macros.push(macro('luego', '2026-09-07', '2026-09-18', { estado: 'en_curso' }));
  assert.equal(mover(lleno).length, 0, 'las semanas de después ya están completas');
});
