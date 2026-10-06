import test from 'node:test';
import assert from 'node:assert/strict';
import { lineasCandidatas } from './transcripcion.js';
import { DATOS_BANCO_5OCT, FECHA_BANCO_5OCT, REPORTE_BANCO_5OCT, medirReporte } from './reporte-banco-5oct.js';

// Piso del loop del reporte del día: cada unidad lo sube, ninguna lo baja.
// Historia: U0 (5 oct) 10 de 24 en su proyecto, 2 perdidas; U1 20 (el
// título con «:» abre su sección; «PerfilCCEE» ya calza por prefijo).
const PISO = 20;
const PERDIDAS_MAX = 2;

const leer = (texto = REPORTE_BANCO_5OCT) => lineasCandidatas(texto, DATOS_BANCO_5OCT, {
  proyectoIds: DATOS_BANCO_5OCT.proyectos.map((p) => p.id), fechaReunion: FECHA_BANCO_5OCT,
});

test('el reporte del 5 oct deja cada viñeta en su proyecto al menos como en la última unidad', () => {
  const { enSuProyecto, perdidas, total } = medirReporte(leer());
  assert.ok(enSuProyecto >= PISO, `bajó a ${enSuProyecto} de ${total} (piso ${PISO})`);
  assert.ok(perdidas <= PERDIDAS_MAX, `${perdidas} viñetas perdidas (máximo ${PERDIDAS_MAX})`);
});
