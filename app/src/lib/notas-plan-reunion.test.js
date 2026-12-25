import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { textoADocumento } from './bitacora-richtext.js';
import { registroDeDecisiones } from './decisiones.js';
import { sesionesDeEstatus } from './reuniones.js';
import { aplicarLote } from './operaciones/index.js';
import { calendarioDe } from './notas-plan/desde-datos.js';
import { aIso, corta, crearCalendario, deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { cifrasDelPlan, filasDelPlan } from './notas-plan/filas.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { crearTaller, fraseDeTerminada, leerNota, loLeido } from './notas-plan/nota.js';
import { cambiosDesdeReunion, planEntonces, reunionEnCurso, reunionParticularEnCurso } from './notas-plan/reunion.js';

const HOY = '2026-12-22';
const hoy = deIso(HOY);
const data = demoDataset({ hoy: HOY, conReunion: true });
const pid = data.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const { dif } = crearCalendario(calendarioDe(data));
const guardarEn = (datos, texto, reunion) => {
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const taller = crearTaller(datos, { hoy });
  const hecho = aplicarLote(datos, pedidosDeNota({ data: datos, taller, doc, documento, nota: leerNota(taller, documento.texto, { base: pid }), hoy, reunion }).pedidos, { canal: 'interfaz' });
  assert.ok(hecho.ok, JSON.stringify(hecho.errores));
  return hecho.datos;
};

test('la reunión parte de cómo estaba el plan en la anterior', () => {
  const { anterior, enMarcha, orden, conNota } = reunionEnCurso(data, { hoy: HOY });
  assert.equal(anterior.fecha, '2026-12-17');
  assert.ok(enMarcha.includes(pid));
  assert.deepEqual(orden.slice(0, enMarcha.length), enMarcha);
  assert.equal(conNota.size, 0);

  const antes = planEntonces(data, pid, anterior);
  const campo = [...antes.values()].find((x) => x.nombre === 'Trabajo de campo');
  assert.deepEqual([corta(campo.b), corta(campo.ahora.b)], ['15 ene', '20 ene']);

  // Las barras y la fecha final se cuentan desde esa reunión, no desde hoy.
  const taller = crearTaller(data, { hoy });
  const { plan } = taller.de(pid);
  const fila = filasDelPlan(plan, { hoy, dif, antes }).filas.find((f) => f.n === 'Trabajo de campo');
  assert.deepEqual([corta(fila.b0), corta(fila.b), fila.corrida], ['15 ene', '20 ene', 3]);
  assert.equal(filasDelPlan(plan, { hoy, dif }).filas.find((f) => f.n === 'Trabajo de campo').corrida, 0);
  assert.equal(cifrasDelPlan(plan, plan, { dif, antes }).corrida, cambiosDesdeReunion(data, pid, anterior, { aIso, dif }).corrida);
});

test('lo que cambió desde la reunión: las fechas primero y sin repetir las micros que siguieron a su macro', () => {
  const { anterior } = reunionEnCurso(data, { hoy: HOY });
  const { cambios } = cambiosDesdeReunion(data, pid, anterior, { aIso, dif });
  const { id: _id, guardado, ...primero } = cambios[0];
  assert.ok(guardado);
  assert.deepEqual(primero, { que: 'fecha', kind: 'macro', nombre: 'Trabajo de campo', de: '2027-01-15', a: '2027-01-20', corrida: 3, motivo: 'El campo se atrasa porque faltan encuestadores en Lima Sur' });
  assert.equal(new Set(cambios.map((c) => c.nombre)).size, cambios.length);
  assert.deepEqual(cambiosDesdeReunion(data, pid, null, { aIso, dif }).cambios, []);
  // Una decisión escrita antes de que las notas movieran el plan también cuenta.
  const otro = data.proyectos.find((p) => p.codigo === 'DIG-2026').id;
  assert.deepEqual(cambiosDesdeReunion(data, otro, anterior, { aIso, dif }).cambios, [
    { que: 'decision', texto: 'Se aprueba ampliar la muestra a 1200 casos para mayor precisión.' },
    { que: 'pendiente', nombre: 'Preparar la presentación de avances', de: 'Carla' },
  ]);
});

test('una nota de la reunión queda en la sesión y no cuenta como cambio de esa misma reunión', () => {
  const reunion = { id: 'reu-hoy', fecha: HOY };
  const con = guardarEn(data, 'El trabajo de campo se atrasa dos días. Se decidió ampliar la muestra en Cusco.', reunion);
  const sesion = sesionesDeEstatus(con)[0];
  assert.deepEqual([sesion.id, sesion.fecha, sesion.proyectoIds], ['reu-hoy', HOY, [pid]]);
  assert.equal(sesion.notas[0].tipo, 'reunion');
  const { anterior, conNota } = reunionEnCurso(con, { id: 'reu-hoy', hoy: HOY });
  assert.equal(anterior.fecha, '2026-12-17');
  assert.ok(conNota.has(pid));
  assert.equal(planEntonces(con, pid, sesion).size, 0);
  // La decisión tomada en la reunión llega al registro, como las demás.
  assert.ok(registroDeDecisiones(con).some((d) => /ampliar la muestra en Cusco/i.test(JSON.stringify(d))));
});

test('se recorren los proyectos del equipo; los de otros quedan al final', () => {
  const persona = (id, extra) => ({ id, nombre: id, estado: 'activo', ...extra });
  const proyecto = (id) => ({ id, codigo: id, nombre: id, estado: 'ejecucion', fechaAprobacion: '2026-06-01', entregables: [] });
  const equipo = {
    ajustes: { miResponsableId: 'yo' },
    gruposEquipo: [{ id: 'g1', nombre: 'Uno', jefeId: 'yo' }, { id: 'g2', nombre: 'Dos', jefeId: 'jefa' }],
    responsables: [persona('jefa'), persona('yo', { grupoId: 'g1', jefeId: 'jefa' }), persona('otra', { grupoId: 'g2' })],
    proyectos: [proyecto('ajeno'), proyecto('propio')],
    macros: [{ id: 'm1', proyectoId: 'ajeno', nombre: 'A', responsableIds: ['otra'] }, { id: 'm2', proyectoId: 'propio', nombre: 'B', responsableIds: ['yo'] }],
    micros: [], bitacora: [],
  };
  const { enMarcha, orden } = reunionEnCurso(equipo, { hoy: HOY });
  assert.deepEqual(enMarcha, ['propio']);
  assert.deepEqual(orden, ['propio', 'ajeno']);
});

test('cada fila dice con palabras cómo va, y el plan avisa si pasa de la fecha final', () => {
  const taller = crearTaller(data, { hoy });
  const { plan } = taller.de(pid);
  const dice = (nombre) => filasDelPlan(plan, { hoy, dif }).filas.find((f) => f.n === nombre)?.dice;
  assert.equal(dice('Trabajo de campo'), 'Sigue hasta completar las cuotas de Lima Sur');
  assert.equal(dice('Revisión del instrumento'), 'Vencida hace 6 días');
  assert.match(dice('Supervisión de campo'), /^Empieza el \d+ \w+$/);
  assert.equal(cifrasDelPlan(plan, plan, { dif }).sePasa, 0);
  const corto = { ...plan, final: Math.max(...plan.t.map((t) => t.b)) - 7 };
  assert.ok(cifrasDelPlan(corto, corto, { dif }).sePasa > 0);
});

test('marcar una actividad escribe una frase que se entiende, se llame como se llame', () => {
  const taller = crearTaller(data, { hoy });
  for (const { id } of taller.proyectos) {
    for (const t of taller.de(id).base.t.filter((x) => !x.hecho)) {
      const { lecturas } = leerNota(taller, fraseDeTerminada(taller, id, t), { base: id });
      assert.ok(lecturas.map(loLeido).some((op) => op.t === t.id && ['hecho', 'hechop'].includes(op.o)), `${t.n}: ${fraseDeTerminada(taller, id, t)}`);
    }
  }
});

test('una reunión sobre un tema recorre solo sus proyectos y conserva su título', () => {
  const [a, b, c] = data.proyectos;
  const propuesta = { titulo: 'Con el cliente', fecha: HOY, proyectoIds: [b.id, a.id] };
  const nueva = reunionParticularEnCurso(data, { id: 'reu-x', propuesta });
  assert.deepEqual([nueva.titulo, nueva.orden, nueva.anterior, nueva.conNota.size], ['Con el cliente', [b.id, a.id], null, 0]);
  const con = { ...data, bitacora: [...data.bitacora, { id: 'n', tipo: 'reunion', reunionId: 'reu-x', titulo: 'Con el cliente', proyectoId: c.id, fecha: HOY, texto: 'Muestra: lista' }] };
  const sigue = reunionParticularEnCurso(con, { id: 'reu-x', propuesta: null });
  assert.deepEqual([sigue.titulo, sigue.orden, [...sigue.conNota], sigue.escrito], ['Con el cliente', [c.id], [c.id], 'Muestra: lista']);
});
