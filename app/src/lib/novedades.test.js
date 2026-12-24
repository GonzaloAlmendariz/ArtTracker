import test from 'node:test';
import assert from 'node:assert/strict';
import { juntarPlazos,
  agruparPorDia, fechaLlana, interesadosEnProyecto, novedadesDeDrive, novedadesDelCambio, novedadesQueSeRetiran, PARA_COORDINACION, rangoLlano, entregasPorAvisar,
} from './novedades.js';
import { resumenDelDia, tocaResumen } from './resumen-diario.js';

const EN = '2026-12-15T15:00:00.000Z';
const base = (entregable = {}, extra = {}) => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio Alfa', estado: 'activo', entregables: [{ id: 'e1', nombre: 'Informe', fecha: '2026-12-10', responsableIds: ['r1'], ...entregable }] }],
  macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-12-01', fin: '2026-12-20', responsableIds: ['r2'] }],
  micros: [],
  propuestas: [],
  responsables: [{ id: 'r1', nombre: 'Ana' }, { id: 'r2', nombre: 'Luis' }, { id: 'r3', nombre: 'Eva', estado: 'retirado' }],
  ...extra,
});
const coordinacion = { autor: { personaId: null, nombre: null, rol: 'coordinacion' }, en: EN };

test('fechas en palabras', () => {
  assert.equal(fechaLlana('2026-12-17'), '17 de diciembre');
  assert.equal(rangoLlano('2026-12-10', '2026-12-17'), 'del 10 al 17 de diciembre');
  assert.equal(rangoLlano('2026-12-28', '2027-01-04'), 'del 28 de diciembre al 4 de enero');
});

test('devolver con observaciones, dar visto bueno y mover el plazo avisan a quien hace el producto', () => {
  const antes = base({ rondas: [{ n: 1, enviadoEn: EN }] });
  const devuelto = base({ rondas: [{ n: 1, enviadoEn: EN, resultado: 'comentarios', plazoCorreccion: '2026-12-18' }] });
  const [obs] = novedadesDelCambio(antes, devuelto, coordinacion);
  assert.equal(obs.para, 'r1');
  assert.equal(obs.tipo, 'observaciones');
  assert.equal(obs.detalle, 'Corregir para el 18 de diciembre');
  assert.equal(obs.ruta, '/proyectos/p1/insumos-entregables?entregable=e1');
  const aprobado = base({ estado: 'aprobado', rondas: [{ n: 1, resultado: 'visto_bueno' }] });
  assert.equal(novedadesDelCambio(antes, aprobado, coordinacion)[0].tipo, 'visto_bueno');
  const movido = novedadesDelCambio(base(), base({ fecha: '2026-12-17' }), coordinacion);
  assert.equal(movido[0].tipo, 'plazo');
  assert.equal(movido[0].detalle, 'Pasó del 10 al 17 de diciembre');
});

test('una versión mandada por el equipo llega a coordinación, nunca a quien la mandó', () => {
  const antes = base();
  const despues = base({ rondas: [{ n: 1, enviadoEn: EN, enviadoPor: 'r1' }] });
  const n = novedadesDelCambio(antes, despues, { autor: { personaId: 'r1', rol: 'equipo' }, en: EN });
  assert.deepEqual(n.map((x) => [x.para, x.tipo]), [[PARA_COORDINACION, 'para_revisar']]);
  assert.equal(n[0].texto, 'Ana mandó "Informe" para revisar');
  // Si lo hace coordinación, no se avisa a sí misma.
  assert.equal(novedadesDelCambio(antes, despues, coordinacion).length, 0);
});

test('una versión corregida se dice como tal, con lo que marcó el equipo', () => {
  const devuelta = (observaciones) => ({ n: 1, enviadoEn: EN, resultado: 'comentarios', cerradaEn: EN, observaciones });
  const enviar = (observaciones) => {
    const ronda = devuelta(observaciones);
    return novedadesDelCambio(base({ rondas: [ronda] }), base({ rondas: [ronda, { n: 2, enviadoEn: EN, enviadoPor: 'r1' }] }), { autor: { personaId: 'r1', rol: 'equipo' }, en: EN })[0];
  };
  const n = enviar([{ id: 'o1', texto: 'Uno', atendidaEn: EN }, { id: 'o2', texto: 'Dos' }]);
  assert.equal(n.texto, 'Ana mandó la versión corregida de "Informe"');
  assert.equal(n.detalle, 'Versión 2, 1 de 2 observaciones corregidas');
  assert.equal(enviar([{ id: 'o1', texto: 'Uno' }]).detalle, 'Versión 2');
});

