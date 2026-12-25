import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { addDays } from './domain.js';
import { acuerdosDeSesion, cifrasDeSesion, insumoDeReunion, insumoEnTexto, juntarRepetidos, sinPendientes, tituloDePaso, vieneHasta } from './insumo-reunion.js';
import { pasarEntregableA, updMacro } from './mutators.js';
import { agregarPunto, quitarPunto } from './puntos-de-reunion.js';

const HOY = '2026-12-22';
const data = demoDataset({ hoy: HOY, conReunion: true });
const id = (codigo) => data.proyectos.find((p) => p.codigo === codigo).id;
const de = (insumo, codigo) => insumo.proyectos.find((p) => p.id === id(codigo));

test('de cada proyecto: qué pasó con su porqué, qué viene y qué falta conversar', () => {
  const insumo = insumoDeReunion(data, { hoy: HOY });
  assert.equal(insumo.desde, '2026-12-17');
  const sat = de(insumo, 'SAT-2026');
  const fechas = sat.viene.map((e) => e.fecha);
  assert.ok(fechas.length > 1);
  assert.deepEqual(fechas, [...fechas].sort());
  const campo = sat.paso.find((c) => c.nombre === 'Trabajo de campo');
  assert.deepEqual([campo.de, campo.a, campo.motivo], ['2027-01-15', '2027-01-20', 'El campo se atrasa porque faltan encuestadores en Lima Sur']);
  assert.deepEqual(sat.puntos.map((p) => p.que), ['tema', 'acuerdo', 'acuerdo', 'abierta', 'espera', 'espera']);
  assert.equal(sat.puntos[3].detalle, 'Sigue hasta completar las cuotas de Lima Sur');
  assert.ok(!sat.paso.some((c) => c.que === 'abierta'), 'lo que falta conversar no se repite como cambio');
});

test('lo que viene después de una actividad sin fecha de cierre dice de qué depende', () => {
  const sat = de(insumoDeReunion(data, { hoy: HOY }), 'SAT-2026');
  const dependen = sat.viene.filter((e) => e.dependeDe);
  assert.ok(dependen.length);
  for (const e of dependen) assert.ok(e.dependeDe === 'Trabajo de campo' && e.fecha > '2027-01-20', e.nombre);
});

