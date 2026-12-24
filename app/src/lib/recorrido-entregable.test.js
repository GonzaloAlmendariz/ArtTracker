import test from 'node:test';
import assert from 'node:assert/strict';
import { diaDe, puntualidadDeRonda, recorridoDeEntregable, tramosDeRevision } from './recorrido-entregable.js';
import { darVistoBueno, devolverConComentarios, fijarLlegadaRonda, marcarListoParaRevision, recibirParaRevision, updSub } from './mutators.js';

const base = () => ({
  responsables: [{ id: 'r-ren', nombre: 'Renzo', estado: 'activo' }],
  proyectos: [{
    id: 'p1', nombre: 'Uno', estado: 'ejecucion', etapas: [], insumos: [],
    entregables: [{ id: 'e1', nombre: 'Cálculo de envíos', fecha: '2026-10-02', estado: 'en_curso', clase: 'interno' }],
  }],
  macros: [], micros: [], feriados: [],
});
const ids = { proyectoId: 'p1', entregableId: 'e1' };
const e = (d) => d.proyectos[0].entregables[0];
// Mediodía de Lima, para que el día local no dependa de la zona del equipo de pruebas.
const a = (dia, hora = '12:00') => new Date(`${dia}T${hora}:00`).toISOString();

test('cada ronda se mide contra su plazo: la fecha pactada y luego la nueva fecha', () => {
  let d = marcarListoParaRevision({ ...ids, enviadoPor: 'r-ren', fecha: a('2026-10-02') })(base());
  assert.deepEqual(puntualidadDeRonda(e(d), 0), { plazo: '2026-10-02', dias: 0 });
  d = devolverConComentarios({ ...ids, observaciones: ['Ajustar el cálculo'], plazo: '2026-10-03', fecha: a('2026-10-02', '15:00') })(d);
  d = marcarListoParaRevision({ ...ids, enviadoPor: 'r-ren', fecha: a('2026-10-05') })(d);
  assert.deepEqual(puntualidadDeRonda(e(d), 1), { plazo: '2026-10-03', dias: 2 });
});

test('los tramos dicen cuándo estuvo en tus manos y cuándo en corrección', () => {
  let d = recibirParaRevision({ ...ids, fecha: a('2026-10-02') })(base());
  d = devolverConComentarios({ ...ids, observaciones: ['Uno', 'Dos'], plazo: '2026-10-06', fecha: a('2026-10-03') })(d);
  const { tramos, marcas } = tramosDeRevision(e(d), '2026-10-04');
  assert.deepEqual(tramos.map((t) => [t.tipo, t.desde, t.hasta, t.abierto]), [
    ['revision', '2026-10-02', '2026-10-03', false],
    ['correccion', '2026-10-03', '2026-10-06', true],
  ]);
  assert.deepEqual(marcas.map((m) => [m.tipo, m.fecha]), [['envio', '2026-10-02'], ['plazo', '2026-10-06']]);
  // Pasada la nueva fecha sin volver, la corrección está vencida y llega hasta hoy.
  const tarde = tramosDeRevision(e(d), '2026-10-08').tramos.at(-1);
  assert.equal(tarde.hasta, '2026-10-08');
  assert.equal(tarde.vencido, true);
  // Vuelve y le das el visto bueno: la corrección termina al reenviarlo.
  d = recibirParaRevision({ ...ids, fecha: a('2026-10-06') })(d);
  d = darVistoBueno({ ...ids, fecha: a('2026-10-07') })(d);
  const fin = tramosDeRevision(e(d), '2026-10-08');
  assert.deepEqual(fin.tramos.map((t) => [t.tipo, t.desde, t.hasta]), [
    ['revision', '2026-10-02', '2026-10-03'], ['correccion', '2026-10-03', '2026-10-06'], ['revision', '2026-10-06', '2026-10-07'],
  ]);
  assert.equal(fin.marcas.at(-1).tipo, 'visto_bueno');
  // Sin rondas, nada que dibujar.
  assert.deepEqual(tramosDeRevision(e(base()), '2026-10-08'), { tramos: [], marcas: [] });
});

test('el recorrido cuenta los hechos en orden sin repetir lo que dicen las rondas', () => {
  let d = marcarListoParaRevision({ ...ids, enviadoPor: 'r-ren', fecha: a('2026-10-02', '18:00') })(base());
  d = devolverConComentarios({ ...ids, observaciones: ['Ajustar el cálculo'], plazo: '2026-10-03', fecha: a('2026-10-03', '09:00') })(d);
  const nombreDe = (id) => (id === 'r-ren' ? 'Renzo' : null);
  const { hechos, ahora } = recorridoDeEntregable(e(d), { hoy: '2026-10-03', nombreDe });
  assert.deepEqual(hechos.map((h) => h.titulo), ['Renzo lo envió', 'Lo devolviste con 1 observación']);
  assert.deepEqual(hechos[0].puntualidad, { tarde: false, texto: 'A tiempo' });
  assert.equal(hechos[1].detalle, 'Nueva fecha: 3 oct');
  assert.equal(ahora.titulo, 'En subsanación');
  assert.equal(ahora.detalle, 'Nueva fecha: 3 oct');
  // Marcado entregado: el último hecho, sin «ahora».
  d = recibirParaRevision({ ...ids, fecha: a('2026-10-03', '17:00') })(d);
  d = darVistoBueno({ ...ids, fecha: a('2026-10-03', '18:00') })(d);
  d = updSub('p1', 'entregables', 'e1', { estado: 'entregado' })(d);
  // La transición guarda la hora real; se fija para que el orden no dependa del reloj.
  const marcado = { ...e(d), transiciones: e(d).transiciones.map((t) => (t.a === 'entregado' ? { ...t, fecha: a('2026-10-03', '19:00') } : t)) };
  const cerrado = recorridoDeEntregable(marcado, { hoy: '2026-10-03', nombreDe });
  assert.equal(cerrado.ahora, null);
  assert.equal(cerrado.hechos.at(-1).titulo, 'Lo marcaste entregado');
  assert.ok(!cerrado.hechos.some((h) => /en revisión/.test(h.titulo)));
});

