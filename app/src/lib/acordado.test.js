import test from 'node:test';
import assert from 'node:assert/strict';
import { crearLoAcordado, propuestasDeLaReunion } from './acordado.js';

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
  const notas = [{ proyectoId: 'p-1', texto: '@[Preparar](accion:preparar) guía @[Ana](persona:r-1) @[5 oct](fecha:2026-10-05)\n@[Enviar](accion:enviar) base' }];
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
  const nueva = final.macros.find((macro) => macro.nombre === 'Preparar informe');
  assert.deepEqual([nueva.etapaId, nueva.inicio, nueva.fin], ['et-1', '2026-09-03', '2026-09-03']);
});

test('crearLoAcordado: el esfuerzo elegido va a quien la hará', () => {
  const data = base();
  const [propuesta] = propuestasDeLaReunion(data, [{ proyectoId: 'p-1', texto: '@[Preparar](accion:preparar) guía @[Ana](persona:r-1) @[5 oct](fecha:2026-10-05)' }], '2026-09-25');
  const final = crearLoAcordado([{ ...propuesta, esfuerzo: 7 }]).reduce((acc, crear) => crear(acc), data);
  const nueva = final.macros.find((m) => m.nombre === 'Preparar guía');
  assert.deepEqual(nueva.esfuerzoPorResponsable, { 'r-1': 7 });
});
