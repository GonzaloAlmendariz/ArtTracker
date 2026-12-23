import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { insumoDeReunion, insumoEnTexto, reunionQueToca } from './insumo-reunion.js';
import { pasarEntregableA, updMacro } from './mutators.js';
import { agregarPunto, quitarPunto } from './puntos-de-reunion.js';

const HOY = '2026-12-22';
const data = demoDataset({ hoy: HOY, conReunion: true });
const id = (codigo) => data.proyectos.find((p) => p.codigo === codigo).id;
const de = (insumo, codigo) => insumo.proyectos.find((p) => p.id === id(codigo));

test('la reunión que toca es la de hoy o la próxima, según la serie o Ajustes', () => {
  const sinSerie = { ...data, eventos: [] };
  assert.equal(reunionQueToca(sinSerie, '2026-12-22').fecha, '2026-12-28');
  assert.equal(reunionQueToca(sinSerie, '2026-12-28').fecha, '2026-12-28');
  assert.equal(reunionQueToca(sinSerie, '2026-12-29').fecha, '2027-01-04');
});

test('de cada proyecto: qué se entrega, qué cambió con su porqué y qué falta conversar', () => {
  const insumo = insumoDeReunion(data, { hoy: HOY });
  assert.equal(insumo.desde, '2026-12-17');
  const sat = de(insumo, 'SAT-2026');
  const fechas = sat.entregas.map((e) => e.fecha);
  assert.ok(fechas.length > 1);
  assert.deepEqual(fechas, [...fechas].sort());
  const campo = sat.cambios.find((c) => c.nombre === 'Trabajo de campo');
  assert.deepEqual([campo.de, campo.a, campo.motivo], ['2027-01-15', '2027-01-20', 'El campo se atrasa porque faltan encuestadores en Lima Sur']);
  assert.deepEqual(sat.puntos.map((p) => p.que), ['tema', 'abierta', 'espera', 'espera']);
  assert.equal(sat.puntos[1].detalle, 'Sigue hasta completar las cuotas de Lima Sur');
  assert.ok(!sat.cambios.some((c) => c.que === 'abierta'), 'lo que falta conversar no se repite como cambio');
});

test('lo que viene después de una actividad sin fecha de cierre dice de qué depende', () => {
  const sat = de(insumoDeReunion(data, { hoy: HOY }), 'SAT-2026');
  const dependen = sat.entregas.filter((e) => e.dependeDe);
  assert.ok(dependen.length);
  for (const e of dependen) assert.ok(e.dependeDe === 'Trabajo de campo' && e.fecha > '2027-01-20', e.nombre);
});

test('un entregable cerrado desde la última reunión se cuenta, y ya no como pendiente', () => {
  const sat = data.proyectos.find((p) => p.id === id('SAT-2026'));
  const suyo = sat.entregables.find((e) => e.fecha && e.estado === 'pendiente');
  const con = pasarEntregableA({ proyectoId: sat.id, entregableId: suyo.id, estado: 'entregado', fecha: '2026-12-21T15:00:00.000Z' })(data);
  const antes = de(insumoDeReunion(data, { hoy: HOY }), 'SAT-2026').entregas.some((e) => e.id === suyo.id);
  const fila = de(insumoDeReunion(con, { hoy: HOY }), 'SAT-2026');
  assert.ok(antes);
  assert.ok(!fila.entregas.some((e) => e.id === suyo.id));
  assert.ok(fila.cambios.some((c) => c.que === 'entregado' && c.nombre === suyo.nombre));
});

test('un problema que vuelve se conversa aunque antes se haya resuelto, y al revés', () => {
  const pid = id('SOC-2026');
  const macro = data.macros.find((m) => m.proyectoId === pid && m.estado !== 'hecha');
  const nota = (fecha, que) => ({ id: `n-${fecha}`, tipo: 'avance', proyectoId: pid, fecha, autorId: null, texto: 'x', plan: [{ que, kind: 'macro', id: macro.id, nombre: macro.nombre, frase: `Dicho el ${fecha}` }] });
  const puntos = (...notas) => de(insumoDeReunion({ ...data, bitacora: [...data.bitacora, ...notas] }, { hoy: HOY }), 'SOC-2026').puntos.filter((p) => p.que === 'riesgo').map((p) => p.detalle);
  assert.deepEqual(puntos(nota('2026-12-19', 'sin_riesgo'), nota('2026-12-21', 'riesgo')), ['Dicho el 2026-12-21']);
  assert.deepEqual(puntos(nota('2026-12-21', 'riesgo'), nota('2026-12-19', 'sin_riesgo')), ['Dicho el 2026-12-21']);
  assert.deepEqual(puntos(nota('2026-12-19', 'riesgo'), nota('2026-12-21', 'sin_riesgo')), []);
});

