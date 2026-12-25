import assert from 'node:assert/strict';
import test from 'node:test';
import { demoDataset } from './demo-dataset.js';
import { fraseDeEspera } from './espera-de-respuesta.js';
import { deIso } from './notas-plan/dias.js';
import { crearTaller, leerNota, loLeido } from './notas-plan/nota.js';

const hoy = '2026-12-23';
const data = demoDataset({ hoy });
const taller = crearTaller(data, { hoy: deIso(hoy) });
const pid = data.proyectos[0].id;

test('una respuesta que dice que falta algo de fuera se vuelve una espera con su qué y de quién (S7)', () => {
  for (const [dicho, q] of [
    ['Esperamos la base del cliente desde el lunes', 'Base'], ['El cliente todavía no manda los contactos', 'Contactos'], ['Falta que el cliente apruebe el cuestionario', 'Cuestionario'],
  ]) {
    const frase = fraseDeEspera(taller, pid, dicho);
    assert.ok(frase, dicho);
    const op = leerNota(taller, frase, { base: pid }).lecturas.map(loLeido).find((x) => x.o === 'espera');
    assert.deepEqual([op.q, op.de], [q, data.proyectos[0].cliente], frase);
  }
});

test('sin una espera clara no se ofrece, y lo que ya se espera tampoco (S7)', () => {
  assert.equal(fraseDeEspera(taller, pid, 'Estamos con dudas en la codificación'), null);
  assert.equal(fraseDeEspera(taller, pid, ''), null);
  assert.equal(fraseDeEspera(taller, pid, `Falta ${taller.de(pid).base.e[0].n}`), null);
});
