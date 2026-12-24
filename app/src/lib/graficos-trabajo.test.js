import test from 'node:test';
import assert from 'node:assert/strict';
import { caminoDeEntregable, posicionesDelCamino, cargaDelEquipo, inicioDeEntregable, personasDeLaCarga, ritmoSemanal } from './graficos-trabajo.js';

const HOY = '2026-12-16'; // miércoles
const datos = () => ({
  proyectos: [{
    id: 'p-1', nombre: 'Estudio', estado: 'ejecucion', etapas: [], insumos: [],
    entregables: [{
      id: 'e-1', nombre: 'Informe', fecha: '2026-12-10', estado: 'en_revision', macroId: 'm-1', responsableIds: ['r-1'],
      rondas: [
        { n: 1, enviadoEn: '2026-12-08T15:00:00.000Z', enviadoPor: 'r-1', revisionDesde: '2026-12-09T14:00:00.000Z', resultado: 'comentarios', plazoCorreccion: '2026-12-12', cerradaEn: '2026-12-10T16:00:00.000Z' },
        { n: 2, enviadoEn: '2026-12-14T15:00:00.000Z' },
      ],
    }],
  }],
  macros: [
    { id: 'm-1', proyectoId: 'p-1', nombre: 'Informe', inicio: '2026-12-01', fin: '2026-12-10', estado: 'en_curso', responsableIds: ['r-1'] },
    { id: 'm-2', proyectoId: 'p-1', nombre: 'Base', inicio: '2026-12-01', fin: '2026-12-04', estado: 'hecha', responsableIds: ['r-1'],
      realizacion: { ejecutor: 'pulso', responsableIds: ['r-1'], confirmadoEn: '2026-12-04T18:00:00.000Z' } },
  ],
  micros: [
    { id: 'u-1', proyectoId: 'p-1', macroId: 'm-1', nombre: 'Tablas', fecha: '2026-12-15', dias: 1, estado: 'hecha', responsableIds: ['r-2'],
      historial: [{ cuando: '2026-12-15T17:00:00.000Z', cambios: [{ campo: 'estado', de: 'pendiente', a: 'hecha' }] }] },
  ],
  responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }, { id: 'r-2', nombre: 'Luis', estado: 'activo' }, { id: 'r-3', nombre: 'Eva', estado: 'retirado' }],
  ajustes: {}, bitacora: [],
});

test('el camino empieza con la actividad que produce el entregable', () => {
  const d = datos();
  assert.equal(inicioDeEntregable(d, d.proyectos[0].entregables[0]), '2026-12-01');
  assert.equal(inicioDeEntregable(d, { rondas: [{ enviadoEn: '2026-12-05T16:00:00Z' }] }), '2026-12-05');
  assert.equal(inicioDeEntregable(d, {}), null);
});

test('el camino de un entregable va en tramos según quién lo tiene, con una marca por versión', () => {
  const d = datos();
  const camino = caminoDeEntregable(d, d.proyectos[0].entregables[0], HOY);
  assert.deepEqual(camino.tramos.map((t) => [t.tipo, t.desde, t.hasta]), [
    ['elaboracion', '2026-12-01', '2026-12-08'],
    ['revision', '2026-12-08', '2026-12-10'],
    ['correccion', '2026-12-10', '2026-12-14'],
    ['revision', '2026-12-14', HOY],
  ]);
  assert.equal(camino.tramos.at(-1).abierto, true);
  assert.deepEqual(camino.marcas.filter((m) => m.tipo === 'version').map((m) => [m.n, m.fecha]), [[1, '2026-12-08'], [2, '2026-12-14']]);
  assert.ok(camino.marcas.some((m) => m.tipo === 'pactada' && m.fecha === '2026-12-10'));
  assert.equal(camino.desde, '2026-12-01');
  assert.equal(camino.hasta, HOY);
  assert.equal(camino.hoy, HOY);
  assert.deepEqual(camino.dias, { elaboracion: 7, revision: 4, correccion: 4, visto_bueno: 0 });
  assert.equal(caminoDeEntregable(d, { nombre: 'Sin nada' }, HOY), null);
});

test('una corrección abierta con nueva fecha futura se mide solo hasta hoy', () => {
  const d = datos();
  const e = {
    ...d.proyectos[0].entregables[0], estado: 'en_curso',
    rondas: [{ n: 1, enviadoEn: '2026-12-08T15:00:00.000Z', revisionDesde: '2026-12-08T16:00:00.000Z', resultado: 'comentarios', plazoCorreccion: '2026-12-30', cerradaEn: '2026-12-10T16:00:00.000Z' }],
  };
  const camino = caminoDeEntregable(d, e, HOY);
  const correccion = camino.tramos.find((t) => t.tipo === 'correccion');
  assert.equal(correccion.hasta, HOY);
  assert.equal(camino.dias.correccion, 6);
});

