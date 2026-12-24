import test from 'node:test';
import assert from 'node:assert/strict';
import { encargosRetirados, normalizarNovedad, novedadesDelCambio } from './novedades.js';
import { novedadesDeReunion, previosDelCambio, reunionDelCambio, tocaEnviarReunion } from './novedades-reunion.js';

const EN = '2026-12-23T15:00:00.000Z';
const nota = (id, extra = {}) => ({ id, tipo: 'reunion', reunionId: 'reu1', fecha: '2026-12-23', texto: 'x', ...extra });
const datos = ({ micros = [], macros, bitacora = [], entregables = [] } = {}) => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio Alfa', estado: 'activo', entregables }],
  macros: macros ?? [{ id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2027-01-04', fin: '2027-01-08', responsableIds: ['r1'] }],
  micros, bitacora, propuestas: [],
  responsables: [{ id: 'r1', nombre: 'Ana' }, { id: 'r2', nombre: 'Luis' }],
});
const encargo = (extra = {}) => ({ id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Avance del informe', fecha: '2027-01-04', dias: 1, responsableIds: ['r2'], origen: { reunionId: 'reu1', entradaId: 'n1' }, ...extra });
const campoAl = (fin) => [{ id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2027-01-04', fin, responsableIds: ['r1'] }];

test('lo encargado en una nota avisa a su responsable; lo importado no', () => {
  const [n] = novedadesDelCambio(datos(), datos({ micros: [encargo()] }), { en: EN });
  assert.deepEqual([n.para, n.tipo, n.texto, n.detalle], ['r2', 'asignado', 'Te asignaron la actividad "Avance del informe"', 'Para el 4 de enero']);
  assert.equal(novedadesDelCambio(datos(), datos({ micros: [encargo({ origen: undefined })] }), { en: EN }).length, 0);
});

test('al deshacer la nota, el encargo se retira de la bandeja', () => {
  assert.deepEqual(encargosRetirados(datos({ micros: [encargo()] }), datos()), [{ para: 'r2', id: 'mi1' }]);
  assert.deepEqual(encargosRetirados(datos({ micros: [encargo({ origen: undefined })] }), datos()), []);
});

test('un guardado es de la reunión si agrega, cambia o quita una de sus notas', () => {
  const con = datos({ bitacora: [nota('n1')] });
  assert.equal(reunionDelCambio(datos(), con).id, 'reu1');
  assert.equal(reunionDelCambio(con, datos({ bitacora: [nota('n1', { texto: 'y' })] })).id, 'reu1');
  assert.equal(reunionDelCambio(con, datos()).id, 'reu1');
  assert.equal(reunionDelCambio(con, con), null);
  assert.equal(reunionDelCambio(datos(), datos({ bitacora: [nota('n2', { reunionId: null })] })), null);
});

test('una novedad por persona, con lo que quedó al final de la reunión', () => {
  const objetos = { ...previosDelCambio(datos(), datos({ macros: campoAl('2027-01-15'), micros: [encargo({ responsableIds: ['r1'] })] })) };
  const final = datos({ macros: campoAl('2027-01-20'), micros: [encargo({ responsableIds: ['r1'] })] });
  const [n, ...mas] = novedadesDeReunion(final, { fecha: '2026-12-23', objetos }, { id: 'reu1', en: EN });
  assert.equal(mas.length, 0);
  assert.deepEqual([n.para, n.tipo, n.texto, n.detalle, n.proyecto], ['r1', 'reunion', 'Reunión del mié 23 dic', '1 encargo, 1 fecha cambiada', 'Estudio Alfa']);
  assert.ok(n.cambios.some((c) => c.detalle === 'Ahora termina el 20 de enero (antes, el 8 de enero)'));
  assert.equal(normalizarNovedad(n).cambios.length, 2);
});

test('lo que volvió a su fecha no se avisa, y un solo cambio se dice entero', () => {
  const objetos = previosDelCambio(datos(), datos({ macros: campoAl('2027-01-15') }));
  assert.deepEqual(novedadesDeReunion(datos(), { objetos }, { id: 'reu1', en: EN }), []);
  const [n] = novedadesDeReunion(datos({ macros: campoAl('2027-01-15') }), { objetos }, { id: 'reu1', en: EN });
  assert.equal(n.tipo, 'plazo');
});

test('sale dos minutos después de terminar, o una hora después de la última nota', () => {
  const t = Date.parse(EN);
  assert.equal(tocaEnviarReunion({ ultima: EN }, t + 59 * 60_000), false);
  assert.equal(tocaEnviarReunion({ ultima: EN }, t + 60 * 60_000), true);
  assert.equal(tocaEnviarReunion({ ultima: EN, terminadaEn: EN }, t + 60_000), false);
  assert.equal(tocaEnviarReunion({ ultima: EN, terminadaEn: EN }, t + 120_000), true);
});
