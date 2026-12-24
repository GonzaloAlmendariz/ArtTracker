import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empezarEnPrioridades, enlaceDirecto, hashDeEntrada, recordarParaDespuesDeEntrar } from './entrada.js';

test('entrar de nuevo lleva a Prioridades aunque la dirección guarde otra vista', () => {
  assert.equal(hashDeEntrada({ hash: '#/calendario/mes', tipo: 'navigate' }), '#/panorama/hoy');
  assert.equal(hashDeEntrada({ hash: '#/proyectos/p-1/plan-trabajo?modo=lista', tipo: 'back_forward' }), '#/panorama/hoy');
});

test('recargar conserva la vista en que se estaba', () => {
  assert.equal(hashDeEntrada({ hash: '#/calendario/mes', tipo: 'reload' }), null);
});

test('sin ruta, ya en Prioridades, el anotador y la demo no se tocan', () => {
  assert.equal(hashDeEntrada({ hash: '', tipo: 'navigate' }), null);
  assert.equal(hashDeEntrada({ hash: '#/', tipo: 'navigate' }), null);
  assert.equal(hashDeEntrada({ hash: '#/panorama/hoy?vista=x', tipo: 'navigate' }), null);
  assert.equal(hashDeEntrada({ hash: '#/anotador/nota', tipo: 'navigate' }), null);
  assert.equal(hashDeEntrada({ hash: '#/proyectos', search: '?demo', tipo: 'navigate' }), null);
});

test('empezarEnPrioridades reemplaza la dirección sin sumar historial', () => {
  const llamadas = [];
  const ventana = {
    location: { pathname: '/', search: '', hash: '#/equipo/carga' },
    history: { replaceState: (...args) => llamadas.push(args) },
    performance: { getEntriesByType: () => [{ type: 'navigate' }] },
  };
  empezarEnPrioridades(ventana);
  assert.deepEqual(llamadas, [[null, '', '/#/panorama/hoy']]);
  llamadas.length = 0;
  ventana.performance.getEntriesByType = () => [{ type: 'reload' }];
  empezarEnPrioridades(ventana);
  assert.equal(llamadas.length, 0);
});

test('tocar un aviso abre su conversación, y la marca se quita de la dirección', () => {
  assert.equal(hashDeEntrada({ hash: '#/proyectos', search: '?aviso' }), '#/panorama/hoy');
  const llamadas = [];
  empezarEnPrioridades({
    location: { pathname: '/', search: '?aviso', hash: '#/equipo/chat?canal=general' },
    history: { replaceState: (...args) => llamadas.push(args) },
    performance: { getEntriesByType: () => [{ type: 'navigate' }] },
  });
  assert.deepEqual(llamadas, [[null, '', '/#/equipo/chat?canal=general']]);
});

test('el enlace de un correo abre su entrega, también si antes hay que entrar', () => {
  const url = new URL(enlaceDirecto('https://x.pe', '/proyectos/p1/insumos-entregables?entregable=e1'));
  const memoria = new Map();
  const abrir = ({ search, hash }) => {
    const ventana = {
      location: { pathname: '/', search, hash },
      history: { replaceState: (a, b, c) => { ventana.location = { pathname: '/', search: '', hash: c.slice(1) }; } },
      performance: { getEntriesByType: () => [{ type: 'navigate' }] },
      sessionStorage: { getItem: (k) => memoria.get(k) ?? null, setItem: (k, v) => memoria.set(k, v), removeItem: (k) => memoria.delete(k) },
    };
    empezarEnPrioridades(ventana);
    return ventana;
  };
  const ventana = abrir(url);
  assert.equal(ventana.location.hash, '#/proyectos/p1/insumos-entregables?entregable=e1');
  assert.equal(ventana.location.search, '');
  recordarParaDespuesDeEntrar(ventana);
  assert.equal(abrir({ search: '', hash: '' }).location.hash, url.hash);
  // Una sola vez: después, abrir la app empieza en Prioridades.
  assert.equal(abrir({ search: '', hash: url.hash }).location.hash, '#/panorama/hoy');
  assert.equal(memoria.size, 0);
});
