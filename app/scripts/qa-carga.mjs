// Carga percibida al navegar (docs/loops/loop-usabilidad.md, U13).
//
// Mide tareas largas (> 50 ms, PerformanceObserver «longtask») al entrar a
// cada ruta de qa-rutas, sobre el build de producción: en desarrollo React
// suma su propio costo y los números no sirven. Siembra los datos de la
// cartera de demostración en el almacenamiento local de una página nueva
// (nunca toca datos reales) y recorre las rutas dos veces; cuenta la segunda,
// con los módulos ya cargados.
//
// Regla exigida: ninguna ruta con una tarea de más de TOPE ms (150 por
// defecto: con la demo, el máximo medido es ~65 ms y el ruido llega a ~115).
//
//   npm run build && npx vite preview --port 5198 --host 127.0.0.1
//   npm run qa:carga [-- --base http://127.0.0.1:5198] [--tope 150]
import { demoDataset } from '../src/lib/demo-dataset.js';
import { abrirNavegador, opcion, rutas } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const BASE = opcion(args, '--base', 'http://127.0.0.1:5198').replace(/\/$/, '');
const TOPE = Number(opcion(args, '--tope', '150'));
const demo = JSON.stringify(demoDataset());

const navegador = await abrirNavegador();
const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
const errores = [];
pagina.on('pageerror', (e) => errores.push(e.message));
await pagina.addInitScript((datos) => {
  if (sessionStorage.getItem('qa-carga-sembrado')) return;
  localStorage.setItem('arttracker-data', datos);
  localStorage.setItem('arttracker:tema', 'light');
  sessionStorage.setItem('qa-carga-sembrado', '1');
}, demo);
await pagina.goto(`${BASE}/#/proyectos`);
await pagina.waitForTimeout(1500);
const proyectoId = await pagina.evaluate(() => location.hash.match(/proyectos\/([^/?]+)/)?.[1]);
if (!proyectoId) {
  console.error(`No se abrió ningún proyecto en ${BASE}: ¿está corriendo vite preview del build?`);
  await navegador.close();
  process.exit(2);
}
await pagina.evaluate(() => {
  window.__tareasLargas = [];
  new PerformanceObserver((lista) => {
    for (const entrada of lista.getEntries()) window.__tareasLargas.push(entrada.duration);
  }).observe({ type: 'longtask' });
});

const filas = [];
for (const pase of [1, 2]) {
  for (const ruta of rutas(proyectoId)) {
    await pagina.evaluate(() => { window.__tareasLargas = []; });
    await pagina.evaluate((h) => { location.hash = h; }, ruta);
    await pagina.waitForTimeout(1000);
    const tareas = await pagina.evaluate(() => window.__tareasLargas);
    if (pase === 2) filas.push({ ruta: ruta.replace(proyectoId, ':id'), n: tareas.length, max: Math.round(Math.max(0, ...tareas)) });
  }
}
await navegador.close();

filas.sort((a, b) => b.max - a.max);
for (const fila of filas) {
  const marca = fila.max > TOPE ? '✗' : '✓';
  console.log(`${marca} ${String(fila.max).padStart(4)} ms  ${String(fila.n).padStart(2)} tareas  ${fila.ruta}`);
}
const lentas = filas.filter((fila) => fila.max > TOPE);
const largas = filas.filter((fila) => fila.max > 50);
console.log(`\n${largas.length} de ${filas.length} rutas con alguna tarea > 50 ms; tope exigido ${TOPE} ms.`);
if (errores.length) console.log('Errores de página:', errores);
if (lentas.length || errores.length) {
  console.log(`${lentas.length} rutas sobre el tope.`);
  process.exit(1);
}
console.log('Carga: sin rutas sobre el tope.');
