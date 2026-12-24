import test from 'node:test';
import assert from 'node:assert/strict';
import {
  actividadesParaEntregable, anotarEntregables, anotarEntregaQueSeRepite, crearActividadQueLoProduce,
  editarDeLaLista, inicioSugerido, leerLineasEntregables, revisarLista, unirAActividad,
} from './lo-que-entregamos.js';

const base = () => ({
  ajustes: {},
  responsables: [],
  proyectos: [{ id: 'p1', nombre: 'Estudio', estado: 'planificacion', deadline: '2027-06-30', etapas: [{ id: 'e1', nombre: 'Campo', inicio: '2027-03-01', fin: '2027-04-30' }], entregables: [] }],
  macros: [
    { id: 'm1', proyectoId: 'p1', etapaId: 'e1', nombre: 'Trabajo de campo', inicio: '2027-03-01', fin: '2027-03-31', estado: 'pendiente' },
    { id: 'm2', proyectoId: 'p1', etapaId: 'e1', nombre: 'Análisis', inicio: '2027-04-01', fin: '2027-04-30', estado: 'pendiente' },
  ],
  micros: [{ id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Supervisión', fecha: '2027-03-10', dias: 1, estado: 'pendiente' }],
});

test('pegar la lista de la propuesta: referencia, fecha, por definir e interno', () => {
  const filas = leerLineasEntregables([
    'Producto 1: Instrumento aprobado, 15/03/2027',
    '- Producto 2 - Base de datos depurada – por definir',
    '3. Informe final (2027-06-15)',
    '• Acta de reunión (interno)',
    '',
  ].join('\n'), { data: base(), hoy: '2027-01-10' });
  assert.equal(filas.length, 4);
  assert.deepEqual(filas[0], { nombre: 'Instrumento aprobado', referencia: 'Producto 1', paraQuien: 'cliente', fecha: '2027-03-15', tipo: 'instrumento' });
  assert.equal(filas[1].nombre, 'Base de datos depurada');
  assert.equal(filas[1].fecha, null);
  assert.equal(filas[1].tipo, 'base-de-datos');
  assert.equal(filas[2].fecha, '2027-06-15');
  assert.equal(filas[2].tipo, 'informe');
  assert.equal(filas[3].paraQuien, 'interno');
  assert.equal(filas[3].nombre, 'Acta de reunión');
});

test('anotar deja lo sin fecha «por definir» y lo comprometido con su fecha', () => {
  const d = anotarEntregables({ proyectoId: 'p1', hoy: '2027-01-10', filas: [
    { nombre: 'Informe final', fecha: '2027-06-15', paraQuien: 'cliente', tipo: 'informe', referencia: 'Producto 3' },
    { nombre: 'Base depurada', fecha: null },
  ] })(base());
  const [a, b] = d.proyectos[0].entregables;
  assert.equal(a.fechaComprometida, '2027-06-15');
  assert.equal(a.enLista, true);
  assert.equal(b.porDefinir, true);
  assert.equal(b.fecha, '2027-06-30');
  const r = revisarLista(d, d.proyectos[0]);
  assert.equal(r.sinActividad.length, 2);
  assert.equal(r.faltaDefinir, false, 'antes de aprobar puede quedar por definir');
  const aprobado = { ...d.proyectos[0], estado: 'ejecucion' };
  assert.equal(revisarLista(d, aprobado).faltaDefinir, true);
  assert.match(revisarLista(d, aprobado).motivo, /por definir/);
  assert.equal(revisarLista(base(), { ...base().proyectos[0], estado: 'ejecucion' }).faltaDefinir, true);
});

test('editar la fecha quita «por definir» y unir a una actividad toma su fin', () => {
  let d = anotarEntregables({ proyectoId: 'p1', hoy: '2027-01-10', filas: [{ nombre: 'Base depurada' }] })(base());
  const id = d.proyectos[0].entregables[0].id;
  d = editarDeLaLista({ proyectoId: 'p1', entregableId: id, cambios: { fecha: '2027-04-20' } })(d);
  assert.equal(d.proyectos[0].entregables[0].porDefinir, undefined);
  assert.equal(d.proyectos[0].entregables[0].fechaComprometida, '2027-04-20');
  const opciones = actividadesParaEntregable(d, 'p1');
  assert.deepEqual(opciones.map((o) => o.id), ['mi1', 'm2'], 'una macro con micros no recibe entregables');
  d = unirAActividad({ proyectoId: 'p1', entregableId: id, kind: 'macro', id: 'm2' })(d);
  const e = d.proyectos[0].entregables[0];
  assert.equal(e.macroId, 'm2');
  assert.equal(e.fecha, '2027-04-30');
  assert.equal(e.fechaComprometida, '2027-04-20', 'lo comprometido no se pierde');
  assert.equal(unirAActividad({ proyectoId: 'p1', entregableId: id, kind: 'macro', id: 'm1' })(d), d);
});

test('crear la macro que lo produce termina en su fecha', () => {
  let d = anotarEntregables({ proyectoId: 'p1', hoy: '2027-01-10', filas: [{ nombre: 'Informe final', fecha: '2027-06-15' }] })(base());
  const id = d.proyectos[0].entregables[0].id;
  assert.equal(inicioSugerido('2027-06-15'), '2027-06-09');
  d = crearActividadQueLoProduce({ proyectoId: 'p1', entregableId: id, etapaId: 'e1', inicio: '2027-06-09', fin: '2027-06-15' })(d);
  const macro = d.macros.at(-1);
  assert.equal(macro.nombre, 'Informe final');
  assert.equal(macro.fin, '2027-06-15');
  assert.equal(d.proyectos[0].entregables[0].macroId, macro.id);
});

test('una entrega que se repite se anota una vez y crea su serie', () => {
  const d = anotarEntregaQueSeRepite({ proyectoId: 'p1', macroId: 'm2', nombre: 'Reporte de avance', desde: '2027-04-02', hasta: '2027-04-23', cadaSemanas: 1, tipo: 'reporte-de-avance' })(base());
  const serie = d.proyectos[0].entregables;
  assert.equal(serie.length, 4);
  assert.ok(serie.every((e) => e.enLista && e.microId && e.tipo === 'reporte-de-avance' && e.serie === serie[0].serie));
  assert.equal(d.micros.filter((m) => m.macroId === 'm2').length, 4);
});

test('«para quién» es la clase del entregable y lo «por definir» no da plazos ni eventos', async () => {
  const { claseDe, lecturaPlazo } = await import('./revision.js');
  const { derivarEventosCalendario } = await import('./domain.js');
  const d = anotarEntregables({ proyectoId: 'p1', hoy: '2027-01-10', filas: [
    { nombre: 'Informe', fecha: '2027-03-01', paraQuien: 'cliente' },
    { nombre: 'Acta', paraQuien: 'interno' },
  ] })(base());
  const [informe, acta] = d.proyectos[0].entregables;
  assert.equal(claseDe(informe), 'cliente');
  assert.equal(claseDe(acta), 'interno');
  assert.equal(lecturaPlazo(acta, '2027-07-30').vencido, false);
  const eventos = derivarEventosCalendario(d).filter((e) => e.sourceKind === 'entregable');
  assert.ok(eventos.some((e) => e.titulo?.includes('Informe') || e.sourceId === informe.id));
  assert.equal(eventos.some((e) => e.sourceId === acta.id), false);
});

test('darle fecha o actividad desde el editor de siempre quita «por definir»', async () => {
  const { updSub } = await import('./mutators.js');
  let d = anotarEntregables({ proyectoId: 'p1', hoy: '2027-01-10', filas: [{ nombre: 'Base' }, { nombre: 'Acta' }] })(base());
  const [a, b] = d.proyectos[0].entregables;
  d = updSub('p1', 'entregables', a.id, { fecha: '2027-05-03' })(d);
  d = updSub('p1', 'entregables', b.id, { macroId: 'm2' })(d);
  const [a2, b2] = d.proyectos[0].entregables;
  assert.equal(Boolean(a2.porDefinir), false);
  assert.equal(a2.fecha, '2027-05-03');
  assert.equal(Boolean(b2.porDefinir), false);
});

test('mover una fecha ya definida desde la lista queda en su historial', () => {
  let d = anotarEntregables({ proyectoId: 'p1', hoy: '2027-01-10', filas: [{ nombre: 'Informe', fecha: '2027-03-01' }] })(base());
  const id = d.proyectos[0].entregables[0].id;
  d = editarDeLaLista({ proyectoId: 'p1', entregableId: id, cambios: { fecha: '2027-03-08' } })(d);
  const [cambio] = d.proyectos[0].entregables[0].cambiosFecha;
  assert.equal(cambio.de, '2027-03-01');
  assert.equal(cambio.a, '2027-03-08');
});

test('una fecha ISO imposible al pegar queda por definir', () => {
  const [fila] = leerLineasEntregables('Informe final, 2027-13-15', { hoy: '2027-01-10' });
  assert.equal(fila.fecha, null);
});

test('la vista del equipo conserva «por definir»', async () => {
  const { vistaEquipo } = await import('./operaciones/consultas.js');
  const d = anotarEntregables({ proyectoId: 'p1', hoy: '2027-01-10', filas: [{ nombre: 'Acta' }] })(base());
  const vista = vistaEquipo(d);
  const e = vista.proyectos[0].entregables[0];
  assert.equal(e.porDefinir, true);
});

test('una fecha sin año cae entre hoy y la fecha final del proyecto', () => {
  const fecha = (texto, opciones) => leerLineasEntregables(`Informe, ${texto}`, { hoy: '2026-12-24', ...opciones })[0].fecha;
  assert.equal(fecha('15/03', { fechaFinal: '2027-06-30' }), '2027-03-15');
  assert.equal(fecha('30/12', { fechaFinal: '2027-06-30' }), '2026-12-30');
  assert.equal(fecha('15/11', { fechaFinal: '2027-12-31' }), '2027-11-15');
  assert.equal(fecha('15/03', { fechaFinal: '2026-12-31' }), '2027-03-15');
  assert.equal(fecha('15/03'), '2027-03-15');
});

test('ponerle a lo "por definir" la misma fecha en que cierra el proyecto lo deja definido', async () => {
  const { aplicar } = await import('./operaciones/index.js');
  const d = anotarEntregables({ proyectoId: 'p1', hoy: '2027-01-10', filas: [{ nombre: 'Informe' }] })(base());
  const r = aplicar(d, { op: 'entregable.mover_fecha', args: { proyectoId: 'p1', entregableId: d.proyectos[0].entregables[0].id, fecha: '2027-06-30' } }, { hoy: '2027-01-10' });
  assert.equal(r.ok, true);
  assert.equal(r.datos.proyectos[0].entregables[0].porDefinir, undefined);
});

test('la fecha de una línea pegada también se lee con el mes en palabras', () => {
  const leer = (t) => leerLineasEntregables(t, { hoy: '2026-12-24', fechaFinal: '2027-06-30' }).map((e) => [e.nombre, e.fecha]);
  assert.deepEqual(leer('Producto 2: Informe final, 15 de marzo de 2027\nPresentación de resultados (20 ene)\n- Diseño metodológico: el 5 de abril\nReporte de 12 de mayo a junio'), [
    ['Informe final', '2027-03-15'], ['Presentación de resultados', '2027-01-20'], ['Diseño metodológico', '2027-04-05'], ['Reporte de 12 de mayo a junio', null],
  ]);
});
