import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HORAS_POR_DIA,
  HORAS_SEMANA_POR_DEFECTO,
  horasADias,
  horasEnSemana,
  leerDisponibilidadSemanal,
  leerHoras,
  normalizarDisponibilidadSemanal,
  normalizarDisponibilidadesSemanales,
  normalizarSemana,
  puedeAceptarDiasAdicionales,
} from './availability.js';

test('normaliza cualquier fecha válida al lunes ISO de su semana', () => {
  assert.equal(normalizarSemana('2026-07-20'), '2026-07-20');
  assert.equal(normalizarSemana('2026-07-23'), '2026-07-20');
  assert.equal(normalizarSemana('2026-07-19'), '2026-07-13');
  assert.equal(normalizarSemana('2026-02-30'), null);
  assert.equal(normalizarSemana('19/07/2026'), null);
});

// Un campo que esta versión no conoce pasa sin tocar (lib/campos-desconocidos.js):
// lo pudo escribir una versión más nueva de la app en el mismo servidor.
test('normaliza registros de forma idempotente y conserva los campos que no conoce', () => {
  const entrada = {
    responsableId: '  r-1 ',
    semana: '2026-07-23',
    horasDisponibles: '20',
    motivo: '  Jornada parcial ',
    nota: '  Solo mañanas  ',
    persistido: true,
  };
  const esperado = {
    responsableId: 'r-1',
    semana: '2026-07-20',
    horasDisponibles: 20,
    motivo: 'Jornada parcial',
    nota: 'Solo mañanas',
    persistido: true,
  };
  const unaVez = normalizarDisponibilidadSemanal(entrada);
  assert.deepEqual(unaVez, esperado);
  assert.deepEqual(normalizarDisponibilidadSemanal(unaVez), esperado);
  assert.equal(normalizarDisponibilidadSemanal({ semana: '2026-07-20' }), null);
});

test('aplica 40 horas por defecto y acota la disponibilidad entre 0 y 40', () => {
  const base = { responsableId: 'r-1', semana: '2026-07-20' };
  assert.equal(normalizarDisponibilidadSemanal(base).horasDisponibles, HORAS_SEMANA_POR_DEFECTO);
  assert.equal(normalizarDisponibilidadSemanal({ ...base, horasDisponibles: -4 }).horasDisponibles, 0);
  assert.equal(normalizarDisponibilidadSemanal({ ...base, horasDisponibles: 52 }).horasDisponibles, 40);
  assert.equal(normalizarDisponibilidadSemanal({ ...base, horasDisponibles: 'no-numero' }).horasDisponibles, 40);
});

test('normaliza una colección, descarta inválidos y conserva el último valor de cada persona y semana', () => {
  const normalizadas = normalizarDisponibilidadesSemanales([
    { responsableId: 'r-2', semana: '2026-07-27', horasDisponibles: 16 },
    { responsableId: '', semana: '2026-07-20', horasDisponibles: 8 },
    { responsableId: 'r-1', semana: '2026-07-22', horasDisponibles: 24 },
    { responsableId: 'r-1', semana: '2026-07-20', horasDisponibles: 20 },
  ]);
  assert.deepEqual(normalizadas.map(({ responsableId, semana, horasDisponibles }) =>
    [responsableId, semana, horasDisponibles]), [
    ['r-1', '2026-07-20', 20],
    ['r-2', '2026-07-27', 16],
  ]);
  assert.deepEqual(normalizarDisponibilidadesSemanales(normalizadas), normalizadas);
});

test('lee la disponibilidad registrada y usa 40 horas como fallback sin mutar la fuente', () => {
  const registros = [{
    responsableId: 'r-1', semana: '2026-07-20', horasDisponibles: 12,
    motivo: 'Capacitación', nota: 'Miércoles',
  }];
  const copia = structuredClone(registros);
  assert.equal(leerDisponibilidadSemanal(registros, 'r-1', '2026-07-24').horasDisponibles, 12);
  assert.deepEqual(leerDisponibilidadSemanal(registros, 'r-2', '2026-07-24'), {
    responsableId: 'r-2',
    semana: '2026-07-20',
    horasDisponibles: 40,
    motivo: '',
    nota: '',
  });
  assert.equal(leerDisponibilidadSemanal(registros, '', '2026-07-20'), null);
  assert.deepEqual(registros, copia);
});

test('convierte horas a días usando jornadas de ocho horas', () => {
  assert.equal(HORAS_POR_DIA, 8);
  assert.equal(horasADias(20), 2.5);
  assert.equal(horasADias(40), 5);
  assert.equal(horasADias(-8), 0);
  assert.equal(horasADias('invalido'), 0);
});

test('acepta días adicionales solo cuando caben junto con la carga asignada', () => {
  const disponibilidades = [{ responsableId: 'r-1', semana: '2026-07-20', horasDisponibles: 20 }];
  const base = { disponibilidades, responsableId: 'r-1', semana: '2026-07-22', cargaAsignadaDias: 1.5 };
  assert.equal(puedeAceptarDiasAdicionales({ ...base, diasAdicionales: 1 }), true);
  assert.equal(puedeAceptarDiasAdicionales({ ...base, diasAdicionales: 1.01 }), false);
  assert.equal(puedeAceptarDiasAdicionales({ ...base, diasAdicionales: -1 }), false);
  assert.equal(puedeAceptarDiasAdicionales({ ...base, cargaAsignadaDias: -1, diasAdicionales: 1 }), false);
});

test('la disponibilidad cero nunca acepta una reasignación positiva', () => {
  const base = {
    disponibilidades: [{ responsableId: 'r-1', semana: '2026-07-20', horasDisponibles: 0 }],
    responsableId: 'r-1',
    semana: '2026-07-20',
    cargaAsignadaDias: 0,
  };
  assert.equal(puedeAceptarDiasAdicionales({ ...base, diasAdicionales: 0.01 }), false);
  assert.equal(puedeAceptarDiasAdicionales({ ...base, diasAdicionales: 0 }), true);
});

test('el fallback de 40 horas permite hasta cinco días totales', () => {
  const base = {
    disponibilidades: [], responsableId: 'r-3', semana: '2026-07-20', cargaAsignadaDias: 4,
  };
  assert.equal(puedeAceptarDiasAdicionales({ ...base, diasAdicionales: 1 }), true);
  assert.equal(puedeAceptarDiasAdicionales({ ...base, diasAdicionales: 1.1 }), false);
  assert.equal(puedeAceptarDiasAdicionales({ ...base, semana: 'fecha-invalida', diasAdicionales: 1 }), false);
});

test('lee las horas escritas y rechaza lo que no es de 0 a 40', () => {
  assert.deepEqual(['37,5', ' 20 ', '0', '40'].map(leerHoras), [37.5, 20, 0, 40]);
  assert.deepEqual(['', '41', '-3', 'ocho', null].map(leerHoras), [null, null, null, null, null]);
});

test('las horas de siempre valen todas las semanas y la excepción solo la suya', () => {
  const data = {
    responsables: [{ id: 'a', horasSemana: 20 }, { id: 'b' }],
    disponibilidades: [{ responsableId: 'a', semana: '2026-01-05', horasDisponibles: 0 }],
  };
  assert.equal(horasEnSemana(data, 'a', '2026-01-05'), 0);
  assert.equal(horasEnSemana(data, 'a', '2026-01-12'), 20);
  assert.equal(horasEnSemana(data, 'b', '2026-01-05'), 40);
});
