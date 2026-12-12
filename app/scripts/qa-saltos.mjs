// Censo de saltos de línea desparejos (no falla): títulos, rótulos y textos
// cortos (≤ 60 caracteres, 2 o 3 líneas) cuya última línea mide menos del
// 60 % de la primera, como «Avance de mi / equipo» (V15 de docs/loops/loop-pulido.md).
//   npm run qa:saltos -- [--ancho 1440] [--alto 900] [--url http://localhost:5199]
import { abrirNavegador, opcion, prepararPagina, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const ANCHO = Number(opcion(args, '--ancho', '1440'));
const ALTO = Number(opcion(args, '--alto', '900'));
const BASE = opcion(args, '--url', 'http://localhost:5199').replace(/\/$/, '');

const navegador = await abrirNavegador();
const pagina = await navegador.newPage({ viewport: { width: ANCHO, height: ALTO } });
const proyectoId = await prepararPagina(pagina, BASE);
const hallazgos = new Map();
for await (const ruta of recorrer(pagina, proyectoId)) {
  const encontrados = await pagina.evaluate(() => {
    const salida = [];
    for (const el of document.querySelectorAll('h1,h2,h3,h4,label,button,th,dt,.micro-label,strong,span,small,b')) {
      const texto = [...el.childNodes].filter((nodo) => nodo.nodeType === 3).map((nodo) => nodo.textContent).join('').trim();
      if (!texto || texto.length > 60 || texto.split(/\s+/).length < 2) continue;
      const caja = el.getBoundingClientRect();
      if (!caja.width || caja.bottom < 0 || caja.top > innerHeight) continue;
      const estilo = getComputedStyle(el);
      if (estilo.whiteSpace === 'nowrap' || estilo.visibility === 'hidden') continue;
      const rango = document.createRange();
      rango.selectNodeContents(el);
      const lineas = [...rango.getClientRects()].filter((linea) => linea.width > 1);
      const arribas = [...new Set(lineas.map((linea) => Math.round(linea.top)))];
      if (arribas.length < 2 || arribas.length > 3) continue;
      const ancho = (arriba) => lineas.filter((linea) => Math.round(linea.top) === arriba).reduce((suma, linea) => suma + linea.width, 0);
      if (ancho(arribas.at(-1)) < ancho(arribas[0]) * 0.6) salida.push(`«${texto.replace(/\s+/g, ' ')}» en ${arribas.length} líneas`);
    }
    return salida;
  });
  for (const hallazgo of encontrados) if (!hallazgos.has(hallazgo)) hallazgos.set(hallazgo, ruta);
}
await navegador.close();
for (const [hallazgo, ruta] of hallazgos) console.log(`${hallazgo}  ← ${ruta}`);
console.log(`\nSaltos desparejos a ${ANCHO}×${ALTO}: ${hallazgos.size} (censo, no falla).`);
