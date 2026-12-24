// Una frase escrita en Hoy: de qué proyecto es cada pedazo y qué cambia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { filasQueResponden, guardarFrase, idsALaVista, leerFrase, nombrarActividad } from './hoy-frase.js';
import { unaPorEntrega } from './hoy-entregas.js';
import { urgenciasDeHoy } from './hoy.js';
import { deIso } from './notas-plan/dias.js';
import { crearTaller } from './notas-plan/nota.js';
import { aplicarLote } from './operaciones/index.js';

const HOY = '2027-01-11';
const data = demoDataset({ hoy: HOY });
const taller = crearTaller(data, { hoy: deIso(HOY), yoId: data.ajustes?.miResponsableId ?? null });
const aLaVista = idsALaVista(unaPorEntrega(data, urgenciasDeHoy(data, HOY).grupos, HOY));
const leer = (texto, dicho) => leerFrase(taller, texto, { aLaVista, ...dicho });
const codigos = (l) => l.partes.map((p) => data.proyectos.find((x) => x.id === p.pid)?.codigo ?? null);

test('cada pedazo va al proyecto donde existe la actividad, aunque no se nombre', () => {
  const l = leer('Ajuste de preguntas filtro listo, los materiales de campo pasan al viernes 15');
  assert.deepEqual(codigos(l), ['SAT-2026', 'HERR']);
  const responden = [...filasQueResponden(l, taller).values()];
  assert.deepEqual(responden, [{ que: 'hecho' }, { que: 'fecha', fecha: '2027-01-15' }]);
});

test('dos actividades separadas solo por una coma son dos pedazos', () => {
  assert.deepEqual(codigos(leer('Los materiales de campo pasan al viernes 15, ajuste de preguntas filtro listo')), ['HERR', 'SAT-2026']);
});

test('"lo de clima" dice el proyecto: falta la actividad y al elegirla queda completa', () => {
  const texto = 'Lo de clima pasa al jueves';
  const l = leer(texto);
  assert.deepEqual(codigos(l), ['CLI-2026']);
  const [falta] = l.sinActividad;
  const completa = nombrarActividad(texto, falta, falta.actividades[0]);
  assert.equal(completa, `${falta.actividades[0].n} pasa al jueves`);
  assert.equal(leer(completa).sinActividad.length, 0);
});

test('lo que no se encuentra no se le atribuye al proyecto anterior: se pregunta', () => {
  const l = leer('Lo de clima pasa al jueves y la capacitación pasa al martes');
  assert.deepEqual(codigos(l), ['CLI-2026', null]);
  const elegido = leer('La capacitación pasa al martes', { elegidos: { 'La capacitación pasa al martes': data.proyectos[0].id } });
  assert.deepEqual(codigos(elegido), ['SAT-2026']);
});

test('guardar deja una nota por proyecto y el plan al día', () => {
  const lectura = leer('Ajuste de preguntas filtro listo, los materiales de campo pasan al viernes 15');
  const r = guardarFrase({ data, taller, lectura, hoy: deIso(HOY) });
  assert.equal(r.notas.length, 2);
  const fin = aplicarLote(data, r.pedidos, { canal: 'interfaz' });
  assert.equal(fin.ok, true);
  assert.equal(fin.datos.micros.find((m) => m.nombre === 'Ajuste de preguntas filtro').estado, 'hecha');
  assert.equal(fin.datos.bitacora.length, data.bitacora.length + 2);
});
