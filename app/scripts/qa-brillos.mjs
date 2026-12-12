// Sin brillos blancos arriba. Regla del dueño (12 dic 2026): los controles
// segmentados y sus contenedores llevaban un reflejo claro en el borde
// superior (sombra interior «inset 0 1px 0 blanco» o un borde de arriba más
// claro que el resto) y «no se ve muy bien», sobre todo en oscuro. La
// superficie se dice con fondo y borde parejo, sin reflejos.
//
// Recorre las rutas de qa-rutas.mjs a 1440×900, en claro y en oscuro, y en
// cada elemento visible de al menos 16×12 px busca:
//   · una sombra interior sin desplazamiento lateral y con desplazamiento
//     vertical (inset 0 Npx …) de un color más claro que el fondo de la caja;
//   · en una caja con borde en los cuatro lados, un borde superior más claro
//     que el inferior (un divisor de fila no es un brillo).
// Quedan fuera el Gantt y los gráficos (svg).
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:brillos -- [--url http://localhost:5199] [--ruta /equipo]
import process from 'node:process';
import { abrirNavegador, diaHabilDePrueba, encenderModulos, opcion as leerOpcion, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const opcion = (nombre, defecto) => leerOpcion(args, nombre, defecto);
const BASE = opcion('--url', 'http://localhost:5199').replace(/\/$/, '');
const FILTRO = opcion('--ruta', '');
const TEMAS = ['light', 'dark'];

async function preparar(pagina, tema) {
  const habil = diaHabilDePrueba();
  if (habil) await pagina.clock.install({ time: habil });
  await pagina.goto(`${BASE}/?demo`);
  await pagina.evaluate((t) => localStorage.setItem('arttracker:tema', t), tema);
  // Cambiar solo el hash no recarga la página: el tema se lee al arrancar.
  await pagina.goto(`${BASE}/?demo#/proyectos`);
  await pagina.reload();
  await pagina.waitForTimeout(1500);
  const oscuro = await pagina.evaluate(() => document.documentElement.dataset.theme === 'dark');
  if (oscuro !== (tema === 'dark')) throw new Error(`No se aplicó el tema ${tema}.`);
  await encenderModulos(pagina);
  return pagina.evaluate(() => location.hash.match(/proyectos\/([^/?]+)/)?.[1]);
}

function medir() {
  const lienzo = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  // Pasa cualquier color CSS (oklch, color-mix ya resuelto, rgb) a [r,g,b,a].
  const rgba = (c) => {
    lienzo.clearRect(0, 0, 1, 1);
    lienzo.fillStyle = '#000';
    lienzo.fillStyle = c;
    lienzo.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = lienzo.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const luz = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const fondoDe = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c[3] > 0.5) return c;
    }
    return rgba(getComputedStyle(document.body).backgroundColor);
  };
  const nombre = (n) => `${n.tagName.toLowerCase()}${typeof n.className === 'string' && n.className ? `.${n.className.trim().split(/\s+/).slice(0, 2).join('.')}` : ''}`;
  const brillos = [];
  let medidas = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg, .gantt-barra, .gantt-track')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 16 || r.height < 12) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    medidas += 1;
    const sombra = cs.boxShadow;
    if (sombra && sombra !== 'none' && sombra.includes('inset')) {
      for (const parte of sombra.split(/,(?![^(]*\))/)) {
        if (!parte.includes('inset')) continue;
        const color = parte.match(/(rgba?|oklch|oklab|lab|lch|color)\([^)]*\)/)?.[0];
        const m = parte.replace(/(rgba?|oklch|oklab|lab|lch|color)\([^)]*\)/g, '').match(/(-?[\d.]+)px\s+(-?[\d.]+)px/);
        if (!color || !m) continue;
        const x = parseFloat(m[1]); const y = parseFloat(m[2]);
        // Solo arriba (y > 0): una línea interior abajo es un divisor de fila.
        if (Math.abs(x) > 0.1 || y < 0.5) continue;
        const c = rgba(color);
        if (c[3] < 0.03) continue;
        if (luz(c) > luz(fondoDe(el)) + 8) brillos.push(`${nombre(el)} · sombra interior clara (${parte.trim().slice(0, 60)})`);
      }
    }
    const arriba = parseFloat(cs.borderTopWidth);
    if (arriba > 0 && cs.borderTopStyle !== 'none') {
      const ct = rgba(cs.borderTopColor);
      const abajoW = parseFloat(cs.borderBottomWidth);
      const cb = abajoW > 0 && cs.borderBottomStyle !== 'none' ? rgba(cs.borderBottomColor) : null;
      const lados = ['Left', 'Right'].every((l) => parseFloat(cs[`border${l}Width`]) > 0 && cs[`border${l}Style`] !== 'none');
      if (cb && lados && ct[3] > 0.03 && ct.join() !== cb.join()) {
        // Comparar mezclados sobre el fondo de la caja: un borde translúcido
        // más opaco arriba se ve más claro en oscuro.
        const fondo = fondoDe(el);
        const sobre = (c) => [0, 1, 2].map((i) => c[i] * c[3] + fondo[i] * (1 - c[3]));
        if (luz(sobre(ct)) > luz(sobre(cb)) + 6 && luz(sobre(ct)) > luz(fondo)) brillos.push(`${nombre(el)} · borde superior más claro`);
      }
    }
  }
  return { medidas, brillos: [...new Set(brillos)] };
}

const navegador = await abrirNavegador();
let fallas = 0;
let medidas = 0;
const todas = new Map();
for (const tema of TEMAS) {
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  const proyectoId = await preparar(pagina, tema);
  for await (const ruta of recorrer(pagina, proyectoId, FILTRO)) {
    const { medidas: n, brillos } = await pagina.evaluate(medir);
    medidas += n;
    if (brillos.length) {
      fallas += 1;
      console.log(`✗ ${tema.padEnd(6)} ${ruta} — ${brillos.length} brillos`);
      for (const b of brillos.slice(0, 8)) console.log(`     ${b}`);
      for (const b of brillos) todas.set(`${tema} ${b}`, (todas.get(`${tema} ${b}`) ?? 0) + 1);
    } else {
      console.log(`✓ ${tema.padEnd(6)} ${ruta}`);
    }
  }
  await pagina.close();
}
await navegador.close();

if (medidas < 200) {
  console.log(`\nSin medición suficiente (${medidas} cajas): un verde sobre nada no es un verde.`);
  process.exit(1);
}
if (todas.size) {
  console.log('\nDistintos:');
  for (const [b, veces] of [...todas].sort((a, z) => z[1] - a[1])) console.log(`  ${veces}× ${b}`);
}
console.log(fallas ? `\nBrillos: ${fallas} vistas con brillo claro arriba.` : `\nBrillos: ${medidas} cajas medidas, ninguna con brillo claro arriba.`);
process.exit(fallas ? 1 : 0);
