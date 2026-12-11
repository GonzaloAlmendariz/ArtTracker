// iPhone y iPad (frente B, dic 2026). Con los módulos opcionales apagados
// (lo que ve una instalación nueva), recorre las pestañas de los siete
// destinos a 390×844 (iPhone) y 820×1180 (iPad) y comprueba:
//   - que nada se sale por la derecha de la pantalla, salvo dentro de algo
//     que se desliza a lo ancho (el Gantt, las pestañas);
//   - a 390, que la barra inferior está a la vista, que el menú lateral no,
//     y que cada botón de la barra mide al menos 44 px de alto.
// Falla si encuentra algo.
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:movil -- [--url http://localhost:5199]
import process from 'node:process';
import { abrirNavegador, esperarReposo, opcion as leerOpcion } from './qa-rutas.mjs';
import { DESTINOS, pestanasDeDestino } from '../src/app/destinos.js';
import { navigationPath } from '../src/app/navigation.js';

const args = process.argv.slice(2);
const BASE = leerOpcion(args, '--url', 'http://localhost:5199').replace(/\/$/, '');
const VISTAS = [
  { nombre: 'iPhone', width: 390, height: 844, barra: true },
  { nombre: 'iPad', width: 820, height: 1180, barra: false },
];

function medir(conBarra) {
  const ancho = document.documentElement.clientWidth;
  const desliza = (n) => {
    for (let a = n.parentElement; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (/(auto|scroll)/.test(cs.overflowX) && a.scrollWidth > a.clientWidth + 1 && a.getBoundingClientRect().right <= ancho + 2) return true;
    }
    return false;
  };
  const fuera = [];
  for (const n of document.querySelectorAll('.app-main *')) {
    const r = n.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.right <= ancho + 2) continue;
    if (n.parentElement && n.parentElement.getBoundingClientRect().right > ancho + 2) continue;
    if (getComputedStyle(n).visibility === 'hidden' || desliza(n)) continue;
    fuera.push(`${n.tagName.toLowerCase()}.${[...n.classList].join('.')} (${Math.round(r.right - ancho)} px)`);
  }
  const problemas = [...new Set(fuera)].slice(0, 6);
  if (conBarra) {
    const barra = document.querySelector('.barra-inferior');
    const menu = document.querySelector('.menu-lateral');
    if (!barra || barra.getBoundingClientRect().height === 0) problemas.push('sin barra inferior');
    if (menu && menu.getBoundingClientRect().width > 0) problemas.push('el menú lateral sigue a la vista');
    for (const b of document.querySelectorAll('.barra-inferior .barra-inferior-item')) {
      if (b.getBoundingClientRect().height < 44) problemas.push(`toque de ${Math.round(b.getBoundingClientRect().height)} px en la barra`);
    }
  }
  return problemas;
}

const navegador = await abrirNavegador();
let fallas = 0;
try {
  for (const vista of VISTAS) {
    const pagina = await navegador.newPage({ viewport: { width: vista.width, height: vista.height }, hasTouch: true });
    await pagina.goto(`${BASE}/?demo`);
    await pagina.evaluate(() => localStorage.setItem('arttracker:tema', 'light'));
    await pagina.goto(`${BASE}/?demo#/panorama/vista-general`);
    await pagina.waitForTimeout(1500);
    const proyectoId = await pagina.evaluate(() => {
      const boton = document.querySelector('.puerto-project-row');
      boton?.click();
      return new Promise((listo) => setTimeout(() => listo(location.hash.match(/proyectos\/([^/?]+)/)?.[1]), 600));
    });
    const rutas = DESTINOS.filter((d) => !d.modulo)
      .flatMap((d) => pestanasDeDestino(d, {}))
      .map((p) => navigationPath(p.moduleId, p.sectionId, { projectId: proyectoId }));
    for (const ruta of rutas) {
      await pagina.evaluate((h) => { location.hash = h; }, ruta);
      await pagina.waitForTimeout(700);
      await esperarReposo(pagina);
      const problemas = await pagina.evaluate(medir, vista.barra);
      if (problemas.length) fallas += 1;
      console.log(`${problemas.length ? '✗' : '✓'} ${vista.nombre.padEnd(7)} ${ruta}${problemas.length ? `\n    ${problemas.join('\n    ')}` : ''}`);
    }
    await pagina.close();
  }
} finally {
  await navegador.close();
}
console.log(fallas ? `\nMóvil: ${fallas} vistas con problemas.` : '\nMóvil: todo cabe en iPhone y iPad, con la barra inferior a la vista.');
process.exit(fallas ? 1 : 0);
