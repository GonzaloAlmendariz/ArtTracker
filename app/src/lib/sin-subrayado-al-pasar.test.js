// Regla del dueño (20 dic, repetida varias veces): nada se subraya al pasar
// el cursor, como si fuera un enlace. El paso del cursor se dice con color o
// con un tono de fondo. Esta prueba revisa todas las hojas de estilo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const hojas = (dir) => readdirSync(dir).flatMap((nombre) => {
  const ruta = join(dir, nombre);
  if (statSync(ruta).isDirectory()) return hojas(ruta);
  return ruta.endsWith('.css') ? [ruta] : [];
});

test('ninguna regla :hover subraya el texto', () => {
  const hallazgos = [];
  for (const ruta of hojas(raiz)) {
    const css = readFileSync(ruta, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, selector, cuerpo] of css.matchAll(/([^{}]*):hover[^{}]*\{([^{}]*)\}/g)) {
      if (/text-decoration(-line)?\s*:\s*[^;]*underline/.test(cuerpo)) hallazgos.push(`${ruta.slice(raiz.length)}: ${selector.trim().split('\n').pop()}:hover`);
    }
  }
  assert.deepEqual(hallazgos, []);
});
