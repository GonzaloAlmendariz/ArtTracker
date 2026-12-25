import test from 'node:test';
import assert from 'node:assert/strict';
import {
  consultaEnCurso, contextoDeDrive, enlaceDeDrive, opcionesDePieza, partesDeMensaje, personasNombradas,
  borrarPiezaEntera, contextoDePiezas, ponerPieza, rangosDePiezas, textoConPiezas, textoLegible,
} from './chat-piezas.js';

const personas = [{ id: 'p1', nombre: 'Diana Rivas' }, { id: 'p2', nombre: 'Bruno' }, { id: 'p3', nombre: 'Andrés Díaz' }];
const proyectos = [
  { id: 'x1', nombre: 'Encuesta ciudadana', driveUrl: 'https://drive.google.com/drive/folders/CARPETA_RAIZ_123', entregables: [
    { id: 'e1', nombre: 'Informe final', rondas: [{ archivo: { id: 'ARCHIVO_V1_456', nombre: 'informe v1.docx' } }] },
  ] },
  { id: 'x2', nombre: 'Clima laboral', entregables: [{ id: 'e2', nombre: 'Informe de clima' }] },
  { id: 'x3', nombre: 'Viejo', archivado: true },
];

test('consulta en curso tras @, # y $', () => {
  assert.deepEqual(consultaEnCurso('hola @di', 8), { disparador: '@', consulta: 'di', desde: 5, hasta: 8 });
  assert.equal(consultaEnCurso('correo@dominio', 14), null);
  assert.equal(consultaEnCurso('hola', 4), null);
  assert.equal(consultaEnCurso('ver #informe fin', 16).consulta, 'informe fin');
  assert.equal(consultaEnCurso('$', 1).disparador, '$');
});

test('opciones de personas, proyectos con entregables y fechas', () => {
  assert.deepEqual(opcionesDePieza('@', 'dia', { personas }).map((o) => o.valor), ['p1', 'p3']);
  const almohadilla = opcionesDePieza('#', 'informe', { proyectos, proyectoId: 'x2' });
  assert.deepEqual(almohadilla.map((o) => o.valor), ['x2/e2', 'x1/e1']);
  assert.ok(opcionesDePieza('#', '', { proyectos }).every((o) => o.valor !== 'x3'));
  const fechas = opcionesDePieza('$', 'mañana', { hoy: '2026-12-15' });
  assert.equal(fechas[0].valor, '2026-12-16');
  assert.ok(opcionesDePieza('$', '', { hoy: '2026-12-15' }).length >= 3);
});

test('poner la pieza y enviarla enlazada', () => {
  const enCurso = consultaEnCurso('hola @di', 8);
  const [diana] = opcionesDePieza('@', 'di', { personas });
  const r = ponerPieza('hola @di', enCurso, diana);
  assert.equal(r.texto, 'hola Diana Rivas ');
  assert.equal(r.cursor, 17);
  const enviado = textoConPiezas(`${r.texto}revisa esto`, [r.pieza]);
  assert.equal(enviado, 'hola @[Diana Rivas](persona:p1) revisa esto');
  assert.equal(textoConPiezas('ya no está', [r.pieza]), 'ya no está');
  assert.deepEqual(personasNombradas(enviado), ['p1']);
});

test('partes de un mensaje: piezas, Drive y enlaces', () => {
  const texto = 'Para @[Bruno](persona:p2) el $[x] #ok https://docs.google.com/document/d/ARCHIVO_V1_456/edit y https://ejemplo.org/a.';
  const partes = partesDeMensaje(texto);
  assert.deepEqual(partes.map((p) => p.tipo), ['texto', 'pieza', 'texto', 'drive', 'texto', 'enlace', 'texto']);
  assert.equal(partes[3].tipo, 'drive');
  assert.equal(partes[3].id, 'ARCHIVO_V1_456');
  assert.equal(partes.find((p) => p.tipo === 'drive').tipo, 'drive');
  assert.equal(partes[5].url, 'https://ejemplo.org/a');
  assert.equal(textoLegible('@[Bruno](persona:p2) y @[Informe](entregable:x/e) el @[16 dic](fecha:2026-12-16)'), 'Bruno y Informe el 16 dic');
});

