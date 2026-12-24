// PWA del build para la nube (npm run build:nube): manifest, iconos y un
// service worker que solo guarda la app (HTML, JS, CSS, iconos) para que
// abra rápido y se pueda instalar en el iPhone, el iPad y el Dock del Mac.
// Nunca guarda /api ni /mcp: los datos siempre vienen del servidor.
// En el build de Electron y en desarrollo este plugin no hace nada.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const aqui = dirname(fileURLToPath(import.meta.url));
const ICONOS = ['apple-touch-icon.png', 'icono-192.png', 'icono-512.png', 'icono-maskable-512.png'];
const COLOR = '#134E4A';

const manifest = {
  name: 'ArtTracker',
  short_name: 'ArtTracker',
  description: 'Proyectos, cronogramas y notas del equipo.',
  lang: 'es-PE',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#F1F6F5', // --surface-mist: el fondo de la app, sin destello blanco al abrir
  theme_color: COLOR,
  icons: [
    { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

const REGISTRAR = `if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
`;

export function serviceWorker(version, archivos) {
  return `// Generado por app/pwa/plugin.js en cada build:nube.
const CACHE = 'arttracker-app-${version}';
const APP = ${JSON.stringify(['./', ...archivos])};
const nunca = (url) => url.origin !== self.location.origin
  || url.pathname.startsWith('/api') || url.pathname.startsWith('/mcp')
  || url.pathname.startsWith('/cdn-cgi');

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(caches.keys()
    .then((claves) => Promise.all(claves.filter((c) => c.startsWith('arttracker-app-') && c !== CACHE).map((c) => caches.delete(c))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  const url = new URL(pedido.url);
  if (nunca(url)) return;
  if (pedido.mode === 'navigate') {
    // Red primero (así el login de Access y las versiones nuevas llegan);
    // sin red, la app guardada.
    evento.respondWith(fetch(pedido).catch(() => caches.match('./', { ignoreSearch: true })));
    return;
  }
  evento.respondWith(caches.match(pedido).then((guardado) => guardado || fetch(pedido)));
});

// Avisos con la app cerrada (servicios/web/src/avisos-telefono.js). Llegan
// vacíos: lo que dicen se pide al servidor con la sesión de este dispositivo.
const ventanas = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
// Safari retira el permiso si un aviso llega y no se muestra; los demás dejan
// callarlo con la app a la vista, que ya enseña el mensaje.
const siempreSeMuestra = () => /Safari/.test(self.navigator.userAgent) && !/Chrome|Chromium/.test(self.navigator.userAgent);

async function mostrarAviso() {
  if (!siempreSeMuestra() && (await ventanas()).some((v) => v.focused)) return;
  let aviso = { titulo: 'ArtTracker', cuerpo: 'Mensaje nuevo', ruta: '/equipo/chat', etiqueta: 'chat' };
  try {
    const r = await fetch('./api/chat/aviso', { credentials: 'same-origin', cache: 'no-store' });
    // Sin sesión en este dispositivo, no vuelve a recibir avisos.
    if (r.status === 401) await (await self.registration.pushManager.getSubscription())?.unsubscribe();
    if (r.ok) aviso = (await r.json()).aviso || { ...aviso, cuerpo: 'Sin mensajes nuevos' };
  } catch { /* sin conexión: el aviso general */ }
  if (aviso.cuenta) await self.navigator.setAppBadge?.(aviso.cuenta).catch(() => {});
  await self.registration.showNotification(aviso.titulo, {
    body: aviso.cuerpo, tag: aviso.etiqueta, renotify: true, icon: './icono-192.png', lang: 'es', data: { ruta: aviso.ruta },
  });
}
self.addEventListener('push', (evento) => evento.waitUntil(mostrarAviso()));

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const ruta = evento.notification.data?.ruta || '/equipo/chat';
  evento.waitUntil(ventanas().then(async (abiertas) => {
    const ventana = abiertas.find((v) => !v.url.includes('#/anotador/'));
    if (!ventana) return self.clients.openWindow('./?aviso#' + ruta);
    ventana.postMessage({ tipo: 'abrir-aviso', ruta });
    return ventana.focus();
  }));
});
`;
}

export function pwaNube() {
  let activo = false;
  return {
    name: 'arttracker-pwa-nube',
    apply: 'build',
    configResolved(config) {
      activo = config.env?.VITE_BACKEND === 'nube';
    },
    transformIndexHtml() {
      if (!activo) return [];
      return [
        { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest', crossorigin: 'use-credentials' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './apple-touch-icon.png' }, injectTo: 'head' },
        // Safari toma el color de la barra del fondo de la app: claro y oscuro.
        { tag: 'meta', attrs: { name: 'theme-color', media: '(prefers-color-scheme: light)', content: '#F1F6F5' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'theme-color', media: '(prefers-color-scheme: dark)', content: '#0D1514' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: 'ArtTracker' }, injectTo: 'head' },
        // «default», como FlowTracker (13 dic). Con «black-translucent», iOS 26
        // entrega a la app instalada una ventana más baja que la pantalla y la
        // barra de abajo quedaba flotando o cortada; tres arreglos que medían
        // el borde con JavaScript no lo resolvieron. Con «default» la página
        // empieza bajo la barra de estado y llega hasta el borde de abajo.
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-status-bar-style', content: 'default' }, injectTo: 'head' },
        { tag: 'script', attrs: { src: './registrar-sw.js', defer: true }, injectTo: 'head' },
      ];
    },
    generateBundle(_opciones, bundle) {
      if (!activo) return;
      for (const nombre of ICONOS) {
        this.emitFile({ type: 'asset', fileName: nombre, source: readFileSync(join(aqui, nombre)) });
      }
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(manifest, null, 2) });
      this.emitFile({ type: 'asset', fileName: 'registrar-sw.js', source: REGISTRAR });
      // Solo lo que necesita la app al abrir: el catálogo completo de iconos
      // (lucide, ~750 kB) se pide aparte y se guarda cuando se usa.
      const archivos = [...new Set(Object.keys(bundle)
        .filter((f) => /\.(js|css)$/.test(f) && !/lucide-react/.test(f))
        .concat(['manifest.webmanifest', 'registrar-sw.js', ...ICONOS]))]
        .map((f) => `./${f}`)
        .sort();
      const version = Date.now().toString(36);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker(version, archivos) });
    },
  };
}
