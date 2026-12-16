import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pwaNube } from './pwa/plugin.js';
import { emojisFluent } from './pwa/emojis-fluent.js';

// Versión de la app (package.json): viaja en cada guardado a la nube para que
// el Worker rechace una copia vieja (lib/version-app.js).
const PAQUETE = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const VERSION_APP = PAQUETE.version;
// Dónde se descarga la versión nueva de la app de escritorio: ajuste de la
// instalación en package.json › config.urlDescarga (no va en el código).
const URL_DESCARGA = PAQUETE.config?.urlDescarga ?? null;

// Sello de la publicación (solo se muestra en build:nube): fecha en hora de
// Lima y commit, para confirmar desde la app qué versión está en la web.
const PUBLICACION = {
  fecha: new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' }).format(new Date()),
  // El commit que se compila de verdad (en workflow_run, GITHUB_SHA es la
  // punta de main, no lo desplegado).
  commit: (() => { try { return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } })(),
};

export default defineConfig({
  define: { __PUBLICACION__: JSON.stringify(PUBLICACION), __VERSION_APP__: JSON.stringify(VERSION_APP), __URL_DESCARGA__: JSON.stringify(URL_DESCARGA) },
  // pwaNube solo actúa en build:nube (VITE_BACKEND=nube).
  plugins: [react(), pwaNube(), emojisFluent()],
  base: './',
  server: {
    port: 5199,
    strictPort: true,
    // Solo en desarrollo: el navegador habla con el servicio local del
    // reporte del equipo (cd servicios/reporte-equipo && npm run local).
    proxy: { '/__reporte': { target: 'http://localhost:8790', rewrite: (ruta) => ruta.replace(/^\/__reporte/, '') } },
  },
  // Una sola copia de React aunque los subpaths de @astryxdesign/core se
  // pre-bundleen por separado (evita «Invalid hook call» en dev).
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom'],
  },
  build: {
    // El único chunk grande restante es el catálogo completo de Lucide
    // (≈749 kB / 131 kB gzip), solicitado y descargado solo al personalizar.
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        // Proveedores estables separados del código de producto: mejor caché,
        // descarga paralela y actualizaciones de ArtTracker sin invalidar React.
        manualChunks(id) {
          const ruta = id.replaceAll('\\', '/');
          if (!ruta.includes('/node_modules/')) return undefined;
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(ruta)) return 'vendor-react';
          if (ruta.includes('/node_modules/@astryxdesign/') || ruta.includes('/node_modules/@stylexjs/')) return 'vendor-astryx';
          // Lucide se deja al tree-shaking de Rollup; forzarlo a un vendor
          // conservaría el índice completo de iconos en vez del subconjunto usado.
          if (ruta.includes('/node_modules/lucide-react/')) return undefined;
          return 'vendor';
        },
      },
    },
  },
});
