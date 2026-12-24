import assert from 'node:assert/strict';
import test from 'node:test';
import { alFrente, conSusAvances, filasDeEntregables, juntarSeries, puntosALaVista } from './filas-entregables.js';
import { avancePropuesto } from './avance-por-nombre.js';
import { entregablesDelPlan } from './entregables-del-plan.js';
import { fijarTipo, tiposPorProponer, tipoSugerido } from './lo-que-entregamos.js';
import { leerInsumo } from './insumo-en-frase.js';

const HOY = '2026-12-24';
const semana = (n, fecha, extra = {}) => ({ id: `s${n}`, nombre: `Reporte de avance, semana ${n}`, fecha, estado: 'pendiente', ...extra });

test('las semanas de un reporte van en una fila, y la atrasada sale aparte', () => {
  const lista = [semana(1, '2026-12-18', { estado: 'entregado' }), semana(2, '2026-12-21'), { id: 'x', nombre: 'Informe', fecha: '2026-12-28', estado: 'pendiente' }, semana(3, '2027-01-08'), semana(4, '2027-01-15')];
  const filas = filasDeEntregables(lista, HOY);
  assert.deepEqual(filas.map((f) => f.tipo === 'serie' ? f.entregables.map((e) => e.id).join() : f.entregable.id), ['s1,s3,s4', 's2', 'x']);
  assert.equal(filas[0].total, 4);
  assert.equal(alFrente(filas[0], null).id, 's3');
  assert.equal(alFrente(filas[0], 's4').id, 's4');
});

test('una semana sola o por definir no arma serie, y con muchas se ven seis', () => {
  assert.equal(filasDeEntregables([semana(1, '2027-01-08')], HOY)[0].tipo, 'uno');
  assert.equal(filasDeEntregables([semana(1, '2027-01-08', { porDefinir: true }), semana(2, '2027-01-15')], HOY).length, 2);
  const doce = { entregables: Array.from({ length: 12 }, (_, i) => semana(i + 1, `2027-0${i < 6 ? 1 : 2}-1${i % 6}`)) };
  const seis = puntosALaVista(doce, doce.entregables[11]);
  assert.deepEqual([seis.length, seis.at(-1).id], [6, 's12']);
});

test('el avance se propone con el producto que nombra, y el del campo con ninguno', () => {
  const proyecto = { entregables: [
    { id: 'i', nombre: 'Informe final de resultados', clase: 'cliente' }, { id: 'p', nombre: 'Presentación de resultados', clase: 'cliente' },
    { id: 'b', nombre: 'Base limpia', clase: 'interno' },
  ] };
  const de = (nombre) => avancePropuesto(proyecto, nombre)?.id ?? null;
  assert.equal(de('Primer avance del informe final'), 'i');
  assert.equal(de('Informe, primer avance'), 'i');
  assert.equal(de('Avance 2 de la presentación'), 'p');
  assert.equal(de('Adelanto de resultados'), null);
  assert.equal(de('Reporte de avance del campo, semana 1'), null);
  assert.equal(de('Informe final de resultados'), null);
});

test('el plan propone lo que se envía y no repite lo que ya tiene entregable', () => {
  const data = {
    proyectos: [{ id: 'p', entregables: [] }],
    macros: [
      { id: 'm1', proyectoId: 'p', nombre: 'Informe de resultados', inicio: '2027-02-01', fin: '2027-02-12' },
      { id: 'm2', proyectoId: 'p', nombre: 'Base limpia', inicio: '2027-02-20', fin: '2027-02-26' },
      { id: 'm3', proyectoId: 'p', nombre: 'Trabajo de campo', inicio: '2027-01-04', fin: '2027-01-30' },
    ],
    micros: [
      { id: 'a', macroId: 'm1', proyectoId: 'p', nombre: 'Envío del informe a la DAA', fecha: '2027-02-12', dias: 1 },
      { id: 'b', macroId: 'm3', proyectoId: 'p', nombre: 'Envío de invitaciones', fecha: '2027-01-05', dias: 1 },
      { id: 'c', macroId: 'm3', proyectoId: 'p', nombre: 'Envío del reporte de cobertura al cliente', fecha: '2027-01-29', dias: 1 },
    ],
  };
  const propone = (d, o) => entregablesDelPlan(d, 'p', o).map((x) => [x.nombre, x.fecha]);
  assert.deepEqual(propone(data), [['Reporte de cobertura', '2027-01-29'], ['Informe de resultados', '2027-02-12'], ['Base limpia', '2027-02-26']]);
  assert.equal(propone(data, { soloEnvios: true }).length, 2);
  const conUno = { ...data, proyectos: [{ id: 'p', entregables: [{ id: 'e', nombre: 'Informe', microId: 'a' }] }] };
  assert.deepEqual(propone(conUno).map(([n]) => n), ['Reporte de cobertura', 'Base limpia']);
});

