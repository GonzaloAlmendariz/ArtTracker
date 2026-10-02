import test from 'node:test';
import assert from 'node:assert/strict';
import { crearLoAcordado, pasarCompromisoAlPlan, propuestaParaCompromiso, propuestasDeLaReunion } from './acordado.js';
import { compromisosDeCartera } from './compromisos.js';

const base = () => ({
  proyectos: [{
    id: 'p-1', nombre: 'Uno', estado: 'activo', fechaAprobacion: '2026-06-01', riesgos: [], controles: [], controlHistorial: [],
    etapas: [
      { id: 'et-1', nombre: 'Diseño', inicio: '2026-09-01', fin: '2026-09-30' },
      { id: 'et-2', nombre: 'Campo', inicio: '2026-10-01', fin: '2026-10-31' },
    ],
  }],
  responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }],
  macros: [{ id: 'ma-1', proyectoId: 'p-1', etapaId: 'et-2', nombre: 'Encuestas', inicio: '2026-10-01', fin: '2026-10-20', estado: 'pendiente' }],
  micros: [], bitacora: [], eventos: [],
});

test('propuestasDeLaReunion: fase por la fecha y fechas propuestas si no se dijeron', () => {
  const notas = [{ proyectoId: 'p-1', texto: '@[Preparar](accion:preparar) guía @[Ana](persona:r-1) @[25 oct](fecha:2026-10-25)\n@[Enviar](accion:enviar) base' }];
  const [guia, base_] = propuestasDeLaReunion(base(), notas, '2026-09-25');
  assert.equal(guia.id, 'p-1:0');
  assert.equal(guia.etapaId, 'et-2');
  assert.equal(guia.sinFecha, false);
  assert.equal(base_.sinFecha, true);
  assert.equal(base_.inicio, '2026-09-25');
  assert.equal(base_.fin, '2026-10-01');
  assert.equal(base_.etapaId, 'et-2');
});

test('crearLoAcordado: crea la micro en su macro y la macro en su fase', () => {
  const data = base();
  const notas = [{ proyectoId: 'p-1', texto: '@[Revisar](accion:revisar) piloto @[Ana](persona:r-1) @[6 oct](fecha:2026-10-06) @[Encuestas](macro:ma-1)\n@[Preparar](accion:preparar) informe @[3 set](fecha:2026-09-03)' }];
  const propuestas = propuestasDeLaReunion(data, notas, '2026-09-25');
  const final = crearLoAcordado(propuestas).reduce((acc, crear) => crear(acc), data);
  assert.equal(final.micros.length, 1);
  assert.deepEqual(
    { macroId: final.micros[0].macroId, nombre: final.micros[0].nombre, fecha: final.micros[0].fecha, responsableId: final.micros[0].responsableId },
    { macroId: 'ma-1', nombre: 'Revisar piloto', fecha: '2026-10-06', responsableId: 'r-1' },
  );
  const nueva = final.macros.find((macro) => macro.nombre === 'Elaborar informe');
  assert.deepEqual([nueva.etapaId, nueva.inicio, nueva.fin], ['et-1', '2026-09-03', '2026-09-03']);
});

test('crearLoAcordado: el esfuerzo elegido va a quien la hará', () => {
  const data = base();
  const [propuesta] = propuestasDeLaReunion(data, [{ proyectoId: 'p-1', texto: '@[Preparar](accion:preparar) guía @[Ana](persona:r-1) @[25 oct](fecha:2026-10-25)' }], '2026-09-25');
  const final = crearLoAcordado([{ ...propuesta, esfuerzo: 7 }]).reduce((acc, crear) => crear(acc), data);
  const nueva = final.macros.find((m) => m.nombre === 'Elaborar guía');
  assert.deepEqual(nueva.esfuerzoPorResponsable, { 'r-1': 7 });
});

test('propuestasDeLaReunion: si una macro en curso cubre el día, va como micro dentro de ella', () => {
  const notas = [{ proyectoId: 'p-1', texto: '- [ ] @[Revisar](accion:revisar) avance @[Ana](persona:r-1) @[6 oct](fecha:2026-10-06)' }];
  const [propuesta] = propuestasDeLaReunion(base(), notas, '2026-09-25');
  assert.deepEqual(
    [propuesta.tipo, propuesta.macroId, propuesta.etapaId, propuesta.inicio, propuesta.fin, propuesta.faltan],
    ['micro', 'ma-1', 'et-2', '2026-10-06', '2026-10-06', []],
  );
  const hecha = { ...base(), macros: base().macros.map((macro) => ({ ...macro, estado: 'hecha' })) };
  assert.equal(propuestasDeLaReunion(hecha, notas, '2026-09-25')[0].tipo, 'macro');
});

