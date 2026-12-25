import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { esDeHoy, macrosTerminadas, plegadoAlAbrir, recordarPlegado } from './plan-plegado.js';

const almacen = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };

describe('plan-plegado', () => {
  it('lo terminado con micros abre en una línea; una macro sin micros no tiene qué contraer', () => {
    assert.deepEqual(macrosTerminadas([{ id: 'a', estado: 'hecha' }, { id: 'b', estado: 'en_curso' }, { id: 'c', estado: 'hecha' }], [{ macroId: 'a' }, { macroId: 'b' }]), ['a']);
    assert.deepEqual([...plegadoAlAbrir('p', ['a'], almacen())], ['a']);
  });
  it('recuerda lo que se contrajo y lo que se volvió a abrir, y solo en su proyecto', () => {
    const caja = almacen();
    recordarPlegado('p', new Set(['b']), ['a'], caja);
    assert.deepEqual([...plegadoAlAbrir('p', ['a'], caja)], ['b']);
    assert.deepEqual([...plegadoAlAbrir('p', ['a', 'c'], caja)].sort(), ['b', 'c']);
    assert.deepEqual([...plegadoAlAbrir('q', ['x'], caja)], ['x']);
  });
  it('sin diferencias no deja nada guardado, y un valor roto no impide abrir', () => {
    const caja = almacen();
    recordarPlegado('p', new Set(['b']), [], caja);
    recordarPlegado('p', new Set(), [], caja);
    assert.equal(caja.m.size, 0);
    caja.setItem('arttracker:plan-contraido:p', '{roto');
    assert.deepEqual([...plegadoAlAbrir('p', ['a'], caja)], ['a']);
  });
  it('de hoy es lo que está abierto y cuyos días incluyen hoy', () => {
    const base = { inicio: '2026-12-24', fin: '2026-12-26', estado: 'pendiente' };
    assert.equal(esDeHoy(base, '2026-12-25'), true);
    assert.equal(esDeHoy(base, '2026-12-27'), false);
    assert.equal(esDeHoy({ ...base, estado: 'hecha' }, '2026-12-25'), false);
  });
});
