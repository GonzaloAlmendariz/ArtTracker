// Capturas para la sesión de decisiones del dueño (docs/producto/sesion-decisiones/).
// Necesita el servidor de desarrollo en :5199 (`npx vite --port 5199`).
// Uso: node app/scripts/capturas-decisiones.mjs [carpeta] [solo,estas]
// En la nube: ARTTRACKER_QA_CHROME=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome
import { mkdirSync } from 'node:fs';
import { abrirNavegador, encenderModulos, prepararPagina } from './qa-rutas.mjs';

const BASE = 'http://localhost:5199';
const [, , salida = 'docs/producto/sesion-decisiones/capturas', solo = ''] = process.argv;
mkdirSync(salida, { recursive: true });

const esperar = (pagina, ms = 900) => pagina.waitForTimeout(ms);
async function ir(pagina, ruta) {
  await pagina.evaluate((h) => { location.hash = h; }, ruta);
  await esperar(pagina, 1400);
  await pagina.keyboard.press('Escape');
  await pagina.evaluate(() => document.activeElement?.blur?.());
  await esperar(pagina, 300);
}
async function tema(pagina, t) {
  await pagina.evaluate((v) => localStorage.setItem('arttracker:tema', v), t);
  await pagina.reload();
  await esperar(pagina, 1800);
  await encenderModulos(pagina);
}

// Cada captura: nombre, ruta y pasos opcionales. `id` se reemplaza por el
// proyecto de la demo.
const CAPTURAS = [
  { n: 'L1-formulario-corto', ruta: '/calendario/calendario', pasos: async (p) => {
    await p.getByRole('button', { name: /Nuevo evento/ }).first().click();
    await esperar(p);
    await p.keyboard.type('Reunión con la contraparte');
    await esperar(p, 400);
  } },
  { n: 'L3-estado-y-etapa', ruta: '/panorama/vista-general?enfoque=etapas' },
  { n: 'L4-prioridades-hoy', ruta: '/panorama/hoy' },
  { n: 'L6-plan-macros-micros', ruta: '/proyectos/id/plan-trabajo' },
  { n: 'L7-entregables', ruta: '/proyectos/id/insumos-entregables' },
  { n: 'L8-decisiones', ruta: '/gestion-area/decisiones' },
  { n: 'L9-resumen-operativo', ruta: '/panorama/resumen-operativo' },
  { n: 'L9-otra-seccion-panorama', ruta: '/panorama/estado-alertas' },
  { n: 'L10-ordenar-por-etapa', ruta: '/panorama/resumen-operativo?modo=etapa' },
  { n: 'L11-reporte-del-dia', ruta: '/gestion-area/reporte' },
  { n: 'L13-reuniones', ruta: '/gestion-area/reuniones', demo: 'reunion' },
  { n: 'L15-bitacora-claro', ruta: '/gestion-area/bitacora' },
  { n: 'L15-bitacora-oscuro', ruta: '/gestion-area/bitacora', oscuro: true },
  { n: 'L16-controles-riesgos', ruta: '/proyectos/id/control-riesgos' },
];

const navegador = await abrirNavegador();
const contexto = await navegador.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: 'es-PE' });
const pagina = await contexto.newPage();
const proyectoId = await prepararPagina(pagina, BASE);
const filtro = solo ? solo.split(',') : null;
for (const c of CAPTURAS) {
  if (filtro && !filtro.some((f) => c.n.startsWith(f))) continue;
  try {
    if (c.oscuro) await tema(pagina, 'dark');
    if (c.demo) { await pagina.goto(`${BASE}/?demo=${c.demo}#/proyectos`); await esperar(pagina, 1800); await encenderModulos(pagina); }
    await ir(pagina, c.ruta.replace('/id/', `/${proyectoId}/`));
    if (c.pasos) await c.pasos(pagina);
    await pagina.screenshot({ path: `${salida}/${c.n}.jpg`, type: 'jpeg', quality: 78 });
    if (c.oscuro) await tema(pagina, 'light');
    if (c.demo) { await pagina.goto(`${BASE}/?demo#/proyectos`); await esperar(pagina, 1800); await encenderModulos(pagina); }
    console.log('ok', c.n);
  } catch (error) {
    console.log('FALLA', c.n, error.message.split('\n')[0]);
  }
}
await navegador.close();
