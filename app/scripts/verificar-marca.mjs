#!/usr/bin/env node
// E6.2: verifica que el SVG inline del splash (BrandBootMark.jsx) siga siendo copia
// exacta de la geometría canónica (branding/identity/brand/isotipo.svg).
// Falla con exit 1 ante cualquier divergencia (V2-04 de la re-auditoría).
// Desde D24 el isotipo «Cascada» son rectángulos: squircle, tres barras y el hito.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const canon = readFileSync(join(raiz, 'branding/identity/brand/isotipo.svg'), 'utf8');
const splash = readFileSync(join(raiz, 'app/src/components/BrandBootMark.jsx'), 'utf8');

const atributo = (tag, nombre, porDefecto = null) => tag.match(new RegExp(`\\s${nombre}="([^"]+)"`))?.[1] ?? porDefecto;
const extraer = (src) => [...src.matchAll(/<rect\b[^>]*>/g)].map(([tag]) => [
  atributo(tag, 'x', '0'), atributo(tag, 'y', '0'), atributo(tag, 'width'), atributo(tag, 'height'),
  atributo(tag, 'rx'), Number(atributo(tag, 'opacity', '1')), atributo(tag, 'transform', ''),
].join(' '));

const a = extraer(canon);
const b = extraer(splash);
const errores = [];
if (a.length !== b.length) errores.push(`rectángulos: canónico ${a.length} ≠ splash ${b.length}`);
a.forEach((va, i) => { if (va !== b[i]) errores.push(`rect ${i}: canónico «${va}» ≠ splash «${b[i]}»`); });
if (errores.length) {
  console.error('MARCA DESINCRONIZADA (splash vs isotipo canónico):');
  for (const e of errores) console.error('  ' + e);
  process.exit(1);
}
console.log(`OK: splash coherente con la geometría canónica (${a.length} rectángulos: squircle, ${a.length - 2} barras y el hito)`);
