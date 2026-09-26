// Censo de textos cortados (no falla): recorre las rutas de qa-rutas.mjs con
// ?demo y cuenta los textos que se ven con elipsis o recortados, y los
// selectores cuya opción elegida no cabe. Sirve para medir antes y después
// de un ajuste de ancho (V14 de docs/loop-pulido.md).
//   npm run qa:truncados -- [--ancho 1440] [--alto 900] [--url http://127.0.0.1:5199]
import { abrirNavegador, opcion, prepararPagina, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const ANCHO = Number(opcion(args, '--ancho', '1440'));
const ALTO = Number(opcion(args, '--alto', '900'));
const BASE = opcion(args, '--url', 'http://127.0.0.1:5199').replace(/\/$/, '');

const navegador = await abrirNavegador();
const pagina = await navegador.newPage({ viewport: { width: ANCHO, height: ALTO } });
const proyectoId = await prepararPagina(pagina, BASE);
const porRuta = new Map();
for await (const ruta of recorrer(pagina, proyectoId)) {
  const hallados = await pagina.evaluate(() => {
    const salida = [];
    const visible = (r) => r.width > 0 && r.bottom > 0 && r.top < innerHeight;
    for (const el of document.querySelectorAll('body *')) {
      if (el.children.length > 2) continue;
      const cs = getComputedStyle(el);
      const multilinea = cs.webkitLineClamp !== 'none';
      if (cs.textOverflow !== 'ellipsis' && !multilinea) continue;
      const texto = (el.innerText || '').trim();
      if (!texto || !visible(el.getBoundingClientRect())) continue;
      const cortado = multilinea ? el.scrollHeight > el.clientHeight + 1 : el.scrollWidth > el.clientWidth + 1;
      if (!cortado) continue;
      // ¿Se puede leer completo? Pasar el mouse y buscar un `title`, nombre
      // accesible o ayuda enlazada en el elemento o sus ancestros (U39).
      el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      const inicio = texto.replace(/\s+/g, ' ').slice(0, 24);
      let legible = false;
      for (let n = el, i = 0; n && i <= 3 && !legible; n = n.parentElement, i += 1) {
        const propio = `${n.getAttribute('title') ?? ''} ${n.getAttribute('aria-label') ?? ''}`.replace(/\s+/g, ' ');
        legible = n.hasAttribute('aria-describedby') || propio.includes(inicio);
      }
      salida.push(`«${texto.replace(/\s+/g, ' ').slice(0, 50)}»${legible ? '' : ' (sin leerse completo)'}`);
    }
    const lienzo = document.createElement('canvas').getContext('2d');
    for (const select of document.querySelectorAll('select')) {
      const r = select.getBoundingClientRect();
      if (!visible(r)) continue;
      const cs = getComputedStyle(select);
      lienzo.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const texto = select.options[select.selectedIndex]?.text ?? '';
      const disponible = r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (lienzo.measureText(texto).width > disponible + 1) salida.push(`selector «${texto}»`);
    }
    return salida;
  });
  if (hallados.length) porRuta.set(ruta, hallados);
}
await navegador.close();

let total = 0;
let ilegibles = 0;
for (const [ruta, lista] of porRuta) {
  total += lista.length;
  ilegibles += lista.filter((texto) => texto.endsWith('(sin leerse completo)')).length;
  console.log(`\n${ruta} (${lista.length})`);
  for (const texto of [...new Set(lista)].slice(0, 12)) console.log(`   ${texto}`);
}
console.log(`\nTruncados a ${ANCHO}×${ALTO}: ${total} en ${porRuta.size} rutas; ${ilegibles} sin forma de leerlos completos (censo, no falla).`);
