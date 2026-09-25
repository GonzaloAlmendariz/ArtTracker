// Tokens usados que nadie define. var(--x) sin definición no avisa: la
// propiedad cae a su valor heredado o inicial (un título hereda el tamaño
// grande de su contenedor, un borde desaparece). Este chequeo lista cada
// var(--x) sin respaldo en src/ ni en el CSS de Astryx.
//
// Uso: npm run check:tokens
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const RAIZ = path.join(process.cwd(), 'src');
const ASTRYX = path.join(process.cwd(), 'node_modules', '@astryxdesign', 'core', 'dist', 'astryx.css');

const archivos = [];
const recorrer = (dir) => {
  for (const nombre of fs.readdirSync(dir)) {
    const ruta = path.join(dir, nombre);
    if (fs.statSync(ruta).isDirectory()) recorrer(ruta);
    else if (/\.(css|jsx?|mjs)$/.test(nombre)) archivos.push(ruta);
  }
};
recorrer(RAIZ);

const definidos = new Set();
const agregarDefiniciones = (texto) => {
  for (const m of texto.matchAll(/(--[a-zA-Z][\w-]*)\s*:/g)) definidos.add(m[1]);
  // Estilos en línea de JSX: { '--p-color': … }
  for (const m of texto.matchAll(/['"](--[a-zA-Z][\w-]*)['"]\s*:/g)) definidos.add(m[1]);
  // setProperty('--x', …)
  for (const m of texto.matchAll(/setProperty\(\s*['"](--[a-zA-Z][\w-]*)['"]/g)) definidos.add(m[1]);
};
if (fs.existsSync(ASTRYX)) agregarDefiniciones(fs.readFileSync(ASTRYX, 'utf8'));

const usos = new Map();
for (const archivo of archivos) {
  const texto = fs.readFileSync(archivo, 'utf8');
  agregarDefiniciones(texto);
  // Solo usos sin respaldo: var(--x, algo) ya tiene valor si --x falta.
  // Se excluyen nombres armados en plantillas (var(--seq-${n})).
  for (const m of texto.matchAll(/var\((--[a-zA-Z][\w-]*[\w])\s*\)/g)) {
    if (!usos.has(m[1])) usos.set(m[1], new Set());
    usos.get(m[1]).add(path.relative(RAIZ, archivo));
  }
}

// La presión (:active) usa la escala --press-control/-tarjeta/-fila, no un
// número suelto: seis valores distintos para lo mismo no se leen como uno.
const presionesSueltas = [];
for (const archivo of archivos.filter((a) => a.endsWith('.css'))) {
  const texto = fs.readFileSync(archivo, 'utf8');
  for (const m of texto.matchAll(/:active[^{]*\{[^}]*scale\(\s*[\d.]+\s*\)/g)) {
    const linea = texto.slice(0, m.index).split('\n').length;
    presionesSueltas.push(`${path.relative(RAIZ, archivo)}:${linea}`);
  }
}
for (const p of presionesSueltas) console.log(`✗ presión sin token · ${p}`);

const faltan = [...usos].filter(([token]) => !definidos.has(token));
for (const [token, donde] of faltan) console.log(`✗ ${token} sin definir · ${[...donde].slice(0, 4).join(', ')}`);
console.log(faltan.length ? `\n${faltan.length} tokens usados sin definir.` : `Tokens: ${usos.size} usados, todos definidos.`);
if (presionesSueltas.length) console.log(`${presionesSueltas.length} presiones con escala suelta.`);
process.exit(faltan.length || presionesSueltas.length ? 1 : 0);
