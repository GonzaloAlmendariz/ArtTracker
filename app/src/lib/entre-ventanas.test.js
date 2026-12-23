import test from 'node:test';
import assert from 'node:assert/strict';
import { medidasDeVentana, reunionVigente, rutaDeVentana } from './entre-ventanas.js';

test('la ventana del cronograma ocupa la mitad derecha de la pantalla', () => {
  assert.deepEqual(medidasDeVentana({ availLeft: 0, availTop: 25, availWidth: 1440, availHeight: 875 }), { left: 634, top: 25, width: 806, height: 875 });
  // En una segunda pantalla, la de esa pantalla; en una chica, no se sale.
  assert.equal(medidasDeVentana({ availLeft: 1440, availTop: 0, availWidth: 2560, availHeight: 1400 }).left, 2566);
  assert.deepEqual(medidasDeVentana({ availLeft: 0, availTop: 0, availWidth: 700, availHeight: 600 }), { left: 0, top: 0, width: 700, height: 600 });
  assert.equal(rutaDeVentana('p 1'), '/proyectos/p%201/cronograma');
});

test('la reunión abierta vale hoy y mientras sea reciente', () => {
  const ahora = Date.parse('2026-12-28T15:00:00Z');
  const texto = (mas = {}) => JSON.stringify({ id: 'r1', fecha: '2026-12-28', proyectoId: 'p1', dia: '2026-12-28', visto: ahora - 60e3, ...mas });
  const vale = (t, hoy = '2026-12-28') => reunionVigente(t, { ahora, hoy });
  assert.deepEqual(vale(texto()), { id: 'r1', fecha: '2026-12-28', proyectoId: 'p1' });
  assert.equal(vale(texto(), '2026-12-29'), null);
  assert.equal(vale(texto({ visto: ahora - 5 * 60 * 60e3 })), null);
  for (const malo of [null, '', '{', '{}', 'null']) assert.equal(vale(malo), null);
  // Una reunión pasada que se vuelve a abrir hoy también es la abierta.
  assert.equal(vale(texto({ fecha: '2026-12-21' })).fecha, '2026-12-21');
});
