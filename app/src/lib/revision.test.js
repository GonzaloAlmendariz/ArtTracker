import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bandejaRevision, proximasPorDia, anticipacionDe, cicloDe, claseDe, fechaRevision, moverDiasHabiles, plazoCorreccionPorDefecto, ventanasDeRevision, eventosDeRevision, indicadoresRevision, cuandoEnFrase, cuandoConHora,
  diaEnFrase, entregableVencido, lecturaPlazo, plazoVigente, productosDeTarea, proximasEntregas, avancesDe, esEntregableFormal, resumenDeAvances, observacionesAVerificar,
} from './revision.js';
import {
  addEntregable, darVistoBueno, devolverConComentarios, empezarRevision, marcarListoParaRevision, marcarObservacion, recibirParaRevision, reenviarCorregido, registrarAvisoListo, updSub,
} from './mutators.js';

const base = () => ({
  responsables: [{ id: 'r-uli', nombre: 'Ulises', estado: 'activo' }],
  proyectos: [{
    id: 'p1', nombre: 'Uno', estado: 'ejecucion', etapas: [], insumos: [],
    entregables: [{ id: 'e1', nombre: 'PPT de casos de burla', fecha: '2026-09-30', estado: 'pendiente', microId: 'mi1',
      transiciones: [{ de: 'pendiente', a: 'en_curso', fecha: '2026-09-28T10:00:00.000Z' }, { de: 'en_curso', a: 'pendiente', fecha: '2026-09-28T11:00:00.000Z' }] }],
  }],
  macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-09-21', fin: '2026-10-02', estado: 'en_curso' }],
  micros: [{ id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Finalizar PPT', fecha: '2026-09-30', dias: 1, estado: 'pendiente' }],
  feriados: [{ fecha: '2026-10-08', nombre: 'Combate de Angamos' }],
});
const entregable = (d) => d.proyectos[0].entregables[0];
const ids = { proyectoId: 'p1', entregableId: 'e1' };

test('ciclo completo con tres rondas: listo, revisión, comentarios y visto bueno', () => {
  let d = base();
  d = marcarListoParaRevision({ ...ids, enviadoPor: 'r-uli', fecha: '2026-09-29T15:00:00.000Z' })(d);
  assert.equal(entregable(d).estado, 'en_revision');
  assert.equal(cicloDe(entregable(d)).fase, 'listo');
  assert.equal(cicloDe(entregable(d)).turno, 'dueno');
  d = empezarRevision({ ...ids, fecha: '2026-09-29T17:00:00.000Z' })(d);
  assert.equal(cicloDe(entregable(d)).fase, 'revision');
  d = devolverConComentarios({ ...ids, comentarios: 'Ajustar los títulos de las láminas 3 a 5', fecha: '2026-09-30T09:00:00.000Z' })(d);
  let ciclo = cicloDe(entregable(d));
  // Sin otra fecha, se corrige el mismo día (21 dic).
  assert.deepEqual([ciclo.fase, ciclo.turno, ciclo.ronda, ciclo.plazo], ['comentarios', 'equipo', 1, '2026-09-30']);
  assert.equal(entregable(d).estado, 'en_curso');
  d = reenviarCorregido({ ...ids, enviadoPor: 'r-uli', fecha: '2026-10-01T10:00:00.000Z' })(d);
  d = devolverConComentarios({ ...ids, comentarios: 'Falta la fuente', plazo: '2026-10-05', fecha: '2026-10-01T16:00:00.000Z' })(d);
  assert.equal(cicloDe(entregable(d)).plazo, '2026-10-05');
  d = reenviarCorregido({ ...ids, enviadoPor: 'r-uli', fecha: '2026-10-02T10:00:00.000Z' })(d);
  d = darVistoBueno({ ...ids, fecha: '2026-10-02T12:00:00.000Z' })(d);
  const final = entregable(d);
  assert.equal(final.estado, 'aprobado');
  assert.equal(cicloDe(final).fase, 'visto_bueno');
  assert.deepEqual(final.rondas.map((r) => [r.n, r.resultado]), [[1, 'comentarios'], [2, 'comentarios'], [3, 'visto_bueno']]);
  // Las transiciones previas se conservan y cada cambio de estado suma una.
  assert.equal(final.transiciones.length, 2 + 6);
  assert.equal(final.transiciones.filter((t) => t.a === 'en_revision').length, 3);
});

test('no abre una segunda ronda mientras hay una abierta, ni devuelve sin comentarios', () => {
  let d = marcarListoParaRevision({ ...ids, fecha: '2026-09-29T15:00:00.000Z' })(base());
  assert.equal(marcarListoParaRevision({ ...ids, fecha: '2026-09-29T16:00:00.000Z' })(d), d);
  assert.equal(devolverConComentarios({ ...ids, comentarios: '  ' })(d), d);
  d = darVistoBueno(ids)(d);
  assert.equal(marcarListoParaRevision(ids)(d), d, 'un producto aprobado no vuelve a revisión por sí solo');
});

test('la fecha de revisión se adelanta en días hábiles según la clase', () => {
  const feriados = new Set(['2026-10-08']);
  assert.equal(fechaRevision({ fecha: '2026-10-09', clase: 'cliente' }), '2026-10-02');
  assert.equal(fechaRevision({ fecha: '2026-10-09', clase: 'cliente' }, feriados), '2026-10-01');
  assert.equal(fechaRevision({ fecha: '2026-10-05' }), '2026-10-02', 'interno: un día hábil antes, saltando el fin de semana');
  assert.equal(fechaRevision({ fecha: '2026-10-09', clase: 'cliente', anticipacionDias: 7 }), '2026-09-30');
  assert.equal(moverDiasHabiles('2026-10-02', 1), '2026-10-05');
  assert.equal(plazoCorreccionPorDefecto('2026-10-07', feriados), '2026-10-07', 'el mismo día en que se devuelve');
  assert.equal(plazoCorreccionPorDefecto('2026-10-08', feriados), '2026-10-09', 'en feriado, el hábil siguiente');
  assert.equal(plazoCorreccionPorDefecto('2026-10-03'), '2026-10-05', 'un sábado, el lunes');
});

test('un entregable antiguo queda interno, sin rondas y con su historia intacta', () => {
  const d = updSub('p1', 'entregables', 'e1', { nombre: 'PPT de casos de burla (v2)' })(base());
  const e = entregable(d);
  assert.equal(e.clase, undefined);
  assert.equal(e.rondas, undefined);
  assert.equal(claseDe(e), 'interno');
  assert.equal(anticipacionDe(e), 1);
  assert.equal(e.transiciones.length, 2);
  assert.equal(cicloDe(e).fase, 'elaboracion');
  const cliente = updSub('p1', 'entregables', 'e1', { clase: 'cliente', anticipacionDias: 5 })(base());
  assert.deepEqual([entregable(cliente).clase, entregable(cliente).anticipacionDias], ['cliente', 5]);
});

test('un aviso del equipo abre la ronda una sola vez, aunque vuelva a leerse', () => {
  const aviso = { proyectoId: 'p1', entregableId: 'e1', responsableId: 'r-uli', enviadoEn: '2026-09-29T15:00:00.000Z' };
  let d = registrarAvisoListo(aviso)(base());
  assert.equal(entregable(d).rondas.length, 1);
  assert.equal(entregable(d).rondas[0].enviadoPor, 'r-uli');
  d = devolverConComentarios({ ...ids, comentarios: 'Ajustar', fecha: '2026-09-29T18:00:00.000Z' })(d);
  assert.equal(registrarAvisoListo(aviso)(d), d, 'el mismo aviso no reabre una ronda cerrada');
  const otro = registrarAvisoListo({ ...aviso, proyectoId: null, enviadoEn: '2026-09-30T10:00:00.000Z' })(d);
  assert.equal(entregable(otro).rondas.length, 2, 'uno nuevo abre la ronda 2, aunque no traiga el proyecto');
  assert.equal(registrarAvisoListo({ ...aviso, entregableId: 'no-existe' })(d), d);
});

test('la bandeja ordena los productos por turno y aparta las correcciones vencidas', () => {
  let d = base();
  d.proyectos[0].entregables.push(
    { id: 'e2', nombre: 'Base limpia', fecha: '2026-10-06', estado: 'en_curso', macroId: 'm1' },
    { id: 'e3', nombre: 'Informe final', fecha: '2026-12-01', estado: 'pendiente', clase: 'cliente' },
    { id: 'e4', nombre: 'Bitácora', fecha: '2026-10-02', estado: 'en_curso', microId: 'mi1' },
  );
  d = marcarListoParaRevision({ ...ids, fecha: '2026-09-29T15:00:00.000Z' })(d);
  d = marcarListoParaRevision({ proyectoId: 'p1', entregableId: 'e4', fecha: '2026-09-28T10:00:00.000Z' })(d);
  d = devolverConComentarios({ proyectoId: 'p1', entregableId: 'e4', comentarios: 'Faltan dos días', plazo: '2026-09-29', fecha: '2026-09-28T12:00:00.000Z' })(d);
  const b = bandejaRevision(d, '2026-09-30');
  assert.deepEqual(b.esperando.map((i) => i.entregable.id), ['e1']);
  assert.deepEqual(b.vencidas.map((i) => i.entregable.id), ['e4']);
  assert.deepEqual(b.corrigiendo, []);
  assert.deepEqual(b.proximas.map((i) => [i.entregable.id, i.fechaRevision]), [['e2', '2026-10-05']]);
  d = empezarRevision({ ...ids, fecha: '2026-09-30T09:00:00.000Z' })(d);
  assert.deepEqual(bandejaRevision(d, '2026-09-30').revisando.map((i) => i.entregable.id), ['e1']);
});

test('la ventana de revisión cubre los días hábiles antes de cada entrega al cliente', () => {
  const proyectos = [{
    id: 'p1', color: '#2a7', entregables: [
      { id: 'd1', nombre: 'Informe final', fecha: '2026-10-16', estado: 'en_curso', clase: 'cliente' },
      { id: 'd2', nombre: 'Base interna', fecha: '2026-10-16', estado: 'en_curso' },
      { id: 'd3', nombre: 'Informe entregado', fecha: '2026-10-09', estado: 'entregado', clase: 'cliente' },
      { id: 'd4', nombre: 'Sin anticipación', fecha: '2026-10-09', estado: 'pendiente', clase: 'cliente', anticipacionDias: 0 },
    ],
  }];
  assert.deepEqual(ventanasDeRevision(proyectos), [
    { proyectoId: 'p1', entregableId: 'd1', nombre: 'Informe final', desde: '2026-10-09', hasta: '2026-10-16', color: '#2a7' },
  ]);
  assert.equal(ventanasDeRevision(proyectos, { feriados: new Set(['2026-10-12']) })[0].desde, '2026-10-08', 'un feriado adelanta el inicio');
});

test('el calendario marca el día en que empieza la revisión de una entrega al cliente', () => {
  const data = {
    feriados: [],
    proyectos: [
      { id: 'p1', nombre: 'Uno', estado: 'ejecucion', color: '#2a7', entregables: [
        { id: 'd1', nombre: 'Informe final', fecha: '2026-10-16', estado: 'en_curso', clase: 'cliente', responsableIds: ['r-1'] },
        { id: 'd2', nombre: 'Base interna', fecha: '2026-10-16', estado: 'en_curso' },
      ] },
      { id: 'p2', nombre: 'Cerrado', estado: 'finalizado', entregables: [
        { id: 'd3', nombre: 'Informe viejo', fecha: '2026-10-16', estado: 'en_curso', clase: 'cliente' },
      ] },
    ],
  };
  const eventos = eventosDeRevision(data);
  assert.equal(eventos.length, 1);
  assert.deepEqual(
    [eventos[0].sourceKind, eventos[0].titulo, eventos[0].fechaInicio, eventos[0].fechaFin, eventos[0].todoElDia, eventos[0].sourceId, eventos[0].responsableIds],
    ['revision', 'Revisión: Informe final', '2026-10-09', '2026-10-09', true, 'd1', ['r-1']],
  );
});

test('indicadores del dueño: rondas por producto y productos que llegaron sobre la hora', () => {
  const ronda = (dia, resultado = 'comentarios') => ({ enviadoEn: `${dia}T15:00:00.000Z`, resultado, comentarios: resultado === 'comentarios' ? 'Ajustar' : '' });
  const data = {
    feriados: [],
    proyectos: [{ id: 'p1', nombre: 'Uno', estado: 'ejecucion', entregables: [
      // Al cliente, revisión desde el 9 oct: llegó a tiempo y tuvo 3 rondas.
      { id: 'd1', nombre: 'Informe', fecha: '2026-10-16', estado: 'aprobado', clase: 'cliente', rondas: [ronda('2026-10-08'), ronda('2026-10-12'), ronda('2026-10-14', 'visto_bueno')] },
      // Interno, revisión desde el 15 oct: llegó el 16, sobre la hora.
      { id: 'd2', nombre: 'Base', fecha: '2026-10-16', estado: 'en_revision', rondas: [ronda('2026-10-16', null)] },
      // Sin rondas: no cuenta.
      { id: 'd3', nombre: 'Tablas', fecha: '2026-10-20', estado: 'en_curso' },
    ] }],
  };
  assert.deepEqual(indicadoresRevision(data), { conRondas: 2, rondasPorProducto: 2, masDeDos: 1, sobreLaHora: 1 });
  assert.deepEqual(indicadoresRevision({ proyectos: [] }), { conRondas: 0, rondasPorProducto: null, masDeDos: 0, sobreLaHora: 0 });
});

test('las fechas de la bandeja se dicen como en una frase', () => {
  const hoy = '2026-09-30';
  assert.deepEqual(['2026-09-30', '2026-10-01', '2026-09-29', '2026-10-05', '2027-01-04'].map((f) => cuandoEnFrase(f, hoy)),
    ['hoy', 'mañana', 'ayer', 'el 5 oct', 'el 4 ene 2027']);
  assert.equal(cuandoEnFrase('', hoy), '');
  assert.match(cuandoConHora('2026-09-30T17:00:00.000Z', hoy), /^hoy, \d{2}:\d{2}/);
});

test('un producto que llegó fuera del formulario entra directo a la revisión del dueño', () => {
  const base = { feriados: [], responsables: [], macros: [], micros: [], proyectos: [{ id: 'p1', nombre: 'Uno', estado: 'ejecucion', entregables: [
    { id: 'd1', nombre: 'Informe', fecha: '2026-10-16', estado: 'en_curso', clase: 'cliente' },
    { id: 'd2', nombre: 'Base', fecha: '2026-10-16', estado: 'aprobado' },
  ] }] };
  const fecha = '2026-10-09T15:05:00.000Z';
  const d = recibirParaRevision({ proyectoId: 'p1', entregableId: 'd1', fecha })(base);
  const e = d.proyectos[0].entregables[0];
  assert.equal(e.estado, 'en_revision');
  assert.deepEqual(e.rondas.map((r) => [r.enviadoPor, r.enviadoEn, r.revisionDesde]), [[null, fecha, fecha]]);
  const item = bandejaRevision(d, '2026-10-09').revisando[0];
  assert.deepEqual([item.entregable.id, item.recibido], ['d1', true]);
  assert.equal(recibirParaRevision({ proyectoId: 'p1', entregableId: 'd1', fecha })(d), d, 'con una ronda abierta no abre otra');
  assert.equal(recibirParaRevision({ proyectoId: 'p1', entregableId: 'd2', fecha })(base), base, 'uno con visto bueno no vuelve');
});

test('el cierre del día muestra el producto de cada tarea y lo que se entrega en la semana', () => {
  let d = base();
  d.responsables.push({ id: 'r-kam', nombre: 'Kamila', estado: 'activo' });
  d.macros.push({ id: 'm2', proyectoId: 'p1', nombre: 'Estructura del informe', inicio: '2026-10-01', fin: '2026-10-05', estado: 'pendiente', responsableIds: ['r-kam'] });
  d.proyectos[0].entregables.push(
    { id: 'e2', nombre: 'Informe, primer avance', fecha: '2026-10-05', estado: 'pendiente', macroId: 'm2' },
    { id: 'e3', nombre: 'Informe final', fecha: '2026-10-20', estado: 'pendiente', macroId: 'm2' },
    { id: 'e4', nombre: 'Base limpia', fecha: '2026-10-02', estado: 'entregado', macroId: 'm2' },
  );
  d = marcarListoParaRevision({ ...ids, enviadoPor: 'r-uli', fecha: '2026-09-29T15:00:00.000Z' })(d);
  d = empezarRevision({ ...ids, fecha: '2026-09-29T16:00:00.000Z' })(d);
  d = devolverConComentarios({ ...ids, comentarios: 'Pasarlo a un script', plazo: '2026-09-30', fecha: '2026-09-30T09:00:00.000Z' })(d);
  const hoy = '2026-09-30';
  assert.deepEqual(productosDeTarea(d, 'micro:mi1', hoy).map((p) => [p.nombre, p.texto]), [['PPT de casos de burla', 'Corrección para hoy']]);
  assert.deepEqual(productosDeTarea(d, 'fija:x', hoy), []);
  // Kamila aún no tiene tareas hoy: su avance del lunes se anuncia, lo cerrado y lo lejano no.
  assert.deepEqual(proximasEntregas(d, 'r-kam', hoy).map((p) => [p.nombre, p.texto]), [['Informe, primer avance', 'Entrega el lunes 5 oct']]);
  assert.deepEqual(proximasEntregas(d, 'r-kam', hoy, { excluir: new Set(['macro:m2']) }), []);
  assert.deepEqual(proximasEntregas(d, 'r-uli', hoy), []);
  assert.deepEqual(['2026-10-01', '2026-10-02', '2026-10-07', '2026-09-28'].map((f) => diaEnFrase(f, hoy)), ['mañana', 'el viernes 2 oct', 'el 7 oct', 'el 28 set']);
});

test('un entregable interno puede ser avance de uno formal, y el formal resume sus avances (dueño, 1 oct)', () => {
  let d = base();
  d.proyectos[0].entregables.push(
    { id: 'e-final', nombre: 'Informe final', fecha: '2026-10-20', estado: 'pendiente', clase: 'cliente' },
    { id: 'e-otro', nombre: 'Otro', fecha: '2026-10-21', estado: 'pendiente' },
  );
  d.macros.push({ id: 'm9', proyectoId: 'p1', nombre: 'Primer avance', inicio: '2026-10-01', fin: '2026-10-05', estado: 'en_curso' });
  // Al crear y al editar; un id que no existe o el propio no se guardan.
  d = addEntregable('p1', { nombre: 'Primer avance del informe', macroId: 'm9', avanceDe: 'e-final' })(d);
  const avance = d.proyectos[0].entregables.at(-1);
  assert.equal(avance.avanceDe, 'e-final');
  assert.equal(updSub('p1', 'entregables', avance.id, { avanceDe: 'no-existe' })(d).proyectos[0].entregables.at(-1).avanceDe, null);
  assert.equal(updSub('p1', 'entregables', avance.id, { avanceDe: avance.id })(d).proyectos[0].entregables.at(-1).avanceDe, null);
  // Solo los formales se ofrecen para adelantar.
  assert.deepEqual(d.proyectos[0].entregables.filter(esEntregableFormal).map((e) => e.id), ['e-final']);
  // El formal cuenta sus avances y dice en qué va el último.
  const proyecto = d.proyectos[0];
  assert.deepEqual(avancesDe(proyecto, 'e-final').map((e) => e.id), [avance.id]);
  assert.equal(resumenDeAvances(avancesDe(proyecto, 'e-final'), '2026-10-01'), '1 avance. Último: entrega el lunes 5 oct');
  let conVisto = marcarListoParaRevision({ proyectoId: 'p1', entregableId: avance.id, fecha: '2026-10-02T10:00:00.000Z' })(d);
  conVisto = darVistoBueno({ proyectoId: 'p1', entregableId: avance.id, fecha: '2026-10-03T12:00:00.000Z' })(conVisto);
  assert.equal(resumenDeAvances(avancesDe(conVisto.proyectos[0], 'e-final'), '2026-10-05'), '1 avance, el último con visto bueno el 3 oct');
  assert.equal(resumenDeAvances([], '2026-10-01'), null);
});

// Revisión con observaciones (dueño, 2 oct: «lista de observaciones»): cada
// una es un punto aparte que en la ronda siguiente se marca resuelta o no.
test('devolver con observaciones las guarda pendientes y la ronda siguiente las verifica', () => {
  let d = recibirParaRevision({ ...ids, fecha: '2026-09-29T15:00:00.000Z' })(base());
  d = devolverConComentarios({ ...ids, observaciones: ['  Separar rechazos por motivo ', '', 'Agregar el plan de supervisión'], fecha: '2026-09-30T09:00:00.000Z' })(d);
  const devuelta = entregable(d).rondas[0];
  assert.deepEqual(devuelta.observaciones.map((o) => [o.texto, o.estado]), [['Separar rechazos por motivo', 'pendiente'], ['Agregar el plan de supervisión', 'pendiente']]);
  // El comentario de siempre sigue escrito, una observación por línea.
  assert.equal(devuelta.comentarios, 'Separar rechazos por motivo\nAgregar el plan de supervisión');
  // Mientras el equipo corrige, son las que debe resolver.
  assert.deepEqual(observacionesAVerificar(entregable(d)).ronda, 1);
  // Reenviado, el dueño las verifica una a una en la ronda nueva.
  d = reenviarCorregido({ ...ids, enviadoPor: 'r-uli', fecha: '2026-10-01T10:00:00.000Z' })(d);
  const porVerificar = observacionesAVerificar(entregable(d));
  assert.equal(porVerificar.ronda, 1);
  assert.equal(porVerificar.observaciones.length, 2);
  d = marcarObservacion({ ...ids, ronda: 1, observacionId: porVerificar.observaciones[0].id, estado: 'resuelta' })(d);
  assert.deepEqual(observacionesAVerificar(entregable(d)).observaciones.map((o) => o.estado), ['resuelta', 'pendiente']);
  // Un estado que no existe no se guarda.
  assert.equal(marcarObservacion({ ...ids, ronda: 1, observacionId: porVerificar.observaciones[1].id, estado: 'otra' })(d), d);
  // Sin ninguna observación escrita no se devuelve.
  assert.equal(devolverConComentarios({ ...ids, observaciones: ['', '  '] })(d), d);
});

test('una ronda antigua con comentario en texto se lee como una observación por línea', () => {
  let d = recibirParaRevision({ ...ids, fecha: '2026-09-29T15:00:00.000Z' })(base());
  d = devolverConComentarios({ ...ids, comentarios: 'Ajustar títulos\n- Falta la fuente', fecha: '2026-09-30T09:00:00.000Z' })(d);
  const { observaciones, soloLectura } = observacionesAVerificar(entregable(d));
  assert.deepEqual(observaciones.map((o) => o.texto), ['Ajustar títulos', 'Falta la fuente']);
  assert.equal(soloLectura, true);
  // Sin rondas devueltas, nada por verificar.
  assert.equal(observacionesAVerificar(entregable(base())), null);
});

test('el atraso corre solo mientras el equipo tiene el producto interno', () => {
  // Pactado para el 30 sep; hoy es 2 oct.
  let d = base();
  assert.equal(lecturaPlazo(entregable(d), '2026-10-02').texto, '2 días de atraso');
  // Lo entregó: está en tu revisión y no hay atraso del equipo.
  d = recibirParaRevision({ ...ids, fecha: '2026-09-30T17:00:00.000Z' })(d);
  assert.equal(plazoVigente(entregable(d)), null);
  assert.deepEqual(lecturaPlazo(entregable(d), '2026-10-02'), { dias: null, vencido: false, texto: null, plazo: null });
  // Devuelto con observaciones y nueva fecha: corre la corrección.
  d = devolverConComentarios({ ...ids, observaciones: ['Ajustar títulos'], plazo: '2026-10-02', fecha: '2026-10-01T09:00:00.000Z' })(d);
  assert.deepEqual(plazoVigente(entregable(d)), { fecha: '2026-10-02', tipo: 'correccion' });
  assert.equal(lecturaPlazo(entregable(d), '2026-10-02').texto, 'La corrección vence hoy');
  assert.equal(lecturaPlazo(entregable(d), '2026-10-01').texto, 'Falta 1 día para la corrección');
  assert.equal(lecturaPlazo(entregable(d), '2026-10-05').texto, '3 días de atraso en la corrección');
  assert.equal(entregableVencido(entregable(d), '2026-10-05'), true);
  // Lo reenvía y le das el visto bueno: tampoco hay atraso.
  d = recibirParaRevision({ ...ids, fecha: '2026-10-02T17:00:00.000Z' })(d);
  assert.equal(entregableVencido(entregable(d), '2026-10-05'), false);
  d = darVistoBueno({ ...ids, fecha: '2026-10-03T09:00:00.000Z' })(d);
  assert.equal(entregableVencido(entregable(d), '2026-10-05'), false);
  // Entregado: cerrado.
  d = updSub('p1', 'entregables', 'e1', { estado: 'entregado' })(d);
  assert.equal(lecturaPlazo(entregable(d), '2026-10-05').texto, 'Cerrado');
});

test('lo que va al cliente se mide contra su fecha aunque esté en tu revisión', () => {
  let d = updSub('p1', 'entregables', 'e1', { clase: 'cliente' })(base());
  d = recibirParaRevision({ ...ids, fecha: '2026-09-29T15:00:00.000Z' })(d);
  assert.equal(lecturaPlazo(entregable(d), '2026-10-01').texto, '1 día de atraso');
  // Un estado puesto a mano sin rondas tampoco esconde el atraso de lo interno en elaboración.
  const enCurso = { ...entregable(base()), estado: 'en_curso' };
  assert.equal(entregableVencido(enCurso, '2026-10-01'), true);
  assert.equal(entregableVencido({ ...enCurso, estado: 'en_revision' }, '2026-10-01'), false);
});

test('por revisar va primero lo que se entrega antes; el mismo día, lo del cliente', () => {
  const pieza = (id, fecha, extra = {}) => ({ id, nombre: id, fecha, estado: 'en_revision', rondas: [{ n: 1, enviadoEn: extra.en ?? '2026-12-22T15:00:00.000Z' }], ...extra });
  const d = { macros: [], micros: [], responsables: [], proyectos: [{ id: 'p', nombre: 'P', estado: 'activo', etapas: [], entregables: [
    pieza('enero', '2027-01-15', { en: '2026-12-21T15:00:00.000Z' }),
    pieza('sin fecha', null, { en: '2026-12-22T15:00:00.000Z' }),
    pieza('interno', '2026-12-23'),
    pieza('cliente', '2026-12-23', { clase: 'cliente', en: '2026-12-23T15:00:00.000Z' }),
    pieza('olvidado', null, { en: '2026-12-14T15:00:00.000Z' }),
  ] }] };
  assert.deepEqual(bandejaRevision(d, '2026-12-23').esperando.map((i) => i.entregable.id), ['cliente', 'olvidado', 'interno', 'enero', 'sin fecha']);
});

test('las próximas revisiones: lo que no llegó aparte y el resto por día', () => {
  const e = (id, fecha, fechaRevision) => ({ fechaRevision, entregable: { id, fecha, estado: 'en_curso', rondas: [] } });
  const grupos = proximasPorDia([e('tarde', '2026-12-17', '2026-12-16'), e('ya', '2026-12-28', '2026-12-21'), e('hoy', '2026-12-24', '2026-12-23'), e('lunes', '2026-12-29', '2026-12-28')], '2026-12-23');
  assert.deepEqual(grupos.map((g) => [g.id, g.items.map((i) => i.entregable.id)]), [
    ['no_llego', ['tarde']], ['2026-12-23', ['ya', 'hoy']], ['2026-12-28', ['lunes']],
  ]);
});
