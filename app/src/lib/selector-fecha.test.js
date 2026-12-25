import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acotar, acotarRango, anioPosible, atajosDeFecha, casillasDelMes, diasHabiles, fechaCorta, fechaLarga,
  fichasDeFecha, mesMas, permitido, primerDiaLibre, relativo, rangoLegible } from './selector-fecha.js';
import { sugerenciasDeFecha } from './fechas-naturales.js';

const HOY = '2026-09-28'; // lunes
const feriados = new Set(['2026-10-08']);

test('fechas legibles: corta, larga y relativa', () => {
  assert.equal(fechaCorta('2026-10-02', HOY), 'vie 2 oct');
  assert.equal(fechaCorta('2027-01-04', HOY), 'lun 4 ene 2027');
  assert.equal(fechaLarga('2026-10-13', HOY), 'Martes 13 de octubre');
  assert.equal(relativo('2026-09-28', HOY), 'hoy');
  assert.equal(relativo('2026-09-29', HOY), 'mañana');
  assert.equal(relativo('2026-10-13', HOY), 'en 15 días');
  assert.equal(relativo('2026-09-25', HOY), 'hace 3 días');
});

test('el límite: permitido, acotar y acotar un rango sin cambiar su largo', () => {
  const macro = { inicio: '2026-09-21', fin: '2026-10-09' };
  assert.equal(permitido('2026-10-13', macro), false);
  assert.equal(permitido('2026-10-01', macro), true);
  assert.equal(permitido('2026-10-13', null), true);
  assert.equal(acotar('2026-10-13', macro), '2026-10-09');
  assert.equal(acotar('2026-09-01', macro), '2026-09-21');
  const fase = { inicio: '2026-10-19', fin: '2026-10-30' };
  assert.deepEqual(acotarRango('2026-10-12', '2026-10-16', fase), ['2026-10-19', '2026-10-23']);
  assert.deepEqual(acotarRango('2026-10-26', '2026-11-03', fase), ['2026-10-22', '2026-10-30']);
  assert.deepEqual(acotarRango('2026-10-01', '2026-11-30', fase), ['2026-10-19', '2026-10-30']);
});

test('días hábiles sin fines de semana ni feriados', () => {
  assert.equal(diasHabiles('2026-10-05', '2026-10-09', feriados), 4);
  assert.equal(diasHabiles('2026-10-05', '2026-10-11', null), 5);
});

test('las casillas del mes van de lunes a domingo, en blanco fuera del mes', () => {
  const octubre = casillasDelMes('2026-10');
  assert.equal(octubre.length, 42);
  assert.deepEqual(octubre.slice(0, 4), [null, null, null, '2026-10-01']);
  assert.equal(mesMas('2026-12', 1), '2027-01');
  assert.equal(mesMas('2026-01', -1), '2025-12');
});

test('primer día libre: hábil, dentro del límite y sin micro ese día', () => {
  const limite = { inicio: '2026-09-21', fin: '2026-10-09' };
  assert.equal(primerDiaLibre({ limite, ocupados: new Set(['2026-09-28']), hoy: HOY, feriados }), '2026-09-29');
  assert.equal(primerDiaLibre({ limite: { inicio: '2026-10-08', fin: '2026-10-08' }, hoy: HOY, feriados }), null);
});

test('atajos: los del contexto primero y los generales solo si caen dentro', () => {
  const contexto = { tipo: 'macro', nombre: 'Informe preliminar', inicio: '2026-09-30', fin: '2026-10-16', micros: [{ fecha: '2026-09-30', nombre: 'Tablas' }], otras: [] };
  const { propios, generales } = atajosDeFecha({ hoy: HOY, contexto, fechaFinal: '2026-10-30', feriados });
  assert.deepEqual(propios.map((a) => [a.etiqueta, a.inicio]), [['Primer día libre', '2026-10-01'], ['Último día', '2026-10-16']]);
  assert.deepEqual(generales.map((a) => a.etiqueta), ['Este viernes', 'Lunes que viene', 'En dos semanas']);
  const sinContexto = atajosDeFecha({ hoy: HOY, fechaFinal: '2026-10-30' });
  assert.deepEqual(sinContexto.propios, []);
  assert.equal(sinContexto.generales.length, 6);
  const rango = atajosDeFecha({ hoy: HOY, modoRango: true, contexto: { tipo: 'fase', nombre: 'Resultados', inicio: '2026-10-19', fin: '2026-10-30' } });
  assert.deepEqual(rango.propios.map((a) => [a.inicio, a.fin]), [['2026-10-19', '2026-10-30'], ['2026-10-19', '2026-10-30']]);
  assert.deepEqual(rango.generales, []);
});

