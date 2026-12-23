import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { textoADocumento } from './bitacora-richtext.js';
import { registroDeDecisiones } from './decisiones.js';
import { modoDeSeccion, seccionDeModo } from './modos-bitacora.js';
import { aplicarLote } from './operaciones/index.js';
import { detrasDeLaFecha } from './notas-plan/detras.js';
import { conDia, corta, deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { alCorrerBarra, alCorrerCapsula, duracion, fechaAlLado, fechaComo, otraActividad } from './notas-plan/edicion.js';
import { cifrasDelPlan, decisionesDelProyecto, filasDelPlan, ventanaDelPlan } from './notas-plan/filas.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { cambiosDe, crearTaller, leerNota } from './notas-plan/nota.js';

const HOY = '2026-12-22';
const hoy = deIso(HOY);
const data = demoDataset({ hoy: HOY });
const pid = data.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const taller = crearTaller(data, { hoy });
const obra = taller.de(pid);
const actividad = (nombre) => obra.base.t.find((t) => t.n === nombre);
const leer = (texto) => leerNota(taller, texto, { base: pid });
const planCon = (texto) => taller.conCambios(obra.base, cambiosDe(leer(texto), pid));
const poner = (texto, { i, l, t }) => texto.slice(0, i) + t + texto.slice(i + l);
const guardar = (texto, datos = data) => {
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const t = crearTaller(datos, { hoy });
  const hecho = aplicarLote(datos, pedidosDeNota({ data: datos, taller: t, doc, documento, nota: leerNota(t, documento.texto, { base: pid }), hoy }).pedidos, { canal: 'interfaz' });
  assert.ok(hecho.ok, JSON.stringify(hecho.errores));
  return hecho.datos;
};

test('las filas muestran lo que se corre, desde dónde, y la fecha final', () => {
  const plan = planCon('El trabajo de campo se atrasa cinco días');
  const { filas } = filasDelPlan(plan, { hoy, dif: taller.dif });
  const fila = filas.find((f) => f.n === 'Trabajo de campo');
  assert.deepEqual([corta(fila.b0), corta(fila.b), fila.corrida, fila.estado], ['15 ene', '22 ene', 5, 'curso']);
  assert.ok(filas.findIndex((f) => f.tipo === 'espera') > filas.findLastIndex((f) => f.tipo === 'macro'));
  assert.equal(cifrasDelPlan(plan, obra.plan, taller).corrida, 5);
  const ventana = ventanaDelPlan(filas, { hoy });
  assert.ok(filas.every((f) => f.tipo !== 'macro' || f.b < ventana.hasta));
  // Dar por terminado algo que venció no mueve la escala bajo lo que se lee.
  const { filas: sinRevision } = filasDelPlan(planCon('Terminamos la revisión del instrumento'), { hoy, dif: taller.dif });
  assert.equal(ventanaDelPlan(sinRevision, { hoy, planDeHoy: obra.plan }).desde, ventana.desde);
  // Un paso se ve en su macro y tiene fila propia solo si la nota lo nombra.
  const paso = obra.base.t.find((t) => t.kind === 'micro' && t.madre && !t.hecho);
  assert.ok(!filas.some((f) => f.id === paso.id));
  assert.ok(filasDelPlan(plan, { hoy, dif: taller.dif, tocadas: new Set([paso.id]) }).filas.some((f) => f.id === paso.id));
});

test('arrastrar una barra escribe la frase y seguir arrastrando la corrige', () => {
  const campo = actividad('Trabajo de campo');
  const correr = (texto, iso) => alCorrerBarra({ nota: leer(texto), pid, actividad: campo, dia: deIso(iso), hoy, dif: taller.dif });
  const { agrega } = correr('', '2027-01-20');
  assert.equal(agrega, 'El trabajo de campo pasa al 20 de enero');
  assert.equal(poner(agrega, correr(agrega, '2027-01-25')), 'El trabajo de campo pasa al 25 de enero');
  const dias = 'El trabajo de campo se atrasa cinco días por la lluvia';
  assert.equal(poner(dias, correr(dias, '2027-01-19')), 'El trabajo de campo se atrasa 2 días por la lluvia');
  assert.equal(correr('', '2027-01-15'), null);
  // De vuelta a su fecha, o antes: la frase pasa a decir la fecha y ahí se corrige.
  const vuelta = poner(dias, correr(dias, '2027-01-15'));
  assert.equal(vuelta, 'El trabajo de campo pasa al 15 de enero por la lluvia');
  assert.equal(poner(vuelta, correr(vuelta, '2027-01-12')), 'El trabajo de campo pasa al 12 de enero por la lluvia');
  const alReves = 'Necesitamos cinco días más para el trabajo de campo';
  assert.equal(poner(alReves, correr(alReves, '2027-01-13')), 'El trabajo de campo pasa al 13 de enero');
});

test('las cápsulas se reemplazan como estaban escritas', () => {
  assert.equal(fechaComo('27 ene', deIso('2027-01-28')), '28 ene');
  assert.equal(fechaComo('el lunes', deIso('2027-01-28')), '28 de enero');
  assert.deepEqual([duracion(1), duracion(3), duracion(2, { sem: true }), duracion(2, { mas: 'mas' })], ['1 día', '3 días', '2 semanas', '2 días más']);
  assert.equal(poner('La supervisión sigue', otraActividad('La supervisión sigue', { i: 3, l: 11 }, 'Trabajo de campo')), 'El trabajo de campo sigue');
  const texto = 'Carla prepara la guía para el viernes';
  const fecha = leer(texto).capsulas.find((c) => c.k === 'fec');
  assert.equal(poner(texto, alCorrerCapsula(fecha, 'viernes', 1, taller)), `Carla prepara la guía para el ${fechaComo('', taller.mas(fecha.v, 1))}`);
  assert.equal(fechaAlLado(texto, fecha, { corta, conDia }).texto, corta(fecha.v));
  // El día ya está escrito: solo falta el mes.
  const conNumero = 'El trabajo de campo termina el 28';
  assert.equal(fechaAlLado(conNumero, leer(conNumero).capsulas.find((c) => c.k === 'fec'), { corta, conDia }).texto, 'ene');
});

test('detrás de una fecha están las notas que la movieron, con su porqué', () => {
  const uno = guardar('El trabajo de campo se atrasa cinco días porque falta la autorización. Carla prepara la guía de campo para el viernes.');
  const dos = guardar('El trabajo de campo termina el 26 de enero', uno);
  const campo = dos.macros.find((m) => m.proyectoId === pid && m.nombre === 'Trabajo de campo');
  const detras = detrasDeLaFecha(dos, { kind: 'macro', ref: campo.id });
  assert.deepEqual(detras.slice(0, 2).map((x) => [x.frase, x.cambios[0].de, x.cambios[0].a]), [
    ['El trabajo de campo termina el 26 de enero', '2027-01-22', '2027-01-26'],
    ['El trabajo de campo se atrasa cinco días porque falta la autorización', '2027-01-15', '2027-01-22'],
  ]);
  // Lo que nació en la nota también lleva a ella.
  const guia = dos.micros.find((m) => m.nombre === 'Preparar la guía de campo');
  assert.equal(detrasDeLaFecha(dos, { kind: 'micro', ref: guia.id })[0].frase, 'Carla prepara la guía de campo para el viernes');
});

test('una decisión escrita como cualquier frase llega al registro y al plan', () => {
  const despues = guardar('Decidimos ampliar la muestra. Bruno revisa los filtros para el 5 de enero.');
  const nueva = registroDeDecisiones(despues).find((d) => /ampliar la muestra/i.test(d.texto));
  assert.equal(nueva.texto, 'Ampliar la muestra');
  assert.equal(nueva.origen, 'nota');
  assert.deepEqual(decisionesDelProyecto(despues, pid, { desde: hoy - 7, deIso }).map((d) => d.n), ['Ampliar la muestra']);
});

test('Notas abre en Escribir, y con una entrada o un proyecto, en las notas', () => {
  assert.equal(seccionDeModo(null), 'escribir');
  assert.equal(seccionDeModo(null, { conFiltro: true }), 'notas');
  assert.equal(seccionDeModo('escribir', { conFiltro: true }), 'escribir');
  for (const modo of ['escribir', 'diario', 'lecciones']) assert.equal(modoDeSeccion(seccionDeModo(modo)), modo);
  // Los enlaces guardados a Seguimiento llegan a las notas, con lo pendiente al lado.
  assert.equal(seccionDeModo('pendientes'), 'notas');
});
