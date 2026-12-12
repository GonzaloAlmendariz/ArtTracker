// Texto pegado al borde. Un contenedor con relleno inferior o borde (una fila,
// una tarjeta, una celda) debe dejar su texto dentro del relleno: si una línea
// baja más allá, el texto toca la línea divisoria o se sale de la caja. Lo vio
// el dueño en Panorama › Vista general («mira cómo choca con los bordes de
// forma poco simétrica»): la fila medía 72 px con alto fijo de cuadrícula y el
// nombre partido en dos líneas dejaba 8 px arriba y 0 abajo. Ningún gate lo veía.
//
// Recorre las rutas de qa-rutas.mjs a 1440×900 y 1180×720; en cada una, y de
// nuevo tras «Abrir todos» si existe, mide cada caja con relleno inferior
// (≥ 4 px) o borde inferior y falla si alguna línea de texto invade su relleno
// en más de 2 px. Las cajas desplazables no cuentan (su contenido baja a
// propósito), ni el texto dentro de un desplazable interior.
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:bordes -- [--url http://localhost:5199] [--ruta /panorama]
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

// Dentro de la página: cajas cuyo texto invade el relleno inferior.
// También los paneles de detalle acoplados (el día elegido del Calendario):
// ahí un evento de nombre largo se derramaba sobre el siguiente y el gate no lo
// veía, porque solo medía el cuerpo de la página (U22 del loop de ingreso).
function medir() {
  const cuerpos = [...document.querySelectorAll('.page-frame-body, .detail-panel')];
  if (!cuerpos.length) return { medidas: 0, pegados: [] };
  const desplazable = (n) => /(auto|scroll)/.test(getComputedStyle(n).overflowY);
  const pegados = [];
  let medidas = 0;
  for (const caja of cuerpos.flatMap((cuerpo) => [...cuerpo.querySelectorAll('*')])) {
    const cs = getComputedStyle(caja);
    if (cs.display === 'contents' || cs.display.startsWith('inline') || cs.visibility === 'hidden') continue;
    const relleno = parseFloat(cs.paddingBottom);
    const borde = parseFloat(cs.borderBottomWidth);
    if (relleno < 4 && borde < 1) continue;
    if (desplazable(caja)) continue;
    const r = caja.getBoundingClientRect();
    if (r.height < 1 || r.width < 1) continue;
    medidas += 1;
    const limite = r.bottom - borde - relleno;
    let peor = 0;
    let texto = '';
    let partida = 0;
    let textoPartido = '';
    const paseo = document.createTreeWalker(caja, NodeFilter.SHOW_TEXT);
    for (let nodo = paseo.nextNode(); nodo; nodo = paseo.nextNode()) {
      if (!nodo.textContent.trim()) continue;
      const padre = nodo.parentElement;
      if (padre.closest('[aria-hidden="true"], .sr-only, .visually-hidden')) continue;
      // Fuera del flujo (un pie colocado debajo a propósito) o dentro de un
      // desplazable interior: no es texto de esta caja.
      let interior = false;
      for (let a = padre; a && a !== caja; a = a.parentElement) {
        const ca = getComputedStyle(a);
        // Una caja interior con su propio relleno o borde (un chip, un botón
        // de pie a todo el ancho) responde por su texto: se mide aparte.
        const propia = !ca.display.startsWith('inline') && (parseFloat(ca.paddingBottom) >= 4 || parseFloat(ca.borderBottomWidth) >= 1);
        if (propia || desplazable(a) || /absolute|fixed/.test(ca.position)) { interior = true; break; }
      }
      if (interior) continue;
      // Una línea que un recorte (overflow oculto, de la caja o de dentro)
      // deja entera fuera de vista no se ve: no toca nada. Una que el recorte
      // parte por la mitad sí cuenta: hasta donde se ve contra el relleno, y
      // como línea partida si se ve más de 1 px y quedan más de 2 px ocultos.
      let corte = Infinity;
      for (let a = padre; a; a = a === caja ? null : a.parentElement) {
        if (/hidden|clip/.test(getComputedStyle(a).overflowY)) corte = Math.min(corte, a.getBoundingClientRect().bottom);
      }
      const rango = document.createRange();
      rango.selectNodeContents(nodo);
      for (const linea of rango.getClientRects()) {
        if (!linea.height || linea.top >= corte - 0.5) continue;
        const exceso = Math.min(linea.bottom, corte) - limite;
        if (exceso > peor) { peor = exceso; texto = nodo.textContent.trim().replace(/\s+/g, ' ').slice(0, 40); }
        if (linea.top < corte - 1 && linea.bottom > corte + 2) {
          partida = Math.max(partida, corte - linea.top);
          textoPartido = nodo.textContent.trim().replace(/\s+/g, ' ').slice(0, 40);
        }
      }
    }
    const nombre = `${caja.tagName.toLowerCase()}${caja.className ? `.${String(caja.className).split(' ')[0]}` : ''}`;
    if (peor > 2) pegados.push(`${nombre} «${texto}» · ${Math.round(peor)} px`);
    if (partida) pegados.push(`${nombre} «${textoPartido}» · línea partida, se ven ${Math.round(partida)} px`);
  }
  // El riel de módulos (dic 2026, lo primero que vio el dueño): cada nombre
  // bajo su icono deja al menos 4 px a cada lado del riel.
  const riel = document.querySelector('.app-rail');
  if (riel && riel.getClientRects().length) {
    const r = riel.getBoundingClientRect();
    for (const etiqueta of riel.querySelectorAll('.rail-etiqueta')) {
      const e = etiqueta.getBoundingClientRect();
      if (!e.width) continue;
      medidas += 1;
      const margen = Math.min(e.left - r.left, r.right - e.right);
      if (margen < 4) pegados.push(`riel «${etiqueta.textContent.trim()}» · ${Math.round(margen)} px al borde del riel`);
    }
  }
  return { medidas, pegados: [...new Set(pegados)] };
}

const navegador = await abrirNavegador();
let fallas = 0;
let medidas = 0;
for (const vista of VISTAS) {
  const pagina = await navegador.newPage({ viewport: { width: vista.width, height: vista.height } });
  const proyectoId = await prepararPagina(pagina, BASE);
  for await (const ruta of recorrer(pagina, proyectoId, FILTRO)) {
    const estados = [['', await pagina.evaluate(medir)]];
    const abrirTodos = pagina.getByRole('button', { name: 'Abrir todos', exact: true });
    if (await abrirTodos.count()) {
      await abrirTodos.first().click({ timeout: 3000 }).catch(() => {});
      await esperarReposo(pagina);
      estados.push([' · abrir todos', await pagina.evaluate(medir)]);
      await pagina.getByRole('button', { name: 'Cerrar todos', exact: true }).first().click({ timeout: 3000 }).catch(() => {});
    }
    for (const [sufijo, { medidas: n, pegados }] of estados) {
      medidas += n;
      if (pegados.length) {
        fallas += 1;
        console.log(`✗ ${vista.nombre.padEnd(10)} ${ruta}${sufijo} — ${pegados.length} cajas con texto en el borde`);
        for (const caja of pegados.slice(0, 6)) console.log(`     ${caja}`);
      } else {
        console.log(`✓ ${vista.nombre.padEnd(10)} ${ruta}${sufijo}`);
      }
    }
  }
  await pagina.close();
}
await navegador.close();

if (medidas < 50) {
  console.log(`\nSin medición suficiente (${medidas} cajas): un verde sobre nada no es un verde.`);
  process.exit(1);
}
console.log(fallas ? `\nBordes: ${fallas} vistas con texto pegado al borde.` : `\nBordes: ${medidas} cajas medidas, ningún texto toca su borde.`);
process.exit(fallas ? 1 : 0);
