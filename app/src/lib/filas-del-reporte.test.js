// Las filas del reporte del día: de dónde sale cada respuesta y qué se envía.
import test from 'node:test';
import assert from 'node:assert/strict';
import { envioDelReporte, formVacio, gruposDelReporte, partesDelExtra, reporteRecibido, respuestaDe, sinPedazo, ultimosReportes } from './filas-del-reporte.js';
import { leerReporteEnFrase } from './reporte-en-frase.js';

const tareas = [
  { clave: 'micro:base', titulo: 'Base limpia', proyectoId: 'a', propuesta: { avance: 'terminada', porque: 'Versión 2 enviada a las 11:20' } },
  { clave: 'micro:pasos', titulo: 'Ajuste de preguntas', proyectoId: 'a', propuesta: { avance: 'avance', porque: '2 de 3 pasos marcados hoy' } },
  { clave: 'micro:sup', titulo: 'Supervisión', proyectoId: 'a' },
  { clave: 'macro:informe', titulo: 'Informe', proyectoId: 'b' },
  { clave: 'compromiso:1', titulo: 'Supervisión acordada', proyectoId: 'a', igualA: 'micro:sup' },
];
const reporte = { tareas, proyectos: [{ id: 'a', nombre: 'Alfa' }, { id: 'b', nombre: 'Beta' }], enviado: null };
const leer = (frase) => leerReporteEnFrase(frase, { tareas: tareas.filter((t) => !t.igualA), proyectos: reporte.proyectos });
const con = (cambio) => ({ ...formVacio(), ...cambio });
const respuesta = (i, form, enviado = null) => respuestaDe(tareas[i], { form, lectura: leer(form.frase), enviado });

test('manda lo tocado, después la frase, lo enviado y lo registrado', () => {
  assert.deepEqual(respuesta(1, con({})), { avance: 'avance', nota: '', origen: 'propuesta', porque: '2 de 3 pasos marcados hoy' });
  const enviado = { tareas: [{ clave: 'micro:pasos', avance: 'nada', nota: 'Otra prioridad' }] };
  assert.equal(respuesta(1, con({}), enviado).origen, 'enviado');
  assert.deepEqual(respuesta(1, con({ frase: 'Terminé el ajuste' }), enviado), { avance: 'terminada', nota: '', origen: 'frase', antes: '2 de 3 pasos marcados hoy' });
  assert.deepEqual(respuesta(1, con({ frase: 'Terminé el ajuste', tareas: { 'micro:pasos': { avance: 'trabada', nota: 'Falta la muestra' } } })), { avance: 'trabada', nota: 'Falta la muestra', nuevaFecha: null, origen: 'mano' });
});

test('sube lo que nombra la frase; elegir a mano no mueve la fila', () => {
  const orden = (form) => gruposDelReporte(reporte, form, leer(form.frase)).map((g) => [g.proyectoId, g.filas.map((f) => f.tarea.clave.split(':')[1]).join()]);
  assert.deepEqual(orden(con({})), [['a', 'base,pasos,sup'], ['b', 'informe']]);
  assert.deepEqual(orden(con({ frase: 'Avancé el informe, supervisión sin avance' })), [['b', 'informe'], ['a', 'sup,base,pasos']]);
  assert.deepEqual(orden(con({ tareas: { 'micro:sup': { avance: 'avance', nota: '' } } })), [['a', 'base,pasos,sup'], ['b', 'informe']]);
});

test('se envía lo que está a la vista; lo que no se contestó va como nota', () => {
  const form = con({ frase: 'Avancé la supervisión. Se cayó el internet', general: 'Ayer también' });
  const envio = envioDelReporte(reporte, form, leer(form.frase));
  assert.deepEqual(envio.tareas.map((t) => [t.clave, t.avance]), [['micro:sup', 'avance'], ['micro:base', 'terminada'], ['micro:pasos', 'avance']]);
  assert.equal(envio.general, 'Ayer también. Se cayó el internet');
  // Sin respuesta y sin registro no se inventa nada.
  assert.ok(!envio.tareas.some((t) => t.clave === 'macro:informe'));
});

