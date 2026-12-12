// Barrido estético contra las escaleras de forma de la guía (§5.8): radio,
// elevación, alto de control y contraste de texto. Recorre las mismas rutas
// que qa:choques (?demo, tema claro) y mide el estilo calculado.
//
// Cada regla puede estar exigida (falla) o en censo (solo informa). Una regla
// pasa a exigida cuando su migración está hecha (unidades C3–C5 de
// docs/loops/loop-pulido.md); desde ahí, un valor fuera de escalera es un defecto.
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:estetica -- [--ruta /panorama] [--tema dark] [--json informe.json]
import process from 'node:process';
import fs from 'node:fs';
import { abrirNavegador, opcion, prepararPagina, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const BASE = opcion(args, '--url', 'http://localhost:5199').replace(/\/$/, '');
const FILTRO = opcion(args, '--ruta', '');
const TEMA = opcion(args, '--tema', 'light');
const SALIDA = opcion(args, '--json', '');

// true = exigida. Se activan a medida que cada migración queda hecha.
const EXIGIR = {
  radio: true, // C4 (hecha)
  sombra: true, // C3 (hecha)
  anidada: true, // C3 (hecha)
  alto: true, // C8 (hecha)
  contraste: true, // C5 (hecha: Vaho #637370, D21)
  grafico: true, // C9 (hecha): contraste no textual (≥ 3:1)
};

// En oscuro el contraste ya está migrado (C6) y se exige; en claro espera la
// decisión sobre el color de marca del texto tenue (C5).
const exigida = (regla) => EXIGIR[regla];

// Se ejecuta dentro de la página.
function medir() {
  const ESCALA_RADIO = [0, 6, 8, 12, 16]; // identidad 1.3 (D25)
  const ESCALA_ALTO = [24, 28, 32, 36, 42];
  const TOL = 1;
  const describir = (n) => {
    const partes = [];
    for (let a = n; a && a !== document.body && partes.length < 3; a = a.parentElement) {
      const clase = [...a.classList].filter((c) => !/^x[0-9a-z]{5,8}$/.test(c) && !c.startsWith('is-')).slice(0, 2).join('.');
      partes.unshift(`${a.tagName.toLowerCase()}${clase ? `.${clase}` : ''}`);
    }
    const texto = (n.getAttribute('aria-label') || n.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    return `${partes.join(' > ')}${texto ? ` «${texto}»` : ''}`;
  };
  const visible = (n) => {
    const r = n.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) return false;
    for (let a = n; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    }
    return true;
  };
  // Valores calculados de los tokens de elevación.
  const sonda = document.createElement('div');
  document.body.append(sonda);
  const elevaciones = new Set(['--shadow-low', '--shadow-raised', '--shadow-popover', '--shadow-high'].map((t) => {
    sonda.style.boxShadow = `var(${t})`;
    return getComputedStyle(sonda).boxShadow;
  }));
  sonda.remove();
  // Capas de una sombra calculada: separa por comas fuera de paréntesis.
  const capas = (valor) => {
    const out = []; let nivel = 0; let actual = '';
    for (const c of valor) {
      if (c === '(') nivel += 1; if (c === ')') nivel -= 1;
      if (c === ',' && nivel === 0) { out.push(actual.trim()); actual = ''; } else actual += c;
    }
    if (actual.trim()) out.push(actual.trim());
    return out;
  };
  const esElevacion = (capa) => {
    if (/\binset\b/.test(capa)) return false;
    const px = [...capa.replace(/(rgba?|color)\([^)]*\)/g, '').matchAll(/(-?[\d.]+)px/g)].map((m) => Number(m[1]));
    const [x = 0, y = 0, blur = 0] = px;
    // Un anillo (solo spread) o una línea de 1 px sin desenfoque (separador)
    // no elevan.
    return blur > 0 || Math.abs(x) > 1 || Math.abs(y) > 1;
  };
  // Contraste.
  const rgba = (c) => {
    let m = c.match(/rgba?\(([^)]+)\)/);
    if (m) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; }
    m = c.match(/color\(srgb ([^)]+)\)/);
    if (m) { const v = m[1].split(/[ /]+/).filter(Boolean).map(Number); return [v[0] * 255, v[1] * 255, v[2] * 255, v[3] ?? 1]; }
    return null;
  };
  const mezclar = (arriba, abajo) => {
    const a = arriba[3];
    return [0, 1, 2].map((i) => arriba[i] * a + abajo[i] * (1 - a)).concat(1);
  };
  const fondo = (n) => {
    const pila = [];
    for (let a = n; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.backgroundImage !== 'none' && !/^url/.test(cs.backgroundImage)) return null; // degradado: no medible
      const c = rgba(cs.backgroundColor);
      if (c && c[3] > 0) { pila.push(c); if (c[3] >= 1) break; }
    }
    let color = [255, 255, 255, 1];
    for (const c of pila.reverse()) color = mezclar(c, color);
    return color;
  };
  const luminancia = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contraste = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

  const hallazgos = [];
  const cuenta = { elementos: 0, textos: 0, controles: 0, graficos: 0 };
  const raiz = document.querySelector('.app-shell') ?? document.body;
  // Contraste no textual (WCAG 1.4.11, ≥ 3:1): el ícono de un botón que solo
  // tiene ícono (es todo su contenido) y el ícono de proyecto (identifica el
  // proyecto). Los íconos que acompañan a un texto son decorativos.
  for (const svg of raiz.querySelectorAll('button svg, a svg, .icono-proyecto svg')) {
    const control = svg.closest('button, a');
    const soloIcono = control && !control.textContent.trim();
    const deProyecto = svg.closest('.icono-proyecto');
    if (!(soloIcono || deProyecto) || !visible(svg)) continue;
    const r = svg.getBoundingClientRect();
    if (r.width < 8) continue;
    cuenta.graficos += 1;
    const cs = getComputedStyle(svg);
    const trazo = cs.stroke && cs.stroke !== 'none' ? cs.stroke : cs.color;
    const color = rgba(trazo);
    const bajo = fondo(svg.parentElement);
    if (!color || !bajo) continue;
    let opacidad = 1;
    for (let a = svg; a && a !== document.body; a = a.parentElement) opacidad *= Number(getComputedStyle(a).opacity);
    const efectivo = mezclar([color[0], color[1], color[2], (color[3] ?? 1) * opacidad], bajo);
    const deshabilitado = svg.closest(':disabled, [aria-disabled="true"]');
    const ratio = contraste(efectivo, bajo);
    if (!deshabilitado && ratio < 3) hallazgos.push({ regla: 'grafico', valor: `${ratio.toFixed(2)}:1 (mín 3)`, a: describir(control ?? deProyecto) });
  }
  for (const n of raiz.querySelectorAll('*')) {
    if (!visible(n) || n.closest('[aria-hidden="true"], svg')) continue;
    cuenta.elementos += 1;
    const cs = getComputedStyle(n);
    const r = n.getBoundingClientRect();
    // Radio.
    const radio = cs.borderTopLeftRadius;
    // Fuera de la regla: glifos de menos de 16 px (rombos, muestras de
    // leyenda), donde el radio es óptico, y los íconos cuadrados con radio en
    // porcentaje (isotipo e ícono de proyecto: su forma es de identidad).
    const glifo = Math.min(r.width, r.height) < 16;
    const iconoIdentidad = radio.endsWith('%') && Math.abs(r.width - r.height) <= 2 && r.width <= 48;
    if (radio !== '0px' && !glifo && !iconoIdentidad) {
      const px = parseFloat(radio);
      const circulo = radio.endsWith('%') ? px >= 50 : px >= Math.min(r.width, r.height) / 2 - TOL;
      const pildora = px >= 999;
      if (!circulo && !pildora && !ESCALA_RADIO.some((v) => Math.abs(v - px) <= TOL / 2)) {
        hallazgos.push({ regla: 'radio', valor: radio, a: describir(n) });
      }
    }
    // Sombra de elevación fuera de la escalera.
    if (cs.boxShadow !== 'none') {
      const elevadoras = capas(cs.boxShadow).filter(esElevacion);
      if (elevadoras.length) {
        const soloElevacion = elevadoras.join(', ');
        if (![...elevaciones].some((e) => e === soloElevacion || e === cs.boxShadow)) {
          hallazgos.push({ regla: 'sombra', valor: soloElevacion.slice(0, 70), a: describir(n) });
        }
        // Borde + elevación dentro de otra superficie elevada.
        const conBorde = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none';
        if (conBorde) {
          for (let a = n.parentElement; a && a !== raiz; a = a.parentElement) {
            const ca = getComputedStyle(a);
            if (ca.boxShadow !== 'none' && capas(ca.boxShadow).some(esElevacion)) {
              hallazgos.push({ regla: 'anidada', valor: 'borde + sombra dentro de superficie elevada', a: describir(n) });
              break;
            }
          }
        }
      }
    }
    // Alto de control (botones y campos de una línea; no casillas ni filas).
    // Las barras de las grillas temporales (calendario, cronograma) toman su
    // alto de la grilla, no de la escala de controles.
    const enGrillaTemporal = n.closest('.cal-month-event-layer, .cal-month-grid, .gantt');
    if (!enGrillaTemporal && n.matches('button, input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), select, [role="tab"]')) {
      cuenta.controles += 1;
      const conCaja = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(cs.borderTopWidth) > 0;
      const alto = r.height;
      // Un botón con dos o más líneas de texto (título y detalle) es una fila
      // o una tarjeta clicable: su alto sale de la escala de filas.
      const lineas = new Set();
      const rango = document.createRange();
      rango.selectNodeContents(n);
      for (const linea of rango.getClientRects()) if (linea.width > 0 && linea.height > 0) lineas.add(Math.round(linea.top / 4));
      const esFila = lineas.size > 1 && n.matches('button, [role="tab"]');
      if (conCaja && !esFila && alto <= 48 && !ESCALA_ALTO.some((v) => Math.abs(v - alto) <= TOL)) {
        hallazgos.push({ regla: 'alto', valor: `${Math.round(alto)}px`, a: describir(n) });
      }
    }
    // Contraste de texto propio.
    const propio = [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
    if (propio) {
      cuenta.textos += 1;
      const color = rgba(cs.color);
      const bajo = fondo(n);
      if (color && bajo) {
        const efectivo = color[3] < 1 ? mezclar(color, bajo) : color;
        const ratio = contraste(efectivo, bajo);
        const tam = parseFloat(cs.fontSize);
        const grande = tam >= 18.66 || (tam >= 14 && Number(cs.fontWeight) >= 700);
        const minimo = grande ? 3 : 4.5;
        const deshabilitado = n.closest(':disabled, [aria-disabled="true"]');
        if (!deshabilitado && ratio < minimo) {
          hallazgos.push({ regla: 'contraste', valor: `${ratio.toFixed(2)}:1 (mín ${minimo})`, a: describir(n) });
        }
      }
    }
  }
  return { hallazgos, cuenta };
}

