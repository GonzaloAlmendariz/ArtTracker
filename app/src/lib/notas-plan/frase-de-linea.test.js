import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from '../demo-dataset.js';
import { diaPorProyecto } from '../reporte-del-dia.js';
import { deIso } from './dias.js';
import { anclasDeLinea, fraseDeLinea, lineaEscrita } from './frase-de-linea.js';
import { crearTaller, leerNota } from './nota.js';

const HOY = '2026-12-22';
const data = demoDataset({ hoy: HOY, conReporte: true });
const taller = crearTaller(data, { hoy: deIso(HOY) });
const nombreDe = (id) => (id === 'bruno' ? 'Bruno' : null);

function leida(codigo, linea) {
  const texto = `${codigo}:\n${linea.frase}`;
  const opciones = { base: null, aparte: true, aclarar: true };
  const anclas = [];
  for (let n = 0; n < 3; n += 1) anclas.push(...anclasDeLinea(leerNota(taller, texto, { ...opciones, anclas }), { desde: codigo.length + 2, hasta: texto.length, ...linea }));
  return leerNota(taller, texto, { ...opciones, anclas }).lecturas.map((x) => x.op).filter((op) => op.o !== 'sobre');
}

const CASOS = [
  { avance: 'terminada', motivo: 'Todo bien', mueve: 'hecho' },
  { avance: 'reprogramada', motivo: 'Pasa al jueves; el local no estuvo disponible.', mueve: 'fin' },
  { avance: 'reprogramada', motivo: 'Pasa al 7 de enero', mueve: 'fin' },
  { avance: 'reprogramada', a: '2026-12-28', motivo: 'El local no estuvo disponible', mueve: 'fin' },
  { avance: 'avance', motivo: 'Prueba con 10 casos' },
  { avance: 'nada' },
  { avance: 'trabada', motivo: 'Falta la base' },
];
test('la línea del equipo mueve su actividad y no pregunta cuál es', () => {
  let cuantas = 0;
  for (const p of data.proyectos) {
    for (const t of taller.de(p.id)?.base.t.filter((x) => !x.hecho) ?? []) {
      for (const { mueve, ...caso } of CASOS) {
        const ops = leida(p.codigo, fraseDeLinea({ que: 'reportado', clave: t.id, nombre: t.n, quienes: ['bruno'], ...caso }, { nombreDe }));
        assert.deepEqual(ops.map((op) => [op.o, op.t]), mueve ? [[mueve, t.id]] : [], `${caso.avance}: ${t.n}`);
        cuantas += 1;
      }
    }
  }
  assert.ok(cuantas > 60);
});

test('lo que el plan ya tiene se cuenta sin volver a aplicarlo', () => {
  const t = taller.de(data.proyectos[0].id).base.t.find((x) => !x.hecho);
  const { codigo } = data.proyectos[0];
  for (const c of [{ que: 'hecha' }, { que: 'fecha', a: '2027-01-20', motivo: 'Falta la autorización' }, { que: 'entregado', dato: 'Devuelto con comentarios' }, { que: 'entregado', dato: 'Versión 2 recibida', quienes: ['bruno'] }]) {
    assert.deepEqual(leida(codigo, fraseDeLinea({ nombre: t.n, ...c }, { nombreDe })), [], c.que);
  }
  const yaHecha = fraseDeLinea({ que: 'reportado', avance: 'terminada', clave: t.id, nombre: t.n }, { cambia: () => false });
  assert.equal(yaHecha.cambio, null);
});

test('cada línea dice lo que pasó con sus palabras', () => {
  const frase = (c) => fraseDeLinea(c, { nombreDe }).frase;
  const de = { que: 'reportado', clave: 'macro:x', nombre: 'Capacitación de supervisores', quienes: ['bruno'] };
  assert.equal(frase({ ...de, avance: 'terminada' }), 'Bruno terminó la capacitación de supervisores.');
  assert.equal(frase({ ...de, avance: 'reprogramada', motivo: 'Pasa al jueves; el local no estuvo disponible' }), 'La capacitación de supervisores pasa al jueves: el local no estuvo disponible.');
  assert.equal(frase({ ...de, avance: 'reprogramada', motivo: 'Faltó gente' }), 'La capacitación de supervisores se reprograma: faltó gente.');
  assert.equal(frase({ ...de, avance: 'trabada', motivo: 'Falta la base' }), 'La capacitación de supervisores queda en espera: falta la base.');
  assert.equal(frase({ ...de, nombre: 'Elaborar la guía', avance: 'terminada' }), 'Bruno terminó de elaborar la guía.');
  assert.equal(frase({ ...de, clave: 'compromiso-1', nombre: 'Carla envía la base', avance: 'trabada', motivo: 'Falta la muestra' }), 'Carla envía la base: falta la muestra.');
});

test('la línea se apaga con su frase y vuelve si se borra', () => {
  const c = { que: 'reportado', avance: 'terminada', clave: 'macro:x', nombre: 'Trabajo de campo', quienes: ['bruno'] };
  const { frase } = fraseDeLinea(c, { nombreDe });
  assert.equal(lineaEscrita(c, frase, { textos: [`Otra cosa.\n${frase}`] }), true);
  assert.equal(lineaEscrita(c, frase, { textos: ['@[Bruno](persona:bruno) terminó el trabajo de campo.'] }), true);
  assert.equal(lineaEscrita(c, frase, { textos: ['Otra cosa.'], puestas: new Set([frase]) }), false);
  // Retocada sigue siendo la suya; escrita a mano, si dice con claridad qué pasó.
  assert.equal(lineaEscrita(c, frase, { textos: ['Bruno terminó hoy el trabajo de campo.'], puestas: new Set([frase]) }), true);
  assert.equal(lineaEscrita(c, frase, { textos: ['Se habló del trabajo de campo.'] }), false);
  assert.equal(lineaEscrita(c, frase, { lecturas: [{ op: { o: 'hecho', t: 'macro:x' } }] }), true);
  assert.equal(lineaEscrita(c, frase, { lecturas: [{ op: { o: 'sobre', t: 'macro:x' } }] }), false);
});

test('el reporte del día trae la actividad de cada línea del equipo', () => {
  const reportadas = diaPorProyecto(data, { fecha: HOY }).flatMap((f) => f.paso).filter((c) => c.que === 'reportado' && c.avance !== 'extra');
  assert.ok(reportadas.length && reportadas.every((c) => c.clave));
});
