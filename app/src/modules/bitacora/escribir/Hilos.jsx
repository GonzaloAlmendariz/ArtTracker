// La línea que une la frase con lo que mueve en el plan. Se redibuja unos
// instantes después de cada cambio, mientras las barras llegan a su sitio.
import { useEffect, useLayoutEffect, useRef } from 'react';

const NS = 'http://www.w3.org/2000/svg';
const SIGUE = 950;

function trazar(svg, trazos, pares) {
  const lista = pares.map((p) => ({ ...p, y0: Math.round(p.y0) + 0.5, y1: Math.round(p.y1) + 0.5 }));
  // Dos frases del mismo renglón salen separadas, y cada una baja por su carril.
  const origenes = [...new Map(lista.map((p) => [p.grupo, p])).values()];
  for (const y of new Set(origenes.map((p) => p.y0))) {
    const juntas = origenes.filter((p) => p.y0 === y).sort((a, b) => a.y1 - b.y1);
    juntas.forEach((p, i) => { p.sube = (i - (juntas.length - 1) / 2) * 9; });
  }
  const origenDe = new Map(origenes.map((p) => [p.grupo, p]));
  for (const p of lista) p.y0 += origenDe.get(p.grupo).sube || 0;
  origenes.sort((a, b) => {
    const bajaA = a.y1 > a.y0;
    const bajaB = b.y1 > b.y0;
    if (bajaA !== bajaB) return bajaA ? 1 : -1;
    return bajaA ? b.y0 - a.y0 : a.y0 - b.y0;
  });

  const vivos = new Set(lista.map((p) => p.clave));
  for (const [clave, g] of trazos) {
    if (vivos.has(clave)) continue;
    trazos.delete(clave);
    g.classList.add('se-va');
    window.setTimeout(() => g.remove(), 200);
  }
  for (const { clave, grupo, x0, y0, x1, y1, tono, tenue, punteado } of lista) {
    let g = trazos.get(clave);
    if (!g) {
      g = document.createElementNS(NS, 'g');
      const linea = document.createElementNS(NS, 'path');
      linea.setAttribute('pathLength', '1');
      const puntos = [0, 1].map(() => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', '3'); return c; });
      g.append(linea, ...puntos);
      svg.append(g);
      trazos.set(clave, g);
    }
    const n = origenes.length;
    const separacion = n > 1 ? Math.min(9, (x1 - x0 - 20) / (n - 1)) : 0;
    const x = Math.round((x0 + x1) / 2 + (origenes.indexOf(origenDe.get(grupo)) - (n - 1) / 2) * separacion);
    const dy = y1 - y0;
    const s = Math.sign(dy);
    const r = Math.max(0, Math.min(9, Math.abs(dy) / 2, x - x0, x1 - x));
    g.style.setProperty('--np-tono', tono);
    g.classList.toggle('es-tenue', Boolean(tenue));
    g.classList.toggle('es-punteado', Boolean(punteado));
    g.children[0].setAttribute('d', Math.abs(dy) < 1
      ? `M${x0} ${y0}H${x1}`
      : `M${x0} ${y0}H${x - r}Q${x} ${y0} ${x} ${y0 + s * r}V${y1 - s * r}Q${x} ${y1} ${x + r} ${y1}H${x1}`);
    for (const [c, cx, cy] of [[g.children[1], x0, y0], [g.children[2], x1, y1]]) { c.setAttribute('cx', cx); c.setAttribute('cy', cy); }
  }
}

// `medir()` devuelve los pares ya medidos ({ clave, grupo, x0, y0, x1, y1,
// tono, tenue, punteado }), respecto de la ventana.
export default function Hilos({ medir }) {
  const svgRef = useRef(null);
  const trazos = useRef(new Map());
  const medirRef = useRef(medir);
  const seguir = useRef(() => {});
  useLayoutEffect(() => { medirRef.current = medir; seguir.current(); });
  useEffect(() => {
    const svg = svgRef.current;
    let hasta = 0;
    let cuadro = 0;
    const dibujar = () => {
      const marco = svg.getBoundingClientRect();
      trazar(svg, trazos.current, medirRef.current().map((p) => ({ ...p, x0: p.x0 - marco.left, x1: p.x1 - marco.left, y0: p.y0 - marco.top, y1: p.y1 - marco.top })));
    };
    const vuelta = () => { dibujar(); cuadro = performance.now() < hasta ? requestAnimationFrame(vuelta) : 0; };
    seguir.current = (ms = SIGUE) => { hasta = performance.now() + ms; if (!cuadro) cuadro = requestAnimationFrame(vuelta); };
    seguir.current();
    const enSeguida = () => seguir.current(120);
    window.addEventListener('resize', enSeguida);
    document.addEventListener('scroll', enSeguida, true);
    return () => {
      cancelAnimationFrame(cuadro);
      seguir.current = () => {};
      window.removeEventListener('resize', enSeguida);
      document.removeEventListener('scroll', enSeguida, true);
    };
  }, []);
  return <svg ref={svgRef} className="np-hilos" aria-hidden="true" />;
}