test('enlaces de Drive y su contexto', () => {
  assert.equal(enlaceDeDrive('https://drive.google.com/drive/folders/CARPETA_RAIZ_123').clase, 'Carpeta');
  assert.equal(enlaceDeDrive('https://docs.google.com/spreadsheets/d/ABCDEFGHIJK/edit#gid=0').clase, 'Hoja de cálculo');
  assert.equal(enlaceDeDrive('https://ejemplo.org/d/ABCDEFGHIJK'), null);
  assert.deepEqual(contextoDeDrive('CARPETA_RAIZ_123', proyectos), { proyecto: 'Encuesta ciudadana', proyectoId: 'x1' });
  assert.equal(contextoDeDrive('ARCHIVO_V1_456', proyectos).entregable, 'Informe final');
  assert.equal(contextoDeDrive('OTRO_ARCHIVO_00', proyectos), null);
});

test('con dos piezas del mismo nombre vale la última elegida', () => {
  const a = { visible: '#Informe', token: '@[Informe](entregable:a/e1)' };
  const b = { visible: '#Informe', token: '@[Informe](entregable:b/e2)' };
  assert.equal(textoConPiezas('ver #Informe ya', [a, b]), 'ver @[Informe](entregable:b/e2) ya');
});

test('la vista previa de un /tarea dice «Pendiente:» sin la pieza de enlace', () => {
  assert.equal(textoLegible('/tarea Revisar @[Ana](persona:r1)\n@[Pendiente](tarea:b1)'), 'Pendiente: Revisar Ana');
});

test('rangos de piezas: dónde se dibuja cada cápsula y el nombre más largo primero', () => {
  const ana = { visible: '@Ana', clase: 'persona', token: '@[Ana](persona:a)' };
  const anaMaria = { visible: '@Ana María', token: '@[Ana María](persona:am)' };
  const texto = 'hola @Ana María y @Ana';
  const rangos = rangosDePiezas(texto, [ana, anaMaria]);
  assert.deepEqual(rangos.map((r) => [r.desde, r.hasta, r.clase]), [[5, 15, 'persona'], [18, 22, 'persona']]);
  assert.equal(textoConPiezas(texto, [ana, anaMaria]), 'hola @[Ana María](persona:am) y @[Ana](persona:a)');
  assert.deepEqual(rangosDePiezas('nada', [ana]), []);
});

test('una pieza se borra entera con Retroceso o Suprimir', () => {
  const p = { visible: '@Bruno', clase: 'persona', token: '@[Bruno](persona:p2)' };
  assert.deepEqual(borrarPiezaEntera('para @Bruno ', [p], 11, 'Backspace'), { texto: 'para  ', cursor: 5 });
  assert.deepEqual(borrarPiezaEntera('para @Bruno ', [p], 5, 'Delete'), { texto: 'para  ', cursor: 5 });
  assert.equal(borrarPiezaEntera('para @Bruno ', [p], 12, 'Backspace'), null);
  assert.equal(borrarPiezaEntera('para @Bruno ', [p], 5, 'Backspace'), null);
});

test('la pieza va sin signo y se busca cerca de donde se puso', () => {
  const [bruno] = opcionesDePieza('@', 'bru', { personas });
  const r = ponerPieza('Bruno dijo: @bru', consultaEnCurso('Bruno dijo: @bru', 16), bruno);
  assert.equal(r.texto, 'Bruno dijo: Bruno ');
  assert.equal(textoConPiezas(r.texto, [r.pieza]), 'Bruno dijo: @[Bruno](persona:p2) ');
});

