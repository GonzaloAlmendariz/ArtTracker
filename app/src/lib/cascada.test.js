import test from 'node:test';
import assert from 'node:assert/strict';
import { avisosDelCronograma, fechasProbables, fechasQueNoLlegan, riesgosDeCascada, vinculosQueChocan } from './cascada.js';
import { addDays, migrarDatos, rangoMicro } from './domain.js';
import { loMovido } from './notas-plan/cambio-del-cronograma.js';
import { aplicar } from './operaciones/index.js';
import { moverCadenaAContinuacion } from './mutators.js';
import { calcularAtenciones } from './attention.js';

// Juventud Activa, 2 oct: la aprobación del instrumento espera al equipo
// investigador; después van las impresiones (internas) y la capacitación del
// miércoles 7 (oficial, importada del cronograma del cliente).
const base = (espera = { de: 'Equipo investigador', que: 'Aprobación del instrumento final', desde: '2026-10-02', hasta: '2026-10-05' }) => ({
  proyectos: [{ id: 'p-sa', nombre: 'Juventud Activa', estado: 'ejecucion', entregables: [], riesgos: [], controles: [], controlHistorial: [] }],
  responsables: [{ id: 'r-g', nombre: 'Gonzalo' }],
  macros: [
    { id: 'm-edicion', proyectoId: 'p-sa', nombre: 'Edición final de cuestionario post piloto', inicio: '2026-10-02', fin: '2026-10-05', estado: 'en_curso', responsableIds: ['r-g'] },
    { id: 'm-impresion', proyectoId: 'p-sa', nombre: 'Fotocopias e impresiones para campo', inicio: '2026-10-05', fin: '2026-10-06', estado: 'pendiente', responsableIds: ['r-g'], predecesoraClave: 'micro:mi-aprobacion', oficial: false },
    { id: 'm-capacitacion', proyectoId: 'p-sa', nombre: 'Capacitación del equipo de campo', inicio: '2026-10-07', fin: '2026-10-07', estado: 'pendiente', evento: true, oficial: true, responsableIds: ['r-g'], predecesoraClave: 'macro:m-impresion' },
  ],
  micros: [
    { id: 'mi-aprobacion', proyectoId: 'p-sa', macroId: 'm-edicion', nombre: 'Aprobación del equipo investigador', fecha: '2026-10-02', dias: 1, estado: 'pendiente', responsableIds: ['r-g'], espera },
  ],
  bitacora: [], eventos: [], oportunidades: [],
});

test('una espera hasta el lunes empuja las impresiones y deja la capacitación del miércoles en riesgo', () => {
  const probables = fechasProbables(base(), 'p-sa', '2026-10-02');
  assert.equal(probables.get('micro:mi-aprobacion').fin, '2026-10-05');
  assert.equal(probables.get('micro:mi-aprobacion').motivo, 'espera');
  assert.deepEqual([probables.get('macro:m-impresion').inicio, probables.get('macro:m-impresion').fin], ['2026-10-06', '2026-10-07']);
  assert.equal(probables.get('macro:m-capacitacion').inicio, '2026-10-09', 'el 8 es feriado');

  const [riesgo] = riesgosDeCascada(base(), 'p-sa', '2026-10-02');
  assert.equal(riesgo.clave, 'macro:m-capacitacion');
  assert.equal(riesgo.margen, -1);
  assert.equal(riesgo.causa.nombre, 'Aprobación del equipo investigador');
  assert.deepEqual(riesgo.porMover.map((p) => p.clave), ['macro:m-impresion']);
});

test('la alerta dice qué se pasa y por qué', () => {
  const alerta = calcularAtenciones(base(), '2026-10-02', { ahora: null }).find((i) => i.tipo === 'cascada');
  assert.equal(alerta.titulo, 'Se pasa: Capacitación del equipo de campo');
  assert.equal(alerta.prioridad, 'critica');
  assert.equal(alerta.detalle, '"Aprobación del equipo investigador" espera a Equipo investigador hasta el 5 oct. Por eso, "Capacitación del equipo de campo" del 7 oct se pasa 1 día hábil.');
  assert.equal(alerta.target.path, '/proyectos/p-sa/plan-trabajo?actividad=macro%3Am-impresion');
});

