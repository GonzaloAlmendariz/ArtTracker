// Regla del dueño (21 dic 2026): en la interfaz las comillas son rectas ("así"),
// no «». Los comentarios del código sí pueden llevarlas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';

const SRC = fileURLToPath(new URL('../', import.meta.url));
// Las capturas de Notas (gestion) las cambia su propia ronda; el kit es interno.
const FUERA = /^modules[\\/](gestion|kit)[\\/]/;

test('ningún texto de la interfaz usa comillas angulares', () => {
  const hallazgos = [];
  for (const archivo of readdirSync(SRC, { recursive: true })) {
    if (!archivo.endsWith('.jsx') || FUERA.test(archivo)) continue;
    const codigo = readFileSync(SRC + archivo, 'utf8');
    if (!/[«»]/.test(codigo)) continue;
    const arbol = parse(codigo, { sourceType: 'module', plugins: ['jsx'] });
    const recorrer = (nodo) => {
      if (!nodo || typeof nodo !== 'object') return;
      if (['StringLiteral', 'TemplateElement', 'JSXText'].includes(nodo.type) && /[«»]/.test(codigo.slice(nodo.start, nodo.end))) {
        hallazgos.push(`${archivo}:${nodo.loc.start.line}`);
      }
      for (const [clave, valor] of Object.entries(nodo)) {
        if (!/^(loc|errors|.*[cC]omments)$/.test(clave)) recorrer(valor);
      }
    };
    recorrer(arbol.program);
  }
  assert.deepEqual(hallazgos, []);
});
