import test from 'node:test';
import assert from 'node:assert/strict';
import { correoDeRecordatorio, esRecordar, leerRecordatorio, listaDeNombres, novedadesDeRecordatorio, paraCuando, textoDelDia } from './chat-recordar.js';

const datos = {
  responsables: [{ id: 'u', nombre: 'Ulises Rodas' }, { id: 'g', nombre: 'Gabriel' }, { id: 'x', nombre: 'Ex', estado: 'retirado' }],
  proyectos: [{
    id: 'p1', nombre: 'Encuesta',
    entregables: [
      { id: 'e1', nombre: 'Forms', fecha: '2026-12-22', responsableIds: ['u'] },
      { id: 'e2', nombre: 'Base limpia', fecha: '2026-12-23', responsableId: 'g' },
    ],
  }],
};

test('lo que va después de cada persona es suyo; la fecha dicha manda', () => {
  const r = leerRecordatorio('/recordar Hola, para @[21 dic](fecha:2026-12-21): @[Ulises](persona:u) @[Forms](entregable:p1/e1) y @[Gabriel](persona:g) @[Base limpia](entregable:p1/e2)', { datos });
  assert.deepEqual(r.para, ['u', 'g']);
  assert.deepEqual(r.items, [
    { personaId: 'u', proyectoId: 'p1', entregableId: 'e1', nombre: 'Forms', fecha: '2026-12-21' },
    { personaId: 'g', proyectoId: 'p1', entregableId: 'e2', nombre: 'Base limpia', fecha: '2026-12-21' },
  ]);
});

test('sin fecha dicha, la de cada entregable; sin persona antes, sus responsables', () => {
  const r = leerRecordatorio('/recordar @[Forms](entregable:p1/e1) @[Base limpia](entregable:p1/e2)', { datos });
  assert.deepEqual(r.items.map((i) => [i.personaId, i.fecha]), [['u', '2026-12-22'], ['g', '2026-12-23']]);
});

test('una persona sola también vale; retiradas y desconocidos no', () => {
  const r = leerRecordatorio('/recordar @[Ex](persona:x) @[Gabriel](persona:g) la reunión', { datos });
  assert.deepEqual(r, { para: ['g'], items: [{ personaId: 'g' }] });
  assert.ok(leerRecordatorio('/recordar algo', { datos }).error);
  assert.ok(esRecordar('  /recordar x'));
  assert.ok(!esRecordar('/recordarte'));
});

test('frases: lista de nombres, para cuándo, novedad y aviso del día', () => {
  assert.equal(listaDeNombres(['A', 'B', 'C', 'D']), 'A, B y 2 más');
  assert.equal(paraCuando('2026-12-21', '2026-12-21'), 'para hoy');
  assert.equal(paraCuando('2026-12-22', '2026-12-21'), 'para mañana');
  const r = leerRecordatorio('/recordar @[Ulises](persona:u) @[Forms](entregable:p1/e1)', { datos });
  const [n] = novedadesDeRecordatorio({ recordatorio: r, mensaje: { id: 'm1' }, autor: 'Gonzalo', datos, canalRuta: '/equipo/chat', en: '2026-12-21T10:00:00Z' });
  assert.equal(n.texto, 'Gonzalo te recuerda');
  assert.equal(n.detalle, 'Forms, para el 22 de diciembre');
  assert.equal(n.proyecto, 'Encuesta');
  assert.equal(textoDelDia(r, '2026-12-22', new Map([['u', 'Ulises Rodas']])), 'Vence hoy: @[Ulises Rodas](persona:u) @[Forms](entregable:p1/e1)');
  assert.equal(textoDelDia(r, '2026-12-23'), null);
});

import { lineaDeRecordatorio, opcionesParaPersona, sumarCosa, textoDelEditor, vencenEse } from './chat-recordar.js';

