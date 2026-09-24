import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Build del visor web publicado (solo-lectura). Monta únicamente web-viewer/,
// reutiliza los mismos vendors/tokens que la app, y emite a dist-web/.
// El snapshot.json de datos lo escribe scripts/publicar-web.mjs tras el build.
const raiz = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: resolve(raiz, 'web-viewer'),
  publicDir: resolve(raiz, 'public'),
  // Ruta base: './' para hosting en raíz (Netlify) o arrastrar la carpeta;
  // GitHub Pages de proyecto necesita VIEWER_BASE=/<repo>/.
  base: process.env.VIEWER_BASE ?? './',
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom'],
  },
  build: {
    outDir: resolve(raiz, 'dist-web'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const ruta = id.replaceAll('\\', '/');
          if (!ruta.includes('/node_modules/')) return undefined;
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(ruta)) return 'vendor-react';
          if (ruta.includes('/node_modules/@astryxdesign/') || ruta.includes('/node_modules/@stylexjs/')) return 'vendor-astryx';
          if (ruta.includes('/node_modules/lucide-react/')) return undefined;
          return 'vendor';
        },
      },
    },
  },
});
