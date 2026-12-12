// Diagnóstico de patrones de usabilidad (docs/loops/loop-usabilidad.md, U0).
//
// Recorre las mismas rutas que qa:choques (?demo, tema claro) y cuenta, por
// ruta, dónde falta un patrón de gestión de proyectos. Es un censo: no falla
// por hallazgos, solo si una ruta no se pudo medir. Cada unidad del loop
// convierte su medida en regla exigida cuando la deja en cero.
//
//   orientacion  ruta de proyecto sin el proyecto a la vista (código o nombre
//                en el encabezado) o ruta sin título h1.
//   lote         listas o tablas con ≥ 5 filas del mismo tipo y ninguna forma
//                de seleccionar varias (casillas en las filas).
//   filtro       listas o tablas con ≥ 8 filas sin búsqueda, selector ni
//                segmentado en su región.
//   vacio        estado vacío visible sin botón ni enlace que diga qué hacer.
//   nombre       botones visibles sin nombre accesible.
//   atajos       elementos que anuncian un atajo (aria-keyshortcuts).
//   carga        milisegundos desde el cambio de ruta hasta el reposo.
// Además, sondas globales: la paleta (⌘K) encuentra una macro, una micro, un
// entregable y ofrece acciones; «?» abre una ayuda de atajos.
//
// Reglas exigidas: deshabilitado (todo botón apagado dice por qué), orden (tablas largas ordenables), atajos («?» y Enter en la paleta), destructivo (borrar se distingue), marca (estado de solo color sin palabra ni nombre), leyenda (partes de una leyenda o anillo con el mismo color)
// y paleta (ninguna opción con un texto roto; encuentra macro, micro,
// entregable y las acciones frecuentes).
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:usabilidad -- [--url http://localhost:5199] [--ruta /proyectos] [--json salida.json]
import process from 'node:process';
import fs from 'node:fs';
import { abrirNavegador, opcion, prepararPagina, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const BASE = opcion(args, '--url', 'http://localhost:5199').replace(/\/$/, '');
const FILTRO = opcion(args, '--ruta', '');
const SALIDA = opcion(args, '--json', '');

function medirRuta() {
  const main = document.querySelector('.app-main') ?? document.body;
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const describir = (el) => {
    const region = el.closest('section, article, [role=region], .card, [class*="card"], [class*="region"]');
    const titulo = region?.querySelector('h1, h2, h3, h4, [class*="title"], [class*="titulo"]')?.textContent?.trim();
    return (titulo || el.getAttribute('aria-label') || el.className?.toString() || el.tagName).slice(0, 60);
  };

  // Leyendas, matrices, grillas de calendario y de carga: no son listas de
  // objetos sobre los que actuar en grupo.
  const NO_SON_OBJETOS = /leyenda|matriz|calendario|carga por semana|semana/i;
  // Contenedores de filas: tablas, role=list/grid, ul/ol y grupos de hermanos
  // con la misma clase (listas hechas con div).
  const contenedores = new Set();
  for (const el of main.querySelectorAll('tbody, [role=rowgroup], [role=list], [role=grid], ul, ol')) contenedores.add(el);
  for (const el of main.querySelectorAll('div, section')) {
    const hijos = [...el.children].filter((h) => h.className && typeof h.className === 'string');
    if (hijos.length < 5) continue;
    const clase = hijos[0].className.split(' ')[0];
    if (!clase || !/fila|row|item|card|tarjeta/i.test(clase)) continue;
    if (hijos.filter((h) => h.className.split(' ')[0] === clase).length >= 5) contenedores.add(el);
  }
  const listas = [];
  for (const c of contenedores) {
    if (!visible(c) || c.closest('nav, [role=dialog], dialog, .app-sidebar, figure, [role=img]')) continue;
    if (NO_SON_OBJETOS.test(describir(c))) continue;
    // Una fila cuenta si representa un objeto que se puede abrir o editar.
    const filas = [...c.children].filter((h) => visible(h) && !/^(SCRIPT|TEMPLATE)$/.test(h.tagName)
      && (h.matches('button, a[href], [role=button], [tabindex]') || h.querySelector('button, a[href], [role=button], [tabindex="0"]')));
    if (filas.length < 5) continue;
    // Ignorar contenedores anidados en otro ya contado con las mismas filas.
    listas.push({ el: c, filas });
  }
  const unicas = listas.filter((l) => !listas.some((o) => o !== l && o.el.contains(l.el) && o.filas.length >= l.filas.length && o.filas.some((f) => f.contains(l.el))));

  const lote = [];
  const filtro = [];
  for (const { el, filas } of unicas) {
    const conCasilla = filas.filter((f) => f.querySelector('input[type=checkbox], [role=checkbox]')).length;
    if (conCasilla < 2) lote.push(`${describir(el)} (${filas.length} filas)`);
    if (filas.length >= 8) {
      const region = el.closest('section, article, [role=region], .card, [class*="card"], [class*="region"]') ?? el.parentElement;
      const controles = region?.querySelectorAll('input[type=search], [role=searchbox], input[type=text], select, [role=combobox], [role=radiogroup], [role=tablist], [class*="segment"], [class*="filtro"]');
      if (!controles || [...controles].filter(visible).length === 0) filtro.push(`${describir(el)} (${filas.length} filas)`);
    }
  }

  const vacio = [...main.querySelectorAll('[class*="empty"], [class*="vacio"], [class*="Vacio"]')]
    .filter((el) => visible(el) && el.textContent.trim().length >= 20 && !el.parentElement?.closest('[class*="empty"], [class*="vacio"]'))
    .filter((el) => !el.querySelector('button, a[href], [role=button], [role=link]'))
    .map((el) => el.textContent.trim().replace(/\s+/g, ' ').slice(0, 70));

  const nombre = [...main.querySelectorAll('button, [role=button]')]
    .filter((el) => visible(el) && !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || el.textContent.trim()))
    .map((el) => el.className.toString().slice(0, 50) || el.tagName);

  // U24: una tabla de objetos de ≥ 5 filas se puede ordenar por columna.
  // Fuera: tablas ocultas para lector de pantalla, de edición en celda
  // (reordenar mientras se escribe) y grillas de tiempo (primera columna fija).
  const sinOrden = [...main.querySelectorAll('table')]
    .filter((t) => visible(t) && !t.closest('.sr-only, figure, [role=img]'))
    .filter((t) => t.querySelectorAll('tbody tr').length >= 5)
    .filter((t) => !t.querySelector('tbody input, tbody select'))
    .filter((t) => { const c = t.querySelector('tbody th, tbody td'); return !c || getComputedStyle(c).position !== 'sticky'; })
    .filter((t) => !t.querySelector('th[aria-sort]'))
    .map((t) => (t.querySelector('caption')?.textContent ?? t.getAttribute('aria-label') ?? 'tabla').trim().slice(0, 50));
  // U22: un botón de ícono que borra, elimina o retira se distingue (danger).
  const destructivo = [...main.querySelectorAll('button.icon-btn')]
    .filter((el) => visible(el) && /^(eliminar|borrar|retirar)\b/i.test(el.getAttribute('aria-label') ?? '') && !el.classList.contains('icon-btn--danger'))
    .map((el) => el.getAttribute('aria-label').slice(0, 50));
  // U30: un botón deshabilitado dice por qué (title o aria-describedby con
  // texto). Fuera: el paso actual de un segmentado (aria-current / pressed).
  const mudo = [...main.querySelectorAll('button:disabled, button[aria-disabled="true"]')]
    .filter((el) => visible(el) && el.getAttribute('aria-current') == null && el.getAttribute('aria-pressed') !== 'true')
    .filter((el) => !el.title?.trim() && !(el.getAttribute('aria-describedby') ?? '').split(' ').some((id) => document.getElementById(id)?.textContent.trim()))
    .map((el) => (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 50));
  const encabezado = document.querySelector('.page-frame-header, header.page-header');
  const h1 = document.querySelector('.app-main h1, main h1');
  const atajos = [...document.querySelectorAll('[aria-keyshortcuts]')].filter(visible).map((el) => el.getAttribute('aria-keyshortcuts'));

  return {
    orientacion: { h1: h1?.textContent.trim().slice(0, 60) ?? null, encabezado: encabezado?.textContent.trim().replace(/\s+/g, ' ').slice(0, 90) ?? null },
    lote, filtro, vacio, nombre, atajos, destructivo, sinOrden, mudo,
    filasMedidas: unicas.reduce((n, l) => n + l.filas.length, 0),
  };
}

// Leyendas (U5, exigida): dos partes distintas de una misma leyenda o anillo
// no pueden compartir color (ΔE76 < UMBRAL_DE en Lab) salvo que se distingan
// por forma (trama o marca) o por borde; una parte del anillo no puede
// confundirse con su pista (ΔE < UMBRAL_PISTA). Mide el color computado.
const UMBRAL_DE = 10;
const UMBRAL_PISTA = 6;
// Rampas ordinales (etapas): el orden lo dice la claridad y el nombre la
// leyenda; basta con que ningún peldaño repita a otro.
const UMBRAL_ORDINAL = 4;
function medirLeyendas([umbralCategorico, umbralPista, umbralOrdinal]) {
  const main = document.querySelector('.app-main') ?? document.body;
  const rgb = (c) => {
    let m = c?.match(/rgba?\(([^)]+)\)/);
    if (m) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return v[3] === 0 ? null : v.slice(0, 3); }
    m = c?.match(/color\(srgb ([^)]+)\)/);
    if (m) { const v = m[1].split(/[ /]+/).filter(Boolean).map(Number); return v[3] === 0 ? null : v.slice(0, 3).map((x) => x * 255); }
    return null;
  };
  const lab = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const [R, G, B] = [f(r), f(g), f(b)];
    const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
    const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
    const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    return [116 * h(Y) - 16, 500 * (h(X) - h(Y)), 200 * (h(Y) - h(Z))];
  };
  const dE = (a, b) => { const [x, y] = [lab(a), lab(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const grupos = [];
  // Anillos: segmentos entre sí y contra la pista.
  for (const svg of main.querySelectorAll('svg')) {
    const segs = [...svg.querySelectorAll('.anillo-segmento')];
    if (!segs.length || !visible(svg)) continue;
    const titulo = svg.closest('figure')?.querySelector('figcaption')?.textContent.trim() ?? 'anillo';
    const partes = segs.map((s) => ({ nombre: s.querySelector('title')?.textContent.split(':')[0] ?? '?', color: rgb(getComputedStyle(s).stroke) }));
    const pista = svg.querySelector('.anillo-track');
    if (pista) partes.push({ nombre: '(pista)', pista: true, color: rgb(getComputedStyle(pista).stroke) });
    grupos.push({ titulo: `Anillo «${titulo}»`, partes, ordinal: svg.closest('figure')?.dataset.escala === 'ordinal' });
  }
  // Leyendas: muestras pequeñas de color dentro de un contenedor de leyenda.
  for (const c of main.querySelectorAll('[class*="leyenda"], [class*="legend"]')) {
    if (!visible(c) || c.parentElement?.closest('[class*="leyenda"], [class*="legend"]')) continue;
    const partes = [];
    for (const el of c.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (!visible(el) || r.width > 24 || r.height > 24 || el.textContent.trim()) continue;
      const cs = getComputedStyle(el);
      const color = rgb(cs.backgroundColor);
      if (!color) continue;
      const marca = getComputedStyle(el, '::after').content;
      const forma = `${cs.backgroundImage !== 'none' ? 'trama' : ''}${marca && marca !== 'none' && marca !== 'normal' ? `marca:${getComputedStyle(el, '::after').backgroundColor}` : ''}`;
      const borde = parseFloat(cs.borderTopWidth) > 0 ? rgb(cs.borderTopColor) : null;
      const item = el.closest('[role=listitem], li, [class*="item"]') ?? el.parentElement;
      partes.push({ nombre: item.textContent.trim().replace(/\s+/g, ' ').replace(/\s*\d+$/, '').slice(0, 30), color, forma, borde });
    }
    const titulo = c.getAttribute('aria-label') || c.closest('section, article, [class*="card"]')?.querySelector('h2, h3, h4')?.textContent.trim() || c.className;
    if (partes.length >= 2) grupos.push({ titulo: `Leyenda «${String(titulo).slice(0, 50)}»`, partes });
  }
  const hallazgos = [];
  for (const g of grupos) {
    const umbral = g.ordinal ? umbralOrdinal : umbralCategorico;
    for (let i = 0; i < g.partes.length; i += 1) {
      for (let j = i + 1; j < g.partes.length; j += 1) {
        const [a, b] = [g.partes[i], g.partes[j]];
        if (!a.color || !b.color || a.nombre === b.nombre) continue;
        if ((a.forma ?? '') !== (b.forma ?? '')) continue;
        if (a.borde && b.borde && dE(a.borde, b.borde) >= umbral) continue;
        const d = dE(a.color, b.color);
        if (d < (a.pista || b.pista ? umbralPista : umbral)) hallazgos.push(`${g.titulo}: «${a.nombre}» y «${b.nombre}» (ΔE ${d.toFixed(1)})`);
      }
    }
  }
  return { hallazgos, grupos: grupos.length };
}

// Marcas de estado (U15): un punto, rombo, chip o ícono pequeño que tiñe con
// color de estado y no lleva texto debe decir qué significa: nombre accesible,
// `title` (propio o de su contenedor cercano), leyenda o una palabra al lado.
function medirMarcas() {
  const main = document.querySelector('.app-main') ?? document.body;
  const rgb = (c) => { const m = c?.match(/[\d.]+/g)?.map(Number); return m && (m.length < 4 || m[3] > 0.2) ? m.slice(0, 3) : null; };
  const neutro = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) < 24; // grises y blancos
  const hallazgos = [];
  let medidas = 0;
  for (const el of main.querySelectorAll('i, span, b, svg, div, em')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.width > 20 || r.height > 20) continue;
    if (el.textContent.trim() || el.closest('svg') !== el && el.closest('svg')) continue;
    if (el.closest('button svg, .btn-cta, .btn-ghost, [class*="leyenda"], [class*="legend"], .avatar, .sr-only, figure, [role=img]')) continue;
    const cs = getComputedStyle(el);
    const fondo = rgb(cs.backgroundColor);
    const trazo = el.tagName === 'svg' ? rgb(cs.color) : null;
    const color = (fondo && !neutro(fondo)) ? fondo : (trazo && !neutro(trazo) ? trazo : null);
    if (!color) continue;
    medidas += 1;
    const nombrada = (n) => n && (n.getAttribute('aria-label') || n.getAttribute('title') || n.querySelector?.(':scope > title'));
    let ok = nombrada(el);
    // Contenedor inmediato (hasta 2 niveles: la pieza y su celda) con título,
    // nombre o palabra visible; el texto de toda la fila no cuenta.
    for (let a = el.parentElement, i = 0; !ok && a && i < 2; a = a.parentElement, i += 1) {
      if (nombrada(a)) ok = true;
      else if ((a.innerText ?? '').trim().length >= 2) ok = true;
    }
    const clase = String(el.className?.baseVal ?? el.className).split(' ')[0] || `(en ${String(el.parentElement?.className ?? '').split(' ')[0]})`;
    if (!ok) hallazgos.push(`${el.tagName.toLowerCase()}.${clase} en «${(el.closest('section, [class*="region"], [class*="card"]')?.querySelector('h2,h3,h4')?.textContent ?? '').trim().slice(0, 40)}»`);
  }
  return { hallazgos, medidas };
}

