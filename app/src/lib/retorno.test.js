import test from 'node:test';
import assert from 'node:assert/strict';
import { apilar, etiquetaDeRuta, leerPila, lugarDeRuta, pilaAlLlegar, TOPE_RETORNO } from './retorno.js';

const proyectos = [{ id: 'p-1', codigo: 'SAT-2026', nombre: 'Encuesta' }];

test('la etiqueta nombra la sección y el proyecto', () => {
  assert.equal(etiquetaDeRuta('/panorama/resumen-operativo?modo=mio', proyectos), 'Resumen operativo');
  assert.equal(etiquetaDeRuta('/proyectos/p-1/cronograma', proyectos), 'Cronograma de SAT-2026');
  assert.equal(etiquetaDeRuta('/proyectos/p-9/cronograma', proyectos), 'Cronograma');
  assert.equal(etiquetaDeRuta('/cualquier-cosa', proyectos), 'la vista anterior');
});

test('un filtro no cambia el lugar; otra sección o proyecto sí', () => {
  assert.equal(lugarDeRuta('/panorama/estado-alertas?modo=proyecto'), lugarDeRuta('/panorama/estado-alertas'));
  assert.notEqual(lugarDeRuta('/proyectos/p-1/cronograma'), lugarDeRuta('/proyectos/p-2/cronograma'));
  assert.notEqual(lugarDeRuta('/proyectos/p-1/cronograma'), lugarDeRuta('/proyectos/p-1/ficha'));
});

test('saltos seguidos se apilan y se vuelve paso a paso, con tope', () => {
  let pila = [];
  pila = apilar(pila, { origen: '/panorama/resumen-operativo', etiqueta: 'Resumen operativo', destino: '/proyectos/p-1/cronograma' });
  pila = apilar(pila, { origen: '/proyectos/p-1/cronograma', etiqueta: 'Cronograma de SAT-2026', destino: '/proyectos/p-1/insumos-entregables' });
  assert.equal(pila.length, 2);
  assert.equal(pila.at(-1).origen, '/proyectos/p-1/cronograma');
  for (let i = 0; i < 10; i += 1) pila = apilar(pila, { origen: `/o${i}`, etiqueta: 'x', destino: '/panorama/vista-general' });
  assert.equal(pila.length, TOPE_RETORNO);
});

test('cambiar de sección por cuenta propia vacía la pila; un filtro en el destino no', () => {
  const pila = apilar([], { origen: '/panorama/resumen-operativo', etiqueta: 'Resumen operativo', destino: '/proyectos/p-1/cronograma' });
  assert.equal(pilaAlLlegar(pila, '/proyectos/p-1/cronograma').length, 1);
  assert.equal(pilaAlLlegar(pila, '/proyectos/p-1/cronograma?importar=1').length, 1);
  assert.deepEqual(pilaAlLlegar(pila, '/equipo/integrantes'), []);
  assert.deepEqual(pilaAlLlegar(pila, '/proyectos/p-2/cronograma'), []);
  assert.equal(pilaAlLlegar(pila, '/equipo/integrantes', { esSalto: true }).length, 1);
});

test('la pila guardada rota se ignora', () => {
  const almacen = (valor) => ({ getItem: () => valor });
  assert.deepEqual(leerPila(almacen('{roto')), []);
  assert.deepEqual(leerPila(almacen('"x"')), []);
  assert.equal(leerPila(almacen(JSON.stringify([{ origen: '/a', etiqueta: 'A' }, null, { origen: 3 }]))).length, 1);
});
