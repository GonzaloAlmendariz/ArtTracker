// Censo de columnas que no alinean (no falla): en cada lista de filas
// hermanas (misma clase, apiladas, mismo número de celdas) compara dónde
// empieza y dónde termina cada celda. Una columna cuenta si varían a la vez
// su borde izquierdo y el derecho en más de 2 px: así no se cuentan las
// cifras alineadas a un lado a propósito (V13 de docs/loops/loop-pulido.md).
//   npm run qa:columnas -- [--ancho 1440] [--alto 900] [--url http://localhost:5199]
import { abrirNavegador, opcion, prepararPagina, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const ANCHO = Number(opcion(args, '--ancho', '1440'));
const ALTO = Number(opcion(args, '--alto', '900'));
const BASE = opcion(args, '--url', 'http://localhost:5199').replace(/\/$/, '');

const navegador = await abrirNavegador();
const pagina = await navegador.newPage({ viewport: { width: ANCHO, height: ALTO } });
const proyectoId = await prepararPagina(pagina, BASE);
let total = 0;
for await (const ruta of recorrer(pagina, proyectoId)) {
  const hallados = await pagina.evaluate(() => {
    const salida = [];
    const vistas = new Set();
    const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
    const rango = (valores) => Math.max(...valores) - Math.min(...valores);
    for (const padre of document.querySelectorAll('body *')) {
      const hijos = [...padre.children].filter(visible);
      if (hijos.length < 3) continue;
      const porClase = new Map();
      for (const fila of hijos) {
        const clave = `${fila.tagName.toLowerCase()}.${[...fila.classList].sort().join('.')}`;
        if (!porClase.has(clave)) porClase.set(clave, []);
        porClase.get(clave).push(fila);
      }
      for (const [clase, filas] of porClase) {
        if (filas.length < 3) continue;
        const arribas = filas.map((fila) => Math.round(fila.getBoundingClientRect().top));
        if (new Set(arribas).size < filas.length) continue;
        const celdas = filas.map((fila) => [...fila.children].filter(visible));
        const n = celdas[0].length;
        if (n < 2 || celdas.some((lista) => lista.length !== n)) continue;
        for (let i = 1; i < n; i += 1) {
          const cajas = celdas.map((lista) => lista[i].getBoundingClientRect());
          const izquierda = rango(cajas.map((caja) => caja.left));
          const derecha = rango(cajas.map((caja) => caja.right));
          if (Math.min(izquierda, derecha) <= 2 || izquierda > 200) continue;
          if (vistas.has(`${clase}:${i}`)) continue;
          vistas.add(`${clase}:${i}`);
          const muestra = (celdas[0][i].innerText || '').trim().replace(/\s+/g, ' ').slice(0, 30);
          salida.push(`${clase} · columna ${i + 1} «${muestra}» · se corre ${Math.round(Math.min(izquierda, derecha))} px`);
        }
      }
    }
    return salida;
  });
  if (!hallados.length) continue;
  total += hallados.length;
  console.log(`\n${ruta} (${hallados.length})`);
  for (const hallado of hallados.slice(0, 10)) console.log(`   ${hallado}`);
}
await navegador.close();
console.log(`\nColumnas que no alinean a ${ANCHO}×${ALTO}: ${total} (censo, no falla).`);
