// Qué tan bien lee la app las notas, en distintas situaciones y dimensiones.
// Las notas de prueba las escribió alguien que no conocía las reglas del lector,
// cada una con lo que entendería una persona del equipo.
//
// La mitad "dev" sirve para corregir las reglas y la "reserva" solo se mide: es
// la que dice cómo le irá con una nota nueva. Al corregir mirando la reserva
// deja de servir, así que --ver no la muestra.
//
// Uso: npm run evaluar:notas -- [dev|reserva|todo] [--ver] [--situacion atraso]
//        [--notas notas.jsonl --planes cartera.js]
import process from 'node:process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { agrupar, aIso, crearEvaluador, esReserva, resumir } from '../src/lib/notas-plan/pruebas/evaluar.js';

const args = process.argv.slice(2);
const opcion = (nombre) => { const i = args.indexOf(`--${nombre}`); return i < 0 ? null : args[i + 1]; };
const lote = ['dev', 'reserva', 'todo'].find((x) => args.includes(x)) ?? 'todo';
const situacion = opcion('situacion');
const notas = readFileSync(opcion('notas') ?? new URL('../src/lib/notas-plan/pruebas/notas-de-evaluacion.jsonl', import.meta.url), 'utf8')
  .trim().split('\n').map((x) => JSON.parse(x))
  .filter((x) => lote === 'todo' || (lote === 'reserva') === esReserva(x))
  .filter((x) => !situacion || x.s === situacion);
const planes = opcion('planes');
const evaluador = crearEvaluador(planes ? (await import(pathToFileURL(planes).href)).carteraDePrueba() : undefined);
const resultados = notas.map((x) => evaluador.evaluar(x));

const barra = (por) => '█'.repeat(Math.round((por ?? 0) / 5)).padEnd(20, '░');
const linea = (nombre, { bien, total, por }) => console.log(`  ${nombre.padEnd(26)} ${barra(por)} ${total ? `${String(por).padStart(5)} %` : '  sin casos'}  ${bien} de ${total}`);
const NOMBRES = { detecta: 'Se da cuenta', actividad: 'Qué actividad es', tipo: 'Qué pasó', cuando: 'Para cuándo', quien: 'Quién', proyecto: 'En qué otro proyecto', noInventa: 'No inventa' };

const total = resumir(resultados);
console.log(`\n${total.notas} notas (${lote})\n`);
linea('Completas y bien', total.enteras);
linea('A medias', total.nota);
linea('Cambian algo no dicho', total.muevenMal);
linea('Proponen algo no dicho', total.proponenMal);
const preguntas = resultados.map((r) => evaluador.preguntas(r.nota).length);
console.log(`  Preguntas antes de cambiar el plan: ${preguntas.reduce((a, b) => a + b, 0)}, en ${preguntas.filter(Boolean).length} notas`);
console.log('\nPor dimensión');
for (const [clave, valor] of Object.entries(total.dimensiones)) linea(NOMBRES[clave], valor);
for (const [titulo, clave] of [['Por situación', (x) => x.s], ['Por forma de escribir', (x) => x.f]]) {
  console.log(`\n${titulo} (completas y bien)`);
  for (const [nombre, r] of agrupar(resultados, clave)) linea(nombre, r.enteras);
}

if (args.includes('--ver')) {
  const dia = (v) => (Number.isFinite(v) ? aIso(v) : v ?? '');
  const corto = (x) => [x.q, x.p, [].concat(x.as?.length ? x.as : x.a ?? x.i ?? []).join(' o '), [].concat(x.r ?? []).join(' y '), dia(x.v), x.k && `"${x.k}"`].filter(Boolean).join(' ');
  for (const r of resultados.filter((x) => !x.bien && !esReserva(x.nota))) {
    console.log(`\n${r.nota.id}${r.muevenMal.length ? ' (propone algo no dicho)' : ''}: ${r.nota.t}`);
    console.log(`  se espera: ${r.items.map((q) => corto(q.x)).join('; ') || 'nada'}`);
    console.log(`  se lee:    ${r.leido.map(corto).join('; ') || 'nada'}`);
  }
}
