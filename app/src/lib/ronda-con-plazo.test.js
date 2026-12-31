import test from 'node:test';
import assert from 'node:assert/strict';
import { rangoMicro } from './domain.js';
import { alargaConLaRonda, devolverYAlargar, moverCorreccion, textoDeAlargue, textoDeMoverCorreccion } from './ronda-con-plazo.js';
import { empezarRevision, marcarListoParaRevision, reenviarCorregido } from './mutators.js';
import { aplicar } from './operaciones/index.js';

const base = () => ({
  responsables: [{ id: 'r-kam', nombre: 'Kamila', estado: 'activo' }],
  proyectos: [{
    id: 'p1', nombre: 'Uno', estado: 'ejecucion', etapas: [], insumos: [],
    entregables: [
      { id: 'e-macro', nombre: 'Estructura del informe', fecha: '2026-10-05', estado: 'en_curso', macroId: 'm1' },
      { id: 'e-micro', nombre: 'Avance de la base', fecha: '2026-10-02', estado: 'en_curso', microId: 'mi1' },
      { id: 'e-cliente', nombre: 'Informe final', fecha: '2026-10-09', estado: 'en_curso', macroId: 'm3', clase: 'cliente' },
    ],
  }],
  macros: [
    { id: 'm1', proyectoId: 'p1', nombre: 'Estructura del informe', inicio: '2026-10-01', fin: '2026-10-05', estado: 'en_curso' },
    { id: 'm2', proyectoId: 'p1', nombre: 'Procesamiento', inicio: '2026-09-28', fin: '2026-10-06', estado: 'en_curso' },
    { id: 'm3', proyectoId: 'p1', nombre: 'Informe final', inicio: '2026-10-06', fin: '2026-10-09', estado: 'pendiente' },
  ],
  micros: [{ id: 'mi1', proyectoId: 'p1', macroId: 'm2', nombre: 'Avance de la base', fecha: '2026-10-02', dias: 1, estado: 'en_curso' }],
  feriados: [],
});
const ronda = (d, entregableId, n) => {
  const ids = { proyectoId: 'p1', entregableId };
  const enviar = n === 1 ? marcarListoParaRevision : reenviarCorregido;
  return empezarRevision({ ...ids, fecha: `2026-10-0${n}T15:00:00.000Z` })(enviar({ ...ids, enviadoPor: 'r-kam', fecha: `2026-10-0${n}T10:00:00.000Z` })(d));
};
const macro = (d, id) => d.macros.find((m) => m.id === id);

test('cada ronda devuelta con nueva fecha alarga la macro, paso a paso, y nunca la acorta', () => {
  let d = base();
  const plazos = ['2026-10-07', '2026-10-09', '2026-10-08', '2026-10-13'];
  const fines = ['2026-10-07', '2026-10-09', '2026-10-09', '2026-10-13'];
  plazos.forEach((plazo, i) => {
    d = ronda(d, 'e-macro', i + 1);
    d = devolverYAlargar({ proyectoId: 'p1', entregableId: 'e-macro', comentarios: `Ajustes ${i + 1}`, plazo, fecha: `2026-10-0${i + 1}T18:00:00.000Z` })(d);
    assert.equal(macro(d, 'm1').fin, fines[i], `ronda ${i + 1}`);
  });
  // El entregable sigue a su macro y el historial dice por qué se movió.
  assert.equal(d.proyectos[0].entregables.find((e) => e.id === 'e-macro').fecha, '2026-10-13');
  assert.match(macro(d, 'm1').historial.at(-1).motivo, /Corrección de la versión 4: nueva entrega el 13 oct/);
});

test('en una micro, la micro pasa a la nueva fecha y su macro se alarga para contenerla', () => {
  let d = ronda(base(), 'e-micro', 1);
  assert.equal(textoDeAlargue(alargaConLaRonda(d, 'p1', 'e-micro', '2026-10-08')),
    'La micro "Avance de la base" pasa a terminar el 8 oct y su macro "Procesamiento" se alarga hasta esa fecha');
  d = devolverYAlargar({ proyectoId: 'p1', entregableId: 'e-micro', comentarios: 'Faltan dos variables', plazo: '2026-10-08' })(d);
  assert.equal(d.micros[0].fecha, '2026-10-08');
  assert.equal(macro(d, 'm2').fin, '2026-10-08');
  assert.equal(d.proyectos[0].entregables.find((e) => e.id === 'e-micro').fecha, '2026-10-08');
});