test('sin entregables con fecha, una macro vencida se cuenta como atrasada', () => {
  const pid = id('DIG-2026');
  const [macro] = data.macros.filter((m) => m.proyectoId === pid);
  const con = {
    ...data,
    proyectos: data.proyectos.map((p) => (p.id === pid ? { ...p, entregables: [] } : p)),
    macros: data.macros.map((m) => (m.id === macro.id ? { ...m, inicio: '2026-12-14', fin: '2026-12-21' } : m)),
  };
  const [primera] = de(insumoDeReunion(con, { hoy: HOY }), 'DIG-2026').entregas;
  assert.deepEqual([primera.nombre, primera.fecha, primera.tarde], [macro.nombre, '2026-12-21', true]);
});

test('a cada persona, lo suyo hasta la siguiente reunión y la entrega para la que sirve', () => {
  const { equipo, hasta } = insumoDeReunion(data, { hoy: HOY });
  assert.ok(equipo.length);
  for (const { tareas } of equipo) {
    assert.ok(tareas.length);
    for (const t of tareas) {
      assert.ok(t.fecha <= hasta);
      if (t.para) assert.ok(t.para.fecha >= t.fecha);
    }
  }
  const yo = equipo.at(-1).persona.id;
  const conPerfil = { ...data, ajustes: { ...data.ajustes, miResponsableId: equipo[0].persona.id } };
  const orden = insumoDeReunion(conPerfil, { hoy: HOY }).equipo.map((p) => p.persona.id);
  assert.equal(orden.at(-1), equipo[0].persona.id);
  assert.ok(orden.includes(yo));
});

test('en texto se puede pegar en un correo o un chat', () => {
  const texto = insumoEnTexto(insumoDeReunion(data, { hoy: HOY }), { persona: (p) => data.responsables.find((r) => r.id === p) });
  assert.match(texto, /^Reunión del /);
  assert.match(texto, /Trabajo de campo: del vie 15 ene al mié 20 ene\. El campo se atrasa/);
  assert.match(texto, /Trabajo de campo \(Sigue hasta completar las cuotas de Lima Sur, previsto para el mié 20 ene\)/);
  assert.doesNotMatch(texto, /[«»·]|undefined|null/);
});

test('un punto se agrega y se quita sin llenar la bitácora de notas de una línea', () => {
  const pid = id('CLI-2026');
  const uno = agregarPunto({ proyectoId: pid, texto: '  Quién   valida el plan ', fecha: HOY })(data);
  const dos = agregarPunto({ proyectoId: pid, texto: 'Fecha del taller', fecha: HOY })(uno);
  assert.equal(dos.bitacora.length, data.bitacora.length + 1);
  const temas = (d) => insumoDeReunion(d, { hoy: HOY }).proyectos.find((p) => p.id === pid)?.puntos.filter((p) => p.que === 'tema') ?? [];
  const enMarcha = updMacro(data.macros.find((m) => m.proyectoId === pid).id, { inicio: '2026-12-21' })(dos);
  assert.deepEqual(temas(enMarcha).map((p) => p.texto), ['Quién valida el plan', 'Fecha del taller']);
  const [primero] = temas(enMarcha);
  const menos = quitarPunto(primero)(enMarcha);
  assert.deepEqual(temas(menos).map((p) => p.texto), ['Fecha del taller']);
  assert.equal(quitarPunto(temas(menos)[0])(menos).bitacora.length, data.bitacora.length);
  assert.equal(agregarPunto({ proyectoId: pid, texto: '  ' })(data), data);
  assert.equal(quitarPunto({ entradaId: data.bitacora[0].id, linea: 0 })(data), data);
});
