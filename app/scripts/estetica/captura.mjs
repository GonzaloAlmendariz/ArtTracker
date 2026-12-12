// Capturador del loop de estética 2 (docs/loops/loop-estetica-2.md): abre la demo en
// Chrome sin ventana, corre los pasos de un escenario, mide con
// auditoria-estetica.js y guarda capturas. Necesita el servidor en :5199.
// Uso: node app/scripts/estetica/captura.mjs <escenario> [ancho] [alto]
// o, para varios a 1440×900 y 1180×720: bash app/scripts/estetica/medir.sh <escenario>…
// Variables: ESCALA (ciclo), BAJAR (inspector), ALTURAS, FOCO, ESTILO, PAGINA.
// Salida: $TMPDIR/arttracker-capturas/<escenario>-<ancho>.png
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
const require = createRequire(new URL('../../package.json', import.meta.url));
const { chromium } = require('playwright-core');

const DIR = new URL('.', import.meta.url).pathname;
const SALIDA = `${tmpdir()}/arttracker-capturas`;
const RUNNER = readFileSync(`${DIR}auditoria-estetica.js`, 'utf8');
const [, , escenario = 'panel', ancho = '1440', alto = '900'] = process.argv;
const BASE = 'http://localhost:5199';

async function abrirProyecto(pagina, seccion) {
  await pagina.evaluate(() => { location.hash = '#/proyectos'; });
  await pagina.waitForTimeout(1000);
  await pagina.getByText('Encuesta de satisfacción ciudadana', { exact: true }).first().click();
  await pagina.waitForTimeout(1000);
  await pagina.evaluate((s) => { location.hash = location.hash.replace(/\/[^/]*$/, `/${s}`); }, seccion);
  await pagina.waitForTimeout(1500);
  // El clic pudo abrir el selector de proyectos del riel: se cierra.
  await pagina.keyboard.press('Escape');
  // El menú lateral queda abierto mientras tenga el foco: se lo quita.
  await pagina.evaluate(() => document.activeElement?.blur?.());
  await pagina.waitForTimeout(400);
}
const entregable = (pagina, nombre) => pagina.locator('li[data-entregable-id]').filter({ hasText: nombre }).first();

