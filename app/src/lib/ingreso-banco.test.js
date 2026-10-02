import test from 'node:test';
import assert from 'node:assert/strict';
import { lineasCandidatas } from './transcripcion.js';
import { DATOS_BANCO, ESPERADO_BANCO, FECHA_BANCO, REPORTE_BANCO, medirIngreso } from './ingreso-banco.js';

// Piso del loop de ingreso: cada unidad lo sube, ninguna lo baja.
// Historia: U0 (2 oct) 39 de 109; U1 63; U2 88; U3 95; U7 97; U8 100; U9 108.
// La que falta («se acordó que los detalles serán agregados a la bitácora»)
// sale como decisión por la regla vigente de «acordamos que»: queda así.
const PISO = 108;

const leer = () => lineasCandidatas(REPORTE_BANCO, DATOS_BANCO, {
  proyectoIds: DATOS_BANCO.proyectos.map((p) => p.id), fechaReunion: FECHA_BANCO,
});

test('el reporte del banco se lee al menos tan bien como en la última unidad', () => {
  const { bien, total } = medirIngreso(leer());
  assert.ok(bien >= PISO, `bajó a ${bien} de ${total} (piso ${PISO})`);
});

test('cada parte esperada del banco existe en el reporte', () => {
  const plano = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const parte of ESPERADO_BANCO) assert.ok(plano(REPORTE_BANCO).includes(plano(parte.clave)), parte.clave);
});