test('quitar un pedazo deja la frase bien escrita', () => {
  const t = 'Terminé la base. Ayudé a Hugo, avancé el informe';
  const ini = t.indexOf('Ayudé');
  assert.equal(sinPedazo(t, { ini, fin: ini + 'Ayudé a Hugo'.length }), 'Terminé la base. Avancé el informe');
  assert.equal(sinPedazo('Ayudé a Hugo', { ini: 0, fin: 12 }), '');
  assert.deepEqual(partesDelExtra('Piloto de campo: apoyo a Hugo'), { titulo: 'Piloto de campo', detalle: 'Apoyo a Hugo' });
  assert.deepEqual(partesDelExtra('Reunión: 3 acuerdos'), { titulo: 'Reunión: 3 acuerdos', detalle: '' });
});

test('coordinación ve primero lo que espera y un acuerdo repetido una vez', () => {
  const r = { tareas: [
    { clave: 'micro:a', titulo: 'Informe', proyectoId: 'a', avance: 'terminada', tipo: 'micro' },
    { clave: 'compromiso:x', titulo: 'Rosa envía el informe', proyectoId: 'a', avance: 'terminada', tipo: 'compromiso' },
    { clave: 'micro:b', titulo: 'Base', proyectoId: 'a', avance: 'trabada', tipo: 'micro' },
  ] };
  assert.deepEqual(reporteRecibido(r).map((g) => [g.titulo, g.tareas.map((t) => t.clave)]), [['En espera', ['micro:b']], ['Completadas', ['micro:a']]]);
});

test('en Hoy salen los del último día con reportes', () => {
  const data = { responsables: [{ id: 'r1', nombre: 'Uno' }], reportesDia: [{ fecha: '2026-10-01', responsableId: 'r1' }, { fecha: '2026-10-02', responsableId: 'r1' }, { fecha: '2026-10-02', responsableId: 'se-fue' }] };
  const r = ultimosReportes(data, '2026-10-05', '2026-10-01');
  assert.deepEqual([r.fecha, r.reportes.length], ['2026-10-02', 1]);
  assert.equal(ultimosReportes(data, '2026-10-12', '2026-10-08').reportes.length, 0);
});

test('un evento lleva su nueva fecha aparte y no queda "en avance"', () => {
  const evento = { clave: 'macro:e', titulo: 'Capacitación', proyectoId: 'sat', evento: true, propuesta: { avance: 'avance', porque: 'En curso desde las 9:00 a. m.' } };
  const reporte = { tareas: [evento], enviado: { tareas: [{ clave: 'macro:e', avance: 'reprogramada', nota: 'Cambio del local', nuevaFecha: '2026-12-30' }] } };
  const sinFrase = { respuestas: new Map(), extras: [], dudas: [], notas: [] };
  assert.equal(respuestaDe(evento, { form: formVacio(), lectura: sinFrase }).avance, null);
  assert.deepEqual(envioDelReporte(reporte, formVacio(reporte.enviado), sinFrase).tareas, [{ clave: 'macro:e', avance: 'reprogramada', nota: 'Cambio del local', nuevaFecha: '2026-12-30' }]);
  const dicha = { ...sinFrase, respuestas: new Map([['macro:e', { avance: 'avance', nota: 'Con 12 personas' }]]) };
  assert.deepEqual([respuestaDe(evento, { form: formVacio(), lectura: dicha }).avance, respuestaDe(evento, { form: formVacio(), lectura: dicha }).nota], [null, 'Con 12 personas']);
  const pasada = { ...sinFrase, respuestas: new Map([['macro:e', { avance: 'avance', nota: 'Reprogramada para el jueves' }]]) };
  assert.equal(respuestaDe(evento, { form: formVacio(), lectura: pasada }).avance, 'reprogramada');
});
