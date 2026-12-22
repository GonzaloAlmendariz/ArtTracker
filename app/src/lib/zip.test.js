import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, nombreDeZip, nombresUnicos, pedazosDeZip, tamanoDeZip } from './zip.js';

const texto = (t) => new TextEncoder().encode(t);

test('crc32 da el valor conocido', () => {
  assert.equal(crc32(texto('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0);
});

test('el zip se abre con otro programa y trae los mismos archivos', async (t) => {
  const contenido = { 'Codificación final.txt': texto('ñandú'), 'base.xlsx': new Uint8Array(70_000).map((_, i) => (i * 31) % 256) };
  const entradas = Object.entries(contenido).map(([nombre, b]) => ({ nombre, bytes: b.length, fecha: '2026-12-21T19:48:00.000Z' }));
  const pedazos = [];
  for await (const p of pedazosDeZip(entradas, async (e) => contenido[e.nombre])) pedazos.push(p);
  const zip = Buffer.concat(pedazos);
  assert.equal(zip.length, tamanoDeZip(entradas));

  const dir = mkdtempSync(join(tmpdir(), 'zip-'));
  writeFileSync(join(dir, 'e.zip'), zip);
  const guion = 'import sys,zipfile,json\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nz.extractall(sys.argv[2])\nprint(json.dumps([[i.filename,list(i.date_time)] for i in z.infolist()]))';
  let salida;
  try {
    salida = execFileSync('python3', ['-I', '-c', guion, join(dir, 'e.zip'), dir], { encoding: 'utf8' });
  } catch (e) {
    if (e.code === 'ENOENT') { t.skip('sin python3 para abrir el zip'); return; }
    throw e;
  }
  assert.deepEqual(JSON.parse(salida), Object.keys(contenido).map((n) => [n, [2026, 12, 21, 14, 48, 0]]));
  for (const [nombre, bytes] of Object.entries(contenido)) assert.deepEqual(new Uint8Array(readFileSync(join(dir, nombre))), bytes);
});

test('corta si un archivo no mide lo anunciado', async () => {
  await assert.rejects(async () => {
    for await (const _ of pedazosDeZip([{ nombre: 'a.txt', bytes: 5 }], async () => texto('abc'))) { /* se consume */ }
  });
});

test('los nombres repetidos se numeran y el del zip queda limpio', () => {
  assert.deepEqual(nombresUnicos(['base.xlsx', 'Base.xlsx', 'base (2).xlsx', '..', 'LEEME']), ['base.xlsx', 'Base (2).xlsx', 'base (2) (2).xlsx', 'archivo', 'LEEME']);
  assert.equal(nombreDeZip('1er entregable: base limpia + libro/códigos'), '1er entregable base limpia + libro códigos.zip');
  assert.equal(nombreDeZip('Entrega.zip'), 'Entrega.zip');
  assert.equal(nombreDeZip(' ../ '), 'Entrega.zip');
});
