// Capas en iPhone (12 dic, captura del dueño: el selector de fecha se salía
// por la derecha). A 390×844 y 430×932, en cada vista abre los selectores
// (fecha, persona, proyecto), los menús «···» y los diálogos principales, y
// comprueba que cada capa abierta —globo, menú, hoja o diálogo— cabe entera
// en la pantalla: ni un píxel fuera por la izquierda, la derecha ni abajo.
// Falla si encuentra algo.
//
// Uso: con el servidor en marcha (npm run dev),
//   npm run qa:capas-movil -- [--url http://localhost:5199]
import process from 'node:process';
import { abrirNavegador, opcion as leerOpcion } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const BASE = leerOpcion(args, '--url', 'http://localhost:5199').replace(/\/$/, '');
const VISTAS = [{ width: 390, height: 844 }, { width: 430, height: 932 }];
const RUTAS = [
  '/panorama/hoy', '/panorama/vista-general', '/panorama/estado-semanal', '/proyectos/P/ficha', '/proyectos/P/plan-trabajo',
  '/proyectos/P/insumos-entregables', '/gestion-area/bitacora?modo=escribir', '/gestion-area/bitacora?modo=diario', '/gestion-area/reporte',
  '/gestion-area/reuniones', '/calendario/calendario',
];
// Disparadores de capas: fecha, selectores de Astryx, menús y botones que abren diálogos.
const DISPARADORES = [
  '.sf-disparador',
  'button[aria-haspopup="listbox"]',
  'button[aria-haspopup="menu"]',
  'button[aria-haspopup="dialog"]:not(.sf-disparador)',
  'button[role="combobox"]',
];
const DIALOGOS = ['Nuevo evento', 'Pegar un correo', 'Nuevo entregable', 'Nueva fase', 'Pegar un reporte'];
const POR_TIPO = 3;

function capasFuera() {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const abiertas = [
    ...document.querySelectorAll('[popover]'),
    ...document.querySelectorAll('dialog[open]'),
  ].filter((n) => (n.matches('dialog') || n.matches(':popover-open')) && !n.matches('.astryx-tooltip, [role="tooltip"]'));
  const fuera = [];
  for (const capa of abiertas) {
    const r = capa.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const exceso = [r.left < -1 && `${Math.round(-r.left)} px a la izquierda`, r.right > vw + 1 && `${Math.round(r.right - vw)} px a la derecha`, r.bottom > vh + 1 && `${Math.round(r.bottom - vh)} px abajo`].filter(Boolean);
    // En iPhone un globo que se abre con un toque es una hoja: a todo el ancho
    // y pegada abajo. Anclado al botón, Safari lo dejaba salirse por un lado.
    if (capa.matches('[popover="auto"]') && (r.left > 1 || r.right < vw - 1 || r.bottom < vh - 1)) {
      exceso.push(`globo anclado (${Math.round(r.left)}–${Math.round(r.right)} px), no hoja inferior`);
    }
    // Contenido más ancho que la capa: se corta (lo que vio el dueño en Safari).
    if (capa.scrollWidth > capa.clientWidth + 1) exceso.push(`contenido ${capa.scrollWidth - capa.clientWidth} px más ancho que la capa`);
    // Una fila que se desliza de lado (atajos del calendario en el celular)
    // deja a propósito elementos fuera de la vista: cuenta la fila, no ellos.
    const enFilaDeslizable = (el) => {
      for (let p = el.parentElement; p && p !== capa; p = p.parentElement) {
        if (/(auto|scroll)/.test(getComputedStyle(p).overflowX)) return true;
      }
      return false;
    };
    for (const hijo of capa.querySelectorAll('*')) {
      const h = hijo.getBoundingClientRect();
      if (h.width && h.height && (h.right > vw + 1 || h.left < -1) && getComputedStyle(hijo).visibility !== 'hidden' && !enFilaDeslizable(hijo)) {
        exceso.push(`${hijo.tagName.toLowerCase()}.${[...hijo.classList][0] ?? ''} fuera de la pantalla`);
        break;
      }
    }
    if (exceso.length) fuera.push(`${capa.tagName.toLowerCase()}.${[...capa.classList].slice(0, 2).join('.')} ${exceso.join(', ')}`);
  }
  return fuera;
}

