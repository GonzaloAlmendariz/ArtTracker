import test from 'node:test';
import assert from 'node:assert/strict';
import { cambiosDelFormulario } from './cambios-del-formulario.js';

const antes = { nombre: 'Piloto', fecha: '2026-12-21', dias: 1, responsableIds: ['r1'], predecesoraClave: null };

test('cambiar el nombre no manda el responsable ni la fecha', () => {
  assert.deepEqual(cambiosDelFormulario({ ...antes, nombre: 'Piloto en Lima', antes }), { nombre: 'Piloto en Lima' });
});

test('sin cambios no manda nada, y vaciar un dato sí cuenta', () => {
  assert.deepEqual(cambiosDelFormulario({ ...antes, momento: null, antes }), {});
  assert.deepEqual(cambiosDelFormulario({ ...antes, responsableIds: [], antes }), { responsableIds: [] });
});

test('el inicio y el fin van juntos, también al pasar a evento', () => {
  const macro = { nombre: 'Campo', inicio: '2026-12-21', fin: '2026-12-21', evento: false };
  assert.deepEqual(cambiosDelFormulario({ ...macro, fin: '2026-12-23', antes: macro }), { inicio: '2026-12-21', fin: '2026-12-23' });
  assert.deepEqual(cambiosDelFormulario({ ...macro, evento: true, antes: macro }), { inicio: '2026-12-21', fin: '2026-12-21', evento: true });
});

test('uno nuevo se guarda entero', () => {
  assert.deepEqual(cambiosDelFormulario({ nombre: 'Nueva', dias: 1 }), { nombre: 'Nueva', dias: 1 });
});
