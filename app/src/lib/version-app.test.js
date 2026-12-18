import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VERSION_APP, _olvidarVersionVieja, alCambiarVersionVieja, compararVersiones, esErrorDeCargaDeModulo,
  hayVersionNueva, marcarVersionVieja, scriptDeEntrada, versionAlcanza, versionValida, versionViejaMarcada,
} from './version-app.js';

test('las versiones se comparan por número, no como texto', () => {
  assert.equal(compararVersiones('1.10.0', '1.9.0'), 1);
  assert.equal(compararVersiones('1.9.0', '1.10.0'), -1);
  assert.equal(compararVersiones('2.0.0', '1.99.99'), 1);
  assert.equal(compararVersiones('1.2.3', '1.2.3'), 0);
  assert.equal(compararVersiones('v1.2.3', '1.2.3'), 0);
  assert.equal(compararVersiones('1.2.0-beta.1', '1.2.0'), -1);
  assert.equal(compararVersiones('1.2.0', '1.2.0-beta.1'), 1);
  assert.throws(() => compararVersiones('uno', '1.0.0'), /no válida/);
});

test('alcanzar la mínima: sin versión o inválida no alcanza; sin mínima válida, cualquiera sirve', () => {
  assert.equal(versionAlcanza('1.0.0', '1.0.0'), true);
  assert.equal(versionAlcanza('1.1.0', '1.0.0'), true);
  assert.equal(versionAlcanza('0.9.9', '1.0.0'), false);
  assert.equal(versionAlcanza(null, '1.0.0'), false);
  assert.equal(versionAlcanza('', '1.0.0'), false);
  assert.equal(versionAlcanza('1.0', '1.0.0'), false);
  assert.equal(versionAlcanza('1.0.0', 'cualquiera'), true);
  assert.equal(versionValida('1.0.0'), true);
  assert.equal(versionValida('1.0'), false);
});

test('fuera de Vite no hay versión fijada', () => {
  assert.equal(VERSION_APP, null);
});

test('marcar la versión vieja avisa una sola vez a quien escucha', () => {
  _olvidarVersionVieja();
  let avisos = 0;
  const soltar = alCambiarVersionVieja(() => { avisos += 1; });
  assert.equal(versionViejaMarcada(), false);
  marcarVersionVieja();
  marcarVersionVieja();
  assert.equal(versionViejaMarcada(), true);
  assert.equal(avisos, 1);
  soltar();
  _olvidarVersionVieja();
  marcarVersionVieja();
  assert.equal(avisos, 1);
  _olvidarVersionVieja();
});

test('distingue un fallo al descargar el código de una sección de un error común', () => {
  assert.equal(esErrorDeCargaDeModulo(new TypeError('Failed to fetch dynamically imported module: https://x/assets/Equipo-abc.js')), true);
  assert.equal(esErrorDeCargaDeModulo(new TypeError('error loading dynamically imported module: https://x/a.js')), true);
  assert.equal(esErrorDeCargaDeModulo(new TypeError('Importing a module script failed.')), true);
  assert.equal(esErrorDeCargaDeModulo(new Error('Unable to preload CSS for /assets/Equipo-abc.css')), true);
  assert.equal(esErrorDeCargaDeModulo(Object.assign(new Error('x'), { name: 'ChunkLoadError' })), true);
  assert.equal(esErrorDeCargaDeModulo(new SyntaxError("The requested module '/assets/vendor-abc.js' does not provide an export named 'x'")), true);
  assert.equal(esErrorDeCargaDeModulo(new TypeError("Cannot read properties of undefined (reading 'map')")), false);
  assert.equal(esErrorDeCargaDeModulo(new TypeError('Failed to fetch')), false);
  assert.equal(esErrorDeCargaDeModulo(null), false);
});

test('compararVersiones: la parte previa sigue la precedencia semver', () => {
  assert.equal(compararVersiones('1.2.0-beta.10', '1.2.0-beta.9'), 1);
  assert.equal(compararVersiones('1.2.0-beta.9', '1.2.0-beta.10'), -1);
  assert.equal(compararVersiones('1.2.0-alpha', '1.2.0-alpha.1'), -1);
  assert.equal(compararVersiones('1.2.0-1', '1.2.0-alpha'), -1);
  assert.equal(compararVersiones('1.2.0-rc.1', '1.2.0'), -1);
  assert.equal(versionAlcanza('1.2.0-beta.10', '1.2.0-beta.9'), true);
});

test('scriptDeEntrada lee el script de módulo del index.html publicado', () => {
  const html = '<head><script type="module" crossorigin src="./assets/index-CGYPolqj.js"></script><script src="./registrar-sw.js" defer></script></head>';
  assert.equal(scriptDeEntrada(html), './assets/index-CGYPolqj.js');
  assert.equal(scriptDeEntrada('<script src="/a.js"></script>'), null);
  assert.equal(scriptDeEntrada(null), null);
});

test('hayVersionNueva compara el script de entrada con el del servidor', async () => {
  const doc = (src) => ({ querySelector: () => ({ getAttribute: () => src }) });
  const ubicacion = { protocol: 'https:', href: 'https://x.dev/#/proyectos/p1/resumen' };
  const ahora = () => 7;
  const servidor = (src, ok = true) => async (url) => {
    assert.equal(url, 'https://x.dev/?version=7');
    return { ok, text: async () => `<script type="module" crossorigin src="${src}"></script>` };
  };
  assert.equal(await hayVersionNueva({ fetchImpl: servidor('./assets/index-B.js'), doc: doc('https://x.dev/assets/index-A.js'), ubicacion, ahora }), true);
  assert.equal(await hayVersionNueva({ fetchImpl: servidor('./assets/index-A.js'), doc: doc('./assets/index-A.js'), ubicacion, ahora }), false);
  assert.equal(await hayVersionNueva({ fetchImpl: servidor('./assets/index-B.js', false), doc: doc('./assets/index-A.js'), ubicacion, ahora }), false);
  // En desarrollo (sin assets con hash) o en la app de escritorio, nunca.
  assert.equal(await hayVersionNueva({ fetchImpl: servidor('./assets/index-B.js'), doc: doc('/src/main.jsx'), ubicacion, ahora }), false);
  assert.equal(await hayVersionNueva({ fetchImpl: servidor('./assets/index-B.js'), doc: doc('./assets/index-A.js'), ubicacion: { protocol: 'file:', href: 'file:///app/index.html' } }), false);
  assert.equal(await hayVersionNueva({ fetchImpl: async () => { throw new Error('red'); }, doc: doc('./assets/index-A.js'), ubicacion, ahora }), false);
});
