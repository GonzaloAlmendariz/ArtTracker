// Regla del dueño (22 dic 2026): ningún texto usa el punto medio (·) como
// separador; va coma, dos puntos o cifras con rótulo. Los comentarios y las
// expresiones que leen texto pegado (viñetas de Word) sí pueden llevarlo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';

const SRC = fileURLToPath(new URL('../', import.meta.url));
const WEB = fileURLToPath(new URL('../../../servicios/web/src/', import.meta.url));
// El kit es interno.
const FUERA = /(^modules[\\/]kit[\\/])|\.test\.js$/;

test('ningún texto usa el punto medio como separador', () => {
  const hallazgos = [];
  for (const base of [SRC, WEB]) {
    for (const archivo of readdirSync(base, { recursive: true })) {
      if (FUERA.test(archivo)) continue;
      const css = archivo.endsWith('.css');
      if (!css && !/\.jsx?$/.test(archivo)) continue;
      const codigo = readFileSync(base + archivo, 'utf8');
      if (!/·|\\u00b7|\\b7\b/i.test(codigo)) continue;
      if (css) {
        if (/content:[^;]*(·|\\0*b7)/i.test(codigo)) hallazgos.push(archivo);
        continue;
      }
      const recorrer = (nodo) => {
        if (!nodo || typeof nodo !== 'object') return;
        if (['StringLiteral', 'TemplateElement', 'JSXText'].includes(nodo.type)
          && /·|\\u00b7/i.test(codigo.slice(nodo.start, nodo.end))) hallazgos.push(`${archivo}:${nodo.loc.start.line}`);
        for (const [clave, valor] of Object.entries(nodo)) {
          if (!/^(loc|errors|.*[cC]omments)$/.test(clave)) recorrer(valor);
        }
      };
      recorrer(parse(codigo, { sourceType: 'module', plugins: ['jsx'] }).program);
    }
  }
  assert.deepEqual(hallazgos, []);
});