const navegador = await abrirNavegador();
const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
const errores = [];
pagina.on('pageerror', (e) => errores.push(e.message));
const proyectoId = await prepararPagina(pagina, BASE);
if (!proyectoId) {
  console.error('No se encontró un proyecto en ?demo.');
  process.exit(2);
}
const proyecto = await pagina.evaluate(() => document.querySelector('.page-header-eyebrow')?.textContent.trim() ?? '');
const codigo = proyecto.split('·')[0].trim();

const resultado = { rutas: [], sondas: {}, proyecto };
let inicio = Date.now();
for await (const ruta of recorrer(pagina, proyectoId, FILTRO)) {
  const medida = await pagina.evaluate(medirRuta);
  const leyendas = await pagina.evaluate(medirLeyendas, [UMBRAL_DE, UMBRAL_PISTA, UMBRAL_ORDINAL]);
  medida.leyenda = leyendas.hallazgos;
  medida.leyendasMedidas = leyendas.grupos;
  const marcas = await pagina.evaluate(medirMarcas);
  medida.marca = marcas.hallazgos;
  medida.marcasMedidas = marcas.medidas;
  medida.carga = ruta.includes(' · ') ? null : Date.now() - inicio;
  const esDeProyecto = ruta.includes(proyectoId);
  medida.orientacion.falta = !medida.orientacion.h1
    || (esDeProyecto && !(codigo && medida.orientacion.encabezado?.includes(codigo)));
  resultado.rutas.push({ ruta: ruta.replace(proyectoId, ':id'), ...medida });
  inicio = Date.now();
}

