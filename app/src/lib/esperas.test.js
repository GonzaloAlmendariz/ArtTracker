import test from 'node:test';
import assert from 'node:assert/strict';
import {
  esperaActiva, esperasPorPersona, respuestasRecientes, loQueEsperoDeOtros, normalizarEspera, sugerenciasDeQuien, textoEspera,
} from './esperas.js';
import { addMicro, llegoLaRespuesta, updMacro, updMicro } from './mutators.js';
import { calcularAtenciones } from './attention.js';
import { lineasDeHistorial } from './historial-actividad.js';

// Caso real del 2 oct: el correo a los de noveno espera la respuesta de Fanny.
const base = () => ({
  proyectos: [{ id: 'p-ccss', nombre: 'Perfil de CCSS', estado: 'ejecucion', entregables: [], riesgos: [], controles: [], controlHistorial: [] }],
  responsables: [{ id: 'r-u', nombre: 'Ulises' }],
  macros: [{ id: 'm-1', proyectoId: 'p-ccss', nombre: 'Ejecución de encuestas', inicio: '2026-09-21', fin: '2026-10-09', estado: 'en_curso', responsableIds: [] }],
  micros: [{
    id: 'mi-1', proyectoId: 'p-ccss', macroId: 'm-1', nombre: 'Envío del correo a los de noveno',
    fecha: '2026-10-01', dias: 1, estado: 'pendiente', responsableId: 'r-u', responsableIds: ['r-u'],
  }],
  bitacora: [], eventos: [], oportunidades: [],
});
const fanny = { de: 'Fanny (CCSS)', que: 'Autorización para escribir a los de noveno', desde: '2026-10-01', hasta: '2026-10-05' };

test('una espera se guarda limpia y sin «de quién» ni «qué» no existe', () => {
  assert.equal(normalizarEspera({ de: '  ', que: '' }, '2026-10-02'), null);
  assert.equal(normalizarEspera(null, '2026-10-02'), null);
  assert.deepEqual(normalizarEspera({ de: ' Fanny  (CCSS) ', que: 'Autorización', hasta: 'mañana' }, '2026-10-02'),
    { de: 'Fanny (CCSS)', que: 'Autorización', desde: '2026-10-02' });
  assert.equal(textoEspera(fanny), 'En espera de Fanny (CCSS)');
  assert.equal(textoEspera({ que: 'La base de octubre' }), 'En espera');
});

test('la micro en espera no sale como vencida; avisa recién cuando pasa el plazo de respuesta', () => {
  const sinEspera = calcularAtenciones(base(), '2026-10-02');
  assert.ok(sinEspera.some((i) => i.tipo === 'actividad'), 'sin espera, la micro del 1 oct está vencida');

  const enEspera = updMicro('mi-1', { espera: fanny })(base());
  assert.ok(esperaActiva(enEspera.micros[0]));
  const hoy = calcularAtenciones(enEspera, '2026-10-02');
  assert.ok(!hoy.some((i) => i.tipo === 'actividad'));
  assert.ok(!hoy.some((i) => i.tipo === 'espera'));

  const tarde = calcularAtenciones(enEspera, '2026-10-06').find((i) => i.tipo === 'espera');
  assert.ok(tarde);
  assert.equal(tarde.titulo, 'Sin respuesta de Fanny (CCSS): Envío del correo a los de noveno');
  assert.match(tarde.detalle, /Debía llegar el 5 oct/);
  assert.equal(tarde.target.path, '/proyectos/p-ccss/plan-trabajo?actividad=micro%3Ami-1');
});

test('una micro de varios días vence al terminar su último día, no al empezar', () => {
  const data = base();
  data.micros[0] = { ...data.micros[0], fecha: '2026-09-30', dias: 3 };
  assert.ok(!calcularAtenciones(data, '2026-10-02').some((i) => i.tipo === 'actividad'));
  assert.ok(calcularAtenciones(data, '2026-10-03').some((i) => i.tipo === 'actividad'));
});

