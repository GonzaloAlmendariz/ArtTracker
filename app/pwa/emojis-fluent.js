// Emojis del chat con el dibujo Fluent 3D de Microsoft (licencia MIT),
// decisión del dueño del 16 dic 2026: «todo en Fluent 3D». En cada build
// deja un SVG por emoji de la biblioteca (lib/emojis-es.json) en
// emojis/fluent/<puntos de código sin FE0F>.svg; la app los pide uno a uno
// cuando aparecen en pantalla. Los que Fluent no dibuja (banderas, familias)
// no tienen archivo y la app cae a la letra de emojis.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const requerir = createRequire(import.meta.url);
export const codigoDeEmoji = (e) => [...e].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== 'fe0f').join('-');

export function svgsFluent() {
  const iconos = requerir('@iconify-json/fluent-emoji/icons.json');
  // El juego 3D no trae su tabla de caracteres; los nombres son los mismos que en el plano.
  const caracteres = requerir('@iconify-json/fluent-emoji-flat/chars.json');
  const biblioteca = JSON.parse(readFileSync(new URL('../src/lib/emojis-es.json', import.meta.url), 'utf8'));
  const salida = new Map();
  for (const grupo of biblioteca.grupos) {
    for (const [emoji] of grupo.emojis) {
      const codigo = codigoDeEmoji(emoji);
      let nombre = caracteres[codigo] ?? caracteres[[...emoji].map((c) => c.codePointAt(0).toString(16)).join('-')];
      nombre = iconos.aliases?.[nombre]?.parent ?? nombre;
      const icono = nombre && iconos.icons[nombre];
      if (!icono) continue;
      const ancho = icono.width ?? iconos.width ?? 32;
      const alto = icono.height ?? iconos.height ?? 32;
      salida.set(codigo, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}">${icono.body}</svg>`);
    }
  }
  return salida;
}

export function emojisFluent() {
  return {
    name: 'arttracker-emojis-fluent',
    // En desarrollo se sirven al vuelo, desde la misma tabla.
    configureServer(servidor) {
      let tabla = null;
      servidor.middlewares.use((pedido, respuesta, seguir) => {
        const m = /\/emojis\/fluent\/([0-9a-f-]+)\.svg$/.exec(pedido.url ?? '');
        if (!m) return seguir();
        tabla ??= svgsFluent();
        const svg = tabla.get(m[1]);
        if (!svg) { respuesta.statusCode = 404; return respuesta.end(); }
        respuesta.setHeader('content-type', 'image/svg+xml');
        return respuesta.end(svg);
      });
    },
    generateBundle() {
      if (this.meta.watchMode) return;
      for (const [codigo, svg] of svgsFluent()) {
        this.emitFile({ type: 'asset', fileName: `emojis/fluent/${codigo}.svg`, source: svg });
      }
    },
  };
}