// Sondas globales.
const sondas = resultado.sondas;
// Nombres del ?demo (SAT-2026): una macro, una micro y un entregable.
const nombresPlan = { macro: 'Trabajo de campo', micro: 'Piloto de campo', entregable: 'Informe de trabajo de campo' };
async function buscarEnPaleta(texto) {
  await pagina.keyboard.press('Escape');
  await pagina.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  await pagina.waitForTimeout(400);
  const abierta = await pagina.locator('[role=dialog] input, [role=combobox]').first().isVisible().catch(() => false);
  if (!abierta) return { abierta: false };
  await pagina.keyboard.type(texto, { delay: 10 });
  await pagina.waitForTimeout(400);
  const opciones = await pagina.evaluate(() => [...document.querySelectorAll('[role=option]')].map((o) => o.textContent.trim().slice(0, 70)));
  await pagina.keyboard.press('Escape');
  return { abierta: true, opciones: opciones.length, primeras: opciones.slice(0, 3) };
}
sondas.paletaVacia = await (async () => {
  await pagina.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  await pagina.waitForTimeout(400);
  const grupos = await pagina.evaluate(() => [...document.querySelectorAll('[role=group], [role=presentation]')]
    .map((g) => g.getAttribute('aria-label') || g.querySelector('[class*="group"], [class*="heading"]')?.textContent?.trim())
    .filter(Boolean));
  const textos = await pagina.evaluate(() => [...document.querySelectorAll('[role=option]')].map((o) => o.textContent.trim()));
  await pagina.keyboard.press('Escape');
  return { opciones: textos.length, grupos: [...new Set(grupos)], rotas: textos.filter((t) => /undefined|null|NaN/.test(t)) };
})();
// Control: una acción que la paleta ya ofrece debe aparecer, o la sonda no mide.
sondas.paletaControl = await buscarEnPaleta('Escribir nota');
sondas.paletaMacro = await buscarEnPaleta(nombresPlan.macro);
sondas.paletaMicro = await buscarEnPaleta(nombresPlan.micro);
sondas.paletaEntregable = await buscarEnPaleta(nombresPlan.entregable);
sondas.paletaAccion = await buscarEnPaleta('Nuevo proyecto');
sondas.paletaReunion = await buscarEnPaleta('Registrar reunión');
await pagina.keyboard.press('Escape');
await pagina.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
await pagina.keyboard.press('Shift+?');
await pagina.waitForTimeout(400);
await pagina.waitForTimeout(600);
sondas.ayudaAtajos = await pagina.evaluate(() => {
  // El diálogo abierto, o uno visible: un selector cerrado con role=dialog
  // (el de proyecto) queda en el documento y no es lo que abrió «?».
  const d = document.querySelector('dialog[open]')
    ?? [...document.querySelectorAll('[role=dialog]')].find((el) => el.getClientRects().length > 0);
  return d ? d.textContent.trim().slice(0, 60) : null;
});
await pagina.keyboard.press('Escape');
await pagina.waitForTimeout(400);
// Enter en la paleta ejecuta el resultado aunque el filtro lo deje solo (U2).
await pagina.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
await pagina.waitForTimeout(400);
await pagina.keyboard.type('teclado', { delay: 10 });
await pagina.waitForTimeout(500);
await pagina.keyboard.press('Enter');
await pagina.waitForTimeout(900);
sondas.paletaEnter = await pagina.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.querySelector('h2')?.textContent ?? '').join('|'));
await navegador.close();