test('propuestasDeLaReunion: no repite lo que ya está en el plan ni la misma línea dos veces', () => {
  const data = { ...base(), micros: [{ id: 'mi-1', proyectoId: 'p-1', macroId: 'ma-1', nombre: 'Revisar la base', fecha: '2026-10-02', dias: 1 }] };
  const notas = [{
    proyectoId: 'p-1',
    texto: [
      '- [ ] Revisar la  Base @[Ana](persona:r-1)',
      '- [ ] Preparar guía @[Ana](persona:r-1)',
      '- [ ] preparar guía @[Ana](persona:r-1) @[2 oct](fecha:2026-10-02)',
    ].join('\n'),
  }];
  assert.deepEqual(propuestasDeLaReunion(data, notas, '2026-09-25').map((propuesta) => propuesta.nombre), ['Preparar guía']);
});

test('registrarConLoAcordado: cada actividad guarda de qué reunión y línea salió', async () => {
  const mut = await import('./mutators.js');
  const { registrarConLoAcordado } = await import('./acordado.js');
  const data = base();
  const notas = [{ proyectoId: 'p-1', texto: '**Estado:** en diseño\n- [ ] @[Preparar](accion:preparar) guía @[Ana](persona:r-1) @[25 oct](fecha:2026-10-25)' }];
  const propuestas = propuestasDeLaReunion(data, notas, '2026-09-25');
  const final = registrarConLoAcordado(mut.addEntradasReunion({ fecha: '2026-09-25', autorId: 'r-1', notas }), propuestas)(data);
  const nota = final.bitacora.find((entrada) => entrada.tipo === 'reunion');
  const nueva = final.macros.find((macro) => macro.nombre === 'Elaborar guía');
  assert.deepEqual(nueva.origen, { reunionId: nota.reunionId, entradaId: nota.id, linea: 1 });
});

test('contextoDePropuesta: la micro vive en su macro (con su fase) y la macro nueva en su fase', async () => {
  const { contextoDePropuesta } = await import('./acordado.js');
  const data = { ...base(), micros: [{ id: 'mi-1', proyectoId: 'p-1', macroId: 'ma-1', nombre: 'Piloto', fecha: '2026-10-05', dias: 1 }] };
  data.proyectos[0].deadline = '2026-10-30';
  const notas = [{ proyectoId: 'p-1', texto: '- [ ] @[Revisar](accion:revisar) avance @[Ana](persona:r-1) @[6 oct](fecha:2026-10-06)\n- [ ] @[Preparar](accion:preparar) informe @[3 set](fecha:2026-09-03)' }];
  const propuestas = propuestasDeLaReunion(data, notas, '2026-09-25');
  const [micro, macro] = propuestas;
  assert.equal(micro.textoLinea, '- [ ] @[Revisar](accion:revisar) avance @[Ana](persona:r-1) @[6 oct](fecha:2026-10-06)');
  const ctxMicro = contextoDePropuesta(data, micro, propuestas);
  assert.equal(ctxMicro.fechaFinal, '2026-10-30');
  assert.deepEqual(
    [ctxMicro.contexto.tipo, ctxMicro.contexto.nombre, ctxMicro.contexto.inicio, ctxMicro.contexto.fin, ctxMicro.contexto.fase.nombre],
    ['macro', 'Encuestas', '2026-10-01', '2026-10-20', 'Campo'],
  );
  assert.deepEqual(ctxMicro.contexto.micros, [{ fecha: '2026-10-05', nombre: 'Piloto' }]);
  const ctxMacro = contextoDePropuesta(data, macro, propuestas);
  assert.deepEqual([ctxMacro.contexto.tipo, ctxMacro.contexto.nombre, ctxMacro.contexto.inicio], ['fase', 'Diseño', '2026-09-01']);
});

test('propuestasDeLaReunion: una micro sin fecha sobre una macro ya terminada va al próximo día hábil (D3)', () => {
  const data = base();
  data.macros.push({ id: 'ma-0', proyectoId: 'p-1', etapaId: 'et-1', nombre: 'Trabajo de campo', inicio: '2026-07-20', fin: '2026-08-05', estado: 'hecha' });
  const [propuesta] = propuestasDeLaReunion(data, [{ proyectoId: 'p-1', texto: '@[Revisar](accion:revisar) base final @[Trabajo de campo](macro:ma-0)' }], '2026-09-27');
  assert.equal(propuesta.tipo, 'micro');
  assert.equal(propuesta.macroId, 'ma-0');
  assert.equal(propuesta.fin, '2026-09-28');
});