test('lo registras hoy pero llegó ayer a las 6 p. m.: cumplió con lo pactado', () => {
  // Pactado el 2 oct; lo registras el 3 oct a las 14:51 y llegó el 2 oct a las 18:00.
  const registro = a('2026-10-03', '14:51');
  let d = recibirParaRevision({ ...ids, fecha: registro, llegoEl: '2026-10-02', llegoA: '18:00' })(base());
  const ronda = e(d).rondas[0];
  assert.equal(ronda.enviadoEn, a('2026-10-02', '18:00'));
  assert.equal(ronda.revisionDesde, registro);
  assert.equal(ronda.llegoSinHora, undefined);
  assert.deepEqual(puntualidadDeRonda(e(d), 0), { plazo: '2026-10-02', dias: 0 });
  const { hechos } = recorridoDeEntregable(e(d), { hoy: '2026-10-03' });
  assert.deepEqual(hechos.map((h) => h.titulo), ['Te lo entregaron', 'Lo registraste y empezaste a revisarlo']);
  // Sin hora: guarda solo el día y no inventa una hora.
  d = recibirParaRevision({ ...ids, fecha: registro, llegoEl: '2026-10-02' })(base());
  assert.equal(e(d).rondas[0].llegoSinHora, true);
  assert.equal(recorridoDeEntregable(e(d), { hoy: '2026-10-03' }).hechos[0].cuandoTexto, '2 oct');
  // Una llegada nunca queda después de registrarla.
  d = recibirParaRevision({ ...ids, fecha: registro, llegoEl: '2026-10-05', llegoA: '10:00' })(base());
  assert.equal(e(d).rondas[0].enviadoEn, registro);
});

test('la llegada de una ronda que registraste se corrige después', () => {
  const registro = a('2026-10-03', '12:51');
  let d = recibirParaRevision({ ...ids, fecha: registro })(base());
  assert.equal(puntualidadDeRonda(e(d), 0).dias, 1);
  d = fijarLlegadaRonda({ ...ids, ronda: 1, dia: '2026-10-02', hora: '18:00' })(d);
  assert.equal(e(d).rondas[0].enviadoEn, a('2026-10-02', '18:00'));
  assert.equal(puntualidadDeRonda(e(d), 0).dias, 0);
  // Lo que envió alguien del equipo por el formulario no se toca.
  let otra = marcarListoParaRevision({ ...ids, enviadoPor: 'r-ren', fecha: registro })(base());
  assert.equal(fijarLlegadaRonda({ ...ids, ronda: 1, dia: '2026-10-02' })(otra), otra);
});

test('en la vista del equipo el recorrido se cuenta desde coordinación', () => {
  const entregable = {
    estado: 'en_curso', fecha: '2026-10-10',
    rondas: [{ n: 1, enviadoEn: '2026-10-08T15:00:00Z', enviadoPor: 'r1', revisionDesde: '2026-10-09T14:00:00Z',
      resultado: 'comentarios', observaciones: [{ id: 'o1', texto: 'Ajustar', estado: 'pendiente' }],
      plazoCorreccion: '2026-10-14', cerradaEn: '2026-10-09T18:00:00Z' }],
  };
  const nombreDe = () => 'Carla';
  const equipo = recorridoDeEntregable(entregable, { hoy: '2026-10-10', nombreDe, delEquipo: true, yo: 'r1' }).hechos.map((h) => h.titulo);
  assert.deepEqual(equipo, ['Lo enviaste', 'Coordinación empezó a revisarlo', 'Coordinación lo devolvió con 1 observación']);
  const analista = recorridoDeEntregable(entregable, { hoy: '2026-10-10', nombreDe }).hechos.map((h) => h.titulo);
  assert.deepEqual(analista, ['Carla lo envió', 'Empezaste a revisarlo', 'Lo devolviste con 1 observación']);
});

test('lo que pasa de madrugada es de la noche anterior, no de mañana', () => {
  // 24 dic, 2:00 a. m. de Lima.
  assert.equal(diaDe('2026-12-24T07:00:00.000Z'), '2026-12-23');
  assert.equal(diaDe('2026-12-24T12:00:00.000Z'), '2026-12-24');
  assert.equal(diaDe(null), null);
});

test('una llegada anotada sin hora cuenta el día escrito, también fuera de Lima', () => {
  const e = { fecha: '2026-07-01', rondas: [{ n: 1, enviadoEn: '2026-07-02T10:00:00.000Z', llegoSinHora: true, revisionDesde: '2026-07-03T10:00:00.000Z' }] };
  assert.equal(puntualidadDeRonda(e, 0).dias, 1);
});