// Resumen.
const cuenta = (clave) => resultado.rutas.filter((r) => r[clave].length > 0).length;
const total = (clave) => resultado.rutas.reduce((n, r) => n + r[clave].length, 0);
const resumen = {
  rutas: resultado.rutas.length,
  orientacion: resultado.rutas.filter((r) => r.orientacion.falta).map((r) => r.ruta),
  lote: { rutas: cuenta('lote'), listas: total('lote') },
  filtro: { rutas: cuenta('filtro'), listas: total('filtro') },
  vacio: { rutas: cuenta('vacio'), casos: total('vacio') },
  nombre: { rutas: cuenta('nombre'), botones: total('nombre') },
  sinOrden: { rutas: cuenta('sinOrden'), tablas: total('sinOrden') },
  destructivo: { rutas: cuenta('destructivo'), sinDistinguir: total('destructivo') },
  mudo: { rutas: cuenta('mudo'), botones: total('mudo') },
  marca: { rutas: cuenta('marca'), sinNombre: total('marca'), medidas: resultado.rutas.reduce((n, r) => n + r.marcasMedidas, 0) },
  leyenda: { rutas: cuenta('leyenda'), pares: total('leyenda'), medidas: resultado.rutas.reduce((n, r) => n + r.leyendasMedidas, 0) },
  atajos: { rutas: cuenta('atajos'), anunciados: [...new Set(resultado.rutas.flatMap((r) => r.atajos))] },
  cargaMax: resultado.rutas.reduce((m, r) => ((r.carga ?? 0) > m.ms ? { ms: r.carga, ruta: r.ruta } : m), { ms: 0, ruta: null }),
  filasMedidas: resultado.rutas.reduce((n, r) => n + r.filasMedidas, 0),
};
resultado.resumen = resumen;

