// Texto suelto. Pedido del dueño: «la clave para que se vea bien es que el
// texto esté debidamente contenido en elementos profesionales y no un montón
// de texto suelto sin formato». Cada línea de texto de una vista de trabajo
// debe vivir dentro de una caja visible: una tarjeta, una fila, un panel, una
// etiqueta o un botón (fondo propio, borde o sombra). Si al subir por sus
// ancestros se llega al cuerpo de la página sin encontrar ninguna, está suelto
// sobre el lienzo.
//
// Recorre las rutas de qa-rutas.mjs a 1440×900 y 1180×720. Es un censo: lista
// cuántos textos sueltos hay por ruta y una muestra; con --exigir falla si
// encuentra alguno.
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:suelto -- [--url http://localhost:5199] [--ruta /panorama] [--exigir]
import process from 'node:process';
import { abrirNavegador, opcion as leerOpcion, prepararPagina, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const opcion = (nombre, defecto) => leerOpcion(args, nombre, defecto);
const BASE = opcion('--url', 'http://localhost:5199').replace(/\/$/, '');
const FILTRO = opcion('--ruta', '');
const EXIGIR = args.includes('--exigir');
const VISTAS = [
  { nombre: 'escritorio', width: 1440, height: 900 },
  { nombre: 'compacta', width: 1180, height: 720 },
];

// Dentro de la página: hojas de texto sin caja visible entre ellas y el cuerpo.
function medir() {
  const cuerpo = document.querySelector('.page-frame-body');
  if (!cuerpo) return { medidas: 0, sueltos: [] };
  const transparente = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
  const esCaja = (n) => {
    const cs = getComputedStyle(n);
    if (!transparente(cs.backgroundColor) || cs.backgroundImage !== 'none') return true;
    if (cs.boxShadow !== 'none') return true;
    return ['Top', 'Right', 'Bottom', 'Left'].some((lado) => parseFloat(cs[`border${lado}Width`]) >= 1 && cs[`border${lado}Style`] !== 'none' && !transparente(cs[`border${lado}Color`]));
  };
  const cache = new Map();
  const contenido = (n) => {
    if (cache.has(n)) return cache.get(n);
    let r;
    if (!n || n === cuerpo) r = false;
    else if (esCaja(n)) r = true;
    else r = contenido(n.parentElement);
    cache.set(n, r);
    return r;
  };
  const sueltos = [];
  let medidas = 0;
  const paseo = document.createTreeWalker(cuerpo, NodeFilter.SHOW_TEXT);
  for (let nodo = paseo.nextNode(); nodo; nodo = paseo.nextNode()) {
    const texto = nodo.textContent.trim();
    if (!texto) continue;
    const padre = nodo.parentElement;
    if (padre.closest('[aria-hidden="true"], .sr-only, .visually-hidden, svg')) continue;
    const rango = document.createRange();
    rango.selectNodeContents(nodo);
    const caja = rango.getBoundingClientRect();
    if (caja.width < 1 || caja.height < 1) continue;
    const cs = getComputedStyle(padre);
    if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    medidas += 1;
    if (!contenido(padre)) {
      const nombre = `${padre.tagName.toLowerCase()}${padre.className ? `.${String(padre.className).split(' ')[0]}` : ''}`;
      sueltos.push(`${nombre} «${texto.replace(/\s+/g, ' ').slice(0, 50)}»`);
    }
  }
  return { medidas, sueltos: [...new Set(sueltos)] };
}

const navegador = await abrirNavegador();
let rutasConSueltos = 0;
let total = 0;
let medidas = 0;
for (const vista of VISTAS) {
  const pagina = await navegador.newPage({ viewport: { width: vista.width, height: vista.height } });
  const proyectoId = await prepararPagina(pagina, BASE);
  for await (const ruta of recorrer(pagina, proyectoId, FILTRO)) {
    const { medidas: n, sueltos } = await pagina.evaluate(medir);
    medidas += n;
    if (sueltos.length) {
      rutasConSueltos += 1;
      total += sueltos.length;
      console.log(`✗ ${vista.nombre.padEnd(10)} ${ruta} — ${sueltos.length} textos sueltos`);
      for (const texto of sueltos.slice(0, 6)) console.log(`     ${texto}`);
    } else {
      console.log(`✓ ${vista.nombre.padEnd(10)} ${ruta}`);
    }
  }
  await pagina.close();
}
await navegador.close();

if (medidas < 50) {
  console.log(`\nSin medición suficiente (${medidas} textos): un verde sobre nada no es un verde.`);
  process.exit(1);
}
console.log(total
  ? `\nSuelto: ${total} textos sin caja en ${rutasConSueltos} vistas (de ${medidas} textos medidos).`
  : `\nSuelto: ${medidas} textos medidos, todos dentro de una caja.`);
process.exit(EXIGIR && total ? 1 : 0);
