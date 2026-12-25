import test from 'node:test';
import assert from 'node:assert/strict';
import { leerTituloDeEvento } from './evento-escrito.js';
import { fechaCompleta, sugerenciasDeFecha } from './fechas-naturales.js';
import { fechasDeTexto } from './transcripcion.js';

// Viernes 14 de agosto de 2026. Todo el archivo se apoya en esta fecha: fijarla
// es lo que hace que las pruebas signifiquen lo mismo cualquier día del año.
const VIERNES = '2026-08-14';
const valores = (consulta, hoy = VIERNES) => sugerenciasDeFecha(consulta, hoy).map((item) => item.valor);

test('los atajos hablados resuelven a la fecha que uno espera', () => {
  assert.deepEqual(valores('hoy'), ['2026-08-14']);
  assert.deepEqual(valores('mañana'), ['2026-08-15']);
  assert.deepEqual(valores('manana'), ['2026-08-15'], 'escribir sin tilde tiene que valer igual');
  assert.deepEqual(valores('pasado mañana'), ['2026-08-16']);
  assert.deepEqual(valores('ayer'), ['2026-08-13']);
  assert.deepEqual(valores('fin de mes'), ['2026-08-31']);
});

test('«próxima semana» cae en el lunes siguiente, no siete días exactos', () => {
  // Viernes 14 → lunes 17. Sumar 7 daría el viernes 21, que no es lo que
  // alguien quiere decir con «la próxima semana».
  assert.deepEqual(valores('próxima semana'), ['2026-08-17']);
  assert.deepEqual(valores('semana que viene'), ['2026-08-17']);
});

test('un día de la semana ofrece el próximo y el de la semana siguiente', () => {
  // Decir «viernes» un viernes es ambiguo: se ofrecen las dos lecturas.
  assert.deepEqual(valores('viernes'), ['2026-08-14', '2026-08-21']);
  assert.deepEqual(valores('lunes'), ['2026-08-17', '2026-08-24']);
  assert.deepEqual(valores('miercoles'), ['2026-08-19', '2026-08-26']);
});

test('basta el principio del nombre para encontrar el día', () => {
  assert.ok(valores('vie').includes('2026-08-14'));
  assert.ok(valores('ju').includes('2026-08-20'));
  // «m» es ambiguo entre mañana, martes y miércoles: aparecen los tres.
  const ambiguos = valores('m');
  assert.ok(ambiguos.includes('2026-08-15'), 'mañana');
  assert.ok(ambiguos.includes('2026-08-18'), 'martes');
  assert.ok(ambiguos.includes('2026-08-19'), 'miércoles');
});

test('las fechas en cifras se leen con el día primero', () => {
  assert.deepEqual(valores('20/8'), ['2026-08-20']);
  assert.deepEqual(valores('03-09'), ['2026-09-03']);
  assert.deepEqual(valores('1.10.2027'), ['2027-10-01']);
  assert.deepEqual(valores('5/1/27'), ['2027-01-05']);
});

test('una fecha en cifras que no existe no se corrige sola', () => {
  // `new Date(2026, 1, 31)` daría 3 de marzo en silencio; preferimos no ofrecer nada.
  assert.deepEqual(valores('31/2'), []);
  assert.deepEqual(valores('45/1'), []);
  assert.deepEqual(valores('10/13'), []);
});

test('«en N días» y «en N semanas» cuentan desde hoy', () => {
  assert.deepEqual(valores('en 3 dias'), ['2026-08-17']);
  assert.deepEqual(valores('en 10 días'), ['2026-08-24']);
  assert.deepEqual(valores('en 2 semanas'), ['2026-08-28']);
});

test('sin nada escrito se ofrece lo que se usa casi siempre', () => {
  const sugerencias = sugerenciasDeFecha('', VIERNES);
  assert.ok(sugerencias.length >= 4);
  assert.equal(sugerencias[0].valor, VIERNES);
  assert.equal(sugerencias[1].valor, '2026-08-15');
});

test('cada sugerencia trae etiqueta legible y a qué distancia queda', () => {
  const [hoy] = sugerenciasDeFecha('hoy', VIERNES);
  // Sin año cuando es el que corre; con año si es otro.
  assert.equal(hoy.etiqueta, '14 ago');
  assert.equal(sugerenciasDeFecha('5/1/2027', VIERNES)[0].etiqueta.endsWith('2027'), true);
  assert.equal(hoy.detalle, 'viernes, hoy');

  const [manana] = sugerenciasDeFecha('mañana', VIERNES);
  assert.equal(manana.detalle, 'sábado, mañana');

  const [lunes] = sugerenciasDeFecha('lunes', VIERNES);
  assert.equal(lunes.detalle, 'lunes, en 3 días');
});