for (const r of resultado.rutas) {
  const partes = [];
  if (r.orientacion.falta) partes.push('orientación');
  for (const clave of ['lote', 'filtro', 'vacio', 'nombre', 'leyenda', 'marca', 'destructivo', 'sinOrden', 'mudo']) if (r[clave].length) partes.push(`${clave} ${r[clave].length}`);
  console.log(`${r.ruta.padEnd(48)} ${partes.join(' · ') || '—'}  (${r.carga ?? '—'} ms)`);
  for (const clave of ['lote', 'filtro', 'vacio', 'nombre', 'leyenda', 'marca', 'destructivo', 'sinOrden', 'mudo']) for (const d of r[clave]) console.log(`    ${clave}: ${d}`);
}
console.log('\nSondas:', JSON.stringify(sondas, null, 1));
console.log('\nResumen:', JSON.stringify(resumen, null, 1));
if (errores.length) console.log('\nErrores de página:', errores);
if (SALIDA) fs.writeFileSync(SALIDA, JSON.stringify(resultado, null, 2));
const sinMedir = resultado.rutas.filter((r) => !r.orientacion.h1 && r.filasMedidas === 0 && r.vacio.length === 0);
if (resultado.rutas.length === 0) {
  console.error('Ninguna ruta medida.');
  process.exit(1);
}
// Reglas exigidas (las demás siguen como censo).
if (!FILTRO && resumen.leyenda.medidas < 20) {
  console.error(`\nleyenda: solo ${resumen.leyenda.medidas} leyendas o anillos medidos (mín 20).`);
  process.exit(1);
}
// Atajos (U2): «?» abre la hoja y Enter en la paleta ejecuta lo filtrado.
if (!/Atajos de teclado/.test(sondas.ayudaAtajos ?? '') || !/Atajos de teclado/.test(sondas.paletaEnter ?? '')) {
  console.error(`\nFALLA atajos: «?» → ${sondas.ayudaAtajos ?? 'nada'}; ⌘K «teclado» + Enter → ${sondas.paletaEnter || 'nada'}.`);
  process.exit(1);
}
// Orden (U24): toda tabla larga de objetos se puede ordenar.
if (resumen.sinOrden.tablas > 0) {
  console.error(`\nFALLA orden: ${resumen.sinOrden.tablas} tablas de ≥ 5 filas sin columna ordenable en ${resumen.sinOrden.rutas} rutas.`);
  process.exit(1);
}
// Deshabilitados (U30): todo botón apagado dice por qué.
if (resumen.mudo.botones > 0) {
  console.error(`\nFALLA deshabilitado: ${resumen.mudo.botones} botones deshabilitados sin motivo en ${resumen.mudo.rutas} rutas.`);
  process.exit(1);
}
// Destructivos (U22): todo botón de ícono que borra se distingue.
if (resumen.destructivo.sinDistinguir > 0) {
  console.error(`\nFALLA destructivo: ${resumen.destructivo.sinDistinguir} botones de borrar sin la variante danger en ${resumen.destructivo.rutas} rutas.`);
  process.exit(1);
}
// Marcas (U15): ninguna marca de estado de solo color sin palabra o nombre.
if (!FILTRO && resumen.marca.medidas < 60) {
  console.error(`\nmarca: solo ${resumen.marca.medidas} marcas medidas (mín 60).`);
  process.exit(1);
}
if (resumen.marca.sinNombre > 0) {
  console.error(`\nFALLA marca: ${resumen.marca.sinNombre} marcas de estado sin palabra ni nombre en ${resumen.marca.rutas} rutas.`);
  process.exit(1);
}
// Paleta (U23): ninguna opción con un texto roto («Panorama — undefined»).
if (sondas.paletaVacia.opciones < 20 || sondas.paletaVacia.rotas.length) {
  console.error(`\nFALLA paleta: ${sondas.paletaVacia.opciones} opciones medidas; rotas: ${sondas.paletaVacia.rotas.join(' | ') || 'ninguna'}.`);
  process.exit(1);
}
// Paleta (U1): encuentra una macro, una micro, un entregable y las acciones
// frecuentes del dueño (en U0: 0 de 5).
const busquedas = {
  paletaMacro: '— macro de', paletaMicro: '— micro de', paletaEntregable: '— entregable de',
  paletaAccion: 'Nuevo proyecto', paletaReunion: 'Registrar reunión de estatus',
};
const sinResultado = Object.entries(busquedas)
  .filter(([clave, espera]) => !(sondas[clave]?.primeras ?? []).some((texto) => texto.includes(espera)))
  .map(([clave]) => clave);
if (sinResultado.length) {
  console.error(`\nFALLA paleta: sin resultados en ${sinResultado.join(', ')}.`);
  process.exit(1);
}
if (resumen.leyenda.pares > 0) {
  console.error(`\nFALLA leyenda: ${resumen.leyenda.pares} pares de partes con el mismo color en ${resumen.leyenda.rutas} rutas.`);
  process.exit(1);
}
console.log(`\nPASS leyenda: ${resumen.leyenda.medidas} leyendas y anillos sin colores repetidos.`);
if (sinMedir.length) console.log(`\nRutas sin h1 ni contenido medible: ${sinMedir.map((r) => r.ruta).join(', ')}`);