test('en pantalla se avisan las entregas sin leer que siguen por revisar, una vez', () => {
  const porRevisar = base({ rondas: [{ n: 1, enviadoEn: EN, enviadoPor: 'r1' }] });
  const nov = (id, en, extra = {}) => ({ id, en, tipo: 'para_revisar', objetivo: { tipo: 'entregable', id: 'e1' }, ...extra });
  const ids = (...args) => entregasPorAvisar(...args).map((n) => n.id);
  assert.deepEqual(ids([nov('a', '2026-12-01'), nov('b', '2026-12-02')], porRevisar), ['b'], 'solo la última del producto');
  assert.deepEqual(ids([nov('a', '2026-12-01')], porRevisar, '2026-12-01'), [], 'ya se avisó');
  assert.deepEqual(ids([nov('a', '2026-12-01', { leida: true })], porRevisar), []);
  assert.deepEqual(ids([nov('a', '2026-12-01')], base()), [], 'retirada o aún sin llegar a pantalla');
});

test('asignar avisa a la persona nueva; una retirada no recibe nada', () => {
  const n = novedadesDelCambio(base(), base({ responsableIds: ['r1', 'r2', 'r3'] }), coordinacion);
  assert.deepEqual(n.map((x) => x.para), ['r2']);
  const act = base();
  const conActividad = { ...act, macros: [{ ...act.macros[0], responsableIds: ['r2', 'r1'], fin: '2026-12-22' }] };
  const deActividad = novedadesDelCambio(act, conActividad, coordinacion);
  assert.deepEqual(deActividad.map((x) => [x.para, x.tipo]).sort(), [['r1', 'asignado'], ['r2', 'plazo']]);
});

test('un mensaje en la conversación avisa a los demás y a coordinación', () => {
  const antes = base();
  const despues = base({ conversacion: [{ id: 'c1', en: EN, autorId: 'r1', texto: 'Subí la versión nueva' }] });
  const n = novedadesDelCambio(antes, despues, { autor: { personaId: 'r1', rol: 'equipo' }, en: EN });
  assert.deepEqual(n.map((x) => x.para), [PARA_COORDINACION]);
  assert.equal(n[0].detalle, 'Subí la versión nueva');
  const deCoord = novedadesDelCambio(antes, base({ conversacion: [{ id: 'c2', en: EN, texto: 'Revisa la pregunta 4' }] }), coordinacion);
  assert.deepEqual(deCoord.map((x) => x.para), ['r1']);
});

test('una propuesta nueva va a coordinación; importar actividades nuevas no inunda', () => {
  const antes = base();
  const propuesta = base({}, { propuestas: [{ id: 'x', estado: 'pendiente', resumen: 'Mover el campo una semana' }] });
  const n = novedadesDelCambio(antes, propuesta, { autor: { personaId: 'r2', rol: 'equipo' }, en: EN });
  assert.equal(n[0].texto, 'Propuesta nueva: Mover el campo una semana');
  const muchas = base({}, { micros: Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, proyectoId: 'p1', nombre: `M${i}`, responsableIds: ['r1'] })) });
  assert.equal(novedadesDelCambio(antes, muchas, coordinacion).length, 0);
});

test('Drive: archivos nuevos y cambiados, agrupados por carpeta y persona', () => {
  const carpeta = (archivos) => ({ raizId: 'R', carpetas: [{ numero: 3, nombre: '3. Trabajo de campo', archivos }], fueraDelMapa: [] });
  const anterior = carpeta([{ id: 'a', nombre: 'base.xlsx', modificado: '2026-12-10T10:00:00Z' }]);
  const lectura = carpeta([
    { id: 'a', nombre: 'base.xlsx', modificado: '2026-12-15T10:00:00Z', modificadoPor: 'Ana' },
    { id: 'b', nombre: 'fotos.zip', modificado: '2026-12-15T10:00:00Z', modificadoPor: 'Ana' },
    { id: 'c', nombre: 'actas.pdf', modificado: '2026-12-15T10:00:00Z', modificadoPor: 'Ana' },
  ]);
  const n = novedadesDeDrive(anterior, lectura, { proyecto: { id: 'p1', nombre: 'Estudio Alfa' }, para: ['r1', PARA_COORDINACION], en: EN });
  const textos = n.filter((x) => x.para === 'r1').map((x) => x.texto).sort();
  assert.deepEqual(textos, ['Ana agregó 2 archivos a 3. Trabajo de campo', 'Ana cambió un archivo en 3. Trabajo de campo']);
  assert.equal(n.length, 4);
  assert.equal(novedadesDeDrive(null, lectura, { para: ['r1'] }).length, 0, 'la primera lectura no avisa');
  assert.equal(novedadesDeDrive(anterior, { ...lectura, incompleto: true }, { para: ['r1'] }).length, 0);
});

test('quiénes siguen un proyecto', () => {
  assert.deepEqual(interesadosEnProyecto(base({ responsableIds: ['r1', 'r3'] }), 'p1').sort(), ['coordinacion', 'r1', 'r2']);
});