test('un acuerdo abierto se pasa al plan y deja de contarse como abierto', async () => {
  const { demoDataset } = await import('./demo-dataset.js');
  const hoy = '2026-09-30';
  const d = demoDataset({ hoy, conReporte: true });
  const [abierto] = compromisosDeCartera(d, { soloAbiertos: true });
  assert.ok(abierto, 'la demo trae un acuerdo abierto');
  const propuesta = propuestaParaCompromiso(d, abierto, hoy);
  assert.equal(propuesta.linea, abierto.linea);
  assert.ok(['micro', 'macro'].includes(propuesta.tipo));
  const despues = pasarCompromisoAlPlan(d, abierto, propuesta)(d);
  const creada = [...despues.macros, ...despues.micros].find((a) => a.origen?.entradaId === abierto.entradaId && a.origen?.linea === abierto.linea);
  assert.ok(creada, 'la actividad guarda de qué línea salió');
  assert.equal(compromisosDeCartera(despues, { soloAbiertos: true }).some((c) => c.id === abierto.id), false);
  assert.equal(propuestaParaCompromiso(despues, compromisosDeCartera(despues).find((c) => c.id === abierto.id), hoy), null, 'ya en el plan no se propone de nuevo');
});

test('lo acordado nace con su entregable interno, colgado de la macro nueva o de la micro (dueño, 1 oct)', () => {
  const data = base();
  const entradas = new Map([['p-1', { id: 'b-1', proyectoId: 'p-1', reunionId: null }]]);
  const macro = { proyectoId: 'p-1', linea: 0, tipo: 'macro', nombre: 'Estructura del informe', etapaId: 'et-1', inicio: '2026-09-28', fin: '2026-09-30', responsableId: 'r-1' };
  const micro = { proyectoId: 'p-1', linea: 1, tipo: 'micro', nombre: 'Avance de la base', macroId: 'ma-1', fin: '2026-10-05', responsableId: 'r-1' };
  const conTodo = crearLoAcordado([macro, micro], entradas).reduce((acc, crear) => crear(acc), data);
  const nuevaMacro = conTodo.macros.find((m) => m.nombre === 'Estructura del informe');
  const nuevaMicro = conTodo.micros.find((m) => m.nombre === 'Avance de la base');
  const entregables = conTodo.proyectos[0].entregables ?? [];
  const deMacro = entregables.find((e) => e.macroId === nuevaMacro.id);
  const deMicro = entregables.find((e) => e.microId === nuevaMicro.id);
  assert.equal(deMacro.nombre, 'Estructura del informe');
  assert.equal(deMacro.fecha, '2026-09-30');
  assert.deepEqual(deMacro.responsableIds, ['r-1']);
  assert.equal(deMicro.nombre, 'Avance de la base');
  assert.equal(deMicro.fecha, '2026-10-05');
  // Ambas actividades guardan de qué línea salieron.
  assert.deepEqual([nuevaMacro.origen.linea, nuevaMicro.origen.linea], [0, 1]);
  // Con el interruptor apagado, solo la actividad.
  const sinEntregable = crearLoAcordado([{ ...macro, conEntregable: false }], entradas)[0](data);
  assert.equal(sinEntregable.macros.length, data.macros.length + 1);
  assert.equal((sinEntregable.proyectos[0].entregables ?? []).length, 0);
});

// Loop de ingreso, U6: lo pegado de un reporte llega al plan sin perder la
// hora límite ni la espera, y con un nombre sin relleno.
test('crearLoAcordado: la hora límite y la espera de la línea llegan a la micro, con nombre limpio', () => {
  const data = base();
  const notas = [{ proyectoId: 'p-1', texto: [
    '- [ ] @[Ana](persona:r-1) tiene hasta @[6 oct](fecha:2026-10-06) al mediodía para volver a revisar el script de limpieza que realizó con los ajustes solicitados y la segunda pasada',
    '- [ ] Se envía el instrumento en su versión final para su aprobación por parte del equipo investigador hasta el @[6 oct](fecha:2026-10-06) @[Ana](persona:r-1) @[esperando](estado:esperando@2026-10-02)',
  ].join('\n') }];
  const [script, aprobacion] = propuestasDeLaReunion(data, notas, '2026-10-02');
  assert.equal(script.nombre, 'Volver a revisar el script de limpieza');
  assert.equal(script.momento, 'mediodia');
  assert.equal(aprobacion.nombre, 'Se envía el instrumento en su versión final');
  assert.deepEqual(aprobacion.espera, { de: 'Equipo investigador', que: 'Se envía el instrumento en su versión final' });
  const final = crearLoAcordado([script, aprobacion]).reduce((acc, crear) => crear(acc), data);
  const [microScript, microAprobacion] = final.micros;
  assert.equal(microScript.momento, 'mediodia');
  assert.equal(microAprobacion.espera.de, 'Equipo investigador');
});