test('editor: la línea que arma se lee igual que lo escrito a mano', () => {
  let filas = sumarCosa([], { personaId: 'u', persona: 'Ulises', proyectoId: 'p1', entregableId: 'e1', nombre: 'Forms' });
  filas = sumarCosa(filas, { personaId: 'g', persona: 'Gabriel', proyectoId: 'p1', entregableId: 'e2', nombre: 'Base limpia' });
  filas = sumarCosa(filas, { personaId: 'g', persona: 'Gabriel', proyectoId: 'p1', entregableId: 'e2', nombre: 'Base limpia' });
  assert.equal(filas[1].cosas.length, 1, 'sin repetir');
  const texto = textoDelEditor({ saludo: 'Hola chicos', fecha: '2026-12-21', fechaEtiqueta: '21 dic', filas });
  assert.equal(texto, '/recordar Hola chicos\nPara @[21 dic](fecha:2026-12-21): @[Ulises](persona:u) @[Forms](entregable:p1/e1) y @[Gabriel](persona:g) @[Base limpia](entregable:p1/e2)');
  const r = leerRecordatorio(texto, { datos });
  assert.deepEqual(r.items.map((i) => [i.personaId, i.entregableId, i.fecha]), [['u', 'e1', '2026-12-21'], ['g', 'e2', '2026-12-21']]);
  assert.equal(lineaDeRecordatorio({ filas: [] }), '');
});

test('editor: sugiere lo suyo primero y lo que vence en la fecha elegida', () => {
  const ops = opcionesParaPersona({ proyectos: datos.proyectos, personaId: 'g', fecha: '2026-12-23' });
  assert.deepEqual(ops.map((o) => o.entregableId), ['e2']);
  const buscando = opcionesParaPersona({ proyectos: datos.proyectos, personaId: 'g', consulta: 'forms' });
  assert.deepEqual(buscando.map((o) => o.entregableId), ['e1']);
  assert.deepEqual(vencenEse({ proyectos: datos.proyectos, fecha: '2026-12-22', personas: datos.responsables }).map((v) => [v.personaId, v.entregableId]), [['u', 'e1']]);
});

import { itemsDelEditor, MAX_ITEMS_RECORDATORIO } from './chat-recordar.js';

test('editor: el saludo no cambia a quién ni para cuándo; aprobado sigue abierto; tope de 20', () => {
  const filas = sumarCosa([], { personaId: 'u', persona: 'Ulises', proyectoId: 'p1', entregableId: 'e1', nombre: 'Forms' });
  const texto = textoDelEditor({ saludo: 'Hola @[Gabriel](persona:g), ojo con @[22 dic](fecha:2026-12-22)', fecha: '2026-12-23', fechaEtiqueta: '23 dic', filas });
  assert.match(texto, /^\/recordar Hola Gabriel, ojo con 22 dic\n/);
  const r = leerRecordatorio(texto, { datos });
  assert.deepEqual(r.para, ['u']);
  assert.equal(r.items[0].fecha, '2026-12-23');
  const aprobado = { proyectos: [{ id: 'p', nombre: 'P', entregables: [{ id: 'a', nombre: 'A', estado: 'aprobado', responsableId: 'u' }] }] };
  assert.equal(opcionesParaPersona({ proyectos: aprobado.proyectos, personaId: 'u' }).length, 1);
  let muchas = [];
  for (let i = 0; i < 30; i += 1) muchas = sumarCosa(muchas, { personaId: `x${i}`, persona: 'X', proyectoId: 'p', entregableId: `e${i}`, nombre: 'E' });
  assert.equal(itemsDelEditor(muchas), MAX_ITEMS_RECORDATORIO);
});

test('el correo lleva lo de esa persona, para cuándo, lo escrito y el enlace', () => {
  const texto = '/recordar Se debe tener la base limpia para poder revisarla.\nPara @[23 dic](fecha:2026-12-23): @[Ulises](persona:u) @[Forms](entregable:p1/e1) y @[Gabriel](persona:g) @[Base limpia](entregable:p1/e2)';
  const recordatorio = leerRecordatorio(texto, { datos });
  const c = correoDeRecordatorio({ recordatorio, personaId: 'g', texto, datos, enlace: 'https://a.b/#/equipo/chat?canal=general' });
  assert.equal(c.asunto, 'Recordatorio: Base limpia, para el 23 de diciembre');
  assert.equal(c.texto, 'Está pendiente para el 23 de diciembre:\n- Base limpia (Encuesta)\n\nSe debe tener la base limpia para poder revisarla.\n\nConfirmar en ArtTracker: https://a.b/#/equipo/chat?canal=general\n');
  assert.ok(!c.html.includes('Forms'), 'lo de otra persona no va');
});

