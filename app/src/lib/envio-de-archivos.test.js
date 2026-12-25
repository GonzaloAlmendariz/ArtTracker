// Lo que se sabe de un archivo al enviarlo: qué cambió desde la versión anterior,
// qué trae un Excel y cuánto lleva subido.
import test from 'node:test';
import assert from 'node:assert/strict';
import { claveDeArchivo, compararAdjuntos } from './comparar-adjuntos.js';
import { leerExcelEnviado, resumenDeHojas, tieneAvisos } from './leer-excel-enviado.js';
import { normalizarAdjunto } from './adjuntos.js';
import { enviarConAvance } from './backend-nube.js';

test('el mismo archivo se reconoce aunque el nombre diga otra versión', () => {
  const base = claveDeArchivo('Base limpia.xlsx');
  for (const n of ['Base_limpia_v2.xlsx', 'BASE LIMPIA final.xlsx', 'Base limpia (1).xlsx', 'Base limpia corregida 2026-12-24.xlsx', 'Base limpia 24 dic.xlsx']) assert.equal(claveDeArchivo(n), base, n);
  assert.notEqual(claveDeArchivo('Base limpia 2.xlsx'), base);
  assert.notEqual(claveDeArchivo('Base limpia.sav'), base);
  assert.equal(claveDeArchivo('Final.docx'), 'final.docx');
});

test('dice qué es nuevo, qué cambió, qué pesa lo mismo y qué no vino', () => {
  const antes = [{ id: 'a', nombre: 'Base.xlsx', bytes: 10 }, { id: 'b', nombre: 'Libro.xlsx', bytes: 20 }, { id: 'c', nombre: 'Cuadros.pdf', bytes: 5 }];
  const ahora = [{ id: '1', nombre: 'Base v2.xlsx', bytes: 11 }, { id: '2', nombre: 'Libro final.xlsx', bytes: 20 }, { id: '3', nombre: 'Informe.docx', bytes: 7 }];
  const { de, faltan } = compararAdjuntos(ahora, antes);
  assert.deepEqual([...de.values()], ['cambio', 'mismo-peso', 'nuevo']);
  assert.deepEqual(faltan, ['Cuadros.pdf']);
  assert.equal(compararAdjuntos(ahora, []), null);
  assert.equal(compararAdjuntos([{ id: '1', nombre: 'Otro nombre.xlsx', bytes: 4 }], [{ id: 'a', nombre: 'Base.xlsx', bytes: 3 }]).de.get('1'), 'cambio');
});

test('de un Excel salen cifras y nombres de columnas, nunca lo que dice una celda', () => {
  const filas = [['C&#243;digo', 'Nombres y apellidos', 'N° de celular', '¿Usa correo electrónico?', 'Nombre del distrito'], [1, 'Persona A', '900000001', 'Sí', 'Norte'], [1, 'Persona B', '900000002', 'No', 'Sur'], [2, null, null, 'No', 'Sur'], []];
  const r = resumenDeHojas([{ filas: [['Variable', 'Etiqueta'], ['p1', 'Sexo']] }, { filas }]);
  assert.deepEqual(r, { casos: 3, columnas: 5, hojas: 2, personales: ['Nombres y apellidos', 'N° de celular'], repetidos: 1 });
  assert.ok(tieneAvisos(r));
  assert.ok(!JSON.stringify(r).includes('Persona A'));
  // Un distrito repetido no es un código repetido.
  assert.ok(!tieneAvisos(resumenDeHojas([{ filas: [['Distrito', 'P1'], ['Norte', 1], ['Norte', 2]] }])));
  assert.equal(resumenDeHojas([{ filas: [] }]), null);
});

test('un libro que no se puede leer se envía igual', async () => {
  const archivo = { name: 'Base.xlsx', size: 10 };
  assert.equal(await leerExcelEnviado(archivo, async () => { throw new Error('roto'); }), null);
  assert.equal(await leerExcelEnviado({ name: 'Informe.docx', size: 10 }, async () => assert.fail('no se lee')), null);
  assert.equal((await leerExcelEnviado(archivo, async () => [{ sheet: 'A', data: [['ID', 'P1'], [1, 2]] }])).casos, 1);
});

test('el archivo guarda solo las cifras reconocidas', () => {
  const a = normalizarAdjunto({ id: 'ad-12345678', nombre: 'Base.xlsx', excel: { casos: 3, columnas: 2, hojas: 1, filas: [['x']], personales: ['DNI', 4] } });
  assert.deepEqual(a.excel, { casos: 3, columnas: 2, hojas: 1, personales: ['DNI'] });
  assert.equal('excel' in normalizarAdjunto({ id: 'ad-12345678', nombre: 'Base.xlsx', excel: 'x' }), false);
});

test('la subida dice cuánto lleva y responde como fetch', async () => {
  const avances = [];
  class Peticion {
    upload = {};
    cabeceras = {};
    open(metodo, direccion) { this.a = [metodo, direccion]; }
    setRequestHeader(n, v) { this.cabeceras[n] = v; }
    send() {
      this.upload.onprogress({ lengthComputable: true, loaded: 5, total: 10 });
      Object.assign(this, { status: 201, responseText: '{"archivo":{"id":"x"}}' });
      this.onload();
    }
  }
  const r = await enviarConAvance('/api/archivos', { headers: { 'x-nombre': 'a' }, body: 'b', alAvanzar: (p) => avances.push(p), Peticion });
  assert.deepEqual([r.ok, r.status, avances, (await r.json()).archivo.id], [true, 201, [0.5], 'x']);
});
