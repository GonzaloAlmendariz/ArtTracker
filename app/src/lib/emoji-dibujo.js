// Dónde está el dibujo de cada emoji (emojis/fluent/<puntos de código>.svg,
// los deja pwa/emojis-fluent.js en cada build) y cómo separar los emojis de
// un texto para dibujarlos.
export const codigoDeEmoji = (e) => [...String(e)].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== 'fe0f').join('-');
export const rutaDeEmoji = (e) => `./emojis/fluent/${codigoDeEmoji(e)}.svg`;

const PICTOGRAFICO = /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u;
// Un dígito o # suelto no es emoji; con su tecla (U+20E3) sí.
const esGrafemaEmoji = (g) => PICTOGRAFICO.test(g) && (!/^[0-9#*]/.test(g) || g.includes('⃣'));
const segmentador = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('es', { granularity: 'grapheme' }) : null;

// «Listo 👍 gracias» → [{ texto: 'Listo ' }, { emoji: '👍' }, { texto: ' gracias' }].
export function partirEmojis(texto) {
  const t = String(texto ?? '');
  if (!segmentador || !PICTOGRAFICO.test(t)) return t ? [{ texto: t }] : [];
  const partes = [];
  let buffer = '';
  for (const { segment } of segmentador.segment(t)) {
    if (esGrafemaEmoji(segment)) {
      if (buffer) { partes.push({ texto: buffer }); buffer = ''; }
      partes.push({ emoji: segment });
    } else buffer += segment;
  }
  if (buffer) partes.push({ texto: buffer });
  return partes;
}
