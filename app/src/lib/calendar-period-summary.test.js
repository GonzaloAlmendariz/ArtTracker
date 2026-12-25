import test from 'node:test';
import assert from 'node:assert/strict';
import { construirLayoutMes } from './calendar-month-layout.js';
import {
  ordenarEventosCalendario,
  priorizarLayoutCalendario,
  prioridadEventoCalendario,
  resumirPeriodoCalendario,
} from './calendar-period-summary.js';

const evento = (id, sourceKind, fechaInicio, fechaFin = fechaInicio, extra = {}) => ({
  id,
  sourceKind,
  titulo: id,
  fechaInicio,
  fechaFin,
  responsableIds: [],
  ...extra,
});

test('resume solo compromisos que solapan el periodo y conserva el total filtrado', () => {
  const eventos = [
    evento('antes', 'evento', '2026-06-20'),
    evento('rango', 'macro', '2026-06-28', '2026-07-04', { responsableIds: ['r-1'] }),
    evento('reunion', 'evento', '2026-07-03', '2026-07-03', { responsableIds: ['r-1', 'r-2'] }),
    evento('despues', 'micro', '2026-07-12'),
  ];

  const resumen = resumirPeriodoCalendario(eventos, '2026-07-01', '2026-07-07');

  assert.deepEqual(resumen.eventos.map((item) => item.id), ['rango', 'reunion']);
  assert.equal(resumen.compromisos, 2);
  assert.equal(resumen.totalFiltrado, 4);
  assert.equal(resumen.personas, 2);
});

test('cuenta cierres, entregables vinculados y cruces pertenecientes al periodo', () => {
  const eventos = [
    evento('deadline', 'deadline', '2026-07-02'),
    evento('macro-entregable', 'macro', '2026-07-03', '2026-07-05', { esEntregable: true }),
    evento('reunion', 'evento', '2026-07-04', '2026-07-04', { horaInicio: '09:00' }),
    evento('fuera', 'evento', '2026-08-04', '2026-08-04', { horaInicio: '09:00' }),
  ];
  const conflictos = [
    { id: 'visible', fecha: '2026-07-04', occurrenceIds: ['reunion', 'otro'] },
    { id: 'fuera', fecha: '2026-08-04', occurrenceIds: ['fuera', 'otro-2'] },
  ];

  const resumen = resumirPeriodoCalendario(eventos, '2026-07-01', '2026-07-31', conflictos);

  assert.equal(resumen.cierres, 2);
  assert.equal(resumen.cruces, 1);
});

test('ordena por fecha y luego por prioridad operativa estable', () => {
  const eventos = [
    evento('fase', 'etapa', '2026-07-02'),
    evento('macro', 'macro', '2026-07-02'),
    evento('micro', 'micro', '2026-07-02'),
    evento('evento-dia', 'evento', '2026-07-02'),
    evento('cierre', 'deadline', '2026-07-02'),
    evento('evento-hora', 'evento', '2026-07-02', '2026-07-02', { horaInicio: '10:00' }),
    evento('conflicto', 'evento', '2026-07-02'),
  ];
  const conflictos = [{ id: 'cruce', fecha: '2026-07-02', occurrenceIds: ['conflicto', 'otro'] }];

  assert.deepEqual(
    ordenarEventosCalendario(eventos, conflictos).map((item) => item.id),
    ['conflicto', 'evento-hora', 'cierre', 'evento-dia', 'micro', 'macro', 'fase']
  );
  assert.equal(prioridadEventoCalendario(eventos[0]), 5);
});

test('reserva los carriles visibles para compromisos de mayor prioridad', () => {
  const dias = Array.from({ length: 7 }, (_, indice) => `2026-07-0${indice + 1}`);
  const base = {
    segmentos: [
      { semana: 0, columnaInicio: 1, columnaFin: 7, dias: 7, evento: evento('fase', 'etapa', dias[0], dias[6]) },
      { semana: 0, columnaInicio: 2, columnaFin: 5, dias: 4, evento: evento('macro', 'macro', dias[1], dias[4]) },
      { semana: 0, columnaInicio: 3, columnaFin: 3, dias: 1, evento: evento('cierre', 'deadline', dias[2]) },
      { semana: 0, columnaInicio: 3, columnaFin: 3, dias: 1, evento: evento('reunion', 'evento', dias[2], dias[2], { horaInicio: '09:00' }) },
    ],
  };

  const layout = priorizarLayoutCalendario(base, dias, [], { maxCarriles: 3 });

  // La fase no cabe desde el lunes: se ve desde el jueves, donde hay lugar (20 dic).
  assert.deepEqual(layout.segmentos.map((segmento) => segmento.evento.id), ['reunion', 'cierre', 'macro', 'fase']);
  assert.deepEqual(layout.segmentos.map((segmento) => segmento.carril), [0, 1, 2, 0]);
  assert.equal(layout.segmentos[3].columnaInicio, 4);
  assert.equal(layout.ocultos.find((item) => item.fecha === dias[2])?.cantidad, 1);
});