const navegador = await abrirNavegador();
const fallas = [];
let medidas = 0;
for (const vista of VISTAS) {
  const contexto = await navegador.newContext({ viewport: vista, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const pagina = await contexto.newPage();
  await pagina.goto(`${BASE}/?demo#/proyectos`);
  await pagina.waitForTimeout(2000);
  const pid = await pagina.evaluate(() => location.hash.match(/proyectos\/([^/?]+)/)?.[1] ?? '');
  for (const plantilla of RUTAS) {
    const ruta = plantilla.replace('/P/', `/${pid}/`);
    const abrir = async () => {
      await pagina.evaluate((h) => { location.hash = h; }, ruta);
      await pagina.waitForTimeout(900);
    };
    const medir = async (que) => {
      await pagina.waitForTimeout(450);
      medidas += 1;
      for (const f of await pagina.evaluate(capasFuera)) fallas.push(`${vista.width} ${plantilla} · ${que}: ${f}`);
      for (let i = 0; i < 3; i += 1) {
        const hay = await pagina.evaluate(() => document.querySelector('dialog[open], [popover]:popover-open:not([role="tooltip"]):not(.astryx-tooltip)'));
        if (!hay) break;
        await pagina.keyboard.press('Escape');
        await pagina.waitForTimeout(250);
      }
    };
    await abrir();
    for (const selector of DISPARADORES) {
      const total = Math.min(POR_TIPO, await pagina.locator(selector).count());
      for (let i = 0; i < total; i += 1) {
        const boton = pagina.locator(selector).nth(i);
        if (!(await boton.isVisible().catch(() => false)) || await boton.isDisabled().catch(() => true)) continue;
        const nombre = ((await boton.getAttribute('aria-label')) || (await boton.innerText().catch(() => '')) || selector).trim().slice(0, 40);
        await boton.scrollIntoViewIfNeeded().catch(() => {});
        await boton.click({ timeout: 3000 }).catch(() => {});
        await medir(nombre.replace(/\s+/g, ' '));
        if (!(await pagina.evaluate((h) => location.hash.startsWith(h), `#${ruta.split('?')[0]}`))) await abrir();
      }
    }
    for (const nombre of DIALOGOS) {
      const boton = pagina.getByRole('button', { name: nombre, exact: true }).first();
      if (!(await boton.isVisible().catch(() => false))) continue;
      await boton.click({ timeout: 3000 }).catch(() => {});
      await pagina.waitForTimeout(450);
      // Dentro del diálogo, sus selectores (fecha, tipo, persona) también:
      // la capa del selector se mide con el diálogo abierto debajo.
      const dentro = pagina.locator('dialog[open]').last().locator(DISPARADORES.join(', '));
      const n = Math.min(4, await dentro.count());
      for (let i = 0; i < n; i += 1) {
        const control = dentro.nth(i);
        if (!(await control.isVisible().catch(() => false))) continue;
        await control.scrollIntoViewIfNeeded().catch(() => {});
        await control.click({ timeout: 3000 }).catch(() => {});
        await pagina.waitForTimeout(450);
        medidas += 1;
        for (const f of await pagina.evaluate(capasFuera)) fallas.push(`${vista.width} ${plantilla} · ${nombre} › selector ${i + 1}: ${f}`);
        await pagina.keyboard.press('Escape');
        await pagina.waitForTimeout(250);
      }
      await medir(nombre);
    }
  }
  await contexto.close();
}
await navegador.close();
for (const f of fallas) console.log(`✗ ${f}`);
console.log(`\nCapas en móvil: ${medidas} aperturas medidas, ${fallas.length} fuera de la pantalla.`);
process.exit(fallas.length ? 1 : 0);
