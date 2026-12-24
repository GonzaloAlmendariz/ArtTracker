import test from 'node:test';
import assert from 'node:assert/strict';
import { crearLectorDeMicro } from './linea-de-micro.js';

const gente = [['s', 'Samuel Soto'], ['c', 'Carla Díaz'], ['b', 'Bruno Sáenz'], ['r', 'Rita Paz'], ['dl', 'Daniela Ríos'], ['d', 'Daniel Vega']];
const data = {
  responsables: gente.map(([id, nombre]) => ({ id, nombre })), proyectos: [{ id: 'p', nombre: 'P' }],
  macros: [], micros: [], ajustes: { feriados: [] },
};
const leer = crearLectorDeMicro(data, 'p', '2026-08-03'); // lunes

// [texto, nombre, quién, fecha, días]
const CASOS = [
  ['Capacitación de supervisores rita 11 set', 'Capacitación de supervisores', 'r', '2026-09-11', 1],
  ['Depurar duplicados samuel miércoles 5', 'Depurar duplicados', 's', '2026-08-05', 1],
  ['Primera versión del PPT samuel y daniel 11 al 14 ago', 'Primera versión del PPT', 's,d', '2026-08-11', 4],
  ['Visita a campo del 11/8 al 13/8 rita', 'Visita a campo', 'r', '2026-08-11', 3],
  ['Taller 11 al 13 rita', 'Taller', 'r', '2026-08-11', 3],
  ['Subir 5 al 10 casos', 'Subir 5 al 10 casos', '', null, 1],
  ['Visita 30 de febrero', 'Visita 30 de febrero', '', null, 1],
  ['carla: revisar PPT 14 ago', 'revisar PPT', 'c', '2026-08-14', 1],
  ['Transcripción entrevista 7', 'Transcripción entrevista 7', '', null, 1],
  ['Transcripción entrevista 7 daniela 7 ago', 'Transcripción entrevista 7', 'dl', '2026-08-07', 1],
  ['Mandar base a Rita', 'Mandar base a Rita', '', null, 1],
  ['Mandar base a Rita, samuel, hoy', 'Mandar base a Rita', 's', '2026-08-03', 1],
  ['Subsanación (Samuel, 7 ago)', 'Subsanación', 's', '2026-08-07', 1],
  ['Plan de análisis: variables 2025 carla vie 7', 'Plan de análisis: variables 2025', 'c', '2026-08-07', 1],
  ['cuadro comparativo 2024 vs 2025 samuel el 7', 'cuadro comparativo 2024 vs 2025', 's', '2026-08-07', 1],
  ['Borrador 2 días samuel 4 ago', 'Borrador', 's', '2026-08-04', 2],
  ['Revisar informe Carla/Samuel 14 ago', 'Revisar informe', 'c,s', '2026-08-14', 1],
  ['Corregir P12 a P20 samuel mañana', 'Corregir P12 a P20', 's', '2026-08-04', 1],
  ['Encuesta 2026', 'Encuesta 2026', '', null, 1],
  ['Revisar lo de Carla', 'Revisar lo de Carla', '', null, 1],
  ['Revisión de la matriz carla 27', 'Revisión de la matriz', 'c', '2026-08-27', 1],
];
for (const [texto, nombre, quien, fecha, dias] of CASOS) {
  test(texto, () => {
    const l = leer(texto);
    assert.deepEqual([l.nombre, l.responsableIds.join(), l.fecha, l.dias], [nombre, quien, fecha, dias]);
  });
}

test('el plazo del cliente sale del nombre', () => {
  const l = leer('Comentarios del cliente hasta el viernes 14 ago');
  assert.deepEqual([l.nombre, l.fecha, l.espera], ['Comentarios del cliente', '2026-08-14', { de: 'Cliente', hasta: '2026-08-14', textoEntero: 'Comentarios del cliente hasta el viernes 14 ago' }]);
  assert.equal(leer('Comentarios del cliente 14 ago').espera, null);
  assert.equal(leer('Atender comentarios de Rita hasta el viernes 14 ago').espera, null);
});

test('la hora dicha no se pierde', () => {
  const l = leer('Presentar avance lunes 10 a las 9am samuel');
  assert.deepEqual([l.nombre, l.fecha, l.responsableIds], ['Presentar avance, a las 9am', '2026-08-10', ['s']]);
});
