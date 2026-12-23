import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { textoADocumento } from './bitacora-richtext.js';
import { actividadAbierta, loQueEsperoDeOtros } from './esperas.js';
import { aplicarLote } from './operaciones/index.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { filasDelPlan } from './notas-plan/filas.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { crearLector } from './notas-plan/lector.js';
import { opcionesDeLoQueSigue } from './notas-plan/lo-que-sigue.js';
import { crearTaller, leerNota, loLeido } from './notas-plan/nota.js';
import { crearPlan } from './notas-plan/plan.js';
import { EQUIPO, esHabil, HOY, PROYECTOS, YO } from './notas-plan/pruebas/plan-de-prueba.js';

const lector = crearLector({ hoy: HOY, esHabil, equipo: EQUIPO, yo: YO });
const plan = crearPlan({ hoy: HOY, esHabil });
const conNota = (id, texto) => plan.conCambios(PROYECTOS[id], lector.leer(PROYECTOS[id], texto));
const finDe = (s, id) => aIso(s.t.find((t) => t.id === id).b);
const opciones = (id, texto) => opcionesDeLoQueSigue({ taller: plan, base: PROYECTOS[id], lecturas: lector.leer(PROYECTOS[id], texto), texto });
const elegir = (texto, { poner: { i, l, t } }) => texto.slice(0, i) + t + texto.slice(i + l);

test('si el campo se atrasa, lo que sigue se corre; la nota puede dejarlo quieto', () => {
  const frase = 'El campo se atrasa una semana porque faltan cuotas.';
  assert.equal(finDe(conNota('unia', frase), 'env'), '2027-01-29');
  const [quieto, ...mas] = opciones('unia', frase);
  assert.equal(quieto.clave, 'quedan');
  assert.equal(mas.length, 0);
  const nueva = elegir(frase, quieto);
  assert.equal(nueva, 'El campo se atrasa una semana porque faltan cuotas, pero lo que sigue se mantiene.');
  const s = conNota('unia', nueva);
  assert.deepEqual([finDe(s, 'campo'), finDe(s, 'lim'), finDe(s, 'env')], ['2026-12-23', '2026-12-29', '2027-01-22']);
  assert.deepEqual(opciones('unia', nueva), []);
});

test('si termina antes, las entregas no se adelantan solas: se ofrece y la nota lo dice', () => {
  const frase = 'El trabajo de campo terminó hoy';
  assert.equal(finDe(conNota('unia', frase), 'env'), '2027-01-22');
  const antes = 'La codificación terminó hoy. Falta avisar a CIE.';
  assert.equal(finDe(conNota('cie', antes), 'env'), '2027-02-12');
  const [igual] = opciones('cie', antes);
  assert.deepEqual([igual.clave, igual.texto], ['igual', 'Lo que sigue también se adelanta 20 días']);
  const nueva = elegir(antes, igual);
  assert.equal(nueva, 'La codificación terminó hoy, y lo que sigue se adelanta igual. Falta avisar a CIE.');
  assert.equal(finDe(conNota('cie', nueva), 'env'), '2027-01-15');
});

test('lo que va a la par y termina después cambia su cierre, no su inicio', () => {
  const base = { ...PROYECTOS.cie, t: [...PROYECTOS.cie.t, { ...PROYECTOS.cie.t[1], id: 'cal', n: 'Control de calidad', c: 'Control de calidad', a: deIso('2026-12-28'), b: deIso('2027-02-01') }] };
  const s = plan.conCambios(base, lector.leer(base, 'La codificación se atrasa una semana y los entregables también.'));
  const cal = s.t.find((t) => t.id === 'cal');
  assert.deepEqual([aIso(cal.a), aIso(cal.b)], ['2026-12-28', '2027-02-08']);
  assert.equal(finDe(s, 'env'), '2027-02-19');
});

test('un encargo corto dice para qué entrega es', () => {
  const de = (texto) => lector.leer(PROYECTOS.unia, texto).filter((x) => x.op.o === 'pend').map((x) => [x.op.r, x.op.q, aIso(x.op.v)]);
  assert.deepEqual(de('Samuel, para el 4 necesito el avance, porque el entregable se termina entregando el 8.'), [['Samuel', 'Avance para la entrega del 8 ene', '2027-01-04']]);
  assert.deepEqual(de('Samuel, para el lunes necesito que me pases la base limpia de regiones, porque se entrega el miércoles'), [['Samuel', 'Base limpia de regiones', '2026-12-28']]);
});

test('nada que ofrecer si no viene nada detrás o si la nota no cambia fechas', () => {
  assert.deepEqual(opciones('unia', 'El envío final pasa al 25 de enero'), []);
  assert.deepEqual(opciones('unia', 'El informe va bien'), []);
});