test('si la aprobación llega a primera hora del lunes, las impresiones caben y la capacitación queda sin margen', () => {
  const data = base();
  data.micros[0].momento = 'primera_hora';
  const [riesgo] = riesgosDeCascada(data, 'p-sa', '2026-10-02');
  assert.equal(riesgo.margen, 0);
  assert.equal(calcularAtenciones(data, '2026-10-02', { ahora: null }).find((i) => i.tipo === 'cascada').titulo, 'Sin margen: Capacitación del equipo de campo');
});

test('sin atraso no hay alerta', () => {
  assert.deepEqual(riesgosDeCascada(base(null), 'p-sa', '2026-10-02'), []);
  const llego = base({ de: 'Equipo investigador', que: 'Aprobación', desde: '2026-10-02', llegoEn: '2026-10-02' });
  assert.deepEqual(riesgosDeCascada(llego, 'p-sa', '2026-10-02'), []);
});

test('"Mover a continuación" corre lo interno y no toca lo oficial', () => {
  const movido = moverCadenaAContinuacion({ proyectoId: 'p-sa', clave: 'macro:m-capacitacion', hoy: '2026-10-02' })(base());
  const impresion = movido.macros.find((m) => m.id === 'm-impresion');
  assert.deepEqual([impresion.inicio, impresion.fin], ['2026-10-06', '2026-10-07']);
  assert.equal(movido.macros.find((m) => m.id === 'm-capacitacion').inicio, '2026-10-07');
});

test('"Mover a continuación" conserva los días de trabajo de una micro con un feriado de por medio', () => {
  const data = migrarDatos(base({ de: 'Equipo investigador', que: 'Aprobación', desde: '2026-10-02', hasta: '2026-10-06' }));
  data.macros = data.macros.map((m) => {
    if (m.id === 'm-impresion') return { ...m, inicio: '2026-10-06', fin: '2026-10-07', predecesoraClave: null };
    if (m.id === 'm-capacitacion') return { ...m, inicio: '2026-10-09', fin: '2026-10-09', predecesoraClave: 'micro:mi-impresion' };
    return m;
  });
  data.micros = [...data.micros, { ...data.micros[0], id: 'mi-impresion', macroId: 'm-impresion', nombre: 'Imprimir', fecha: '2026-10-06', dias: 2, espera: null, predecesoraClave: 'micro:mi-aprobacion' }];
  const movido = moverCadenaAContinuacion({ proyectoId: 'p-sa', clave: 'macro:m-capacitacion', hoy: '2026-10-02' })(data);
  // Empieza el 7, el 8 es feriado y termina el 9.
  const imprimir = movido.micros.find((m) => m.id === 'mi-impresion');
  assert.deepEqual([imprimir.fecha, rangoMicro(imprimir).fin], ['2026-10-07', '2026-10-09']);
});

test('la fecha probable dice a quién se espera y qué lo causa', () => {
  const no = fechasQueNoLlegan(base(), 'p-sa', '2026-10-02');
  assert.deepEqual([...no.keys()].sort(), ['macro:m-capacitacion', 'macro:m-impresion', 'micro:mi-aprobacion']);
  const impresion = no.get('macro:m-impresion');
  assert.equal(impresion.fin, '2026-10-07');
  assert.equal(impresion.antes.nombre, 'Aprobación del equipo investigador');
  assert.equal(impresion.antes.fin, '2026-10-05');
  assert.equal(no.get('micro:mi-aprobacion').motivo, 'espera');
  assert.deepEqual([no.get('micro:mi-aprobacion').paso, impresion.paso, no.get('macro:m-capacitacion').paso], [0, 1, 2]);
  assert.equal(fechasQueNoLlegan(base(null), 'p-sa', '2026-10-02').size, 0);
});

