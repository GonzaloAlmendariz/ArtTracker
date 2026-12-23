// Ver la app como la ve quien la usa: arma la demo ya compilada, la abre en
// Chrome y en el motor de Safari (WebKit), en Mac, iPad e iPhone, y junta las
// capturas en una lámina. Reemplaza al script que cada hilo escribía de cero.
//
//   npm run ver -- /panorama/hoy /calendario/calendario
//   npm run ver -- /panorama/hoy --comparar            antes (origin/main) y ahora
//   npm run ver -- /panorama/hoy --comparar 98f11ff    contra otro commit
//   npm run ver -- /panorama/hoy --en iphone --tema dark --demo equipo
//   npm run ver -- /panorama/hoy --pulsar "Más acciones"   abre algo y captura
//
// Sale con error si una sección no abre, si se desborda a lo ancho, si la consola
// da errores o si falta el motor de Safari. Eso no reemplaza abrir la lámina.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { setTimeout as pausa } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const APP = path.resolve(import.meta.dirname, '..');
const SALIDA = path.join(tmpdir(), 'arttracker-ver');
const TAMANOS = {
  mac: { ancho: 1440, alto: 900, tactil: false },
  ipad: { ancho: 1180, alto: 820, tactil: true },
  iphone: { ancho: 390, alto: 844, tactil: true },
};

const args = process.argv.slice(2);
const valor = (nombre, base) => (args.includes(nombre) ? args[args.indexOf(nombre) + 1] : base);
const rutas = args.filter((a) => a.startsWith('/'));
const tamanos = valor('--en', 'mac,ipad,iphone').split(',');
const tema = valor('--tema', 'light');
const demo = valor('--demo', '');
const pulsar = valor('--pulsar', '');
const contra = args.includes('--comparar') && (/^[\w.]/.test(valor('--comparar') ?? '') ? valor('--comparar') : 'origin/main');
if (!rutas.length || tamanos.some((t) => !TAMANOS[t])) {
  console.error('Uso: npm run ver -- /panorama/hoy [--comparar] [--en mac,ipad,iphone] [--tema dark] [--demo equipo] [--pulsar "texto"]');
  process.exit(2);
}
const nombreDe = (...partes) => partes.join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function ejecutar(orden, parametros, opciones) {
  return new Promise((bien, mal) => {
    const proceso = spawn(orden, parametros, { stdio: ['ignore', 'pipe', 'pipe'], ...opciones });
    let salida = '';
    proceso.stdout.on('data', (d) => { salida += d; });
    proceso.stderr.on('data', (d) => { salida += d; });
    proceso.on('error', mal);
    proceso.on('close', (codigo) => (codigo === 0 ? bien(salida) : mal(new Error(`${orden} ${parametros.join(' ')}\n${salida}`))));
  });
}
// Compilada y no en desarrollo: el orden de las capas CSS cambia y hay fallos
// que solo salen en la versión publicada.
const compilar = (carpeta, destino) => ejecutar(
  'npx',
  ['vite', 'build', '--mode', 'development', '--outDir', destino, '--emptyOutDir'],
  { cwd: carpeta, env: { ...process.env, NODE_ENV: 'development' } },
);

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json' };
// WebKitGTK no simula el dedo: en esa copia, las reglas para pantalla táctil
// («pointer: coarse», «hover: none») se cumplen siempre.
const comoTactil = (texto) => texto
  .replace(/\((?:any-)?pointer: ?coarse\)|\((?:any-)?hover: ?none\)/g, '(min-width:0px)')
  .replace(/\((?:any-)?pointer: ?fine\)|\((?:any-)?hover: ?hover\)|\(hover\)/g, '(max-width:0px)');
// Un marco del ancho exacto: la ventana de WebKitGTK no baja de unos 450 px.
const MARCO = '<!doctype html><body style="margin:0"><iframe id="marco" style="border:0;display:block"></iframe>';
function servir(carpeta, tactil = false) {
  const servidor = http.createServer((pedido, respuesta) => {
    const ruta = decodeURIComponent(pedido.url.split('?')[0]);
    if (ruta === '/__marco') { respuesta.writeHead(200, { 'content-type': 'text/html' }).end(MARCO); return; }
    const archivo = path.join(carpeta, ruta.endsWith('/') ? `${ruta}index.html` : ruta);
    if (!archivo.startsWith(carpeta) || !existsSync(archivo)) { respuesta.writeHead(404).end(); return; }
    const extension = path.extname(archivo);
    const contenido = readFileSync(archivo);
    respuesta.writeHead(200, { 'content-type': TIPOS[extension] ?? 'application/octet-stream' });
    respuesta.end(tactil && /^\.(css|js)$/.test(extension) ? comoTactil(contenido.toString()) : contenido);
  });
  return new Promise((listo) => { servidor.listen(0, '127.0.0.1', () => listo({ base: `http://127.0.0.1:${servidor.address().port}`, cerrar: () => servidor.close() })); });
}