const navegador = await abrirNavegador();
const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
const errores = [];
pagina.on('pageerror', (e) => errores.push(e.message));
const proyectoId = await prepararPagina(pagina, BASE);
if (TEMA !== 'light') {
  await pagina.evaluate((t) => localStorage.setItem('arttracker:tema', t), TEMA);
  await pagina.reload();
  await pagina.waitForTimeout(1200);
}

const porRegla = {};
const informe = [];
let sinMedir = 0;
for await (const ruta of recorrer(pagina, proyectoId, FILTRO)) {
  await pagina.mouse.move(1436, 896);
  const { hallazgos, cuenta } = await pagina.evaluate(medir);
  if (cuenta.textos < 10 || cuenta.elementos < 40) { sinMedir += 1; console.log(`✗ sin-medicion ${ruta}: ${JSON.stringify(cuenta)}`); }
  const unicos = [...new Map(hallazgos.map((h) => [`${h.regla}|${h.valor}|${h.a}`, h])).values()];
  informe.push({ ruta: ruta.replace(proyectoId, ':proyecto'), cuenta, hallazgos: unicos });
  for (const h of unicos) (porRegla[h.regla] ??= []).push({ ...h, ruta: ruta.replace(proyectoId, ':proyecto') });
}
await navegador.close();