// Loop de ingreso, U7: «…para su aprobación hasta el lunes de tal forma que el
// martes se envíe el material» deja dos actividades, la segunda tras la primera.
test('lo que sigue a otra línea se crea con esa como predecesora', async () => {
  const { lineasCandidatas } = await import('./transcripcion.js');
  const data = base();
  const [primera, segunda] = lineasCandidatas(
    'Hoy se envía el instrumento a Ana para su aprobación hasta el lunes de tal forma que el martes 6 de octubre se envíe el material a campo.',
    data, { proyectoIds: ['p-1'], fechaReunion: '2026-10-02' },
  );
  assert.equal(segunda.dependeDe, primera.id);
  const notas = [{ proyectoId: 'p-1', texto: `${primera.linea}\n${segunda.linea}` }];
  const propuestas = propuestasDeLaReunion(data, notas, '2026-10-02');
  assert.equal(propuestas.length, 2);
  assert.equal(propuestas[1].despuesDeLinea, propuestas[0].linea);
  const final = crearLoAcordado(propuestas).reduce((acc, crear) => crear(acc), data);
  const creadas = [...final.macros, ...final.micros].filter((a) => a.id !== 'ma-1');
  const despues = creadas.find((a) => a.predecesoraClave);
  const antes = creadas.find((a) => !a.predecesoraClave);
  assert.ok(despues && antes);
  assert.equal(despues.predecesoraClave.split(':')[1], antes.id);
  // Si la primera no va al plan, la segunda se crea sin cadena.
  const sola = crearLoAcordado([propuestas[1]]).reduce((acc, crear) => crear(acc), data);
  assert.ok([...sola.macros, ...sola.micros].every((a) => !a.predecesoraClave));
});

// Loop de ingreso, U9b: «ya se terminó X» propone marcar X hecha; «X se
// posterga al viernes 23» propone moverla.
test('lo que la nota da por terminado se marca hecho; lo que se posterga se mueve', async () => {
  const { lineasCandidatas } = await import('./transcripcion.js');
  const data = { ...base(), ajustes: { miResponsableId: 'r-1' } };
  const lineas = lineasCandidatas('Ya se terminó la etapa de encuestas. Las encuestas se postergan al viernes 23 de octubre.', data, { proyectoIds: ['p-1'], fechaReunion: '2026-10-02' });
  const texto = lineas.map((l) => l.linea).join('\n');
  const propuestas = propuestasDeLaReunion(data, [{ proyectoId: 'p-1', texto }], '2026-10-02');
  assert.deepEqual(propuestas.map((p) => [p.tipo, p.actividadId]), [['hecha', 'ma-1'], ['mover', 'ma-1']]);
  const hecha = crearLoAcordado([propuestas[0]]).reduce((acc, crear) => crear(acc), data);
  assert.equal(hecha.macros[0].estado, 'hecha');
  assert.deepEqual(hecha.macros[0].realizacion.responsableIds, ['r-1']);
});

// Loop de ingreso, U15: una actividad citada que la frase completa es parte
// del nombre; citada como lugar, no.
test('el nombre conserva la actividad citada cuando la frase la completa', async () => {
  const { propuestasDeAcuerdos } = await import('./reuniones.js');
  const data = { ...base(), macros: [...base().macros, { id: 'ma-2', proyectoId: 'p-1', etapaId: 'et-2', nombre: 'Terminar la codificación', inicio: '2026-10-01', fin: '2026-10-09', estado: 'en_curso' }] };
  const nombre = (linea) => propuestasDeAcuerdos(linea, data, '2026-10-02')[0]?.nombre;
  assert.equal(nombre('- [ ] @[Terminar la codificación](macro:ma-2) de la base, @[Ana](persona:r-1) @[2 oct 2026](fecha:2026-10-02)'), 'Terminar la codificación de la base');
  assert.equal(nombre('- [ ] Revisar el avance de @[Encuestas](macro:ma-1) @[Ana](persona:r-1) @[6 oct 2026](fecha:2026-10-06)'), 'Revisar el avance');
});