test('un evento de menor prioridad usa el hueco libre de un carril ocupado más adelante en la semana (D12)', () => {
  const dias = ['2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04'];
  const base = {
    segmentos: [
      { semana: 0, columnaInicio: 4, columnaFin: 4, dias: 1, evento: evento('compromiso', 'compromiso', dias[3]) },
      { semana: 0, columnaInicio: 1, columnaFin: 1, dias: 1, evento: evento('micro-lunes', 'micro', dias[0]) },
    ],
  };
  const layout = priorizarLayoutCalendario(base, dias, [], { maxCarriles: 1 });
  assert.deepEqual(layout.segmentos.map((s) => [s.evento.id, s.carril]), [['compromiso', 0], ['micro-lunes', 0]]);
  assert.equal(layout.ocultos.length, 0);
});

test('priorizarLayoutCalendario acepta un tope de carriles por semana', () => {
  const dias = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
  const evento = (id, fecha) => ({ id, titulo: id, inicio: fecha, fin: fecha });
  const base = {
    segmentos: [
      { evento: evento('a', dias[0]), semana: 0, columnaInicio: 1, columnaFin: 1, dias: 1 },
      { evento: evento('b', dias[0]), semana: 0, columnaInicio: 1, columnaFin: 1, dias: 1 },
      { evento: evento('c', dias[7]), semana: 1, columnaInicio: 1, columnaFin: 1, dias: 1 },
      { evento: evento('d', dias[7]), semana: 1, columnaInicio: 1, columnaFin: 1, dias: 1 },
    ],
  };
  const layout = priorizarLayoutCalendario(base, dias, [], { maxCarriles: (semana) => (semana === 0 ? 1 : 2) });
  assert.equal(layout.segmentos.filter((s) => s.semana === 0).length, 1);
  assert.equal(layout.segmentos.filter((s) => s.semana === 1).length, 2);
});

