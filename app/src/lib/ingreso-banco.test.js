import test from 'node:test';
import assert from 'node:assert/strict';
import { lineasCandidatas } from './transcripcion.js';
import { DATOS_BANCO, ESPERADO_BANCO, FECHA_BANCO, REPORTE_BANCO, medirIngreso, reporteDictado, sinPuntos } from './ingreso-banco.js';

// Piso del loop de ingreso: cada unidad lo sube, ninguna lo baja.
// Historia: U0 (2 oct) 39 de 109; U1 63; U2 88; U3 95; U7 97; U8 100; U9 108.
// La que falta («se acordó que los detalles serán agregados a la bitácora»)
// sale como decisión por la regla vigente de «acordamos que»: queda así.
const PISO = 108;

const leer = (texto = REPORTE_BANCO) => lineasCandidatas(texto, DATOS_BANCO, {
  proyectoIds: DATOS_BANCO.proyectos.map((p) => p.id), fechaReunion: FECHA_BANCO,
});

test('el reporte del banco se lee al menos tan bien como en la última unidad', () => {
  const { bien, total } = medirIngreso(leer());
  assert.ok(bien >= PISO, `bajó a ${bien} de ${total} (piso ${PISO})`);
});

// Dictado en un solo párrafo se lee igual que pegado (U24: antes 104 de 109).
test('el reporte dictado, sin títulos ni viñetas, se lee tan bien como el pegado', () => {
  const dictado = reporteDictado();
  assert.ok(!dictado.includes('\n') && !dictado.includes('*'));
  const { bien, total } = medirIngreso(leer(dictado));
  assert.ok(bien >= PISO, `dictado: ${bien} de ${total} (piso ${PISO})`);
});

// Dictado sin ningún punto (U26): antes quedaba una línea por proyecto, 65 de
// 109 con 4 líneas; ahora se corta antes de lo que abre otra idea. U27: 104.
const PISO_SIN_PUNTOS = 104;
test('el reporte dictado sin ningún punto se parte en sus ideas', () => {
  const texto = sinPuntos(reporteDictado());
  assert.ok(!/[.;]/.test(texto));
  const lineas = leer(texto);
  const { bien, total } = medirIngreso(lineas);
  assert.ok(bien >= PISO_SIN_PUNTOS, `sin puntos: ${bien} de ${total} (piso ${PISO_SIN_PUNTOS})`);
  assert.ok(lineas.length >= 20, `solo ${lineas.length} líneas`);
});

test('cada parte esperada del banco existe en el reporte', () => {
  const plano = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const parte of ESPERADO_BANCO) assert.ok(plano(REPORTE_BANCO).includes(plano(parte.clave)), parte.clave);
});

// El reporte del 2 oct se lee igual con la opción de reporte (loop del reporte
// del día): los cambios del 5 oct no le quitan nada.
test('el reporte del 2 oct con la opción de reporte se lee tan bien como sin ella', () => {
  const lineas = lineasCandidatas(REPORTE_BANCO, DATOS_BANCO, {
    proyectoIds: DATOS_BANCO.proyectos.map((p) => p.id), fechaReunion: FECHA_BANCO, reporte: true,
  });
  const { bien, total } = medirIngreso(lineas);
  assert.ok(bien >= PISO, `con reporte: ${bien} de ${total} (piso ${PISO})`);
});