test('el correo con fechas distintas las dice una por una; sin nada suyo, lo escrito', () => {
  const varias = leerRecordatorio('/recordar @[Ulises](persona:u) @[Forms](entregable:p1/e1) @[Base limpia](entregable:p1/e2)', { datos });
  const c = correoDeRecordatorio({ recordatorio: varias, personaId: 'u', datos, enlace: 'x' });
  assert.equal(c.asunto, 'Recordatorio: Forms y Base limpia');
  assert.match(c.texto, /^Están pendientes:\n- Forms \(Encuesta, para el 22 de diciembre\)\n- Base limpia \(Encuesta, para el 23 de diciembre\)/);
  const texto = '/recordar @[Ulises](persona:u) mandar <b>las</b> horas';
  const s = correoDeRecordatorio({ recordatorio: leerRecordatorio(texto, { datos }), personaId: 'u', texto, datos, enlace: 'x' });
  assert.match(s.texto, /Ulises mandar <b>las<\/b> horas/);
  assert.ok(s.html.includes('&lt;b&gt;las'));
});

import { entregasDelPlan, recordatorioAlDia, recordatorioValido, todoEnviado } from './chat-recordar.js';
import { esperaConfirmacion } from './chat-para-mi.js';

const conPlan = (cambios) => entregasDelPlan({ proyectos: [{ id: 'p1', entregables: datos.proyectos[0].entregables.map((e) => ({ ...e, ...cambios[e.id] })) }] });

test('lo ya enviado no se recuerda ni pide confirmar', () => {
  const texto = '@[Ulises](persona:u) @[Forms](entregable:p1/e1) y @[Gabriel](persona:g) @[Base limpia](entregable:p1/e2)';
  const recordatorio = leerRecordatorio(`/recordar ${texto}`, { datos });
  const r = recordatorioAlDia({ recordatorio, texto }, conPlan({ e1: { estado: 'entregado' } }));
  assert.ok(todoEnviado(r, 'u'));
  assert.ok(!todoEnviado(r, 'g'));
  assert.equal(textoDelDia(r, '2026-12-22'), null);
  assert.equal(esperaConfirmacion(recordatorio, 'u', '2026-12-20'), true);
  assert.equal(esperaConfirmacion(r, 'u', '2026-12-20'), false);
  assert.equal(esperaConfirmacion(r, 'g', '2026-12-20'), true);
});

test('la fecha del plan se mueve con el plan; la escrita se respeta y se dicen las dos', () => {
  const plan = conPlan({ e1: { fecha: '2026-12-28' } });
  const pieza = '@[Ulises](persona:u) @[Forms](entregable:p1/e1)';
  const delPlan = { texto: pieza, recordatorio: leerRecordatorio(`/recordar ${pieza}`, { datos }) };
  assert.deepEqual(recordatorioAlDia(delPlan, plan).items.map((i) => [i.fecha, i.enPlan]), [['2026-12-28', undefined]]);
  const texto = `Para @[21 dic](fecha:2026-12-21): ${pieza}`;
  const escrita = { texto, recordatorio: leerRecordatorio(`/recordar ${texto}`, { datos }) };
  assert.deepEqual(recordatorioAlDia(escrita, plan).items.map((i) => [i.fecha, i.enPlan]), [['2026-12-21', '2026-12-28']]);
  assert.deepEqual(recordatorioAlDia(delPlan, {}).items, delPlan.recordatorio.items, 'si la entrega ya no está, queda como se envió');
});