const PREPARAR = `localStorage.setItem('arttracker:tema', ${JSON.stringify(tema)}); localStorage.setItem('arttracker.primera-entrada.v1', 'vista');`;
// Corren sobre una ventana dada: la de la página en Chrome y la del marco en
// WebKit (la app no deja evaluar texto dentro de ella, por su CSP).
const PULSAR = `((ventana) => {
  const nombre = ${JSON.stringify(pulsar)};
  const boton = [...ventana.document.querySelectorAll('button, a, [role=tab]')].find((b) => b.offsetParent && (b.innerText.trim() === nombre || b.getAttribute('aria-label') === nombre));
  boton?.click();
  return Boolean(boton);
})`;
// Un módulo opcional nace apagado en la demo. Se enciende con el botón de su
// propio aviso, para capturar la pantalla y no el aviso.
const ENCENDER = `((ventana) => {
  const boton = ventana.document.querySelector('.modulo-apagado button');
  boton?.click();
  return Boolean(boton);
})`;
const REVISAR = `((ventana) => {
  const texto = ventana.document.body.innerText;
  const sobra = ventana.document.documentElement.scrollWidth - ventana.innerWidth;
  return [
    (/no se pudo abrir/i.test(texto) || texto.trim().length < 40) && 'la sección no abrió',
    ventana.document.querySelector('.modulo-apagado') && 'la sección está apagada en Ajustes',
    sobra > 1 && 'se desborda ' + sobra + ' px a lo ancho',
  ].filter(Boolean);
})`;
const direccion = (base, ruta) => `${base}/?demo${demo ? `=${demo}` : ''}#${ruta}`;

async function abrirChrome() {
  const enLaNube = '/opt/pw-browsers/chromium';
  const ejecutable = process.env.ARTTRACKER_QA_CHROME ?? (existsSync(enLaNube) ? enLaNube : undefined);
  const navegador = await chromium.launch(ejecutable ? { executablePath: ejecutable } : { channel: 'chrome' });
  return {
    nombre: 'Chrome',
    async capturar({ base }, ruta, { ancho, alto, tactil }, archivo) {
      const contexto = await navegador.newContext({ viewport: { width: ancho, height: alto }, hasTouch: tactil, isMobile: tactil });
      await contexto.addInitScript(PREPARAR);
      const pagina = await contexto.newPage();
      const fallos = [];
      pagina.on('pageerror', (e) => fallos.push(e.message.split('\n')[0]));
      await pagina.goto(direccion(base, ruta));
      await pausa(2500);
      if (await pagina.evaluate(`${ENCENDER}(window)`)) await pausa(1500);
      if (pulsar && !await pagina.evaluate(`${PULSAR}(window)`)) fallos.push(`no está "${pulsar}"`);
      if (pulsar) await pausa(800);
      fallos.push(...await pagina.evaluate(`${REVISAR}(window)`));
      await pagina.screenshot({ path: archivo });
      await contexto.close();
      return fallos;
    },
    async lamina(html, archivo) {
      const pagina = await navegador.newPage({ viewport: { width: 1600, height: 900 } });
      await pagina.setContent(html, { waitUntil: 'load' });
      await pagina.screenshot({ path: archivo, fullPage: true });
      await pagina.close();
    },
    cerrar: () => navegador.close(),
  };
}

