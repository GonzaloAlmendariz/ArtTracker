import test from 'node:test';
import assert from 'node:assert/strict';
import { avisoCargaFallida, cargarDatosIniciales, guardadoPermitido } from './carga-datos.js';

const vacio = () => ({ proyectos: [] });
const migrar = (d) => ({ ...d, migrado: true });

test('una carga que falla deja un espacio vacío marcado como carga fallida', async () => {
  const falla = new Error('JSON inválido en el archivo principal, el .bak y el historial');
  const r = await cargarDatosIniciales(() => Promise.reject(falla), { vacio, migrar });
  assert.deepEqual(r.data, { proyectos: [], migrado: true });
  assert.equal(r.cargaFallida, true);
  assert.equal(r.error, falla);
});

test('tras una carga fallida no se guarda: el espacio vacío no pisa el archivo dañado', async () => {
  const r = await cargarDatosIniciales(() => Promise.reject(new Error('dañado')), { vacio, migrar });
  assert.equal(guardadoPermitido({ cargado: true, cargaFallida: r.cargaFallida }), false);
});

test('una carga correcta (o sin archivo todavía) sí permite guardar', async () => {
  const conDatos = await cargarDatosIniciales(async () => ({ proyectos: [1] }), { vacio, migrar });
  assert.deepEqual(conDatos.data, { proyectos: [1], migrado: true });
  assert.equal(guardadoPermitido({ cargado: true, cargaFallida: conDatos.cargaFallida }), true);
  const primeraVez = await cargarDatosIniciales(async () => null, { vacio, migrar });
  assert.deepEqual(primeraVez.data, { proyectos: [], migrado: true });
  assert.equal(guardadoPermitido({ cargado: true, cargaFallida: primeraVez.cargaFallida }), true);
});

test('antes de cargar no se guarda', () => {
  assert.equal(guardadoPermitido({ cargado: false, cargaFallida: false }), false);
});

test('el aviso dice qué pasó, que no se guardará y dónde recuperar', () => {
  const aviso = avisoCargaFallida(new Error('detalle técnico'));
  assert.match(aviso.mensaje, /No se pudieron leer tus datos/);
  assert.match(aviso.paso, /no se guardará nada/);
  assert.match(aviso.paso, /Historial de recuperación/);
  assert.match(aviso.paso, /Importar datos/);
  assert.equal(aviso.detalle, 'detalle técnico');
});

test('en modo consulta nunca se guarda, aunque la carga haya ido bien', () => {
  assert.equal(guardadoPermitido({ cargado: true, cargaFallida: false, soloLectura: true }), false);
  assert.equal(guardadoPermitido({ cargado: true, cargaFallida: false, soloLectura: false }), true);
  assert.equal(guardadoPermitido({ cargado: true, cargaFallida: false }), true, 'sin dato, se asume edición (escritorio)');
});
