#!/usr/bin/env node
// E6.2: verifica que el SVG inline del splash (BrandBootMark.jsx) siga siendo copia
// exacta de la geometría canónica (branding/identity/brand/isotipo.svg).
// Falla con exit 1 ante cualquier divergencia (V2-04 de la re-auditoría).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const canon = readFileSync(join(raiz, 'branding/identity/brand/isotipo.svg'), 'utf8');
const splash = readFileSync(join(raiz, 'app/src/components/BrandBootMark.jsx'), 'utf8');

const extraer = (src) => ({
  rx: src.match(/rx="([\d.]+)"/)?.[1],
  polyline: src.match(/points="([\d.,\s]+)"\s*(?:fill="none"|stroke)/)?.[1]?.replace(/\s+/g, ' ').trim(),
  circles: [...src.matchAll(/cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map((m) => m.slice(1).join(',')),
  polygon: src.match(/polygon[^>]*points="([\d.,\s]+)"/)?.[1]?.replace(/\s+/g, ' ').trim(),
  strokeWidth: src.match(/stroke-width="([\d.]+)"|strokeWidth="([\d.]+)"/)?.slice(1).find(Boolean),
});

const a = extraer(canon);
const b = extraer(splash);
const errores = [];
for (const k of Object.keys(a)) {
  const va = JSON.stringify(a[k]);
  const vb = JSON.stringify(b[k]);
  if (va !== vb) errores.push(`${k}: canónico ${va} ≠ splash ${vb}`);
}
if (errores.length) {
  console.error('MARCA DESINCRONIZADA (splash vs isotipo canónico):');
  for (const e of errores) console.error('  ' + e);
  process.exit(1);
}
console.log(`OK: splash byte-coherente con la geometría canónica (rx ${a.rx}, ${a.circles.length} escalas, aguja ${a.polygon})`);