test('agrupar por día con Hoy y Ayer', () => {
  const diaDe = (iso) => iso.slice(0, 10);
  const grupos = agruparPorDia([
    { id: '1', en: '2026-12-15T10:00:00Z' }, { id: '2', en: '2026-12-14T10:00:00Z' }, { id: '3', en: '2026-12-01T10:00:00Z' }, { id: '4', en: '2026-12-15T12:00:00Z' },
  ], { hoy: '2026-12-15', diaDe });
  assert.deepEqual(grupos.map((g) => g.titulo), ['Hoy', 'Ayer', '1 de diciembre']);
  assert.deepEqual(grupos[0].novedades.map((n) => n.id), ['4', '1']);
});

test('el resumen del día: asunto, saludo, enlaces y vacío', () => {
  const d = base({ fecha: '2026-12-01' });
  const r = resumenDelDia(d, { personaId: 'r1', nombre: 'Ana Ruiz', hoy: '2026-12-15', urlApp: 'https://app.ejemplo.org/', novedades: [{ texto: 'Te asignaron "X"', ruta: '/a', proyecto: 'Estudio Alfa' }] });
  assert.equal(r.vacio, false);
  assert.match(r.asunto, /1 pendiente y 1 novedad/);
  assert.match(r.texto, /Hola, Ana\./);
  assert.match(r.texto, /Con atraso: "Informe"/);
  assert.match(r.html, /href="https:\/\/app\.ejemplo\.org\/\?ver#\/a"/);
  const vacio = resumenDelDia(base({ fecha: '2026-12-30' }), { personaId: 'r1', hoy: '2026-12-15' });
  assert.equal(vacio.vacio, true);
  const malicioso = resumenDelDia(d, { personaId: 'r1', hoy: '2026-12-15', novedades: [{ texto: '<script>x</script>' }] });
  assert.ok(!malicioso.html.includes('<script>x'));
});

test('el resumen toca en días de trabajo, desde el inicio y hasta el fin de la jornada', () => {
  const d = base();
  assert.equal(tocaResumen(d, 'r1', { dia: '2026-12-15', hora: '07:59' }), false);
  assert.equal(tocaResumen(d, 'r1', { dia: '2026-12-15', hora: '08:00' }), true);
  assert.equal(tocaResumen(d, 'r1', { dia: '2026-12-15', hora: '17:30' }), false);
  assert.equal(tocaResumen(d, 'r1', { dia: '2026-12-19', hora: '09:00' }), false, 'sábado');
  assert.equal(tocaResumen(d, 'r1', { dia: '2026-12-25', hora: '09:00' }), false, 'feriado nacional');
  assert.equal(tocaResumen({ ...d, feriados: [{ fecha: '2026-12-24', nombre: '' }] }, 'r1', { dia: '2026-12-24', hora: '09:00' }), false, 'feriado del equipo');
  assert.equal(tocaResumen(d, 'r1', { dia: '2026-12-15', hora: '09:00' }, { ultimoCorreo: '2026-12-15' }), false);
  const temprano = { ...d, responsables: [{ id: 'r1', nombre: 'Ana', jornada: { dias: [1, 2, 3, 4, 5], inicio: '07:00', fin: '16:00' } }] };
  assert.equal(tocaResumen(temprano, 'r1', { dia: '2026-12-15', hora: '07:10' }), true);
});

test('mover una micro asignada avisa el cambio de fecha (su fin se calcula)', () => {
  const d = base();
  const conMicro = { ...d, micros: [{ id: 'u1', proyectoId: 'p1', nombre: 'Piloto', fecha: '2026-12-15', dias: 1, responsableIds: ['r1'] }] };
  const movida = { ...conMicro, micros: [{ ...conMicro.micros[0], fecha: '2026-12-18' }] };
  const n = novedadesDelCambio(conMicro, movida, coordinacion);
  assert.deepEqual(n.map((x) => [x.para, x.tipo]), [['r1', 'plazo']]);
  assert.equal(n[0].detalle, 'Ahora termina el 18 de diciembre (antes, el 15 de diciembre)');
});