test('una actividad sin fecha de cierre no se ve vencida y dice hasta cuándo sigue', () => {
  const conClase = { ...PROYECTOS.unia, t: PROYECTOS.unia.t.map((t) => ({ ...t, kind: 'macro', rs: [t.r] })) };
  const campo = (texto) => filasDelPlan(plan.conCambios(conClase, lector.leer(conClase, texto)), { hoy: HOY, dif: plan.dif }).filas.find((f) => f.id === 'campo');
  const abierto = campo('El campo sigue abierto hasta completar las cuotas de regiones.');
  assert.deepEqual([abierto.dice, abierto.tarde], ['Sigue hasta completar las cuotas de regiones', false]);
  assert.match(campo('').dice, /^Vencida/);
});

// ── Guardado, sobre la demo ─────────────────────────────────────────────────
const dia = '2026-12-22';
const data = demoDataset({ hoy: dia });
const pid = data.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const guardar = (datos, texto) => {
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const taller = crearTaller(datos, { hoy: deIso(dia) });
  const r = pedidosDeNota({ data: datos, taller, doc, documento, nota: leerNota(taller, documento.texto, { base: pid }), hoy: deIso(dia) });
  assert.deepEqual(r.fuera, []);
  const hecho = aplicarLote(datos, r.pedidos, { canal: 'interfaz' });
  assert.ok(hecho.ok, JSON.stringify(hecho.errores));
  return hecho.datos;
};
const campoDe = (d) => d.macros.find((m) => m.proyectoId === pid && m.nombre === 'Trabajo de campo');

test('dejarla sin fecha de cierre se guarda, no cuenta como espera de otro y una fecha la cierra', () => {
  const con = guardar(data, 'El trabajo de campo sigue abierto hasta completar las cuotas.');
  assert.ok(actividadAbierta(campoDe(con)));
  assert.equal(campoDe(con).fin, campoDe(data).fin);
  assert.equal(campoDe(con).espera.que, 'completar las cuotas');
  assert.deepEqual(con.bitacora.at(-1).plan.map((c) => [c.que, c.a]), [['abierta', 'completar las cuotas']]);
  assert.equal(loQueEsperoDeOtros(con, dia).length, loQueEsperoDeOtros(data, dia).length);
  const luego = guardar(con, 'El trabajo de campo termina el 20 de enero.');
  assert.ok(!actividadAbierta(campoDe(luego)));
  assert.equal(campoDe(luego).fin, '2027-01-20');
});

test('si la misma nota la deja abierta y luego le pone fecha, queda con fecha', () => {
  const con = guardar(data, 'El trabajo de campo sigue abierto hasta completar las cuotas. El trabajo de campo termina el 20 de enero.');
  assert.ok(!actividadAbierta(campoDe(con)));
  assert.equal(campoDe(con).fin, '2027-01-20');
  const alReves = guardar(data, 'El trabajo de campo termina el 20 de enero. El trabajo de campo sigue abierto hasta completar las cuotas.');
  assert.ok(actividadAbierta(campoDe(alReves)));
});

test('lo que sigue se mantiene: solo se guarda el cambio dicho', () => {
  const con = guardar(data, 'El trabajo de campo se atrasa una semana, pero las entregas se mantienen.');
  const movidas = con.macros.filter((m) => m.proyectoId === pid && m.fin !== data.macros.find((x) => x.id === m.id).fin).map((m) => m.nombre);
  assert.deepEqual(movidas, ['Trabajo de campo']);
});

test('un punto escrito por alguien encabeza lo que se decide de él', () => {
  const taller = crearTaller(data, { hoy: deIso(dia) });
  const temas = ['Reforzar Lima Sur o mover el cierre'];
  const de = (texto) => leerNota(taller, texto, { base: pid, temas }).lecturas.map(loLeido).filter((op) => op.o !== 'sobre').map((op) => [op.o, op.q]);
  assert.deepEqual(de('Reforzar Lima Sur o mover el cierre: se contratan dos encuestadores más'), [['dec', 'Se contratan dos encuestadores más']]);
  assert.deepEqual(de('Reforzar Lima Sur o mover el cierre: se contratan dos encuestadores. El trabajo de campo se atrasa una semana.'), [['mover', undefined], ['dec', 'Se contratan dos encuestadores']]);
  assert.deepEqual(de('Reforzar Lima Sur o mover el cierre: el trabajo de campo pasa al 20 de enero.').map(([o]) => o), ['fin']);
  assert.deepEqual(de('Reforzar Lima Sur o mover el cierre: '), []);
});
