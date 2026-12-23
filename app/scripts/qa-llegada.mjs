// Ir y volver (R5 del loop del Resumen operativo). Recorre los enlaces que
// llevan a un lugar concreto de otra sección y comprueba lo que el dueño pidió:
//   1. llega a otra ruta;
//   2. aparece «Volver a …» (la píldora);
//   3. el elemento del que se hablaba se señala (data-llegada) y no sale el
//      aviso «No encontré…»;
//   4. «Volver» regresa a la ruta de origen;
//   5. cambiar de sección por cuenta propia NO muestra la píldora.
// Además mide que la señal se apague poco a poco (sin corte al final).
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:llegada -- [--url http://localhost:5199]
import process from 'node:process';
import { abrirNavegador, esperarReposo, opcion as leerOpcion, prepararPagina } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const BASE = leerOpcion(args, '--url', 'http://localhost:5199').replace(/\/$/, '');

// Orígenes con enlaces contextuales y cómo encontrarlos.
const ORIGENES = [
  { ruta: '/panorama/estado-alertas?modo=urgencia', enlaces: '.app-main button[aria-label^="Abrir "]:not([aria-label^="Abrir Encuesta"]):visible' },
  { ruta: '/panorama/estado-alertas?modo=urgencia&alcance=yo', enlaces: '.atencion-revisar-fila button.atencion-card-hit' },
  { ruta: '/panorama/resumen-operativo', antes: 'Abrir todos', enlaces: '.resumen-ir, .resumen-abrir' },
];

const navegador = await abrirNavegador();
const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
await prepararPagina(pagina, BASE);
const fallas = [];
let probados = 0;

const ir = async (ruta) => {
  await pagina.evaluate((h) => { location.hash = h; }, ruta);
  await pagina.waitForTimeout(900);
  await esperarReposo(pagina);
};

for (const origen of ORIGENES) {
  await ir(origen.ruta);
  if (origen.antes) await pagina.getByRole('button', { name: origen.antes, exact: true }).first().click({ timeout: 3000 }).catch(() => {});
  const total = await pagina.locator(origen.enlaces).count();
  for (let i = 0; i < total; i += 1) {
    await ir(origen.ruta);
    if (origen.antes) {
      await pagina.getByRole('button', { name: origen.antes, exact: true }).first().click({ timeout: 3000 }).catch(() => {});
      await pagina.waitForTimeout(300);
    }
    const enlace = pagina.locator(origen.enlaces).nth(i);
    const nombre = ((await enlace.getAttribute('aria-label')) || (await enlace.innerText())).trim().replace(/\s+/g, ' ').slice(0, 60);
    const antes = await pagina.evaluate(() => location.hash);
    await enlace.scrollIntoViewIfNeeded().catch(() => {});
    await enlace.click({ timeout: 3000 });
    probados += 1;
    // Mide la señal mientras dura: si aparece y cómo se apaga el tinte.
    const senal = await pagina.evaluate(async () => {
      const espera = (ms) => new Promise((listo) => { setTimeout(listo, ms); });
      const muestras = [];
      let pedia = Boolean(history.state?.usr?.destacar);
      for (let t = 0; t < 45; t += 1) {
        await espera(100);
        pedia = pedia || Boolean(history.state?.usr?.destacar);
        const el = document.querySelector('[data-llegada]');
        if (el) {
          // Alfa del tinte (la sombra inset), en el formato que dé el navegador:
          // rgba(r, g, b, a), color(srgb r g b / a) o sin alfa (= 1). Casi al
          // apagarse, Chrome lo escribe con exponente (9.6e-7): sin leerlo, una
          // muestra tomada justo ahí pasaba por opaca y daba una falsa alarma.
          const capas = getComputedStyle(el).boxShadow.split(/,(?![^(]*\))/);
          const tinte = capas.find((capa) => capa.includes('inset')) ?? '';
          const color = tinte.match(/(rgba?|color|oklab|oklch|lab|lch)\([^)]*\)/)?.[0] ?? '';
          const alfa = color.match(/\/\s*([\d.]+(?:e-\d+)?)\s*\)/)?.[1] ?? color.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+(?:e-\d+)?)\)/)?.[1] ?? (color ? '1' : null);
          muestras.push(alfa === null ? null : Number(alfa));
        } else if (muestras.length) {
          break;
        }
      }
      const noEncontro = [...document.querySelectorAll('[role=status], [role=alert]')].some((n) => /No encontré/.test(n.textContent));
      return { muestras, noEncontro, pedia };
    });
    const estado = await pagina.evaluate(() => ({ hash: location.hash, pildora: Boolean(document.querySelector('.volver-a')) }));
    const problemas = [];
    if (estado.hash === antes) problemas.push('no cambió de ruta');
    if (!estado.pildora) problemas.push('sin «Volver a …»');
    if (senal.noEncontro) problemas.push('«No encontré» el elemento');
    if (senal.muestras.length) {
      // El final debe apagarse poco a poco: la última muestra con marca, casi transparente.
      const ultimas = senal.muestras.filter((a) => a !== null).slice(-3);
      if (ultimas.length && ultimas.at(-1) > 0.06) problemas.push(`final abrupto (tinte ${ultimas.at(-1)} al quitarse)`);
      // Una sola subida: si el tinte baja y vuelve a subir, la señal se reinició.
      const tintes = senal.muestras.filter((a) => a !== null);
      const reinicio = tintes.some((a, i) => i > 1 && a > tintes[i - 1] + 0.01 && Math.max(...tintes.slice(0, i - 1)) > tintes[i - 1] + 0.03);
      if (reinicio) problemas.push(`la señal se reinicia (tinte ${tintes.slice(0, 5).map((a) => a.toFixed(2)).join(' → ')})`);
    }
    if (estado.pildora) {
      await pagina.locator('.volver-a-ir').click({ timeout: 3000 });
      await pagina.waitForTimeout(900);
      const vuelta = await pagina.evaluate(() => location.hash);
      if (vuelta.split('?')[0] !== antes.split('?')[0]) problemas.push(`volvió a ${vuelta} y no a ${antes}`);
    }
    const curva = senal.muestras.filter((a) => a !== null);
    const detalle = senal.muestras.length
      ? `señal ${(senal.muestras.length / 10).toFixed(1)} s; tinte ${curva.slice(0, 1).concat(curva.slice(-4)).map((a) => a.toFixed(2)).join(' → ')}`
      : 'sin elemento que señalar';
    if (problemas.length) {
      fallas.push(`${origen.ruta} · «${nombre}»: ${problemas.join('; ')}`);
      console.log(`✗ ${origen.ruta} · «${nombre}» — ${problemas.join('; ')}`);
    } else {
      console.log(`✓ ${origen.ruta} · «${nombre}» → ${estado.hash} (${detalle})`);
    }
  }
}

// Cambio voluntario: tras un salto, ir a otra sección por cuenta propia no
// deja la píldora.
await ir('/panorama/resumen-operativo');
const salto = pagina.locator('.resumen-abrir').first();
if (await salto.count()) {
  await salto.click();
  await pagina.waitForTimeout(900);
  await ir('/equipo/integrantes');
  const pildora = await pagina.evaluate(() => Boolean(document.querySelector('.volver-a')));
  if (pildora) fallas.push('cambio voluntario de sección: sigue la píldora');
  console.log(pildora ? '✗ cambio voluntario: la píldora siguió' : '✓ cambio voluntario: sin píldora');
}

await navegador.close();
if (probados < 3) {
  console.log(`\nSin medición suficiente (${probados} enlaces).`);
  process.exit(1);
}
console.log(fallas.length ? `\nLlegada: ${fallas.length} de ${probados} enlaces con problemas.` : `\nLlegada: ${probados} enlaces llegan, señalan y vuelven.`);
process.exit(fallas.length ? 1 : 0);