test('un entregable entregado cierra su camino el día de la entrega', () => {
  const d = datos();
  const e = {
    ...d.proyectos[0].entregables[0], estado: 'entregado',
    rondas: [{ n: 1, enviadoEn: '2026-12-08T15:00:00.000Z', resultado: 'visto_bueno', revisionDesde: '2026-12-08T16:00:00.000Z', cerradaEn: '2026-12-09T16:00:00.000Z' }],
    transiciones: [{ de: 'aprobado', a: 'entregado', fecha: '2026-12-11T16:00:00.000Z' }],
  };
  const camino = caminoDeEntregable(d, e, HOY);
  assert.equal(camino.hoy, null);
  assert.equal(camino.hasta, '2026-12-11');
  assert.deepEqual(camino.tramos.map((t) => t.tipo), ['elaboracion', 'revision', 'visto_bueno']);
  assert.ok(camino.tramos.every((t) => !t.abierto));
  assert.ok(camino.marcas.some((m) => m.tipo === 'entregado' && m.fecha === '2026-12-11'));
});

test('el ritmo semanal cuenta versiones enviadas y actividades hechas por semana', () => {
  const d = datos();
  const ana = ritmoSemanal(d, 'r-1', HOY, { semanas: 3 });
  assert.deepEqual(ana.semanas.map((s) => [s.lunes, s.versiones, s.actividades, s.actual]), [
    ['2026-11-30', 0, 1, false],
    ['2026-12-07', 1, 0, false],
    // La versión 2 no tiene remitente: cuenta para quien tiene el producto a cargo.
    ['2026-12-14', 1, 0, true],
  ]);
  assert.equal(ana.total, 3);
  assert.equal(ana.promedio, 1);
  const luis = ritmoSemanal(d, 'r-2', HOY, { semanas: 3 });
  assert.equal(luis.semanas.at(-1).actividades, 1, 'cuenta la actividad marcada hecha sin confirmación, por su historial');
  assert.equal(ritmoSemanal(d, null, HOY), null);
  // Lo que hizo el cliente (confirmación sin personas) no se le cuenta al equipo.
  const conCliente = datos();
  conCliente.macros.push({ id: 'm-3', proyectoId: 'p-1', nombre: 'Validación', inicio: '2026-12-14', fin: '2026-12-15', estado: 'hecha', responsableIds: ['r-1'],
    realizacion: { ejecutor: 'cliente', responsableIds: [], confirmadoEn: '2026-12-15T18:00:00.000Z' } });
  assert.equal(ritmoSemanal(conCliente, 'r-1', HOY, { semanas: 3 }).semanas.at(-1).actividades, 0);
});

test('la carga del equipo da días contra capacidad por persona y semana', () => {
  const d = datos();
  assert.deepEqual(personasDeLaCarga(d).map((p) => p.id), ['r-1', 'r-2']);
  const carga = cargaDelEquipo(d, HOY, { semanas: 2 });
  assert.deepEqual(carga.semanas, ['2026-12-14', '2026-12-21']);
  assert.equal(carga.personas.length, 2);
  for (const p of carga.personas) {
    assert.equal(p.celdas.length, 2);
    for (const c of p.celdas) {
      assert.ok(c.capacidad > 0);
      assert.equal(c.sobre, c.dias > c.capacidad);
    }
  }
  // Con el grupo que mide la carga, solo esas personas.
  const conGrupo = { ...d, gruposEquipo: [{ id: 'g-1', nombre: 'Equipo cuantitativo' }], responsables: d.responsables.map((r) => (r.id === 'r-2' ? { ...r, grupoId: 'g-1' } : r)) };
  assert.deepEqual(personasDeLaCarga(conGrupo).map((p) => p.id), ['r-2']);
});

test('en la barra, lo que pasa el mismo día se reparte ese día y nada se sale ni se tapa', () => {
  const lugares = (tramos, desde, hasta) => posicionesDelCamino({ desde, hasta, tramos, marcas: [] }).tramos.map((t) => [Math.round(t.desde), Math.round(t.hasta)]);
  const t = (tipo, desde, hasta) => ({ tipo, desde, hasta });
  // Llega el 21, se devuelve el 22 y ese día se corrige.
  assert.deepEqual(lugares([t('revision', '2026-12-21', '2026-12-22'), t('correccion', '2026-12-22', '2026-12-22')], '2026-12-21', '2026-12-22'), [[0, 50], [50, 100]]);
  // Revisado y con visto bueno el mismo día, con la entrega al día siguiente.
  assert.deepEqual(lugares([t('revision', '2026-12-21', '2026-12-21'), t('visto_bueno', '2026-12-21', '2026-12-21')], '2026-12-21', '2026-12-22'), [[0, 25], [25, 50]]);
});