test('una entrega al cliente no mueve su actividad: su fecha es oficial', () => {
  let d = ronda(base(), 'e-cliente', 1);
  assert.equal(alargaConLaRonda(d, 'p1', 'e-cliente', '2026-10-15'), null);
  d = devolverYAlargar({ proyectoId: 'p1', entregableId: 'e-cliente', comentarios: 'Revisar tablas', plazo: '2026-10-15' })(d);
  assert.equal(macro(d, 'm3').fin, '2026-10-09');
  assert.equal(d.proyectos[0].entregables.find((e) => e.id === 'e-cliente').rondas.at(-1).plazoCorreccion, '2026-10-15');
});

test('una micro de dos días se corre para terminar el día pedido, sin caer en fin de semana', () => {
  let d = base();
  d.micros[0] = { ...d.micros[0], fecha: '2026-10-01', dias: 2 };
  d = ronda(d, 'e-micro', 1);
  // Termina el lunes 12: empieza el viernes 9 (el fin de semana no cuenta).
  d = devolverYAlargar({ proyectoId: 'p1', entregableId: 'e-micro', comentarios: 'Revisar etiquetas', plazo: '2026-10-12' })(d);
  assert.equal(d.micros[0].fecha, '2026-10-09');
  assert.equal(macro(d, 'm2').fin, '2026-10-12');
});

test('más plazo durante una corrección cambia la corrección y no la entrega', () => {
  const ids = { proyectoId: 'p1', entregableId: 'e-cliente' };
  const ctx = { ahora: '2026-10-01T19:00:00.000Z', hoy: '2026-10-01', canal: 'interfaz' };
  let d = devolverYAlargar({ ...ids, comentarios: 'Ajustar', plazo: '2026-10-05', fecha: '2026-10-01T18:00:00.000Z' })(ronda(base(), 'e-cliente', 1));
  const entrega = (x) => x.proyectos[0].entregables.find((e) => e.id === 'e-cliente');
  const pedir = (x, fecha) => aplicar(x, { op: 'equipo.pedir_plazo', args: { ...ids, fecha } }, { ...ctx, autor: 'Kamila' });
  // La misma fecha de la entrega se puede pedir como plazo de la corrección.
  let r = pedir(d, '2026-10-09');
  assert.ok(r.ok, JSON.stringify(r.errores));
  assert.match(r.datos.propuestas.at(-1).resumen, /la corrección de "Informe final"/);
  assert.equal(r.datos.propuestas.at(-1).plazo.antes, '2026-10-05');
  r = aplicar(r.datos, { op: 'propuestas.aceptar', args: { id: r.datos.propuestas.at(-1).id } }, ctx);
  assert.ok(r.ok, JSON.stringify(r.errores));
  assert.equal(entrega(r.datos).rondas[0].plazoCorreccion, '2026-10-09');
  assert.equal(entrega(r.datos).fecha, '2026-10-09');
  assert.equal(macro(r.datos, 'm3').fin, '2026-10-09');
  // Si ya envió la corrección, el pedido viejo no mueve nada.
  r = pedir(d, '2026-10-13');
  const tarde = reenviarCorregido({ ...ids, enviadoPor: 'r-kam', fecha: '2026-10-02T10:00:00.000Z' })(r.datos);
  const no = aplicar(tarde, { op: 'propuestas.aceptar', args: { id: tarde.propuestas.at(-1).id } }, ctx);
  assert.equal(no.ok, false);
  assert.match([].concat(no.errores).join(), /ya terminó/);
});

test('la subsanación y la revisión siguiente del plan se mueven con la corrección', () => {
  const ids = { proyectoId: 'p1', entregableId: 'e-cliente' };
  const d = devolverYAlargar({ ...ids, comentarios: 'Ajustar', plazo: '2026-10-05', fecha: '2026-10-01T18:00:00.000Z' })(ronda(base(), 'e-cliente', 1));
  const micro = (id, extra) => ({ id, proyectoId: 'p1', macroId: 'm3', nombre: id, dias: 1, estado: 'pendiente', ...extra });
  const con = { ...d, micros: [...d.micros,
    micro('corrige', { fecha: '2026-10-05', vuelta: { entregableId: 'e-cliente', ronda: 1, tipo: 'subsanacion' } }),
    micro('revisa', { fecha: '2026-10-06', vuelta: { entregableId: 'e-cliente', ronda: 2, tipo: 'revision' } })] };
  const r = moverCorreccion({ ...ids, fecha: '2026-10-07' })(con);
  const de = (id) => r.micros.find((mi) => mi.id === id);
  assert.equal(rangoMicro(de('corrige')).fin, '2026-10-07');
  // El 8 de octubre es feriado.
  assert.equal(de('revisa').fecha, '2026-10-09');
});

