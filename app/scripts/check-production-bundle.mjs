import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const DIST_ROOT = path.resolve(process.cwd(), 'dist');

if (!fs.existsSync(DIST_ROOT)) {
  console.error('FAIL · no existe dist; ejecuta Vite antes del gate productivo');
  process.exit(1);
}

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(target) : [target];
  });
}

const files = walk(DIST_ROOT);
const forbiddenAssets = files.filter((file) => /(?:^|[/\\])KitVisual-[^/\\]+\.(?:js|css)$/i.test(file));
const forbiddenContent = [];

for (const file of files.filter((candidate) => candidate.endsWith('.js'))) {
  const source = fs.readFileSync(file, 'utf8');
  if (
    source.includes('Kit visual de ArtTracker')
    || source.includes('Kit visual…')
    || /["'`]\/kit["'`]/.test(source)
  ) {
    forbiddenContent.push(file);
  }
}

if (forbiddenAssets.length || forbiddenContent.length) {
  for (const file of forbiddenAssets) {
    console.error(`FAIL · asset interno publicado: ${path.relative(DIST_ROOT, file)}`);
  }
  for (const file of forbiddenContent) {
    console.error(`FAIL · acceso interno al Kit presente en: ${path.relative(DIST_ROOT, file)}`);
  }
  process.exit(1);
}

console.log(`PASS · bundle productivo sin Kit visual (${files.length} assets inspeccionados)`);