test('las sugerencias suben lo que encaja con lo ya escrito', () => {
  const equipo = [{ id: 'p1', nombre: 'Diana Rivas' }, { id: 'p2', nombre: 'Bruno' }];
  const cartera = [{ id: 'x1', nombre: 'Encuesta', entregables: [
    { id: 'e1', nombre: 'Informe final', fecha: '2026-12-23', responsableIds: ['p2'] },
    { id: 'e2', nombre: 'Base limpia', fecha: '2026-12-30', responsableIds: ['p1'] },
    { id: 'e3', nombre: 'Piloto', fecha: '2026-12-23', estado: 'entregado' },
  ] }];
  const fecha = ponerPieza('para $23', consultaEnCurso('para $23', 8), { clase: 'fecha', valor: '2026-12-23', etiqueta: '23 dic' });
  const contexto = contextoDePiezas(fecha.texto, [fecha.pieza]);
  assert.deepEqual(contexto.fechas, ['2026-12-23']);
  const almohadilla = opcionesDePieza('#', '', { proyectos: cartera, contexto });
  assert.equal(almohadilla[0].valor, 'x1/e1');
  assert.equal(almohadilla[0].grupo, 'Vencen el 23 dic');
  assert.ok(!almohadilla.some((o) => o.valor === 'x1/e3'));
  assert.equal(opcionesDePieza('@', '', { personas: equipo, proyectos: cartera, contexto })[0].valor, 'p2');
  const conDiana = { fechas: [], personas: ['p1'], entregables: [] };
  assert.equal(opcionesDePieza('#', '', { proyectos: cartera, contexto: conDiana })[0].valor, 'x1/e2');
  assert.ok(!opcionesDePieza('@', '', { personas: equipo, contexto: conDiana }).some((o) => o.valor === 'p1'));
  const conInforme = { fechas: [], personas: [], entregables: ['x1/e1'] };
  assert.equal(opcionesDePieza('$', '', { hoy: '2026-12-21', proyectos: cartera, contexto: conInforme })[0].valor, '2026-12-23');
});

test('en un proyecto, @ y # empiezan por lo suyo y no sacan a nadie', () => {
  const personas = ['Bruno', 'Carla', 'Diana', 'Hugo', 'Andrés', 'Elena', 'Fabio', 'Gema'].map((nombre, i) => ({ id: `r${i}`, nombre }));
  const e = (id, fecha, extra = {}) => ({ id, nombre: `Entrega ${id}`, fecha, estado: 'pendiente', ...extra });
  const proyectos = [
    { id: 'a', nombre: 'Otro', entregables: [e('z', '2026-12-20')] },
    { id: 'b', nombre: 'Encuesta', responsableIds: ['r3'], entregables: [e('4', '2027-01-20'), e('1', '2026-12-22', { responsableIds: ['r4'] }), e('0', '2026-12-10', { estado: 'aprobado' }), e('3', '2027-01-05'), e('2', '2026-12-29')] },
  ];
  const gente = opcionesDePieza('@', '', { personas, proyectos, proyectoId: 'b' });
  assert.deepEqual(gente.slice(0, 2).map((o) => [o.etiqueta, o.grupo]), [['Hugo', 'En este proyecto'], ['Andrés', 'En este proyecto']]);
  assert.equal(gente.length, personas.length);
  assert.equal(gente.at(-1).grupo, 'Resto del equipo');
  assert.equal(opcionesDePieza('@', '', { personas, proyectos, proyectoId: 'b', respondeA: 'r1' })[0].etiqueta, 'Carla');
  assert.ok(opcionesDePieza('@', '', { personas, proyectos }).every((o) => !o.grupo));
  const signos = opcionesDePieza('#', '', { proyectos, proyectoId: 'b', hoy: '2026-12-25' });
  assert.deepEqual(signos.map((o) => o.valor), ['b/1', 'b/2', 'b/3', 'b', 'a']);
  assert.match(signos[0].detalle, /^Venció el/);
  assert.match(signos[1].detalle, /^Vence el/);
});