let fallos = 0;
for (const regla of Object.keys(EXIGIR)) {
  const lista = porRegla[regla] ?? [];
  const valores = Object.entries(lista.reduce((m, h) => { m[h.valor] = (m[h.valor] ?? 0) + 1; return m; }, {}))
    .sort((a, b) => b[1] - a[1]);
  const marca = lista.length === 0 ? '✓' : exigida(regla) ? '✗' : '·';
  console.log(`${marca} ${regla.padEnd(10)} ${String(lista.length).padStart(4)} ${exigida(regla) ? '(exigida)' : '(censo)'}`);
  for (const [valor, n] of valores.slice(0, 6)) {
    const ejemplo = lista.find((h) => h.valor === valor);
    console.log(`      ${String(n).padStart(4)} × ${valor}   p. ej. ${ejemplo.a} (${ejemplo.ruta})`);
  }
  if (exigida(regla)) fallos += lista.length;
}
if (errores.length) console.log('Errores de página:', [...new Set(errores)]);
if (SALIDA) fs.writeFileSync(SALIDA, JSON.stringify(informe, null, 2));
const falla = fallos > 0 || sinMedir > 0 || errores.length > 0;
console.log(falla ? `\nEstética: ${fallos} hallazgos en reglas exigidas.` : '\nEstética: reglas exigidas en orden.');
process.exit(falla ? 1 : 0);