test('una barra que se vio la semana anterior sigue arriba en la siguiente, aunque lleguen micros (20 dic)', () => {
  const dias = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 14).padStart(2, '0')}`);
  const macro = evento('macro', 'macro', dias[4], dias[8]);
  const base = {
    segmentos: [
      { semana: 0, columnaInicio: 5, columnaFin: 7, dias: 3, continuaDespues: true, evento: macro },
      { semana: 1, columnaInicio: 1, columnaFin: 2, dias: 2, continuaAntes: true, evento: macro },
      { semana: 1, columnaInicio: 1, columnaFin: 1, dias: 1, evento: evento('micro-a', 'micro', dias[7]) },
      { semana: 1, columnaInicio: 1, columnaFin: 1, dias: 1, evento: evento('micro-b', 'micro', dias[7]) },
    ],
  };
  const layout = priorizarLayoutCalendario(base, dias, [], { maxCarriles: 2 });
  const sigue = layout.segmentos.find((s) => s.semana === 1 && s.evento.id === 'macro');
  assert.ok(sigue, 'la continuación se ve');
  assert.equal(sigue.carril, 0);
});

test('una barra que no cabe desde su inicio se ve desde el primer día con lugar (20 dic)', () => {
  const dias = Array.from({ length: 7 }, (_, i) => `2026-12-${String(i + 21).padStart(2, '0')}`);
  const base = {
    segmentos: [
      { semana: 0, columnaInicio: 3, columnaFin: 3, dias: 1, evento: evento('a', 'micro', dias[2]) },
      { semana: 0, columnaInicio: 3, columnaFin: 3, dias: 1, evento: evento('b', 'micro', dias[2]) },
      { semana: 0, columnaInicio: 3, columnaFin: 7, dias: 5, evento: evento('larga', 'macro', dias[2], dias[6]) },
    ],
  };
  const layout = priorizarLayoutCalendario(base, dias, [], { maxCarriles: 2 });
  const larga = layout.segmentos.find((s) => s.evento.id === 'larga');
  assert.ok(larga, 'la barra se ve');
  assert.equal(larga.columnaInicio, 4);
  assert.equal(larga.continuaAntes, true);
  assert.deepEqual(layout.ocultos.map((o) => [o.fecha, o.cantidad]), [[dias[2], 1]]);
});

test('una barra que choca con un viernes lleno se ve de lunes a jueves, no solo el fin de semana (24 dic)', () => {
  const dias = Array.from({ length: 7 }, (_, i) => `2026-12-${String(i + 21).padStart(2, '0')}`);
  const unDia = (id, columna) => ({ semana: 0, columnaInicio: columna, columnaFin: columna, dias: 1, evento: evento(id, 'micro', dias[columna - 1]) });
  const larga = { semana: 0, columnaInicio: 1, columnaFin: 7, dias: 7, continuaDespues: true, evento: evento('larga', 'macro', dias[0], '2027-01-15') };
  const visible = (extra) => priorizarLayoutCalendario({ segmentos: [unDia('a', 5), unDia('b', 5), larga, ...extra] }, dias, [], { maxCarriles: 2 });
  const barra = visible([]).segmentos.find((s) => s.evento.id === 'larga');
  assert.deepEqual([barra.columnaInicio, barra.columnaFin, barra.fin], [1, 4, dias[3]]);
  assert.equal(barra.continuaDespues, true);
  assert.ok(!barra.continuaAntes, 'empieza donde empieza');
  // Con la semana llena no queda un pedazo en sábado y domingo: se cuenta en «+N más».
  const llena = visible([1, 2, 3, 4].flatMap((c) => [unDia(`c${c}`, c), unDia(`d${c}`, c)]));
  assert.ok(!llena.segmentos.some((s) => s.evento.id === 'larga'));
  assert.equal(llena.ocultos.find((o) => o.fecha === dias[6])?.cantidad, 1);
});

test('en un día con varias reuniones, las que se ven van por hora', () => {
  const dias = Array.from({ length: 7 }, (_, indice) => `2026-07-0${indice + 1}`);
  const reunion = (id, horaInicio) => ({ semana: 0, columnaInicio: 3, columnaFin: 3, dias: 1, evento: evento(id, 'evento', dias[2], dias[2], { horaInicio }) });
  const base = { segmentos: [reunion('c', '15:00'), reunion('a', '16:00'), reunion('b', '10:30')] };
  const layout = priorizarLayoutCalendario(base, dias, [{ id: 'x', fecha: dias[2], occurrenceIds: ['a'] }], { maxCarriles: 3 });
  const enOrden = [...layout.segmentos].sort((x, y) => x.carril - y.carril).map((x) => x.evento.horaInicio);
  assert.deepEqual(enOrden, ['10:30', '15:00', '16:00']);
});

test('en el mes, lo de cada día va arriba y las barras debajo, cada una en su lugar al cruzar de semana', () => {
  const dias = Array.from({ length: 14 }, (_, i) => `2026-07-${String(i + 6).padStart(2, '0')}`);
  const base = construirLayoutMes([
    evento('campo', 'macro', '2026-07-07', '2026-07-16'),
    evento('guia', 'macro', '2026-07-08', '2026-07-15'),
    evento('uno', 'evento', '2026-07-09'),
    evento('dos', 'evento', '2026-07-09'),
    evento('tres', 'evento', '2026-07-14'),
  ], dias, { maxCarriles: 99 });
  const carriles = (maxCarriles) => Object.fromEntries(priorizarLayoutCalendario(base, dias, [], { maxCarriles, barrasAbajo: true })
    .segmentos.map((s) => [`${s.evento.id}:${s.semana}`, s.carril]));
  assert.deepEqual(carriles(99), { 'dos:0': 0, 'uno:0': 1, 'campo:0': 2, 'guia:0': 3, 'tres:1': 0, 'campo:1': 1, 'guia:1': 2 });
  // Sin alto para todo, lo de cada día sigue a la vista.
  assert.equal(carriles(2)['uno:0'], 1);
});