test('fichas del pie: fecha con avisos, macro, fase y lo que había antes', () => {
  const contexto = {
    tipo: 'macro', nombre: 'Procesamiento', inicio: '2026-09-21', fin: '2026-10-09',
    fase: { nombre: 'Análisis', inicio: '2026-09-21', fin: '2026-10-16' },
    micros: [{ fecha: '2026-10-08', nombre: 'Tablas' }],
  };
  const fichas = fichasDeFecha({
    pendiente: '2026-10-08', valor: '2026-10-05', contexto, hoy: HOY, feriados,
    nombresFeriados: new Map([['2026-10-08', 'Combate de Angamos']]), fechaFinal: '2026-10-30',
  });
  assert.deepEqual(fichas.map((f) => f.etiqueta), ['Fecha', 'Macro', 'Fase', 'Antes']);
  assert.equal(fichas[0].valor, 'Jueves 8 de octubre');
  assert.deepEqual(fichas[0].pastillas.map((p) => p.texto), ['Feriado: Combate de Angamos', 'Ya hay una micro']);
  assert.equal(fichas[3].valor, 'lun 5 oct');
  const sinCambio = fichasDeFecha({ pendiente: '2026-10-05', valor: '2026-10-05', hoy: HOY });
  assert.deepEqual(sinCambio.map((f) => f.etiqueta), ['Fecha']);
  const rango = fichasDeFecha({ modoRango: true, seleccion: ['2026-10-19', '2026-11-03'], rango: ['2026-10-19', '2026-10-23'], hoy: HOY, fechaFinal: '2026-10-30' });
  assert.deepEqual(rango.map((f) => f.etiqueta), ['Rango', 'Antes']);
  assert.deepEqual(rango[0].pastillas.map((p) => p.texto), ['Pasa la fecha final']);
});

test('atajos: sin días repetidos y «En dos semanas» en día hábil', () => {
  const domingo = '2026-09-27';
  const { generales } = atajosDeFecha({ hoy: domingo });
  const dias = generales.map((a) => a.inicio);
  assert.equal(new Set(dias).size, dias.length);
  assert.deepEqual(generales.map((a) => a.etiqueta), ['Hoy', 'Mañana', 'Este viernes', 'En dos semanas']);
  assert.equal(generales.find((a) => a.etiqueta === 'En dos semanas').inicio, '2026-10-12');
});

test('intersectarLimites: el contexto recortado por min y max', async () => {
  const { intersectarLimites } = await import('./selector-fecha.js');
  const fase = { tipo: 'fase', nombre: 'Campo', inicio: '2026-10-01', fin: '2026-10-31' };
  assert.deepEqual(intersectarLimites(fase, { inicio: '2026-10-10', fin: null }), { ...fase, inicio: '2026-10-10' });
  assert.deepEqual(intersectarLimites(fase, null), fase);
  assert.deepEqual(intersectarLimites(null, { inicio: '2026-10-10' }), { inicio: '2026-10-10' });
});

test('un rango se lee como un día o como del… al…, con el año solo si no es el de hoy', () => {
  assert.equal(rangoLegible('2026-10-07', '2026-10-07', '2026-09-30'), 'Miércoles 7 de octubre');
  assert.equal(rangoLegible('2026-09-28', '2026-10-02', '2026-09-30'), 'Del lun 28 set al vie 2 oct');
  assert.equal(rangoLegible('2026-12-31', '2027-01-04', '2026-09-30'), 'Del jue 31 dic al lun 4 ene 2027');
  assert.equal(rangoLegible('', '2026-10-02'), '');
});

test('un año mal escrito no se propone', () => {
  assert.deepEqual(sugerenciasDeFecha('15/1/180', HOY), []);
  assert.equal(anioPosible('2207-01-15', HOY), false);
  assert.equal(anioPosible('1800-01-15', HOY), false);
  assert.equal(anioPosible('2019-01-15', HOY), true);
  assert.equal(anioPosible('2030-01-15', HOY), true);
});