test('una fecha que cambia varias veces sin leer es un solo aviso', () => {
  const aviso = (en, de, a, mas = {}) => ({ id: en, en, para: 'r1', tipo: 'plazo', texto: 'Cambió el plazo de "Informe"', objetivo: { tipo: 'entregable', id: 'e1' }, de, a, ...mas });
  const uno = aviso('2026-12-21T10:00:00.000Z', '2027-01-19', '2027-01-20');
  const dos = aviso('2026-12-21T11:00:00.000Z', '2027-01-20', '2027-01-22');
  const [junto, ...resto] = juntarPlazos([dos], [uno]);
  assert.deepEqual([junto.de, junto.a, junto.detalle, resto.length], ['2027-01-19', '2027-01-22', 'Pasó del 19 al 22 de enero', 0]);
  assert.deepEqual(juntarPlazos([aviso('2026-12-21T12:00:00.000Z', '2027-01-22', '2027-01-19')], [junto]), [], 'volvió a la que ya conocía');
  assert.equal(juntarPlazos([dos], [uno], { leidoHasta: uno.en }).length, 2, 'lo leído se queda como está');
  const abierta = { ...uno, id: 'n1' };
  assert.equal(juntarPlazos([aviso('2026-12-21T12:00:00.000Z', '2027-01-20', '2027-01-19')], [abierta], { leidas: ['n1'] }).length, 2, 'ya leyó la otra fecha: que volvió también se dice');
  assert.equal(juntarPlazos([{ ...dos, objetivo: { tipo: 'entregable', id: 'e2' } }], [uno]).length, 2);
});

test('lo que se deshace deja de avisarse: devolución, visto bueno, envío y asignación', () => {
  const con = (e) => ({ responsables: [{ id: 'r1', nombre: 'Ana' }, { id: 'r2', nombre: 'Bruno' }], proyectos: [{ id: 'p1', nombre: 'P', entregables: e ? [{ id: 'e1', nombre: 'Informe', estado: 'en_curso', responsableIds: ['r1'], ...e }] : [] }], macros: [], micros: [] });
  const ronda = (x) => [{ n: 1, enviadoEn: '2026-12-20T15:00:00.000Z', enviadoPor: 'r1', ...x }];
  const tipos = (a, b) => novedadesQueSeRetiran(a, b).map((f) => [f.tipo, ...(f.para ?? ['coordinacion'])]);
  assert.deepEqual(tipos(con({ rondas: ronda({ resultado: 'comentarios' }) }), con({ rondas: ronda() })), [['observaciones', 'r1']]);
  assert.deepEqual(tipos(con({ rondas: ronda({ resultado: 'visto_bueno' }) }), con({ rondas: ronda() })), [['visto_bueno', 'r1']]);
  assert.deepEqual(tipos(con({ rondas: ronda() }), con({ rondas: [] })), [['para_revisar', 'coordinacion']]);
  assert.deepEqual(tipos(con({ responsableIds: ['r1', 'r2'] }), con({})), [['asignado', 'r2']]);
  assert.deepEqual(tipos(con({}), con(null)), [['asignado', 'r1']]);
  // Enviar la versión corregida o devolverla no retira nada.
  assert.deepEqual(tipos(con({ rondas: ronda({ resultado: 'comentarios' }) }), con({ rondas: [...ronda({ resultado: 'comentarios' }), { n: 2, enviadoEn: '2026-12-21T15:00:00.000Z' }] })), []);
});

test('el correo del día dice cuántos pendientes hay aunque no quepan todos', () => {
  const macros = Array.from({ length: 15 }, (_, i) => ({ id: `x${i}`, proyectoId: 'p1', nombre: `Tarea ${i}`, inicio: '2026-12-01', fin: '2026-12-10', estado: 'en_curso', responsableIds: ['r1'] }));
  const d = { proyectos: [{ id: 'p1', nombre: 'Estudio Alfa', estado: 'ejecucion', entregables: [] }], macros, micros: [], responsables: [{ id: 'r1', nombre: 'Ana Ruiz' }] };
  const r = resumenDelDia(d, { personaId: 'r1', hoy: '2026-12-15' });
  assert.match(r.asunto, /15 pendientes/);
  assert.match(r.texto, /Y 3 pendientes más en la app\./);
  assert.match(r.html, /Y 3 pendientes más en la app\./);
});

test('lo que ya no aplica no se avisa como entregado, y lo que está por definir no da una fecha', () => {
  const con = (e) => ({
    responsables: [{ id: 'a', nombre: 'Ana' }], macros: [], micros: [],
    proyectos: [{ id: 'p', nombre: 'Estudio', entregables: e ? [{ id: 'e', nombre: 'Informe', fecha: '2027-01-10', estado: 'pendiente', responsableIds: ['a'], ...e }] : [] }],
  });
  const avisos = (antes, despues) => novedadesDelCambio(antes, despues, { autor: { rol: 'coordinacion' } });
  assert.deepEqual(avisos(con({}), con({ noAplica: { en: '2026-12-24' } })), []);
  assert.equal(avisos(con({}), con({ estado: 'entregado' }))[0].texto, '"Informe" quedó entregado');
  const [asignado] = avisos(con(null), con({ porDefinir: true }));
  assert.equal(asignado.texto, 'Te asignaron "Informe"');
  assert.equal(asignado.detalle, undefined);
});