test('"Dejar la fecha" oculta el aviso hasta que cambie la causa, sin tocar el plan', () => {
  const antes = migrarDatos(base());
  const pedido = (dejar) => ({ op: 'actividad.dejar_aviso', args: { tipo: 'macro', id: 'm-impresion', aviso: 'fecha', ...(dejar === undefined ? {} : { dejar }) } });
  const ctx = { canal: 'interfaz', hoy: '2026-10-02', ahora: '2026-10-02T15:00:00.000Z' };
  const r = aplicar(antes, pedido(), ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  const datos = migrarDatos(JSON.parse(JSON.stringify(r.datos)));
  const ver = (d, hoy = '2026-10-02') => [...avisosDelCronograma(d, 'p-sa', 'fecha', hoy).keys()].sort();
  assert.deepEqual(ver(datos), ['macro:m-capacitacion', 'micro:mi-aprobacion']);
  assert.deepEqual(ver(datos, '2026-10-05'), ['macro:m-capacitacion', 'micro:mi-aprobacion'], 'pasa un día y sigue dejada');
  assert.equal(datos.macros.find((m) => m.id === 'm-impresion').fin, '2026-10-06');
  const otra = { ...datos, micros: datos.micros.map((m) => ({ ...m, espera: null, fecha: '2026-09-30' })) };
  assert.ok(ver(otra, '2026-10-06').includes('macro:m-impresion'), 'otra causa, otro aviso');
  assert.ok(ver(aplicar(datos, pedido(false), ctx).datos).includes('macro:m-impresion'));
});

test('un vínculo choca si empieza antes de que termine lo que espera, y "Está bien así" lo saca', () => {
  const data = migrarDatos(base(null));
  data.macros = data.macros.map((m) => (m.id === 'm-impresion' ? { ...m, predecesoraClave: 'macro:m-edicion' } : m));
  const [choca] = vinculosQueChocan(data, 'p-sa').values();
  assert.equal(choca.clave, 'macro:m-impresion');
  assert.equal(choca.antes.fin, '2026-10-05');
  assert.deepEqual(choca.puede, { inicio: '2026-10-06', fin: '2026-10-07' });
  const r = aplicar(data, { op: 'actividad.dejar_aviso', args: { tipo: 'macro', id: 'm-impresion', aviso: 'vinculo' } }, { canal: 'interfaz', hoy: '2026-10-02', ahora: '2026-10-02T15:00:00.000Z' });
  assert.equal(avisosDelCronograma(r.datos, 'p-sa', 'vinculo').size, 0);
  const hecha = { ...data, macros: data.macros.map((m) => (m.id === 'm-edicion' ? { ...m, estado: 'hecha' } : m)) };
  assert.equal(vinculosQueChocan(hecha, 'p-sa').size, 0);
});

test('dos actividades que el plan tenía a la vez se corren los mismos días, no una detrás de la otra', () => {
  const data = migrarDatos(base(null));
  data.macros = data.macros.map((m) => (m.id === 'm-impresion' ? { ...m, predecesoraClave: 'macro:m-edicion' } : m));
  const de = (hoy) => fechasProbables(data, 'p-sa', hoy).get('macro:m-impresion').inicio;
  const plan = data.macros.find((m) => m.id === 'm-impresion').inicio;
  assert.equal(de('2026-10-02'), plan, 'sin atraso no se mueve');
  // La edición terminaba el lunes 5 y sigue abierta el martes 6: un día hábil.
  assert.equal(de('2026-10-06'), addDays(plan, 1));
});

test('mover una micro a su fecha probable la deja terminando ese día, con un feriado de por medio', () => {
  const data = migrarDatos(base(null));
  data.micros = data.micros.map((m) => ({ ...m, fecha: '2026-10-07', dias: 3 }));
  const x = fechasQueNoLlegan(data, 'p-sa', '2026-10-12').get('micro:mi-aprobacion');
  assert.equal(x.fin, '2026-10-12');
  const { ahora } = loMovido(data, { kind: 'micro', id: 'mi-aprobacion', ahora: x.mover }, { esHabil: () => true });
  assert.equal(rangoMicro(ahora).fin, x.fin);
});

test('cambiar el plazo de la respuesta vuelve a mostrar una fecha que se dejó', () => {
  const firma = (hasta) => fechasQueNoLlegan(base({ de: 'Equipo', que: 'Aprobación', desde: '2026-10-02', hasta }), 'p-sa', '2026-10-02').get('macro:m-impresion').firma;
  assert.notEqual(firma('2026-10-05'), firma('2026-10-12'));
});