test('más plazo hasta el día del envío deja la revisión ese mismo día, no después', () => {
  const ids = { proyectoId: 'p1', entregableId: 'e-cliente' };
  const d = devolverYAlargar({ ...ids, comentarios: 'Ajustar', plazo: '2026-10-05', fecha: '2026-10-01T18:00:00.000Z' })(ronda(base(), 'e-cliente', 1));
  const micro = (id, fecha, extra) => ({ id, proyectoId: 'p1', macroId: 'm3', nombre: id, dias: 1, estado: 'pendiente', fecha, ...extra });
  const con = {
    ...d,
    proyectos: d.proyectos.map((p) => ({ ...p, entregables: p.entregables.map((e) => (e.id === 'e-cliente' ? { ...e, macroId: null, microId: 'envio' } : e)) })),
    micros: [...d.micros,
      micro('corrige', '2026-10-05', { vuelta: { entregableId: 'e-cliente', ronda: 1, tipo: 'subsanacion' } }),
      micro('revisa', '2026-10-06', { predecesoraClave: 'micro:corrige', vuelta: { entregableId: 'e-cliente', ronda: 2, tipo: 'revision' } }),
      micro('envio', '2026-10-09', { predecesoraClave: 'micro:revisa' })],
  };
  const r = moverCorreccion({ ...ids, fecha: '2026-10-09' })(con);
  const de = (id) => r.micros.find((mi) => mi.id === id);
  assert.deepEqual(['corrige', 'revisa', 'envio'].map((id) => rangoMicro(de(id)).fin), ['2026-10-09', '2026-10-09', '2026-10-09']);
});

test('con un feriado antes del plazo, la micro no empieza en él y conserva sus días de trabajo', () => {
  const d = base();
  d.micros[0].dias = 2;
  d.micros[0].fecha = '2026-10-01';
  d.feriados = ['2026-10-08'];
  const x = alargaConLaRonda(d, 'p1', 'e-micro', '2026-10-09');
  assert.deepEqual([x.fecha, x.dias, x.fin], ['2026-10-07', 3, '2026-10-09']);
  const mi = devolverYAlargar({ proyectoId: 'p1', entregableId: 'e-micro', comentarios: 'Falta', plazo: '2026-10-09' })(ronda(d, 'e-micro', 1)).micros[0];
  assert.deepEqual([mi.fecha, rangoMicro(mi).fin], ['2026-10-07', '2026-10-09']);
});

test('más plazo para la corrección corre la entrega solo si quedaría antes', () => {
  const ids = { proyectoId: 'p1', entregableId: 'e-micro' };
  const entrega = (x, id = 'e-micro') => x.proyectos[0].entregables.find((e) => e.id === id);
  const d = devolverYAlargar({ ...ids, comentarios: 'Ajustar', plazo: '2026-10-07' })(ronda(base(), 'e-micro', 1));
  const fin = rangoMicro(d.micros[0]).fin;
  assert.equal(fin, '2026-10-07');
  // Después de la entrega: la siguen su micro y su macro.
  const r = moverCorreccion({ ...ids, fecha: '2026-10-13' })(d);
  assert.deepEqual([entrega(r).rondas.at(-1).plazoCorreccion, entrega(r).fecha, rangoMicro(r.micros[0]).fin, macro(r, 'm2').fin], Array(4).fill('2026-10-13'));
  assert.equal(textoDeMoverCorreccion(d, { ...ids, fecha: '2026-10-13' }), 'La entrega final pasa del 7 oct al 13 oct');
  // Antes de la entrega: queda igual, y no hay nada que decir.
  const antes = moverCorreccion({ ...ids, fecha: '2026-10-06' })(d);
  assert.equal(rangoMicro(antes.micros[0]).fin, fin);
  assert.equal(textoDeMoverCorreccion(d, { ...ids, fecha: '2026-10-06' }), null);
  // Sin actividad en el plan, se mueve su propia fecha.
  const suelto = { ...d, proyectos: d.proyectos.map((p) => ({ ...p, entregables: p.entregables.map((e) => (e.id === 'e-micro' ? { ...e, microId: null, fecha: '2026-10-08' } : e)) })) };
  assert.equal(entrega(moverCorreccion({ ...ids, fecha: '2026-10-13' })(suelto)).fecha, '2026-10-13');
  assert.equal(entrega(moverCorreccion({ ...ids, fecha: '2026-10-07' })(suelto)).fecha, '2026-10-08');
  // Lo que va al cliente no se mueve solo, y se avisa.
  const cliente = { proyectoId: 'p1', entregableId: 'e-cliente' };
  const c = devolverYAlargar({ ...cliente, comentarios: 'Ajustar', plazo: '2026-10-05' })(ronda(base(), 'e-cliente', 1));
  assert.equal(entrega(moverCorreccion({ ...cliente, fecha: '2026-10-13' })(c), 'e-cliente').fecha, '2026-10-09');
  assert.equal(textoDeMoverCorreccion(c, { ...cliente, fecha: '2026-10-13' }), 'La entrega al cliente sigue siendo el 9 oct, antes de esa fecha');
});