test('un insumo dicho en una frase se separa en qué, de quién y para cuándo', () => {
  const lee = (frase) => { const r = leerInsumo(frase, { hoy: HOY, personas: ['Elena Ejemplo'] }); return [r.que, r.de, r.para]; };
  assert.deepEqual(lee('Padrón de docentes, lo manda la DAA, para el 8 de enero'), ['Padrón de docentes', 'DAA', '2027-01-08']);
  assert.deepEqual(lee('base de matrícula que envía Registro el 12/1'), ['Base de matrícula', 'Registro', '2027-01-12']);
  assert.deepEqual(lee('Lista de sedes de Elena para el viernes 8 de enero'), ['Lista de sedes', 'Elena', '2027-01-08']);
  assert.deepEqual(lee('logo nuevo de elena'), ['Logo nuevo', 'Elena', null]);
  assert.deepEqual(lee('Cuestionario aprobado, nos pasa el cliente antes del 15 de enero'), ['Cuestionario aprobado', 'Cliente', '2027-01-14']);
  assert.deepEqual(lee('Para el 5 de enero, directorio de sedes, de Logística'), ['Directorio de sedes', 'Logística', '2027-01-05']);
  assert.deepEqual(lee('Resultados de la Encuesta de Clima'), ['Resultados de la Encuesta de Clima', '', null]);
  assert.deepEqual(lee('Acta de la entrega de equipos'), ['Acta de la entrega de equipos', '', null]);
  assert.deepEqual(lee('Encuestas, la envía Lucía'), ['Encuestas', 'Lucía', null]);
  assert.deepEqual(lee('Padrón'), ['Padrón', '', null]);
  assert.deepEqual(lee(''), ['', '', null]);
});

test('el tipo sale del nombre, se asigna a varios y no confunde un avance con un reporte', () => {
  const tipos = (nombre) => tipoSugerido({}, nombre);
  assert.equal(tipos('Reporte de avance del campo, semana 1'), 'reporte-de-avance');
  assert.equal(tipos('Reporte de control de calidad: rechazos por encuestador'), null);
  assert.equal(tipos('Primer avance del informe final'), 'informe');
  assert.equal(tipos('Encuesta a docentes'), 'instrumento');
  const data = { proyectos: [{ id: 'p', entregables: [semana(1, '2027-01-08'), semana(2, '2027-01-15'), { id: 'i', nombre: 'Informe', fecha: '2027-01-20', estado: 'pendiente' }] }] };
  const [mayor] = tiposPorProponer(data, data.proyectos[0].entregables);
  assert.deepEqual([mayor.tipo, mayor.ids], ['reporte-de-avance', ['s1', 's2']]);
  const con = fijarTipo({ proyectoId: 'p', entregableIds: mayor.ids, tipo: mayor.tipo })(data);
  assert.deepEqual(con.proyectos[0].entregables.map((e) => e.tipo), ['reporte-de-avance', 'reporte-de-avance', undefined]);
  assert.equal(fijarTipo({ proyectoId: 'p', entregableIds: mayor.ids, tipo: mayor.tipo })(con), con);
});

test('el avance queda debajo de su producto final', () => {
  const [a, f] = [{ id: 'a', nombre: 'Primer avance', avanceDe: 'f' }, { id: 'f', nombre: 'Informe final' }];
  const { secciones, avances } = conSusAvances([{ clave: '1', grupos: [{ clave: 'g', entregables: [f, { id: 'z' }] }] }, { clave: '2', grupos: [{ clave: 'h', entregables: [a] }] }]);
  assert.deepEqual(secciones.map((s) => s.grupos.map((g) => g.entregables.map((e) => e.id))), [[['f', 'a', 'z']]]);
  assert.ok(avances.has('a'));
});

test('en Mi día, lo que se repite cada semana se junta por proyecto (P7)', () => {
  const p = (clave, nombre, proyectoId = 'p1') => ({ clave, tipo: 'producto', nombre, proyectoId });
  const items = [p('a', 'Reporte de avance, semana 1'), p('b', 'Base final'), p('c', 'Reporte de avance, semana 2'), p('d', 'Reporte de avance, semana 1', 'p2')];
  assert.deepEqual(juntarSeries(items).map((x) => x.items?.map((i) => i.clave) ?? x.clave), [['a', 'c'], 'b', 'd']);
});
