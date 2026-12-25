// Lo que pregunta el reporte del día: de qué proyecto es (D3) y lo que termina hoy (D5).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { proyectosProbables } from './de-que-proyecto.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { crearTaller, leerNota } from './notas-plan/nota.js';
import { HOY, carteraDePrueba } from './notas-plan/pruebas/planes-de-evaluacion.js';
import { diaPorProyecto } from './reporte-del-dia.js';
import { TOPE, dejadasIgual, dejarIgual, lineaDeOtroDia, lineaDeTermino, terminaHoy, yaSeConto } from './termina-hoy.js';

const hoy = deIso(HOY);
const tallerDe = (data) => crearTaller(data, { hoy });

test('el proyecto probable acierta en las notas de prueba y calla sin ventaja (D3)', () => {
  const taller = tallerDe(carteraDePrueba());
  const notas = readFileSync(new URL('./notas-plan/pruebas/notas-de-evaluacion.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const marcadas = notas.map((n) => ({ n, r: proyectosProbables(n.t, taller) })).filter(({ r }) => r.probable);
  assert.ok(marcadas.length / notas.length > 0.6);
  assert.ok(marcadas.filter(({ n, r }) => r.probable === n.p).length / marcadas.length > 0.95);
  const vaga = proyectosProbables('Se conversó con el equipo.', taller);
  assert.equal(vaga.probable, null);
  assert.equal(vaga.orden.length, taller.proyectos.length);
});

// Una actividad y dos entregables que terminan hoy.
function conTerminos() {
  const data = structuredClone(carteraDePrueba());
  const p = data.proyectos[0];
  const m = data.macros.find((x) => x.proyectoId === p.id && x.fin > HOY && x.estado !== 'hecha');
  Object.assign(m, { fin: HOY, inicio: m.inicio > HOY ? HOY : m.inicio });
  data.micros = data.micros.filter((x) => x.macroId !== m.id);
  p.entregables = [
    { id: 'int', nombre: 'Matriz de consistencia', fecha: HOY, estado: 'pendiente', clase: 'interno' },
    { id: 'cli', nombre: 'Ficha técnica', fecha: HOY, estado: 'pendiente', clase: 'cliente' },
  ];
  return { data, p, m };
}

test('lo que termina hoy: primero lo del cliente, y cada respuesta se lee sola (D5)', () => {
  const { data, p, m } = conTerminos();
  const taller = tallerDe(data);
  const filas = diaPorProyecto(data, { fecha: HOY });
  const lista = terminaHoy({ filas, fecha: HOY, taller });
  assert.ok(lista.length <= TOPE);
  assert.deepEqual(lista.slice(0, 2).map((x) => x.id), ['cli', 'int']);
  const act = lista.find((x) => x.t === `macro:${m.id}`);
  assert.ok(act);
  assert.equal(leerNota(taller, lineaDeTermino(act, taller).frase, { base: p.id }).lecturas.some((x) => (x.op.c ?? x.op).t === act.t), true);

  const linea = lineaDeOtroDia(lista[0], taller.mas(hoy, 3), taller);
  const nota = leerNota(taller, linea.frase, { base: p.id, aclarar: true });
  const op = nota.lecturas.map((x) => x.op.c ?? x.op).find((x) => x.o === 'ent');
  assert.deepEqual([op?.id, op && aIso(op.v)], [lista[0].ent, aIso(taller.mas(hoy, 3))]);
});

test('lo ya contado y lo que se deja igual no se vuelven a preguntar (D5)', () => {
  const { data, p } = conTerminos();
  const taller = tallerDe(data);
  const filas = diaPorProyecto(data, { fecha: HOY });
  const [x] = terminaHoy({ filas, fecha: HOY, taller });
  const nota = (t) => leerNota(taller, t, { base: p.id, aclarar: true });
  assert.equal(yaSeConto(x, { nota: nota('Se avisó al cliente.'), guardadas: [], filas }), false);
  assert.equal(yaSeConto(x, { nota: nota('La ficha técnica ya casi está.'), guardadas: [], filas }), true);
  assert.equal(yaSeConto(x, { nota: null, guardadas: [{ proyectoId: p.id, texto: 'Se envió la ficha técnica.' }], filas }), true);
  const caja = new Map();
  const donde = { getItem: (k) => caja.get(k) ?? null, setItem: (k, v) => caja.set(k, v) };
  dejarIgual(HOY, x.id, donde);
  assert.deepEqual(dejadasIgual(HOY, donde), [x.id]);
  assert.deepEqual(dejadasIgual('2026-12-23', donde), []);
});
