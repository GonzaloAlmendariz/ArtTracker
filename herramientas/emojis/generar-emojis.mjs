// Genera app/src/lib/emojis-es.json: la lista de emojis del chat, en
// castellano y por grupos, a partir de emojibase-data (licencia MIT).
// Los emojis se dibujan con la letra del sistema (en Mac, iPhone y iPad son
// los de Apple), así que aquí solo van el carácter, su nombre y palabras
// para buscarlo. Se dejan fuera los tonos de piel (sale el amarillo) y las
// versiones de Unicode que los sistemas aún no dibujan.
//
// Uso:  npm pack emojibase-data@18 && tar xzf emojibase-data-*.tgz
//       node herramientas/emojis/generar-emojis.mjs package/es/data.json
import { readFileSync, writeFileSync } from 'node:fs';

const VERSION_MAXIMA = 15.1;
// Un chat de trabajo no necesita el gesto ofensivo (y en castellano sale al buscar «corazón»).
const FUERA = new Set(['1F595']);
const GRUPOS = [
  { id: 'caras', nombre: 'Caras y emociones', de: [0] },
  { id: 'personas', nombre: 'Personas', de: [1] },
  { id: 'naturaleza', nombre: 'Animales y naturaleza', de: [3] },
  { id: 'comida', nombre: 'Comida y bebida', de: [4] },
  { id: 'viajes', nombre: 'Viajes y lugares', de: [5] },
  { id: 'actividades', nombre: 'Actividades', de: [6] },
  { id: 'objetos', nombre: 'Objetos', de: [7] },
  { id: 'simbolos', nombre: 'Símbolos', de: [8] },
  { id: 'banderas', nombre: 'Banderas', de: [9] },
];

const [origen] = process.argv.slice(2);
if (!origen) { console.error('Falta la ruta a emojibase-data/es/data.json'); process.exit(1); }
const datos = JSON.parse(readFileSync(origen, 'utf8'));
const salida = {
  fuente: 'emojibase-data 18 (MIT), castellano; tonos de piel fuera; Unicode ≤ 15.1',
  grupos: GRUPOS.map((g) => ({
    id: g.id,
    nombre: g.nombre,
    emojis: datos
      .filter((e) => g.de.includes(e.group) && e.version <= VERSION_MAXIMA && e.emoji && !FUERA.has(e.hexcode))
      .sort((a, b) => a.order - b.order)
      .map((e) => [e.emoji, [e.label, ...(e.tags ?? [])].filter(Boolean).join(' ').toLowerCase()]),
  })),
};
writeFileSync(new URL('../../app/src/lib/emojis-es.json', import.meta.url), `${JSON.stringify(salida)}\n`);
console.log(salida.grupos.map((g) => `${g.nombre}: ${g.emojis.length}`).join('\n'));