// 24 dic, dueño: «yo quería hacer recordar cuándo tenían que tener listo su borrador y no me deja».
const conPasos = {
  ...datos,
  proyectos: [{ ...datos.proyectos[0], entregables: [{ id: 'e1', nombre: 'Matriz', fecha: '2026-12-30', responsableIds: ['u'], microId: 'envio' }] }],
  micros: [
    { id: 'borrador', proyectoId: 'p1', nombre: 'Borrador de la matriz', fecha: '2026-12-24', dias: 3, responsableIds: ['u'] },
    { id: 'envio', proyectoId: 'p1', nombre: 'Envío de la matriz', fecha: '2026-12-30', responsableIds: ['u'] },
    { id: 'hecho', proyectoId: 'p1', nombre: 'Avance', fecha: '2026-12-28', estado: 'hecha', responsableIds: ['u'] },
    { id: 'avisado', proyectoId: 'p1', nombre: 'Lectura', fecha: '2026-12-28', avisoListo: { por: 'u' }, responsableIds: ['u'] },
    { id: 'revision', proyectoId: 'p1', nombre: 'Revisión de la matriz', fecha: '2026-12-29', responsableIds: ['g'] },
  ],
};

test('editor: ofrece el borrador con su fecha, y el paso que es la entrega no se repite', () => {
  const { proyectos, micros, responsables } = conPasos;
  const ops = opcionesParaPersona({ proyectos, micros, personaId: 'u', fecha: '2026-12-28' });
  assert.deepEqual(ops.map((o) => [o.microId ?? o.entregableId, o.fecha]), [['borrador', '2026-12-28'], ['e1', '2026-12-30']]);
  assert.deepEqual(vencenEse({ proyectos, micros, fecha: '2026-12-28', personas: responsables }).map((v) => [v.personaId, v.microId]), [['u', 'borrador']]);
  assert.deepEqual(vencenEse({ proyectos, micros, fecha: '2026-12-30', personas: responsables }).map((v) => v.entregableId), ['e1']);
  assert.deepEqual(opcionesParaPersona({ proyectos, micros, personaId: 'u', consulta: 'revisión' }).map((o) => o.microId), ['revision']);
  const cerrado = [{ ...proyectos[0], estado: 'finalizado' }];
  assert.ok(!opcionesParaPersona({ proyectos: cerrado, micros, personaId: 'u' }).some((o) => o.microId));
});

test('el borrador se recuerda en su día, llega por correo y deja de pedirse al terminarlo', () => {
  let filas = sumarCosa([], { personaId: 'u', persona: 'Ulises', proyectoId: 'p1', microId: 'borrador', nombre: 'Borrador de la matriz' });
  filas = sumarCosa(filas, { personaId: 'u', persona: 'Ulises', proyectoId: 'p1', microId: 'borrador', nombre: 'Borrador de la matriz' });
  assert.equal(filas[0].cosas.length, 1, 'sin repetir');
  const texto = textoDelEditor({ filas });
  const recordatorio = recordatorioValido(leerRecordatorio(texto, { datos: conPasos }));
  assert.deepEqual(recordatorio.items, [{ personaId: 'u', proyectoId: 'p1', microId: 'borrador', nombre: 'Borrador de la matriz', fecha: '2026-12-28' }]);
  assert.equal(textoDelDia(recordatorio, '2026-12-28', new Map([['u', 'Ulises']])), 'Vence hoy: @[Ulises](persona:u) @[Borrador de la matriz](actividad:p1/borrador)');
  assert.match(correoDeRecordatorio({ recordatorio, personaId: 'u', texto, datos: conPasos, enlace: 'x' }).texto, /- Borrador de la matriz \(Encuesta\)/);
  const con = (cambio) => recordatorioAlDia({ recordatorio, texto }, entregasDelPlan({ ...conPasos, micros: [{ ...conPasos.micros[0], ...cambio }] }));
  assert.equal(con({ dias: 1, fecha: '2026-12-29' }).items[0].fecha, '2026-12-29', 'si el plan se mueve, la fecha también');
  assert.ok(todoEnviado(con({ estado: 'hecha' }), 'u'));
  assert.equal(con({ avisoListo: { por: 'u' } }).items[0].terminada, true);
  assert.ok(leerRecordatorio('/recordar @[X](actividad:p1/noexiste)', { datos: conPasos }).error);
});