// WebKitGTK no es Safari, pero comparte su motor: muestra las filas encimadas,
// las capas pegadas y los bloques estirados que Chrome no muestra.
async function abrirSafari() {
  const navegador = '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser';
  if (!existsSync(navegador)) return null;
  const env = Object.fromEntries(Object.entries(process.env).filter(([clave]) => !/proxy/i.test(clave)));
  Object.assign(env, { DISPLAY: ':97', LIBGL_ALWAYS_SOFTWARE: '1', WEBKIT_DISABLE_COMPOSITING_MODE: '1', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', NO_AT_BRIDGE: '1' });
  const pantalla = spawn('Xvfb', [':97', '-screen', '0', '1600x1100x24'], { stdio: 'ignore' });
  await pausa(700);
  const conductor = spawn('WebKitWebDriver', ['--port=4497'], { env, stdio: 'ignore' });
  await pausa(700);
  const pedir = (metodo, ruta, cuerpo) => new Promise((bien, mal) => {
    const pedido = http.request({ host: '127.0.0.1', port: 4497, method: metodo, path: ruta, headers: { 'content-type': 'application/json' } }, (respuesta) => {
      let texto = '';
      respuesta.on('data', (trozo) => { texto += trozo; });
      respuesta.on('end', () => { const { value } = JSON.parse(texto); if (value?.error) mal(new Error(value.message)); else bien(value); });
    });
    pedido.on('error', mal);
    pedido.end(cuerpo ? JSON.stringify(cuerpo) : undefined);
  });
  const { sessionId } = await pedir('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: navegador, args: ['--automation'] } } } });
  const sesion = `/session/${sessionId}`;
  await pedir('POST', `${sesion}/window/rect`, { width: 1580, height: 1080 });
  const correr = (codigo) => pedir('POST', `${sesion}/execute/sync`, { script: codigo, args: [] });
  const enElMarco = (funcion) => correr(`return ${funcion}(document.getElementById('marco').contentWindow)`);
  return {
    nombre: 'Motor de Safari',
    async capturar({ base, baseTactil }, ruta, { ancho, alto, tactil }, archivo) {
      const origen = tactil ? baseTactil : base;
      await pedir('POST', `${sesion}/url`, { url: `${origen}/__marco` });
      await correr(`${PREPARAR} const m = document.getElementById('marco'); m.style.width = '${ancho}px'; m.style.height = '${alto}px'; m.src = ${JSON.stringify(direccion(origen, ruta))};`);
      await pausa(3500);
      const fallos = [];
      if (await enElMarco(ENCENDER)) await pausa(1500);
      if (pulsar && !await enElMarco(PULSAR)) fallos.push(`no está "${pulsar}"`);
      if (pulsar) await pausa(900);
      fallos.push(...await enElMarco(REVISAR));
      const [marco] = Object.values(await pedir('POST', `${sesion}/element`, { using: 'css selector', value: '#marco' }));
      writeFileSync(archivo, Buffer.from(await pedir('GET', `${sesion}/element/${marco}/screenshot`), 'base64'));
      return fallos;
    },
    async cerrar() { await pedir('DELETE', sesion).catch(() => {}); conductor.kill(); pantalla.kill(); },
  };
}

rmSync(SALIDA, { recursive: true, force: true });
mkdirSync(SALIDA, { recursive: true });
const versiones = [{ nombre: 'Ahora', carpeta: path.join(SALIDA, 'ahora') }];
const compilaciones = [compilar(APP, versiones[0].carpeta)];
if (contra) {
  const arbol = path.join(SALIDA, 'arbol');
  if (contra === 'origin/main') await ejecutar('git', ['fetch', '-q', 'origin', 'main'], { cwd: APP });
  await ejecutar('git', ['worktree', 'add', '--detach', '--force', arbol, contra], { cwd: APP });
  symlinkSync(path.join(APP, 'node_modules'), path.join(arbol, 'app', 'node_modules'));
  versiones.unshift({ nombre: 'Antes', carpeta: path.join(SALIDA, 'antes') });
  compilaciones.push(compilar(path.join(arbol, 'app'), versiones[0].carpeta).finally(async () => {
    rmSync(path.join(arbol, 'app', 'node_modules'), { force: true });
    await ejecutar('git', ['worktree', 'remove', '--force', arbol], { cwd: APP });
  }));
}
await Promise.all(compilaciones);

const servidores = [];
for (const version of versiones) {
  const normal = await servir(version.carpeta);
  const tactil = await servir(version.carpeta, true);
  version.sitio = { base: normal.base, baseTactil: tactil.base };
  servidores.push(normal, tactil);
}
const chrome = await abrirChrome();
const safari = await abrirSafari();
const capturas = [];
let conFallos = 0;
if (!safari) {
  // En la Mac la demo se abre en el propio Safari; en Linux el motor se instala.
  console.log(process.platform === 'linux' ? '✗ Falta el motor de Safari: apt-get update && apt-get install -y --no-install-recommends webkit2gtk-driver xvfb' : 'Sin motor de Safari aquí: abre la demo en Safari.');
  if (process.platform === 'linux') conFallos += 1;
}
async function recorrer(motor) {
  for (const ruta of rutas) for (const tamano of tamanos) for (const version of versiones) {
    const archivo = `${nombreDe(ruta, tamano, motor.nombre, version.nombre)}.png`;
    const fallos = await motor.capturar(version.sitio, ruta, TAMANOS[tamano], path.join(SALIDA, archivo));
    if (fallos.length && version.nombre === 'Ahora') conFallos += 1;
    console.log(`${fallos.length ? '✗' : '✓'} ${ruta} ${tamano}, ${motor.nombre}, ${version.nombre.toLowerCase()}${fallos.length ? `: ${fallos.join('; ')}` : ''}`);
    capturas.push({ ruta, tamano, archivo, titulo: `${versiones.length > 1 ? `${version.nombre}: ` : ''}${tamano}, ${motor.nombre}` });
  }
}
try {
  await Promise.all([recorrer(chrome), safari && recorrer(safari)]);
  const album = await servir(SALIDA);
  for (const ruta of rutas) {
    const figuras = tamanos.flatMap((tamano) => capturas.filter((c) => c.ruta === ruta && c.tamano === tamano))
      .map((c) => `<figure style="width:${TAMANOS[c.tamano].ancho > 600 ? 770 : 377}px"><figcaption>${c.titulo}</figcaption><img src="${album.base}/${c.archivo}"></figure>`).join('');
    const lamina = path.join(SALIDA, `lamina-${nombreDe(ruta)}.png`);
    await chrome.lamina(`<style>body{margin:16px;font:600 15px system-ui;background:#fff;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start}figure{margin:0}figcaption{margin-bottom:6px}img{width:100%;border:1px solid #bbb}</style>${figuras}`, lamina);
    console.log(`Lámina: ${lamina}`);
  }
  album.cerrar();
} finally {
  await chrome.cerrar();
  await safari?.cerrar();
  for (const servidor of servidores) servidor.cerrar();
}
process.exit(conFallos ? 1 : 0);
