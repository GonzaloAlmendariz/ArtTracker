// Color de proyecto al pintar (identidad 1.3, D25). El hex guardado en los
// datos no cambia: es dato y se edita en la Ficha. Al pintar se usa un tono de
// la misma familia, profundo y firme, que se distingue de los demás proyectos
// sin competir con el Petróleo. Violeta, azul y terracota son los del prototipo
// de Notas que eligió el dueño (22 dic); el resto sigue la misma medida.
// En oscuro se aclaran en dark-theme.css.
const TONOS_PINTADOS = Object.freeze({
  '#134E4A': '#134E4A', // petróleo: ya es calmo
  '#0E7490': '#1F6A84', // marea
  '#2563EB': '#3A5E9E', // azul carta
  '#4338CA': '#4A48A0', // índigo
  '#7C3AED': '#6A4F9C', // violeta
  '#86198F': '#8A3F85', // mora
  '#A16207': '#8C6212', // ámbar
  '#C2410C': '#A9502E', // terracota
  '#4D7C0F': '#4F702A', // oliva
  '#475569': '#55606E', // pizarra
  '#6B7280': '#6E737B', // niebla
});

const HEX = /^#([0-9a-f]{6})$/i;

function hexAHsl(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslAHex(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return `#${[f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

// Para colores fuera de la paleta: misma familia, saturación acotada y
// luminosidad en la franja media-oscura de la paleta.
function apagar(hex) {
  const [h, s, l] = hexAHsl(hex);
  return hslAHex(h, Math.min(s, 0.42), Math.min(Math.max(l, 0.32), 0.5));
}

// Devuelve el tono con que se pinta un color de proyecto. Deja pasar tal cual
// lo que no es un hex (undefined, null, 'var(--primary)').
export function colorPintado(color) {
  if (typeof color !== 'string') return color;
  const limpio = color.trim();
  if (!HEX.test(limpio)) return color;
  const clave = limpio.toUpperCase();
  return TONOS_PINTADOS[clave] ?? apagar(clave);
}

export { TONOS_PINTADOS };
