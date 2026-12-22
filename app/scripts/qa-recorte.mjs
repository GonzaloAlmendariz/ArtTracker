// Contenido recortado sin desplazamiento. Las vistas de trabajo
// (.page-frame-body.es-workbench) recortan lo que no cabe (overflow: clip) y
// esperan que cada vista tenga su propio desplazamiento. Si una vista crece
// más que la pantalla sin él, lo de abajo queda fuera de alcance: ni la rueda
// ni el teclado llegan. Ningún otro gate lo veía (Resumen operativo, U13 del
// loop: con «Abrir todos» los últimos proyectos eran inalcanzables).
//
// Recorre las rutas de qa-rutas.mjs a 1440×900 y 1180×720; en cada una, y de
// nuevo tras pulsar «Abrir todos» si existe, busca piezas visibles (texto o
// controles) que caen fuera del recorte y no tienen un ancestro desplazable
// dentro de la vista. Falla si encuentra alguna.
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:recorte -- [--url http://localhost:5199] [--ruta /panorama]
import process from 'node:process';
import { abrirNavegador, esperarReposo, opcion as leerOpcion, prepararPagina, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const opcion = (nombre, defecto) => leerOpcion(args, nombre, defecto);
const BASE = opcion('--url', 'http://localhost:5199').replace(/\/$/, '');
const FILTRO = opcion('--ruta', '');
const VISTAS = [
  { nombre: 'escritorio', width: 1440, height: 900 },
  { nombre: 'compacta', width: 1180, height: 720 },
];

// Dentro de la página: piezas inalcanzables bajo el recorte de la vista.
function medir() {
  const cuerpo = document.querySelector('.page-frame-body.es-workbench');
  if (!cuerpo) return { medidas: 0, fuera: [] };
  const limite = cuerpo.getBoundingClientRect().bottom;
  const desplazable = (n) => {
    const cs = getComputedStyle(n);
    return /(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1;
  };
  // Una vista puede desplazar el cuerpo entero (Lecciones): entonces todo se alcanza.
  const cuerpoDesplazable = desplazable(cuerpo);
  const alcanzable = (n) => {
    if (cuerpoDesplazable) return true;
    for (let a = n.parentElement; a && a !== cuerpo; a = a.parentElement) if (desplazable(a)) return true;
    return false;
  };
  const oculto = (n) => {
    for (let a = n; a && a !== cuerpo; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.display === 'none' || cs.visibility === 'hidden') return true;
    }
    return false;
  };
  const piezas = [...cuerpo.querySelectorAll('button, a, input, select, textarea, h1, h2, h3, h4, p, li, td, th, strong, span')]
    // La tabla de un gráfico para lectores de pantalla no ocupa sitio.
    .filter((n) => n.getBoundingClientRect().width > 1 && !oculto(n) && !n.closest('.sr-only, .visually-hidden'));
  const fuera = piezas
    .filter((n) => n.getBoundingClientRect().top >= limite - 1 && !alcanzable(n))
    .map((n) => `${n.tagName.toLowerCase()}${n.className ? `.${String(n.className).split(' ')[0]}` : ''} «${(n.innerText || n.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}»`);
  return { medidas: piezas.length, fuera: [...new Set(fuera)] };
}

const navegador = await abrirNavegador();
let fallas = 0;
let medidas = 0;
for (const vista of VISTAS) {
  const pagina = await navegador.newPage({ viewport: { width: vista.width, height: vista.height } });
  const proyectoId = await prepararPagina(pagina, BASE);
  for await (const ruta of recorrer(pagina, proyectoId, FILTRO)) {
    const estados = [['', await pagina.evaluate(medir)]];
    // El caso largo: todo desplegado.
    const abrirTodos = pagina.getByRole('button', { name: 'Abrir todos', exact: true });
    if (await abrirTodos.count()) {
      await abrirTodos.first().click({ timeout: 3000 }).catch(() => {});
      await esperarReposo(pagina);
      estados.push([' · abrir todos', await pagina.evaluate(medir)]);
      await pagina.getByRole('button', { name: 'Cerrar todos', exact: true }).first().click({ timeout: 3000 }).catch(() => {});
    }
    for (const [sufijo, { medidas: n, fuera }] of estados) {
      medidas += n;
      if (fuera.length) {
        fallas += 1;
        console.log(`✗ ${vista.nombre.padEnd(10)} ${ruta}${sufijo} — ${fuera.length} piezas fuera de alcance`);
        for (const pieza of fuera.slice(0, 5)) console.log(`     ${pieza}`);
      } else {
        console.log(`✓ ${vista.nombre.padEnd(10)} ${ruta}${sufijo}`);
      }
    }
  }
  await pagina.close();
}
await navegador.close();

if (medidas < 50) {
  console.log(`\nSin medición suficiente (${medidas} piezas): un verde sobre nada no es un verde.`);
  process.exit(1);
}
console.log(fallas ? `\nRecorte: ${fallas} vistas con contenido fuera de alcance.` : '\nRecorte: todo el contenido se puede alcanzar.');
process.exit(fallas ? 1 : 0);