test('«Llegó la respuesta» cierra la espera, la conserva y la deja en el historial', () => {
  const enEspera = updMicro('mi-1', { espera: fanny })({ ...base(), ajustes: { miResponsableId: 'r-u' } });
  const llego = llegoLaRespuesta({ kind: 'micro', id: 'mi-1', fecha: '2026-10-03' })(enEspera);
  const micro = llego.micros[0];
  assert.equal(micro.espera.llegoEn, '2026-10-03');
  assert.equal(micro.estado, 'pendiente');
  assert.ok(!esperaActiva(micro));
  // Ya no está en espera: vuelve a contar como vencida si su fecha pasó.
  assert.ok(calcularAtenciones(llego, '2026-10-03').some((i) => i.tipo === 'actividad'));
  const lineas = lineasDeHistorial(micro);
  assert.equal(lineas[0].partes[0].etiqueta, 'Espera');
  assert.equal(lineas[0].partes[0].ahora, 'Fanny (CCSS): Autorización para escribir a los de noveno (llegó)');
  // Dos veces no cambia nada.
  assert.equal(llegoLaRespuesta({ kind: 'micro', id: 'mi-1' })(llego), llego);
});

test('la espera se puede poner al crear una micro y en una macro', () => {
  const creada = addMicro({ proyectoId: 'p-ccss', macroId: 'm-1', nombre: 'Tabla de equivalencias', fecha: '2026-10-02', dias: 1, espera: { de: 'Nadia (OIGD)', que: 'Tabla 2024 a 2026' } })(base());
  assert.equal(creada.micros.at(-1).espera.de, 'Nadia (OIGD)');
  const macro = updMacro('m-1', { espera: { de: 'Equipo investigador', que: 'Aprobación' } })(base());
  assert.equal(macro.macros[0].espera.de, 'Equipo investigador');
  const quitada = updMacro('m-1', { espera: null })(macro);
  assert.equal(quitada.macros[0].espera, null);
  assert.ok(!esperaActiva(quitada.macros[0]));
});

test('«Lo que espero de otros» junta actividades y compromisos, por persona y con lo vencido primero', () => {
  let data = updMicro('mi-1', { espera: fanny })(base());
  data = updMacro('m-1', { espera: { de: 'Nadia (OIGD)', que: 'Tabla de equivalencias', desde: '2026-10-01', hasta: '2026-10-02' } })(data);
  data = {
    ...data,
    bitacora: [{
      id: 'b-1', proyectoId: 'p-ccss', fecha: '2026-10-01',
      texto: '- [ ] Respuesta del equipo investigador @[esperando](estado:esperando@2026-10-01)',
    }],
  };
  const items = loQueEsperoDeOtros(data, '2026-10-03');
  assert.deepEqual(items.map((i) => i.kind), ['macro', 'micro', 'compromiso']);
  assert.equal(items[0].vencida, true);
  assert.equal(items[1].dias, 2);
  assert.equal(items[1].destraba, 'Envío del correo a los de noveno');
  assert.equal(items[2].de, null);
  const grupos = esperasPorPersona(items);
  assert.deepEqual(grupos.map((g) => g.de), ['Nadia (OIGD)', 'Fanny (CCSS)', null]);
});

test('sugiere a quién se espera con lo ya escrito en el proyecto, lo más reciente primero', () => {
  let data = updMicro('mi-1', { espera: { ...fanny, desde: '2026-09-28' } })(base());
  data = updMacro('m-1', { espera: { de: 'Nadia (OIGD)', que: 'Tabla', desde: '2026-10-01' } })(data);
  assert.deepEqual(sugerenciasDeQuien(data, 'p-ccss'), ['Nadia (OIGD)', 'Fanny (CCSS)']);
  assert.deepEqual(sugerenciasDeQuien(data, 'otro'), []);
});

test('las respuestas que llegaron en la semana dicen cuánto se esperó y si fue a tiempo', () => {
  const data = llegoLaRespuesta({ kind: 'micro', id: 'mi-1', fecha: '2026-10-06' })(updMicro('mi-1', { espera: fanny })(base()));
  const [item] = respuestasRecientes(data, '2026-10-07');
  assert.equal(item.tardo, 5);
  assert.equal(item.aTiempo, false);
  assert.deepEqual(respuestasRecientes(data, '2026-10-20'), []);
});

test('el plazo que vence con la micro se mueve con ella; uno distinto se queda', () => {
  const con = (hasta) => updMicro('mi-1', { espera: { de: 'Cliente', que: 'Comentarios', desde: '2026-09-28', hasta } })(base());
  const mover = (d) => updMicro('mi-1', { fecha: '2026-10-06' })(d).micros[0].espera.hasta;
  assert.equal(mover(con('2026-10-01')), '2026-10-06');
  assert.equal(mover(con('2026-10-05')), '2026-10-05');
  assert.equal(textoEspera({ de: 'Cliente', que: 'Comentarios' }), 'En espera del cliente');
});
