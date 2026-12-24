import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { textoADocumento } from './bitacora-richtext.js';
import { aplicarLote } from './operaciones/index.js';
import { deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { anclaDe, crearTaller, leerNota } from './notas-plan/nota.js';

const HOY = '2026-12-22';
const base = demoDataset({ hoy: HOY });
const pid = base.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const fin = (d) => d.macros.find((m) => m.proyectoId === pid && m.nombre === 'Trabajo de campo').fin;

function nota(data, texto, { dia = HOY, anclas = [], repetidos } = {}) {
  const hoy = deIso(dia);
  const taller = crearTaller(data, { hoy, repetidos });
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const leida = leerNota(taller, documento.texto, { base: pid, anclas });
  const guardar = () => {
    const { pedidos } = pedidosDeNota({ data, taller, doc, documento, nota: leida, hoy });
    const hecho = aplicarLote(data, pedidos, { canal: 'interfaz' });
    assert.ok(hecho.ok, JSON.stringify(hecho.errores));
    // El historial se fecha con el reloj de la prueba: se pone el día de la nota.
    for (const a of [...hecho.datos.macros, ...hecho.datos.micros]) for (const h of a.historial ?? []) if (h.origen?.entradaId && !h.puesta) Object.assign(h, { cuando: `${dia}T15:00:00.000Z`, puesta: true });
    return hecho.datos;
  };
  return { leida, guardar, duda: leida.lecturas.find((x) => x.op.o === 'duda') };
}
const FRASE = 'El trabajo de campo se atrasa tres días.';

test('un atraso repetido en la reunión se pregunta y no se suma solo', () => {
  const reporte = nota(base, FRASE);
  assert.equal(reporte.duda, undefined);
  const datos = structuredClone(reporte.guardar());
  assert.notEqual(fin(datos), fin(base));

  const reunion = nota(datos, FRASE, { dia: '2026-12-28' });
  assert.deepEqual(reunion.duda.opciones.map((o) => o.ya), ['mismo', 'suma']);
  assert.equal(fin(reunion.guardar()), fin(datos));

  const elegir = (n) => nota(datos, FRASE, { dia: '2026-12-28', anclas: [anclaDe(reunion.duda, reunion.duda.opciones[n])] });
  assert.equal(elegir(0).duda, undefined);
  assert.equal(fin(elegir(0).guardar()), fin(datos));
  assert.equal(elegir(1).duda, undefined);
  assert.ok(fin(elegir(1).guardar()) > fin(datos));
  const comoTexto = nota(datos, FRASE, { dia: '2026-12-28', anclas: [anclaDe(reunion.duda, null)] });
  assert.equal(comoTexto.duda, undefined);
  assert.equal(fin(comoTexto.guardar()), fin(datos));
});

test('no se pregunta si dice que es más, si es otra cantidad, si pasó tiempo o si ya se deshizo', () => {
  const datos = structuredClone(nota(base, FRASE).guardar());
  for (const [texto, dia] of [
    ['El trabajo de campo se atrasa tres días más.', '2026-12-28'],
    ['El trabajo de campo se atrasa dos días.', '2026-12-28'],
    ['El trabajo de campo se adelanta tres días.', '2026-12-28'],
    [FRASE, '2027-01-04'],
  ]) assert.equal(nota(datos, texto, { dia }).duda, undefined, texto);
  assert.equal(nota(datos, FRASE, { dia: '2026-12-28', repetidos: false }).duda, undefined);
  const deshecho = structuredClone(datos);
  deshecho.macros.find((m) => m.proyectoId === pid && m.nombre === 'Trabajo de campo').fin = fin(base);
  assert.equal(nota(deshecho, FRASE, { dia: '2026-12-28' }).duda, undefined);
});