test('cruzar fin de mes y fin de año no descuadra la cuenta', () => {
  assert.deepEqual(valores('mañana', '2026-08-31'), ['2026-09-01']);
  assert.deepEqual(valores('mañana', '2026-12-31'), ['2027-01-01']);
  assert.deepEqual(valores('fin de mes', '2026-02-10'), ['2026-02-28']);
  assert.deepEqual(valores('fin de mes', '2028-02-10'), ['2028-02-29'], 'año bisiesto');
});

test('una consulta que no es fecha no inventa nada', () => {
  assert.deepEqual(valores('kamila'), []);
  assert.deepEqual(valores('informe final'), []);
});

test('una fecha escrita entera se reconoce para ponerla sin elegir', () => {
  const valor = (consulta) => fechaCompleta(consulta, VIERNES)?.valor ?? null;
  assert.equal(valor('viernes'), '2026-08-14');
  assert.equal(valor('mañana'), '2026-08-15');
  assert.equal(valor('Miercoles'), '2026-08-19');
  assert.equal(valor('fin de mes'), '2026-08-31');
  assert.equal(valor('30/9'), '2026-09-30');
  assert.equal(valor('en 3 días'), '2026-08-17');
  // A medio escribir o ambiguo: se espera a que la persona elija o siga.
  assert.equal(valor('vier'), null);
  assert.equal(valor('pasado'), null);
  assert.equal(valor('fin'), null);
  assert.equal(valor('30'), null);
  assert.equal(valor('en 3'), null);
  assert.equal(valor('5000'), null);
  assert.equal(valor(''), null);
});

test('el menú «$» entiende el número solo y frases enteras', () => {
  const H = '2026-12-18';
  const valores = (t) => sugerenciasDeFecha(t, H).map((s) => s.valor);
  assert.deepEqual(valores('22'), ['2026-12-22', '2027-01-22']);
  assert.deepEqual(valores('el 5'), ['2027-01-05', '2027-02-05']);
  assert.deepEqual(valores('lunes 22'), ['2026-12-22']);
  assert.deepEqual(valores('martes pasado'), ['2026-12-15']);
  assert.deepEqual(valores('mediados de enero'), ['2027-01-15']);
  assert.deepEqual(valores('dentro de 2 semanas'), ['2027-01-01']);
  assert.deepEqual(valores('fin de año'), ['2026-12-31']);
  assert.deepEqual(valores('nada que ver'), []);
});

test('sin año es el día más cercano: en enero, un día de diciembre es el que pasó', () => {
  assert.deepEqual(valores('28 dic', '2027-01-04'), ['2026-12-28', '2027-12-28'], 'el próximo queda de segunda opción');
  assert.deepEqual(valores('28/12', '2027-01-04'), ['2026-12-28', '2027-12-28']);
  assert.deepEqual(valores('28 dic 2027', '2027-01-04'), ['2027-12-28']);
  assert.deepEqual(valores('30 jul', '2027-01-04'), ['2027-07-30']);
  assert.deepEqual(valores('10 ene', '2026-11-20'), ['2027-01-10']);
  assert.deepEqual(valores('31 feb', '2027-01-04'), []);
  assert.deepEqual(fechasDeTexto('se entregó el 28 de diciembre', '2027-01-04').map((f) => f.valor), ['2026-12-28']);
});

test('con el año delante, el día y el mes no se cambian de lugar', () => {
  assert.equal(sugerenciasDeFecha('2027/01/05', '2026-12-24')[0].valor, '2027-01-05');
  assert.equal(fechaCompleta('2027-01-05', '2026-12-24')?.valor, '2027-01-05');
});

test('un día dicho de otra manera se lee igual en un campo, en un evento y en el reporte', () => {
  const HOY_ = '2026-12-23';
  for (const [dicho, dia] of [
    ['el primer lunes de enero', '2027-01-04'], ['el jueves en ocho', '2026-12-31'], ['la quincena', '2027-01-15'],
    ['la segunda semana de enero', '2027-01-15'], ['quince de enero', '2027-01-15'], ['el último día de enero', '2027-01-31'],
    ['después de año nuevo', '2027-01-04'], ['a mediados de enero', '2027-01-15'], ['de acá a una semana', '2026-12-30'],
  ]) {
    assert.equal(sugerenciasDeFecha(dicho, HOY_)[0]?.valor, dia, `campo: ${dicho}`);
    const evento = leerTituloDeEvento(`Taller ${dicho}`, { hoy: HOY_ });
    assert.deepEqual([evento.titulo, evento.fecha], ['Taller', dia], `evento: ${dicho}`);
    assert.equal(fechasDeTexto(`Taller ${dicho}`, HOY_)[0]?.valor, dia, `reporte: ${dicho}`);
  }
});
