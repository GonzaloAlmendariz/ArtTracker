// Foco de entrada en los diálogos. Un diálogo de formulario empieza en su
// primer campo; una confirmación sin campos deja el foco en su título. Abre
// cada diálogo con datos de demostración (?demo) y lo cierra con Escape: no
// guarda ni confirma nada.
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:dialogos -- [--url http://127.0.0.1:5199]
// Chromium: RUMBO_QA_CHROME=/ruta/al/binario; si no, el canal «chrome».
import process from 'node:process';

const args = process.argv.slice(2);
const i = args.indexOf('--url');
const BASE = (i >= 0 && args[i + 1] ? args[i + 1] : 'http://127.0.0.1:5199').replace(/\/$/, '');

let chromium;
try {
  ({ chromium } = await import('playwright-core'));
} catch {
  console.error('Falta playwright-core: ejecuta npm ci en app/.');
  process.exit(2);
}

// [ruta, cómo abrir, qué se espera]. `abrir` es el nombre accesible del botón,
// o null si la ruta abre el diálogo sola.
const CASOS = [
  ['/calendario/calendario', 'Nuevo evento', 'campo'],
  ['/equipo/integrantes', 'Agregar integrante', 'campo'],
  ['/equipo/integrantes', 'Nuevo grupo', 'campo'],
  ['/panorama/indicadores?panel=oportunidades', 'Nueva oportunidad', 'campo'],
  ['/gestion-area/reuniones', 'Registrar reunión', 'campo'],
  ['/proyectos?nuevo=1', null, 'campo'],
  // Confirmación sin campos: se abre y se cancela con Escape.
  ['/equipo/integrantes', /^Eliminar Equipo/, 'titulo'],
];

const navegador = await chromium.launch(process.env.RUMBO_QA_CHROME
  ? { executablePath: process.env.RUMBO_QA_CHROME }
  : { channel: 'chrome' });
const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
const errores = [];
pagina.on('pageerror', (e) => errores.push(e.message));
await pagina.goto(`${BASE}/?demo`);
await pagina.evaluate(() => localStorage.setItem('rumbo:tema', 'light'));
await pagina.goto(`${BASE}/?demo#/proyectos`);
await pagina.waitForTimeout(1300);

let fallos = 0;
for (const [ruta, abrir, espera] of CASOS) {
  await pagina.evaluate((h) => { location.hash = h; }, ruta);
  await pagina.waitForTimeout(900);
  if (abrir) {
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
      campo: Boolean(a?.matches('input, select, textarea, [contenteditable="true"]')),
      titulo: a?.tagName === 'H2',
      texto: `${a?.tagName ?? '—'} «${(a?.getAttribute('aria-label') || a?.placeholder || a?.textContent || '').trim().slice(0, 40)}»`,
    };
  });
  const ok = foco.enDialogo && (espera === 'campo' ? foco.campo : foco.titulo);
  if (!ok) fallos += 1;
  console.log(`${ok ? '✓' : '✗'} ${String(abrir ?? 'Nuevo proyecto').padEnd(22)} ${ruta}  → ${foco.texto} (se espera ${espera})`);
  await pagina.keyboard.press('Escape');
  await pagina.waitForTimeout(500);
}
await navegador.close();
if (errores.length) console.log('Errores de página:', [...new Set(errores)]);
console.log(fallos ? `\n${fallos} diálogos sin el foco esperado.` : '\nFoco de diálogos correcto.');
process.exit(fallos || errores.length ? 1 : 0);
