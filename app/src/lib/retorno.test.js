import test from 'node:test';
import assert from 'node:assert/strict';
import { apilar, destacarDeRuta, etiquetaDeRuta, leerPila, lugarDeRuta, pilaAlLlegar, TOPE_RETORNO } from './retorno.js';

const proyectos = [{ id: 'p-1', codigo: 'SAT-2026', nombre: 'Encuesta' }];

test('la etiqueta nombra la sección y el proyecto', () => {
  assert.equal(etiquetaDeRuta('/panorama/vista-general?modo=mio', proyectos), 'Todos los proyectos');
  assert.equal(etiquetaDeRuta('/proyectos/p-1/cronograma', proyectos), 'Gantt de SAT-2026');
  assert.equal(etiquetaDeRuta('/proyectos/p-9/cronograma', proyectos), 'Gantt');
  assert.equal(etiquetaDeRuta('/cualquier-cosa', proyectos), 'la vista anterior');
});

test('un filtro no cambia el lugar; otra sección o proyecto sí', () => {
  assert.equal(lugarDeRuta('/panorama/estado-alertas?modo=proyecto'), lugarDeRuta('/panorama/estado-alertas'));
  assert.notEqual(lugarDeRuta('/proyectos/p-1/cronograma'), lugarDeRuta('/proyectos/p-2/cronograma'));
  assert.notEqual(lugarDeRuta('/proyectos/p-1/cronograma'), lugarDeRuta('/proyectos/p-1/ficha'));
});

test('saltos seguidos se apilan y se vuelve paso a paso, con tope', () => {
  let pila = [];
  pila = apilar(pila, { origen: '/panorama/vista-general', etiqueta: 'Todos los proyectos', destino: '/proyectos/p-1/cronograma' });
  pila = apilar(pila, { origen: '/proyectos/p-1/cronograma', etiqueta: 'Cronograma de SAT-2026', destino: '/proyectos/p-1/insumos-entregables' });
  assert.equal(pila.length, 2);
  assert.equal(pila.at(-1).origen, '/proyectos/p-1/cronograma');
  for (let i = 0; i < 10; i += 1) pila = apilar(pila, { origen: `/o${i}`, etiqueta: 'x', destino: '/panorama/vista-general' });
  assert.equal(pila.length, TOPE_RETORNO);
});

test('cambiar de sección por cuenta propia vacía la pila; un filtro en el destino no', () => {
  const pila = apilar([], { origen: '/panorama/vista-general', etiqueta: 'Todos los proyectos', destino: '/proyectos/p-1/cronograma' });
  assert.equal(pilaAlLlegar(pila, '/proyectos/p-1/cronograma').length, 1);
  assert.equal(pilaAlLlegar(pila, '/proyectos/p-1/cronograma?importar=1').length, 1);
  assert.deepEqual(pilaAlLlegar(pila, '/equipo/integrantes'), []);
  assert.deepEqual(pilaAlLlegar(pila, '/proyectos/p-2/cronograma'), []);
  assert.equal(pilaAlLlegar(pila, '/equipo/integrantes', { esSalto: true }).length, 1);
});

test('si el destino corrige el salto a otra sección, la pila sigue con el nuevo destino', () => {
  const pila = apilar([], { origen: '/panorama/estado-alertas', etiqueta: 'Alertas', destino: '/proyectos/p-1/roles' });
  const corregida = pilaAlLlegar(pila, '/proyectos/p-1/ficha', { esSalto: true });
  assert.equal(corregida.length, 1);
  assert.equal(corregida[0].lugarDestino, lugarDeRuta('/proyectos/p-1/ficha'));
  assert.equal(pilaAlLlegar(corregida, '/proyectos/p-1/ficha?modo=x').length, 1);
  assert.equal(pilaAlLlegar(pila, '/proyectos/p-1/roles', { esSalto: true }), pila);
});

test('la pila guardada rota se ignora', () => {
  const almacen = (valor) => ({ getItem: () => valor });
  assert.deepEqual(leerPila(almacen('{roto')), []);
  assert.deepEqual(leerPila(almacen('"x"')), []);
  assert.equal(leerPila(almacen(JSON.stringify([{ origen: '/a', etiqueta: 'A' }, null, { origen: 3 }]))).length, 1);
});

test('qué señalar se lee de la dirección del enlace', () => {
  assert.deepEqual(destacarDeRuta('/proyectos/p/insumos-entregables?entregable=en-1'), { tipo: 'entregable', id: 'en-1', nombre: null });
  assert.deepEqual(destacarDeRuta('/proyectos/p/plan-trabajo?actividad=macro%3Ama-2', 'Piloto'), { tipo: 'macro', id: 'ma-2', nombre: 'Piloto' });
  assert.deepEqual(destacarDeRuta('/proyectos/p/control-riesgos?riesgo=r-1'), { tipo: 'riesgo', id: 'r-1', nombre: null });
  assert.deepEqual(destacarDeRuta('/gestion-area/bitacora?modo=pendientes&entrada=b-1'), { tipo: 'entrada', id: 'b-1', nombre: null });
  assert.equal(destacarDeRuta('/proyectos/p/cronograma'), null);
  assert.equal(destacarDeRuta('/panorama/estado-alertas?modo=proyecto'), null);
});