const ESCENARIOS = {
  // U2: panel de revisión del entregable en tu revisión.
  async panel(pagina) {
    await abrirProyecto(pagina, 'insumos-entregables');
    const li = entregable(pagina, 'Reporte de control de calidad');
    await li.locator('.revision-panel').scrollIntoViewIfNeeded();
    return { raiz: 'li[data-entregable-id] .revision-panel', zona: li.locator('.revision-panel') };
  },
  async devolver(pagina) {
    await abrirProyecto(pagina, 'insumos-entregables');
    const li = entregable(pagina, 'Reporte de control de calidad');
    await li.getByRole('button', { name: 'Devolver con observaciones' }).click();
    await pagina.keyboard.type('Separar los rechazos por motivo');
    await pagina.waitForTimeout(400);
    return { raiz: 'form.devolucion', zona: li.locator('.revision-panel') };
  },
  // U4: confirmación de «En revisión» con «¿Cuándo te lo entregaron?». No se confirma.
  async llegada(pagina) {
    await abrirProyecto(pagina, 'insumos-entregables');
    const li = entregable(pagina, 'Reporte de avance del campo, semana 1');
    await li.scrollIntoViewIfNeeded();
    await li.locator('.entregable-paso', { hasText: 'En revisión' }).click();
    await pagina.waitForTimeout(600);
    await pagina.locator('.llegada-ronda').waitFor({ timeout: 4000 });
    const sel = await pagina.evaluate(() => {
      const d = document.querySelector('.llegada-ronda').closest('[role="dialog"], [role="alertdialog"], dialog');
      d.setAttribute('data-captura', 'dialogo');
      return '[data-captura="dialogo"]';
    });
    return { raiz: sel, zona: pagina.locator(sel) };
  },
  // U5: carril del ciclo de revisión en la fila del entregable (escala Días o la de ESCALA).
  async ciclo(pagina) {
    await abrirProyecto(pagina, 'cronograma');
    const escala = process.env.ESCALA ?? 'Días';
    await pagina.getByRole('button', { name: escala, exact: true }).or(pagina.getByRole('tab', { name: escala, exact: true })).first().click();
    await pagina.waitForTimeout(700);
    const fila = pagina.locator('.gantt-row.con-ciclo').first();
    await fila.scrollIntoViewIfNeeded();
    await pagina.evaluate(() => {
      const sc = document.querySelector('.gantt-scroll');
      const t = document.querySelector('.gantt-row.con-ciclo .gantt-ciclo-tramo');
      const fila = t.closest('.gantt-row');
      sc.scrollLeft += t.getBoundingClientRect().left - sc.getBoundingClientRect().left - 480;
      sc.scrollTop += fila.getBoundingClientRect().top - sc.getBoundingClientRect().top - 160;
      fila.setAttribute('data-captura', 'fila');
    });
    await pagina.waitForTimeout(300);
    return { raiz: '[data-captura="fila"]', zona: pagina.locator('.gantt-scroll') };
  },
  // U6: detalle del entregable en el cronograma (clic en el rombo).
  async inspector(pagina) {
    await ESCENARIOS.ciclo(pagina);
    await pagina.locator('.gantt-row.con-ciclo .gantt-deliverable-node').first().click();
    await pagina.locator('.gantt-inspector').waitFor({ timeout: 4000 });
    await pagina.waitForTimeout(500);
    if (process.env.BAJAR) await pagina.evaluate(() => { const r = document.querySelector('.gantt-inspector .recorrido'); let e = r.parentElement; while (e && e.scrollHeight <= e.clientHeight + 4) e = e.parentElement; if (e) e.scrollTop = r.offsetTop; });
    return { raiz: '.gantt-inspector', zona: pagina.locator('.gantt-inspector') };
  },
  // U7: Panorama › Revisión de productos y su diálogo de devolver.
  async bandeja(pagina) {
    await pagina.evaluate(() => { location.hash = '#/panorama/revisiones'; });
    await pagina.waitForTimeout(1500);
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  async bandejaDevolver(pagina) {
    await ESCENARIOS.bandeja(pagina);
    await pagina.getByRole('button', { name: /^Devolver/ }).first().click();
    await pagina.waitForTimeout(500);
    await pagina.keyboard.type('Separar los rechazos por motivo');
    await pagina.waitForTimeout(300);
    const sel = await pagina.evaluate(() => {
      const d = document.querySelector('.observaciones-editor').closest('[role="dialog"], dialog');
      d.setAttribute('data-captura', 'dialogo');
      return '[data-captura="dialogo"]';
    });
    return { raiz: sel, zona: pagina.locator(sel) };
  },
  // U8: Panorama › Cierre del día.
  async cierre(pagina) {
    await pagina.evaluate(() => { location.hash = '#/panorama/cierre-dia'; });
    await pagina.waitForTimeout(1500);
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  async cierreNoVaBien(pagina) {
    await ESCENARIOS.cierre(pagina);
    await pagina.getByRole('button', { name: 'No va bien', exact: true }).first().click();
    await pagina.keyboard.type('Faltan dos encuestadores por confirmar');
    await pagina.waitForTimeout(400);
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  // U9: Panorama › Resumen operativo, y con reunión de estatus todo abierto.
  async resumen(pagina) {
    await pagina.evaluate(() => { location.hash = '#/panorama/resumen-operativo'; });
    await pagina.waitForTimeout(1600);
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  async resumenReunion(pagina) {
    await pagina.goto(`${BASE}/?demo=reunion#/panorama/resumen-operativo`);
    await pagina.locator('.resumen-periodo').waitFor({ timeout: 8000 });
    await pagina.getByRole('button', { name: 'Abrir todos', exact: true }).click({ timeout: 5000 });
    await pagina.locator('.resumen-conversado').first().waitFor({ timeout: 5000 });
    await pagina.waitForTimeout(500);
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  // U10: Gestión del área › Reporte del día, vacío y con un reporte pegado.
  async reporte(pagina) {
    await pagina.evaluate(() => { location.hash = '#/gestion-area/reporte'; });
    await pagina.waitForTimeout(1500);
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  async reportePegado(pagina) {
    await ESCENARIOS.reporte(pagina);
    await pagina.locator('#particular-reporte-texto').fill('Encuesta de satisfacción ciudadana\n* Renzo terminó la capacitación de encuestadores.\n* Kamila envía la base corregida el lunes.\n* Esperar la respuesta del cliente sobre la muestra.');
    await pagina.waitForTimeout(400);
    // Si hay un paso para leer el texto, se da (no se registra nada).
    const leer = pagina.getByRole('button', { name: /^(Leer|Continuar|Revisar|Siguiente)/ }).first();
    if (await leer.count()) { await leer.click(); await pagina.waitForTimeout(900); }
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  // U11: Cronograma › modo Construir (y la fila creadora con un nombre sin confirmar).
  async construir(pagina) {
    await abrirProyecto(pagina, 'cronograma');
    await pagina.locator('button', { hasText: 'Construir' }).first().click();
    await pagina.waitForTimeout(900);
    return { raiz: '.gantt-workspace', zona: pagina.locator('.gantt-workspace') };
  },
  async construirFila(pagina) {
    await ESCENARIOS.construir(pagina);
    const campo = pagina.locator('.gantt-workspace input[placeholder], .gantt-workspace textarea[placeholder]').first();
    if (await campo.count()) { await campo.click(); await pagina.keyboard.type('Validación de cuotas'); await pagina.waitForTimeout(400); }
    return { raiz: '.gantt-workspace', zona: pagina.locator('.gantt-workspace') };
  },
  // U12: Plan de trabajo y la edición en fila de una micro (doble clic; no se guarda).
  async plan(pagina) {
    await abrirProyecto(pagina, 'plan-trabajo');
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  async planFila(pagina) {
    await ESCENARIOS.plan(pagina);
    await pagina.getByText('Piloto en Lima Norte', { exact: true }).first().dblclick();
    await pagina.waitForTimeout(700);
    const sel = await pagina.evaluate(() => {
      const f = document.querySelector('[class*="edicion-en-fila"], .acts-edicion, form[class*="edicion"]');
      if (!f) return 'main';
      f.setAttribute('data-captura', 'fila');
      return '[data-captura="fila"]';
    });
    return { raiz: sel, zona: pagina.locator(sel) };
  },
  // U13: Bitácora y el registro de una entrada con el menú de @ abierto (no se guarda).
  async bitacora(pagina) {
    await pagina.evaluate(() => { location.hash = '#/gestion-area/bitacora?modo=diario'; });
    await pagina.waitForTimeout(1500);
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  async bitacoraMenu(pagina) {
    await ESCENARIOS.bitacora(pagina);
    await pagina.getByRole('button', { name: 'Registrar entrada', exact: true }).first().click();
    await pagina.waitForTimeout(800);
    const editor = pagina.locator('[contenteditable="true"]').first();
    await editor.click();
    await pagina.keyboard.type('Reunión con @');
    await pagina.waitForTimeout(600);
    const sel = await pagina.evaluate(() => {
      const d = document.querySelector('[contenteditable="true"]').closest('[role="dialog"], dialog, aside, section');
      d.setAttribute('data-captura', 'registro');
      return '[data-captura="registro"]';
    });
    return { raiz: sel, zona: pagina.locator(sel) };
  },
  // U14: la fila de una serie en el cronograma y las etiquetas Oficial/Interno/Al cliente en la lista.
  async serie(pagina) {
    await abrirProyecto(pagina, 'cronograma');
    await pagina.evaluate(() => {
      const sc = document.querySelector('.gantt-scroll');
      const fila = document.querySelector('.gantt-row.is-serie');
      const marca = fila.querySelector('.gantt-serie-marca');
      sc.scrollLeft += marca.getBoundingClientRect().left - sc.getBoundingClientRect().left - 380;
      sc.scrollTop += fila.getBoundingClientRect().top - sc.getBoundingClientRect().top - 200;
      fila.setAttribute('data-captura', 'fila');
    });
    await pagina.waitForTimeout(300);
    return { raiz: '[data-captura="fila"]', zona: pagina.locator('.gantt-scroll') };
  },
  async listaSerie(pagina) {
    await abrirProyecto(pagina, 'insumos-entregables');
    const grupo = pagina.locator('.entregables-actividad-cabeza', { hasText: 'Serie' }).first();
    await grupo.scrollIntoViewIfNeeded();
    await pagina.waitForTimeout(300);
    return { raiz: '.entregables-rows', zona: pagina.locator('main') };
  },
  // U15: ?demo=reporte (productos por revisar, reportes del equipo, ventana de revisión).
  async lineaTiempo(pagina) {
    await pagina.goto(`${BASE}/?demo=reporte#/panorama/linea-tiempo`);
    await pagina.locator('.gantt-ventana-revision').first().waitFor({ timeout: 8000 });
    await pagina.evaluate(() => {
      const sc = document.querySelector('.gantt-scroll');
      const v = document.querySelector('.gantt-ventana-revision');
      sc.scrollLeft += v.getBoundingClientRect().left - sc.getBoundingClientRect().left - 300;
      sc.scrollTop = sc.scrollHeight;
    });
    await pagina.waitForTimeout(400);
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  async bandejaReporte(pagina) {
    await pagina.goto(`${BASE}/?demo=reporte#/panorama/revisiones`);
    await pagina.locator('.revision-fila').first().waitFor({ timeout: 8000 });
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  async cierreReporte(pagina) {
    await pagina.goto(`${BASE}/?demo=reporte#/panorama/cierre-dia`);
    await pagina.locator('.cierre-contado').first().waitFor({ timeout: 8000 });
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  // Cualquier sección: RUTA='/panorama/esperas' o '/proyectos/:p/ficha' (:p = SAT-2026).
  async ruta(pagina) {
    let ruta = process.env.RUTA ?? '/panorama/vista-general';
    if (ruta.includes(':p')) {
      await abrirProyecto(pagina, 'ficha');
      const id = await pagina.evaluate(() => location.hash.match(/proyectos\/([^/?]+)/)?.[1]);
      ruta = ruta.replace(':p', id);
    }
    await pagina.evaluate((h) => { location.hash = h; }, ruta);
    await pagina.waitForTimeout(1800);
    await pagina.evaluate(() => document.activeElement?.blur?.());
    return { raiz: 'main', zona: pagina.locator('main') };
  },
  // El rombo y su carril desplazados bajo la columna de nombres (dueño, 4 oct).
  async bajoNombres(pagina) {
    await ESCENARIOS.ciclo(pagina);
    await pagina.evaluate(() => {
      const sc = document.querySelector('.gantt-scroll');
      const rombo = document.querySelector('.gantt-row.con-ciclo .gantt-deliverable-node');
      const label = document.querySelector('.gantt-row.con-ciclo .gantt-label');
      // El rombo a 160 px del borde izquierdo de la columna de nombres.
      for (let i = 0; i < 5; i += 1) {
        const falta = rombo.getBoundingClientRect().left - (label.getBoundingClientRect().left + 160);
        if (Math.abs(falta) < 4) break;
        sc.scrollLeft += falta;
      }
      window.__desplazado = sc.scrollLeft;
    });
    await pagina.waitForTimeout(300);
    await pagina.locator('.gantt-row.con-ciclo .gantt-label').hover();
    await pagina.waitForTimeout(400);
    console.log('bajo:', JSON.stringify(await pagina.evaluate(() => {
      const fila = document.querySelector('.gantt-row.con-ciclo');
      const label = fila.querySelector('.gantt-label');
      const rombo = fila.querySelector('.gantt-deliverable-node').getBoundingClientRect();
      const l = label.getBoundingClientRect();
      const cs = getComputedStyle(label);
      const x = rombo.left + rombo.width / 2; const y = rombo.top + rombo.height / 2;
      const arriba = document.elementFromPoint(x, y);
      return { romboBajoNombres: x > l.left && x < l.right, fondo: cs.backgroundColor, imagen: cs.backgroundImage.slice(0, 40), visibleEnElRombo: `${arriba.tagName.toLowerCase()}.${String(arriba.className).split(' ')[0]}` };
    })));
    return { raiz: '[data-captura="fila"]', zona: pagina.locator('.gantt-row.con-ciclo') };
  },
  async leyenda(pagina) {
    await abrirProyecto(pagina, 'cronograma');
    await pagina.getByRole('button', { name: /^Filtros/ }).first().click();
    await pagina.waitForTimeout(500);
    return { raiz: '.gantt-legend', zona: pagina.locator('.gantt-legend') };
  },
  // U3: detalle (fichas y recorrido).
  async detalle(pagina) {
    await abrirProyecto(pagina, 'insumos-entregables');
    const li = entregable(pagina, 'Reporte de control de calidad');
    await li.locator('.lista-nombre-editable').first().click();
    await pagina.waitForTimeout(500);
    await li.locator('.entregable-historial').scrollIntoViewIfNeeded();
    return { raiz: '.entregable-historial', zona: li.locator('.entregable-historial') };
  },
};

const navegador = await chromium.launch({ channel: 'chrome' });
const pagina = await navegador.newPage({ viewport: { width: Number(ancho), height: Number(alto) }, deviceScaleFactor: 1 });
const ahora = new Date();
if (ahora.getDay() === 0 || ahora.getDay() === 6) await pagina.clock.install({ time: new Date(ahora - (ahora.getDay() === 6 ? 1 : 2) * 864e5) });
await pagina.goto(`${BASE}/?demo`);
await pagina.evaluate(() => localStorage.setItem('arttracker:tema', 'light'));
await pagina.goto(`${BASE}/?demo#/panorama/vista-general`);
await pagina.waitForTimeout(1500);
const { raiz, zona } = await ESCENARIOS[escenario](pagina);
if (escenario !== 'bajoNombres') await pagina.mouse.move(Number(ancho) - 4, Number(alto) - 4);
await pagina.waitForTimeout(400);
const cifras = await pagina.evaluate(`window.__raizAuditoria = ${JSON.stringify(raiz)}; ${RUNNER}`);
mkdirSync(SALIDA, { recursive: true });
const nombre = escenario === 'ruta' ? (process.env.RUTA ?? 'vista-general').replace(/[/:]+/g, '-').replace(/^-/, '') : escenario;
const archivo = `${SALIDA}/${nombre}-${ancho}.png`;
await zona.screenshot({ path: archivo });
if (process.env.PAGINA) await pagina.screenshot({ path: `${SALIDA}/${escenario}-${ancho}-pagina.png` });
const tapan = await pagina.evaluate((sel) => { const z = document.querySelector(sel)?.getBoundingClientRect(); if (!z) return []; const fuera = []; for (const x of [z.left + 4, z.left + 30]) for (const y of [z.top + 20, z.top + z.height / 2]) { const e = document.elementFromPoint(x, y); if (e && !document.querySelector(sel).contains(e)) fuera.push(`${e.tagName.toLowerCase()}.${e.className} «${(e.innerText || '').slice(0, 30)}»`); } return fuera; }, raiz);
console.log('tapan:', JSON.stringify(tapan));
if (process.env.ESTILO) console.log('estilo:', JSON.stringify(await pagina.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const c = getComputedStyle(e); return { w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, radio: c.borderRadius, fuente: c.fontFamily, estilo: c.fontStyle, tam: c.fontSize, peso: c.fontWeight, alto: c.lineHeight, pad: c.padding }; }, process.env.ESTILO)));
if (process.env.FOCO) console.log('foco:', await pagina.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return `${e.className} outline ${cs.outlineStyle} ${cs.outlineWidth} borde ${cs.borderTopColor}`; }));
if (process.env.ALTURAS) console.log('alturas:', JSON.stringify(await pagina.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => `${e.className.split(' ')[0]} ${Math.round(e.getBoundingClientRect().height)}`), process.env.ALTURAS)));
console.log(JSON.stringify({ archivo, ...cifras }, null, 1));
await navegador.close();
