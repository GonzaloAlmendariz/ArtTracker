// Sin franjas laterales de acento. Regla del dueño (12 dic 2026): ningún
// bloque, tarjeta, fila o aviso se resalta con una línea más gruesa o de color
// a la izquierda o a la derecha («estilo quemado, se nota a la legua que es
// hecho por IA»). El estado se dice con tono de fondo, icono y palabra.
//
// Recorre las rutas de qa-rutas.mjs a 1440×900 y 820×1180 (iPad; el iPhone lo cubre qa:movil) y, en cada elemento
// visible de al menos 24×16 px, busca:
//   · un borde izquierdo o derecho de 2 px o más que no repite el del otro lado;
//   · un borde lateral de 1 px de otro color que el resto del borde, en una caja
//     que no tiene borde arriba y abajo (la «barra» de un aviso);
//   · una sombra interior desplazada en x (inset Npx 0);
//   · un ::before o ::after absoluto, de 4 px de ancho o menos, pegado a un
//     lado y de al menos la mitad del alto de la caja, con fondo visible.
// Quedan fuera los separadores de 1 px del color de borde, las celdas de una
// tabla o rejilla (borde entre columnas) y el Gantt (las barras tienen inicio
// y fin dibujados a propósito).
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:franjas -- [--url http://localhost:5199] [--ruta /panorama]
import process from 'node:process';
import { abrirNavegador, opcion as leerOpcion, prepararPagina, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const opcion = (nombre, defecto) => leerOpcion(args, nombre, defecto);
const BASE = opcion('--url', 'http://localhost:5199').replace(/\/$/, '');
const FILTRO = opcion('--ruta', '');
const VISTAS = [
  { nombre: 'escritorio', width: 1440, height: 900 },
  { nombre: 'ipad', width: 820, height: 1180 },
];

function medir() {
  const visible = (c) => c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c);
  const nombre = (n) => `${n.tagName.toLowerCase()}${typeof n.className === 'string' && n.className ? `.${n.className.trim().split(/\s+/).slice(0, 2).join('.')}` : ''}`;
  const franjas = [];
  let medidas = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.gantt-barra, .gantt-track, .sf-cal, svg, td, th, [role="gridcell"], [role="columnheader"], .kit-visual')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 16) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    medidas += 1;
    const lado = (l) => ({ w: parseFloat(cs[`border${l}Width`]), c: cs[`border${l}Color`], s: cs[`border${l}Style`] });
    const izq = lado('Left'); const der = lado('Right'); const arr = lado('Top'); const aba = lado('Bottom');
    const activo = (b) => b.w > 0 && b.s !== 'none' && visible(b.c);
    for (const [nom, b, otro] of [['izquierda', izq, der], ['derecha', der, izq]]) {
      if (!activo(b)) continue;
      const grueso = b.w >= 2 && !(activo(otro) && Math.abs(otro.w - b.w) < 0.5);
      const barra = b.w >= 1 && !activo(arr) && !activo(aba) && !activo(otro) && r.height >= 24 && b.c !== cs.color
        && r.width >= 120 && cs.borderRadius !== '0px';
      if (grueso || barra) franjas.push(`${nombre(el)} · borde ${nom} ${b.w}px`);
    }
    const sombra = cs.boxShadow;
    if (sombra && sombra !== 'none') {
      for (const parte of sombra.split(/,(?![^(]*\))/)) {
        const m = parte.match(/inset/) && parte.replace(/rgba?\([^)]*\)/g, '').match(/(-?[\d.]+)px\s+(-?[\d.]+)px/);
        if (m && Math.abs(parseFloat(m[1])) >= 2 && Math.abs(parseFloat(m[2])) < 0.5) franjas.push(`${nombre(el)} · sombra interior lateral ${m[1]}px`);
      }
    }
    for (const pseudo of ['::before', '::after']) {
      const ps = getComputedStyle(el, pseudo);
      if (ps.content === 'none' || ps.display === 'none' || !/absolute|fixed/.test(ps.position)) continue;
      const ancho = parseFloat(ps.width);
      const alto = parseFloat(ps.height);
      if (!(ancho > 0 && ancho <= 4 && alto >= Math.max(12, r.height * 0.5))) continue;
      if (!visible(ps.backgroundColor) && ps.backgroundImage === 'none') continue;
      const pegado = parseFloat(ps.left) <= 2 || parseFloat(ps.right) <= 2;
      if (pegado) franjas.push(`${nombre(el)}${pseudo} · barra lateral de ${ancho}px`);
    }
  }
  return { medidas, franjas: [...new Set(franjas)] };
}

const navegador = await abrirNavegador();
let fallas = 0;
let medidas = 0;
const todas = new Map();
for (const vista of VISTAS) {
  const pagina = await navegador.newPage({ viewport: { width: vista.width, height: vista.height } });
  const proyectoId = await prepararPagina(pagina, BASE);
  for await (const ruta of recorrer(pagina, proyectoId, FILTRO)) {
    const { medidas: n, franjas } = await pagina.evaluate(medir);
    medidas += n;
    if (franjas.length) {
      fallas += 1;
      console.log(`✗ ${vista.nombre.padEnd(10)} ${ruta} — ${franjas.length} franjas laterales`);
      for (const f of franjas.slice(0, 8)) console.log(`     ${f}`);
      for (const f of franjas) todas.set(f, (todas.get(f) ?? 0) + 1);
    } else {
      console.log(`✓ ${vista.nombre.padEnd(10)} ${ruta}`);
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
  console.log('\nDistintas:');
  for (const [f, veces] of [...todas].sort((a, b) => b[1] - a[1])) console.log(`  ${veces}× ${f}`);
}
console.log(fallas ? `\nFranjas: ${fallas} vistas con franjas laterales de acento.` : `\nFranjas: ${medidas} cajas medidas, ninguna con franja lateral.`);
process.exit(fallas ? 1 : 0);
