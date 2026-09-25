// Barrido de lenguaje. Rumbo gestiona proyectos de investigación: la
// interfaz habla como un equipo que planifica, asigna y entrega, sin jerga de
// consultoría, metáforas de producto ni frases de relleno.
//
// Recorre las mismas rutas que qa:choques (?demo, tema claro) y lee lo que la
// persona ve o escucha: texto visible, aria-label, title y placeholder, más
// las etiquetas de navigation.js. Luego:
//   - VETADAS: términos que ya se quitaron de la app; si vuelven, falla.
//   - REVISAR: términos sospechosos, con su propuesta; se listan como censo
//     (no fallan) hasta que su módulo se limpie y pasen a VETADAS.
//   - Cada ruta debe aportar un mínimo de textos medidos.
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:jerga -- [--url http://127.0.0.1:5199] [--ruta /panorama] [--json censo.json]
import process from 'node:process';
import fs from 'node:fs';
import { NAVIGATION_MODULES } from '../src/app/navigation.js';
import { abrirNavegador, opcion, prepararPagina, rutas } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const BASE = opcion(args, '--url', 'http://127.0.0.1:5199').replace(/\/$/, '');
const FILTRO = opcion(args, '--ruta', '');
const SALIDA = opcion(args, '--json', '');
const MIN_TEXTOS = 15;

// Términos retirados de la interfaz. Se agregan a medida que cada módulo se
// limpia (unidades B3–B8 de docs/loop-pulido.md).
const VETADAS = [];

// Censo: patrón, por qué suena a jerga y qué usar.
const REVISAR = [
  { patron: /\bradar\b/i, motivo: 'metáfora de producto', usar: 'Oportunidades' },
  { patron: /\bhogar\b/i, motivo: 'metáfora', usar: 'donde se edita' },
  { patron: /\bsuperficie/i, motivo: 'jerga de diseño', usar: 'el nombre de la vista' },
  { patron: /\balistamiento/i, motivo: 'jerga administrativa', usar: 'preparación' },
  { patron: /\bgobernad[oa]s?\b/i, motivo: 'adjetivo de relleno', usar: '(quitar)' },
  { patron: /\btransversal/i, motivo: 'adjetivo de relleno', usar: 'de toda la cartera, o quitar' },
  { patron: /\bcongelad[oa]s?\b/i, motivo: 'metáfora', usar: 'fija, cerrada' },
  { patron: /\bcan[oó]nic[oa]s?\b/i, motivo: 'jerga técnica', usar: '(quitar)' },
  { patron: /\blectura\b/i, motivo: 'abstracto como rótulo («Lectura seleccionada», «Lectura transversal»)', usar: 'Detalle, Resumen, Día seleccionado' },
  { patron: /\bse[ñn]al(es)?\b/i, motivo: 'abstracto', usar: 'alerta, aviso, dato' },
  { patron: /\bexpediente\b/i, motivo: 'jerga administrativa', usar: 'ficha' },
  { patron: /\btrazab/i, motivo: 'jerga de calidad', usar: 'historial, registro' },
  { patron: /\bmacroproceso/i, motivo: 'jerga de metodología', usar: 'proceso Pulso' },
  { patron: /\bmedible\b/i, motivo: 'abstracto', usar: 'con capacidad registrada' },
  { patron: /\bcontrato de medici[oó]n/i, motivo: 'jerga', usar: 'Indicadores' },
  { patron: /\bauditor[ií]a\b/i, motivo: 'jerga de control', usar: 'Revisión, Historial' },
  { patron: /\bviv[oa]\b/i, motivo: 'adjetivo de relleno («Matriz viva»)', usar: '(quitar)' },
  { patron: /\baseguramiento/i, motivo: 'jerga de calidad', usar: 'Compuertas, Controles' },
  { patron: /\binferid[oa]/i, motivo: 'técnico', usar: 'calculado' },
  { patron: /\bdominante\b/i, motivo: 'jerga de diseño', usar: '(quitar)' },
  { patron: /\bcompuerta/i, motivo: 'metáfora de gestión (stage-gate)', usar: 'control, revisión' },
];

// Se ejecuta dentro de la página: textos que la persona ve o escucha.
function leerTextos() {
  const raiz = document.querySelector('.app-shell') ?? document.body;
  const visible = (n) => {
    for (let a = n; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    }
    return true;
  };
  const textos = [];
  const recorrido = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = recorrido.nextNode(); n; n = recorrido.nextNode()) {
    const t = n.textContent.replace(/\s+/g, ' ').trim();
    if (t.length > 1 && n.parentElement && visible(n.parentElement) && !n.parentElement.closest('script, style, .ProseMirror')) textos.push(t);
  }
  for (const n of raiz.querySelectorAll('[aria-label], [title], [placeholder]')) {
    for (const atributo of ['aria-label', 'title', 'placeholder']) {
      const t = n.getAttribute(atributo)?.trim();
      if (t) textos.push(t);
    }
  }
  return textos;
}

