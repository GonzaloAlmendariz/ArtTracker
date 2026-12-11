// Foco de entrada en los diálogos. Un diálogo de formulario empieza en su
// primer campo; una confirmación sin campos deja el foco en su título. En
// los formularios, además, el botón principal (el último de sus acciones)
// debe poder pulsarse sin desplazar nada: en una ventana baja el cuerpo
// hace scroll y las acciones quedan a la vista. Se mide a 1440×900 y a
// 1180×720. Abre
// cada diálogo con datos de demostración (?demo) y lo cierra con Escape: no
// guarda ni confirma nada.
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:dialogos -- [--url http://localhost:5199]
// Chromium: ARTTRACKER_QA_CHROME=/ruta/al/binario; si no, el canal «chrome».
import process from 'node:process';
import { diaHabilDePrueba, encenderModulos } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const i = args.indexOf('--url');
const BASE = (i >= 0 && args[i + 1] ? args[i + 1] : 'http://localhost:5199').replace(/\/$/, '');

let chromium;
try {
  ({ chromium } = await import('playwright-core'));
} catch {
  console.error('Falta playwright-core: ejecuta npm ci en app/.');
  process.exit(2);
}

// [ruta, cómo abrir, qué se espera, campos con regla]. `abrir` es el nombre
// accesible del botón, o null si la ruta abre el diálogo sola. Los campos con
// regla (U16: una fecha que debe caer en un rango o que mueve otras) deben
// anunciar su ayuda con aria-describedby.
const CASOS = [
  ['/calendario/calendario', 'Nuevo evento', 'campo'],
  ['/equipo/integrantes', 'Agregar integrante', 'campo'],
  ['/equipo/integrantes', 'Nuevo grupo', 'campo'],
  ['/panorama/indicadores?panel=oportunidades', 'Nueva oportunidad', 'campo', ['Límite de propuesta']],
  ['/gestion-area/reuniones', 'Registrar reunión de estatus', 'campo'],
  ['/gestion-area/reuniones', ['Otra reunión', 'Programar reunión de estatus semanal'], 'campo'],
  ['/gestion-area/reuniones', ['Otra reunión', 'Registrar reunión particular'], 'campo'],
  ['/proyectos?nuevo=1', null, 'campo', ['Fecha final']],
  // Plan de trabajo (`:plan` = plan del primer proyecto del ?demo).
  [':plan', 'Nueva fase', 'campo', ['Fin']],
  [':plan', /^Agregar una macro|^Macro$/, 'campo', ['Inicio', 'Fin']],
  [':plan', /^Micro$/, 'campo', ['Fecha']],
  // Confirmación sin campos: se abre y se cancela con Escape.
  ['/equipo/integrantes', /^Eliminar Equipo/, 'titulo'],
  // Cambiar el estado desde la ficha pide confirmación (F8); el estado vive
  // en el menú de su píldora, junto a la etapa del estudio.
  ['/proyectos', [/^Estado:/, /^Pasar a Planificación/], 'titulo'],
  // Registrar una entrada de bitácora: su botón dice qué falta (U30).
  ['/gestion-area/bitacora?modo=diario', 'Registrar entrada', 'campo'],
  // Cierre del día: tareas diarias fijas de cada persona.
  ['/panorama/cierre-dia', 'Tareas diarias', 'campo'],
  // Aplicar el estado sugerido (marcado en el mismo menú) pasa por la misma
  // confirmación (U29).
  ['/proyectos', [/^Estado:/, /\(sugerido\)$/], 'titulo'],
];

const navegador = await chromium.launch(process.env.ARTTRACKER_QA_CHROME
  ? { executablePath: process.env.ARTTRACKER_QA_CHROME }
  : { channel: 'chrome' });
const errores = [];
let fallos = 0;
for (const [ancho, alto] of [[1440, 900], [1180, 720]]) {
const pagina = await navegador.newPage({ viewport: { width: ancho, height: alto } });
pagina.on('pageerror', (e) => errores.push(e.message));
// Un fin de semana, Cierre del día no tiene «Tareas diarias»: la página vive
// en el viernes anterior, como en qa-rutas.
const habil = diaHabilDePrueba();
if (habil) await pagina.clock.install({ time: habil });
await pagina.goto(`${BASE}/?demo`);
await pagina.evaluate(() => localStorage.setItem('arttracker:tema', 'light'));
await pagina.goto(`${BASE}/?demo#/proyectos`);
await pagina.waitForTimeout(1300);
await encenderModulos(pagina);
const proyectoDemo = await pagina.evaluate(() => location.hash.match(/proyectos\/([^/?]+)/)?.[1]);
for (const [rutaCaso, abrir, espera, conRegla = []] of CASOS) {
  const ruta = rutaCaso === ':plan' ? `/proyectos/${proyectoDemo}/plan-trabajo` : rutaCaso;
  await pagina.evaluate((h) => { location.hash = h; }, ruta);
  await pagina.waitForTimeout(900);
  if (Array.isArray(abrir)) {
    // [botón del menú, opción del menú]
    await pagina.getByRole('button', typeof abrir[0] === 'string' ? { name: abrir[0], exact: true } : { name: abrir[0] }).first().click({ force: true });
    await pagina.waitForTimeout(300);
    await pagina.getByRole('menuitem', { name: abrir[1] }).first().click({ force: true });
  } else if (abrir) {
    const boton = typeof abrir === 'string'
      ? pagina.getByRole('button', { name: abrir, exact: true }).first()
      : pagina.getByRole('button', { name: abrir }).first();
    await boton.click({ force: true });
  }
  await pagina.waitForTimeout(700);
  const foco = await pagina.evaluate(() => {
    const a = document.activeElement;
    return {
      enDialogo: Boolean(a?.closest('dialog, [role="dialog"]')),
      campo: Boolean(a?.matches('input, select, textarea, [contenteditable="true"], .sf-disparador')),
      titulo: a?.tagName === 'H2',
      texto: `${a?.tagName ?? '—'} «${(a?.getAttribute('aria-label') || a?.placeholder || a?.textContent || '').trim().slice(0, 40)}»`,
    };
  });
  // Botón principal: su centro debe recibir el clic (no recortado ni tapado).
  const principal = espera === 'campo' ? await pagina.evaluate(() => {
    const dialogo = [...document.querySelectorAll('dialog[open], [role="dialog"]')].filter((d) => d.getClientRects().length).at(-1);
    const botones = dialogo ? [...dialogo.querySelectorAll('.dialog-actions button, .cal-form-actions button')] : [];
    const boton = botones.at(-1);
    if (!boton) return { ok: false, texto: 'sin botón principal' };
    const r = boton.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const encima = y >= 0 && y <= innerHeight ? document.elementFromPoint(x, y) : null;
    return { ok: Boolean(encima && boton.contains(encima)), texto: `«${boton.textContent.trim()}» y=${Math.round(y)}` };
  }) : { ok: true, texto: '' };
  const sinAyuda = await pagina.evaluate((etiquetas) => {
    const dialogo = [...document.querySelectorAll('dialog[open], [role="dialog"]')].filter((d) => d.getClientRects().length).at(-1);
    if (!dialogo) return etiquetas;
    // El selector de fechas de la app (.sf-disparador) cuenta como campo; en
    // AppDateField su etiqueta es el primer hijo del contenedor.
    const campos = [...dialogo.querySelectorAll('input, select, textarea, .sf-disparador')];
    const etiquetaDe = (c) => c.labels?.[0]?.firstChild?.textContent
      ?? c.closest('label')?.firstChild?.textContent
      ?? c.closest('.app-date-field')?.firstElementChild?.textContent ?? '';
    return etiquetas.filter((etiqueta) => {
      const campo = campos.find((c) => etiquetaDe(c).trim().toLowerCase() === etiqueta.toLowerCase());
      const ayuda = (campo?.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent.trim()).filter(Boolean);
      return ayuda.length === 0;
    });
  }, conRegla);
  if (sinAyuda.length) principal.texto += ` · SIN AYUDA: ${sinAyuda.join(', ')}`;
  // U30: un botón deshabilitado dice por qué (title o aria-describedby con texto).
  const mudos = await pagina.evaluate(() => {
    const dialogo = [...document.querySelectorAll('dialog[open], [role="dialog"]')].filter((d) => d.getClientRects().length).at(-1);
    if (!dialogo) return [];
    return [...dialogo.querySelectorAll('button:disabled, button[aria-disabled="true"]')]
      .filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden')
      .filter((b) => b.getAttribute('aria-current') == null && b.getAttribute('aria-pressed') !== 'true')
      .filter((b) => {
        const descrito = (b.getAttribute('aria-describedby') ?? '').split(' ').some((id) => document.getElementById(id)?.textContent.trim());
        return !b.title?.trim() && !descrito;
      })
      .map((b) => (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 30));
  });
  if (mudos.length) principal.texto += ` · DESHABILITADO SIN MOTIVO: ${mudos.join(', ')}`;
  const ok = foco.enDialogo && (espera === 'campo' ? foco.campo : foco.titulo) && principal.ok && sinAyuda.length === 0 && mudos.length === 0;
  if (!ok) fallos += 1;
  console.log(`${ok ? '✓' : '✗'} ${String(ancho).padEnd(5)} ${String(abrir ?? 'Nuevo proyecto').padEnd(22)} ${ruta}  → ${foco.texto} (se espera ${espera})${principal.texto ? ` · principal ${principal.texto}${principal.ok ? '' : ' FUERA DE ALCANCE'}` : ''}`);
  await pagina.keyboard.press('Escape');
  await pagina.waitForTimeout(500);
}
await pagina.close();
}
await navegador.close();
if (errores.length) console.log('Errores de página:', [...new Set(errores)]);
console.log(fallos ? `\n${fallos} diálogos con foco o botón principal fuera de lo esperado.` : '\nDiálogos: foco y botón principal correctos.');
process.exit(fallos || errores.length ? 1 : 0);