test('con la vuelta en el plan, aceptar más plazo corre también la revisión y el envío', () => {
  const ids = { proyectoId: 'p1', entregableId: 'e-micro' };
  const d = devolverYAlargar({ ...ids, comentarios: 'Ajustar', plazo: '2026-10-05', fecha: '2026-10-01T18:00:00.000Z' })(ronda(base(), 'e-micro', 1));
  const micro = (id, fecha, extra) => ({ id, proyectoId: 'p1', macroId: 'm2', nombre: id, dias: 1, estado: 'pendiente', fecha, ...extra });
  const con = {
    ...d,
    proyectos: d.proyectos.map((p) => ({ ...p, entregables: p.entregables.map((e) => (e.id === 'e-micro' ? { ...e, macroId: null, microId: 'envio', fecha: '2026-10-07' } : e)) })),
    micros: [
      micro('corrige', '2026-10-05', { vuelta: { entregableId: 'e-micro', ronda: 1, tipo: 'subsanacion' } }),
      micro('revisa', '2026-10-06', { predecesoraClave: 'micro:corrige', vuelta: { entregableId: 'e-micro', ronda: 2, tipo: 'revision' } }),
      micro('envio', '2026-10-07', { predecesoraClave: 'micro:revisa' })],
  };
  const r = moverCorreccion({ ...ids, fecha: '2026-10-13' })(con);
  assert.deepEqual(['corrige', 'revisa', 'envio'].map((id) => rangoMicro(r.micros.find((mi) => mi.id === id)).fin), Array(3).fill('2026-10-13'));
  assert.equal(r.proyectos[0].entregables.find((e) => e.id === 'e-micro').fecha, '2026-10-13');
  assert.equal(macro(r, 'm2').fin, '2026-10-13');
});

test('más plazo para algo interno no mueve la entrega al cliente que comparte su macro', () => {
  const ids = { proyectoId: 'p1', entregableId: 'e-micro' };
  const fecha = '2026-10-13';
  const con = (extra) => {
    const d = devolverYAlargar({ ...ids, comentarios: 'Ajustar', plazo: '2026-10-05' })(ronda(base(), 'e-micro', 1));
    return { ...d, proyectos: d.proyectos.map((p) => ({ ...p, entregables: p.entregables.map((e) => (e.id === 'e-cliente' ? { ...e, macroId: 'm2', fecha: '2026-10-06' } : e.id === 'e-micro' ? { ...e, ...extra } : e)) })) };
  };
  const fechas = (x) => ['e-micro', 'e-cliente'].map((id) => x.proyectos[0].entregables.find((e) => e.id === id).fecha);
  // Con su propia micro, lo interno se mueve y la macro se queda.
  const micro = con({});
  const r = moverCorreccion({ ...ids, fecha })(micro);
  assert.deepEqual([...fechas(r), macro(r, 'm2').fin], [fecha, '2026-10-06', '2026-10-06']);
  assert.equal(textoDeMoverCorreccion(micro, { ...ids, fecha }), 'La entrega final pasa del 5 oct al 13 oct. "Informe final" va al cliente y sigue para el 6 oct');
  // Si los dos cuelgan de la macro, comparten fecha: no se mueve ninguno.
  const junto = con({ microId: null, macroId: 'm2', fecha: '2026-10-06' });
  assert.deepEqual(fechas(moverCorreccion({ ...ids, fecha })(junto)), ['2026-10-06', '2026-10-06']);
  assert.equal(textoDeMoverCorreccion(junto, { ...ids, fecha }), '"Informe final" va al cliente y sigue para el 6 oct');
});