test('un entregable cerrado desde la última reunión se cuenta, y ya no como pendiente', () => {
  const sat = data.proyectos.find((p) => p.id === id('SAT-2026'));
  const suyo = sat.entregables.find((e) => e.fecha >= HOY && e.estado === 'pendiente');
  const con = pasarEntregableA({ proyectoId: sat.id, entregableId: suyo.id, estado: 'entregado', fecha: '2026-12-21T15:00:00.000Z' })(data);
  const antes = de(insumoDeReunion(data, { hoy: HOY }), 'SAT-2026').viene.some((e) => e.id === suyo.id);
  const fila = de(insumoDeReunion(con, { hoy: HOY }), 'SAT-2026');
  assert.ok(antes);
  assert.ok(!fila.viene.some((e) => e.id === suyo.id));
  assert.ok(fila.paso.some((c) => c.que === 'entregado' && c.nombre === suyo.nombre));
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

test('lo que no salió en su día es de la semana que pasó, no de lo que viene', () => {
  const pid = id('DIG-2026');
  const [macro] = data.macros.filter((m) => m.proyectoId === pid);
  const con = {
    ...data,
    proyectos: data.proyectos.map((p) => (p.id === pid ? { ...p, entregables: [] } : p)),
    macros: data.macros.map((m) => (m.id === macro.id ? { ...m, inicio: '2026-12-14', fin: '2026-12-21' } : m)),
  };
  const fila = de(insumoDeReunion(con, { hoy: HOY }), 'DIG-2026');
  const vencidas = fila.paso.filter((c) => c.que === 'vencida');
  assert.deepEqual(vencidas.filter((v) => v.nombre === macro.nombre).map((v) => v.fecha), ['2026-12-21']);
  assert.ok(fila.viene.every((e) => e.fecha >= HOY));
});

test('los acuerdos de la reunión anterior son parte de lo que pasó, con lo que ya se hizo', () => {
  const { paso, puntos } = de(insumoDeReunion(data, { hoy: HOY }), 'SAT-2026');
  assert.ok(paso.some((c) => c.que === 'decision' && c.texto === 'Lima Sur se refuerza con dos encuestadores'));
  const encargos = paso.filter((c) => c.que === 'encargo');
  assert.deepEqual(encargos.map((c) => [c.texto, c.hecho]), [['Pedir los reemplazos a la empresa de campo', true]]);
  assert.deepEqual(puntos.filter((p) => p.que === 'acuerdo').map((p) => p.texto), ['Escribir al municipio por los permisos', 'Revisar las encuestas rechazadas'], 'lo que sigue abierto se responde en Por conversar');
  assert.ok(encargos.every((c) => c.quienes.length === 1));
});

test('lo que se anota en la reunión de hoy va en los acuerdos y no en lo que pasó', () => {
  const pid = id('SAT-2026');
  const campo = data.macros.find((m) => m.proyectoId === pid && m.nombre === 'Trabajo de campo');
  const nota = {
    id: 'n-hoy', tipo: 'reunion', reunionId: 'reunion-hoy', proyectoId: pid, fecha: HOY, autorId: null, texto: 'El campo se atrasa una semana. Se decide avisar al cliente.',
    plan: [{ que: 'fecha', kind: 'macro', id: campo.id, nombre: campo.nombre, de: '2027-01-20', a: '2027-01-27' }, { que: 'decision', nombre: 'Se decide avisar al cliente.' }],
  };
  const movido = {
    ...campo, fin: '2027-01-27',
    historial: [...campo.historial, { id: 'h-hoy', cuando: `${HOY}T15:00:00.000Z`, cambios: [{ campo: 'fin', de: '2027-01-20', a: '2027-01-27' }], motivo: 'El campo se atrasa una semana', origen: { entradaId: nota.id, reunionId: 'reunion-hoy' } }],
  };
  const con = { ...data, macros: data.macros.map((m) => (m.id === campo.id ? movido : m)), bitacora: [...data.bitacora, nota] };
  const insumo = insumoDeReunion(con, { hoy: HOY, fecha: HOY });
  const fila = de(insumo, 'SAT-2026');
  assert.equal(insumo.deHoy.id, 'reunion-hoy');
  assert.deepEqual(fila.acuerdos.map((c) => c.que), ['decision', 'fecha']);
  assert.deepEqual(fila.paso.filter((c) => c.nombre === campo.nombre).map((c) => [c.de, c.a]), [['2027-01-15', '2027-01-20']]);
  assert.ok(!fila.paso.some((c) => c.texto === 'Se decide avisar al cliente.'));
  const suelta = de(insumoDeReunion({ ...data, bitacora: [...data.bitacora, { ...nota, texto: 'Todo sigue igual', plan: undefined }] }, { hoy: HOY, fecha: HOY }), 'SAT-2026');
  assert.deepEqual(suelta.acuerdos, [{ que: 'nota', texto: 'Todo sigue igual' }]);
});

test('lo que viene hasta la siguiente reunión junta entregas y actividades por fecha', () => {
  const insumo = insumoDeReunion(data, { hoy: HOY, fecha: HOY });
  for (const fila of insumo.proyectos) {
    const viene = vieneHasta(fila, insumo.hasta);
    const fechas = viene.map((x) => x.fecha);
    assert.deepEqual(fechas, [...fechas].sort());
    assert.equal(new Set(viene.map((x) => x.nombre)).size, viene.length, 'nada dos veces');
    if (fila.viene.length) assert.ok(viene.some((x) => fila.viene.includes(x)), 'la próxima entrega siempre se ve');
  }
});

test('se llama "Semana pasada" cuando la anterior fue hace una semana', () => {
  assert.equal(tituloDePaso({ fecha: '2026-12-28', desde: '2026-12-21' }), 'Semana pasada');
  assert.equal(tituloDePaso({ fecha: '2026-12-28', desde: '2026-12-07' }), 'Desde el lun 7 dic');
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

test('lo que se repite con otro número y los mismos días se dice una vez', () => {
  const fecha = (nombre, corrida = -1, mas = {}) => ({ que: 'fecha', nombre, corrida, de: '2027-01-08', a: '2027-01-07', ...mas });
  const semanas = [1, 2, 3, 4].map((n) => fecha(`Reporte de avance del campo, semana ${n}`));
  const [junta, otra] = juntarRepetidos([...semanas, fecha('Informe final')]);
  assert.deepEqual([junta.que, junta.nombre, junta.corrida, junta.items.length, otra.nombre], ['juntas', 'Reporte de avance del campo, semanas 1 a 4', -1, 4, 'Informe final']);
  assert.equal(juntarRepetidos([fecha('Entrega 1'), fecha('Entrega 3')])[0].nombre, 'Entregas 1 y 3');
  assert.equal(juntarRepetidos([fecha('Reporte de campo 1'), fecha('Reporte de campo 2')])[0].nombre, 'Reportes de campo 1 y 2');
  assert.equal(juntarRepetidos([fecha('Reunión 1'), fecha('Reunión 2')])[0].nombre, 'Reuniones 1 y 2');
  assert.equal(juntarRepetidos([fecha('Entrega 1'), fecha('Entrega 2', 2)]).length, 2, 'con otros días no se junta');
  assert.equal(juntarRepetidos([fecha('Entrega 1'), fecha('Entrega 2', -1, { motivo: 'Lo pidió el cliente' })]).length, 2, 'un motivo no se esconde');
});

test('un acuerdo corregido en la misma reunión se dice una vez, con el último dato', () => {
  const plan = (que, de, a) => ({ que, kind: 'micro', id: 'm1', nombre: 'Avance del informe', ...(de ? { de } : {}), a });
  const nota = (...cambios) => ({ id: `n${Math.random()}`, proyectoId: 'p', texto: 'x', plan: cambios });
  const de = (...notas) => acuerdosDeSesion({ micros: [] }, { notas }, 'p');
  assert.deepEqual(de(nota(plan('pendiente', '', '2027-01-04')), nota(plan('fecha', '2027-01-04', '2027-01-06'))).map((c) => [c.que, c.a]), [['pendiente', '2027-01-06']]);
  assert.deepEqual(de(nota(plan('fecha', '2027-01-04', '2027-01-06')), nota(plan('fecha', '2027-01-06', '2027-01-08'))).map((c) => [c.de, c.a]), [['2027-01-04', '2027-01-08']]);
  assert.equal(de(nota(plan('fecha', '2027-01-04', '2027-01-06')), nota(plan('fecha', '2027-01-06', '2027-01-04'))).length, 0, 'volver a la fecha de antes no es un cambio');
});

test('primero lo atrasado o por conversar, después lo que se entrega y al final lo demás', () => {
  const { proyectos } = insumoDeReunion(data, { hoy: HOY });
  const lugares = proyectos.map((p) => p.lugar);
  assert.deepEqual(lugares, [...lugares].sort());
  for (const p of proyectos.filter((x) => x.puntos.length)) assert.equal(p.lugar, 0);
  for (const p of proyectos.filter(sinPendientes)) assert.ok(!p.puntos.length && !p.paso.length);
});

test('las cifras de una reunión: sus acuerdos y los encargos que siguen abiertos', () => {
  const nota = data.bitacora.find((n) => n.reunionId === 'reunion-demo' && n.proyectoId === id('SAT-2026'));
  assert.deepEqual(cifrasDeSesion(data, { notas: [nota], proyectoIds: [nota.proyectoId] }), { acuerdos: 3, abiertos: 1 });
});

test('cada proyecto dice cómo va, quién respondió y quién falta', () => {
  const insumo = insumoDeReunion(data, { hoy: '2026-12-27', fecha: '2026-12-28' });
  const filas = insumo.proyectos.filter((p) => p.equipo?.respuestas.length);
  assert.ok(filas.length >= 2);
  for (const p of filas) assert.ok(p.salud.texto && p.equipo.faltan.every((x) => !p.equipo.respuestas.some((r) => r.personaId === x)));
  assert.ok(insumo.sinResponder > 0);
  const sinNadie = insumoDeReunion({ ...data, respuestasSemana: [] }, { hoy: '2026-12-27', fecha: '2026-12-28' });
  assert.ok(sinNadie.proyectos.every((p) => p.equipo === null) && sinNadie.sinResponder > 0, 'si nadie respondió se dice una vez');
});

test('una respuesta con dudas que se repite dice cuántas semanas lleva', () => {
  const r = data.respuestasSemana.find((x) => x.estado === 'dudas');
  const antes = (n, estado = 'trabada') => ({ ...r, id: `r${n}`, semana: addDays(r.semana, -7 * n), estado });
  const detalle = (...mas) => insumoDeReunion({ ...data, respuestasSemana: [...data.respuestasSemana, ...mas] }, { hoy: '2026-12-27', fecha: '2026-12-28' })
    .proyectos.flatMap((p) => p.puntos).find((p) => p.id === `respuesta:${r.id}`).detalle;
  assert.equal(detalle(), null);
  assert.equal(detalle(antes(1), antes(2)), 'Tercera semana');
  assert.equal(detalle(antes(1, 'bien'), antes(2)), null);
  assert.equal(detalle(antes(2)), null, 'una semana sin respuesta corta la cuenta');
});

test('lo que se movió junto va en una línea y las entregas primero', () => {
  const cambio = (nombre, mas = {}) => ({ que: 'fecha', nombre, corrida: 2, guardado: '2026-12-21T15:00:00.000Z', ...mas });
  const juntas = juntarRepetidos([cambio('Informe', { deEntrega: true }), cambio('Revisión'), cambio('Limpieza'), cambio('Análisis'), cambio('Otra', { guardado: '2026-12-22T15:00:00.000Z' })]);
  assert.deepEqual(juntas.map((c) => c.nombre), ['Informe', '3 actividades', 'Otra']);
  assert.equal(juntarRepetidos([cambio('Revisión'), cambio('Limpieza')]).length, 2);
  const sat = data.proyectos.find((p) => p.id === id('SAT-2026'));
  const suelta = { id: 'suelta', nombre: 'Nota de prensa', fecha: '2027-01-11', estado: 'pendiente', cambiosFecha: [{ fecha: '2026-12-21', de: '2027-01-08', a: '2027-01-11' }] };
  const con = { ...data, proyectos: data.proyectos.map((p) => (p === sat ? { ...p, etapaEstudio: 'campo', historialEtapasEstudio: [{ fecha: '2026-12-21', desde: 'inicio', hacia: 'campo' }], entregables: [...p.entregables, suelta] } : p)) };
  const { paso } = de(insumoDeReunion(con, { hoy: HOY }), 'SAT-2026');
  const lugar = (f) => paso.findIndex(f);
  assert.ok(lugar((c) => c.nombre === 'Nota de prensa') >= 0 && lugar((c) => c.nombre === 'Nota de prensa') < lugar((c) => c.que === 'etapa'));
});
