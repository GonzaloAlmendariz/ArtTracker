// Diagnóstico de patrones de usabilidad (docs/loop-usabilidad.md, U0).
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
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:usabilidad -- [--url http://127.0.0.1:5199] [--ruta /proyectos] [--json salida.json]
import process from 'node:process';
import fs from 'node:fs';
import { abrirNavegador, opcion, prepararPagina, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const BASE = opcion(args, '--url', 'http://127.0.0.1:5199').replace(/\/$/, '');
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

  const encabezado = document.querySelector('.page-frame-header, header.page-header');
  const h1 = document.querySelector('.app-main h1, main h1');
  const atajos = [...document.querySelectorAll('[aria-keyshortcuts]')].filter(visible).map((el) => el.getAttribute('aria-keyshortcuts'));

  return {
    orientacion: { h1: h1?.textContent.trim().slice(0, 60) ?? null, encabezado: encabezado?.textContent.trim().replace(/\s+/g, ' ').slice(0, 90) ?? null },
    lote, filtro, vacio, nombre, atajos,
    filasMedidas: unicas.reduce((n, l) => n + l.filas.length, 0),
  };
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
  const opciones = await pagina.evaluate(() => document.querySelectorAll('[role=option]').length);
  await pagina.keyboard.press('Escape');
  return { opciones, grupos: [...new Set(grupos)] };
})();
// Control: una acción que la paleta ya ofrece debe aparecer, o la sonda no mide.
sondas.paletaControl = await buscarEnPaleta('Registrar entrada');
sondas.paletaMacro = await buscarEnPaleta(nombresPlan.macro);
sondas.paletaMicro = await buscarEnPaleta(nombresPlan.micro);
sondas.paletaEntregable = await buscarEnPaleta(nombresPlan.entregable);
sondas.paletaAccion = await buscarEnPaleta('Nuevo proyecto');
sondas.paletaReunion = await buscarEnPaleta('Registrar reunión');
await pagina.keyboard.press('Escape');
await pagina.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
await pagina.keyboard.press('Shift+?');
await pagina.waitForTimeout(400);
sondas.ayudaAtajos = await pagina.evaluate(() => {
  const d = document.querySelector('dialog[open], [role=dialog]');
  return d ? d.textContent.trim().slice(0, 60) : null;
});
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
  atajos: { rutas: cuenta('atajos'), anunciados: [...new Set(resultado.rutas.flatMap((r) => r.atajos))] },
  cargaMax: resultado.rutas.reduce((m, r) => ((r.carga ?? 0) > m.ms ? { ms: r.carga, ruta: r.ruta } : m), { ms: 0, ruta: null }),
  filasMedidas: resultado.rutas.reduce((n, r) => n + r.filasMedidas, 0),
};
resultado.resumen = resumen;

for (const r of resultado.rutas) {
  const partes = [];
  if (r.orientacion.falta) partes.push('orientación');
  for (const clave of ['lote', 'filtro', 'vacio', 'nombre']) if (r[clave].length) partes.push(`${clave} ${r[clave].length}`);
  console.log(`${r.ruta.padEnd(48)} ${partes.join(' · ') || '—'}  (${r.carga ?? '—'} ms)`);
  for (const clave of ['lote', 'filtro', 'vacio', 'nombre']) for (const d of r[clave]) console.log(`    ${clave}: ${d}`);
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
if (sinMedir.length) console.log(`\nRutas sin h1 ni contenido medible: ${sinMedir.map((r) => r.ruta).join(', ')}`);
