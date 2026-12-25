import test from 'node:test';
import assert from 'node:assert/strict';
import { borradorDeFila, cambiosDeFila, faltantesDeFila, inversoDeFila } from './edicion-en-fila.js';

const macro = { id: 'm1', nombre: 'Trabajo de campo', inicio: '2026-07-20', fin: '2026-08-14', responsableId: 'r1', responsableIds: ['r1'] };
const micro = { id: 'mi1', nombre: 'Piloto', fecha: '2026-07-21', dias: 2, responsableIds: ['r1', 'r2'], responsableId: 'r1' };

test('borradorDeFila toma nombre, fechas y el responsable; marca si hay varios', () => {
  const extras = { momento: '', predecesoraClave: '', esperaDe: '' };
  assert.deepEqual(borradorDeFila('macro', macro), { nombre: 'Trabajo de campo', inicio: '2026-07-20', fin: '2026-08-14', responsableId: 'r1', varios: false, ...extras });
  assert.deepEqual(borradorDeFila('micro', micro), { nombre: 'Piloto', fecha: '2026-07-21', dias: 2, responsableId: 'r1', varios: true, ...extras });
});

test('faltantesDeFila dice qué falta, incluido un fin anterior al inicio', () => {
  assert.deepEqual(faltantesDeFila('macro', { nombre: ' ', inicio: '2026-07-20', fin: '2026-07-10' }), ['nombre', 'un fin posterior al inicio']);
  assert.deepEqual(faltantesDeFila('micro', { nombre: 'x', fecha: '' }), ['fecha']);
  assert.deepEqual(faltantesDeFila('micro', { nombre: 'x', fecha: '2026-07-21' }), []);
});

test('cambiosDeFila devuelve solo lo que cambió y no toca responsables múltiples', () => {
  const b = { ...borradorDeFila('macro', macro), nombre: '  Campo urbano ', fin: '2026-08-20', responsableId: 'r2' };
  assert.deepEqual(cambiosDeFila('macro', macro, b), { nombre: 'Campo urbano', fin: '2026-08-20', responsableIds: ['r2'] });
  const bm = { ...borradorDeFila('micro', micro), responsableId: 'r3', dias: 1 };
  assert.deepEqual(cambiosDeFila('micro', micro, bm), { dias: 1 });
  assert.deepEqual(cambiosDeFila('macro', macro, borradorDeFila('macro', macro)), {});
});

test('inversoDeFila devuelve la actividad a como estaba', () => {
  assert.deepEqual(inversoDeFila(macro, { nombre: 'X', fin: '2026-09-01', responsableIds: ['r2'] }), { nombre: 'Trabajo de campo', fin: '2026-08-14', responsableIds: ['r1'] });
});

// U10 del loop de ingreso: hora límite, «depende de» y espera también en la fila.
test('la fila edita la hora límite, de qué depende y a quién se espera', () => {
  const conTodo = { ...micro, momento: 'mediodia', predecesoraClave: 'macro:m1', espera: { de: 'Lucía', que: 'La autorización', desde: '2026-07-15', hasta: '2026-07-20' } };
  assert.deepEqual(
    (({ momento, predecesoraClave, esperaDe }) => ({ momento, predecesoraClave, esperaDe }))(borradorDeFila('micro', conTodo)),
    { momento: 'mediodia', predecesoraClave: 'macro:m1', esperaDe: 'Lucía' },
  );
  const hoy = '2026-07-18';
  // Nuevos: hora, dependencia y una espera que empieza hoy.
  assert.deepEqual(
    cambiosDeFila('micro', micro, { ...borradorDeFila('micro', micro), momento: 'fin_dia', predecesoraClave: 'micro:mi0', esperaDe: ' Marta (Oficina) ' }, { hoy }),
    { momento: 'fin_dia', predecesoraClave: 'micro:mi0', espera: { de: 'Marta (Oficina)', que: '', desde: hoy } },
  );
  // Cambiar de quién conserva qué y hasta cuándo; vaciar quita la hora, la dependencia y la espera.
  assert.deepEqual(
    cambiosDeFila('micro', conTodo, { ...borradorDeFila('micro', conTodo), esperaDe: 'Lucía (Egresados)' }, { hoy }),
    { espera: { ...conTodo.espera, de: 'Lucía (Egresados)' } },
  );
  assert.deepEqual(
    cambiosDeFila('micro', conTodo, { ...borradorDeFila('micro', conTodo), momento: '', predecesoraClave: '', esperaDe: '' }, { hoy }),
    { momento: null, predecesoraClave: null, espera: null },
  );
  // Una espera que ya llegó no se muestra para editar y no se pierde al guardar.
  const llego = { ...micro, espera: { de: 'Lucía', que: '', desde: '2026-07-10', llegoEn: '2026-07-12' } };
  assert.equal(borradorDeFila('micro', llego).esperaDe, '');
  assert.deepEqual(cambiosDeFila('micro', llego, borradorDeFila('micro', llego), { hoy }), {});
  // Y Deshacer la devuelve como estaba.
  assert.deepEqual(inversoDeFila(conTodo, { momento: null, espera: null }), { momento: 'mediodia', espera: conTodo.espera });
});

test('lo que otra persona cambió con la fila abierta no cuenta como cambio propio', () => {
  const alAbrir = { id: 'mi9', nombre: 'Piloto', fecha: '2026-12-21', dias: 1, responsableIds: ['r1'] };
  const ahora = { ...alAbrir, fecha: '2026-12-23', responsableIds: ['r2'] };
  const borrador = { ...borradorDeFila('micro', alAbrir), alAbrir, nombre: 'Piloto en Lima' };
  assert.deepEqual(cambiosDeFila('micro', ahora, borrador), { nombre: 'Piloto en Lima' });
});