const etiquetasNavegacion = NAVIGATION_MODULES.flatMap((modulo) => [
  modulo.label,
  ...modulo.items.flatMap((item) => (item.kind === 'group' ? [item.label, ...item.items.map((s) => s.label)] : [item.label])),
]);

const navegador = await abrirNavegador();
const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
const errores = [];
pagina.on('pageerror', (e) => errores.push(e.message));
const proyectoId = await prepararPagina(pagina, BASE);

const porRuta = [{ ruta: 'navigation.js', textos: etiquetasNavegacion }];
let pocos = 0;
for (const ruta of rutas(proyectoId, FILTRO)) {
  await pagina.evaluate((h) => { location.hash = h; }, ruta);
  await pagina.waitForTimeout(700);
  const textos = [...new Set(await pagina.evaluate(leerTextos))];
  if (textos.length < MIN_TEXTOS) {
    pocos += 1;
    console.log(`✗ sin-medicion ${ruta}: ${textos.length} textos`);
  }
  porRuta.push({ ruta: ruta.replace(proyectoId, ':proyecto'), textos });
}
await navegador.close();

const buscar = (lista) => lista.map((termino) => {
  const hits = [];
  for (const { ruta, textos } of porRuta) {
    for (const texto of textos) if (termino.patron.test(texto)) hits.push({ ruta, texto: texto.slice(0, 90) });
  }
  const unicos = [...new Map(hits.map((h) => [h.texto, h])).values()];
  return { ...termino, patron: String(termino.patron), hits: unicos };
});

const vetadas = buscar(VETADAS).filter((t) => t.hits.length);
const censo = buscar(REVISAR).filter((t) => t.hits.length).sort((a, b) => b.hits.length - a.hits.length);
const medidos = porRuta.reduce((n, r) => n + r.textos.length, 0);

console.log(`Textos medidos: ${medidos} en ${porRuta.length - 1} rutas + navegación.\n`);
if (censo.length) {
  console.log('A revisar (censo, no falla):');
  for (const t of censo) {
    console.log(`  ${t.hits.length.toString().padStart(3)}  ${t.patron}  · ${t.motivo} → ${t.usar}`);
    for (const h of t.hits.slice(0, 3)) console.log(`         «${h.texto}»  (${h.ruta})`);
  }
}
for (const t of vetadas) {
  console.log(`\n✗ vetada ${t.patron} (${t.motivo} → ${t.usar}):`);
  for (const h of t.hits) console.log(`    «${h.texto}»  (${h.ruta})`);
}
if (errores.length) console.log('\nErrores de página:', [...new Set(errores)]);
if (SALIDA) fs.writeFileSync(SALIDA, JSON.stringify({ medidos, vetadas, censo, porRuta }, null, 2));
const falla = vetadas.length > 0 || pocos > 0 || errores.length > 0;
console.log(falla ? '\nJerga: hay términos vetados o rutas sin medir.' : '\nJerga: sin términos vetados.');
process.exit(falla ? 1 : 0);
