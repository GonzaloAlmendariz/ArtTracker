// Reacciones a los mensajes del chat: un «me gusta» o cualquier emoji.
// Cada persona deja a lo más una vez cada emoji en un mensaje; tocarlo de
// nuevo lo quita. Los emojis se dibujan con la letra del sistema: en Mac,
// iPhone y iPad salen los de Apple.

// Las que se ofrecen de un toque, antes de abrir la lista completa.
export const REACCIONES_RAPIDAS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
export const MAX_EMOJIS_POR_MENSAJE = 20;

const PICTOGRAFICO = /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u;
const segmentador = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('es', { granularity: 'grapheme' }) : null;

// ¿Es un solo emoji (un grafema, con sus modificadores y uniones)?
export function esEmoji(valor) {
  if (typeof valor !== 'string' || !valor || valor.length > 32) return false;
  if (!PICTOGRAFICO.test(valor) || /[\s<>]/u.test(valor)) return false;
  if (!segmentador) return true;
  return [...segmentador.segment(valor)].length === 1;
}

// Quién reaccionó, sin mostrar el correo de coordinación: las personas van
// como «p:<id>»; coordinación, como «c:» y una huella corta de su clave.
export function claveVisible(clave) {
  const texto = String(clave ?? '');
  if (!texto.startsWith('c:')) return texto;
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i += 1) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `c:${h.toString(36)}`;
}

// Filas { emoji, clave, en } de un mensaje → [{ emoji, quienes: [claveVisible] }],
// en el orden en que llegó cada emoji por primera vez.
export function agruparReacciones(filas) {
  const porEmoji = new Map();
  for (const f of [...(filas ?? [])].sort((a, b) => (a.en ?? 0) - (b.en ?? 0))) {
    if (!porEmoji.has(f.emoji)) porEmoji.set(f.emoji, []);
    porEmoji.get(f.emoji).push(claveVisible(f.clave));
  }
  return [...porEmoji].map(([emoji, quienes]) => ({ emoji, quienes }));
}

// Los nombres de quienes reaccionaron, para el globo de ayuda: «Tú, Ana y Luis».
export function nombresDeReaccion(reaccion, { yo = null, personas = [] } = {}) {
  const nombres = new Map((personas ?? []).map((p) => [`p:${p.id}`, p.nombre]));
  const mia = yo?.claveVisible ?? null;
  const lista = (reaccion?.quienes ?? []).map((q) => (q === mia ? 'Tú'
    : nombres.get(q) ?? (q.startsWith('c:') ? 'Coordinación' : 'Alguien')));
  const ordenada = [...lista.filter((n) => n === 'Tú'), ...lista.filter((n) => n !== 'Tú')];
  if (ordenada.length <= 1) return ordenada.join('');
  return `${ordenada.slice(0, -1).join(', ')} y ${ordenada.at(-1)}`;
}

// Quitar o poner, sin esperar al servidor: el mensaje como queda.
export function alternarReaccion(mensaje, emoji, mia) {
  if (!mensaje || !mia) return mensaje;
  const actuales = mensaje.reacciones ?? [];
  const existente = actuales.find((r) => r.emoji === emoji);
  let reacciones;
  if (existente?.quienes.includes(mia)) {
    reacciones = actuales
      .map((r) => (r.emoji === emoji ? { ...r, quienes: r.quienes.filter((q) => q !== mia) } : r))
      .filter((r) => r.quienes.length);
  } else if (existente) {
    reacciones = actuales.map((r) => (r.emoji === emoji ? { ...r, quienes: [...r.quienes, mia] } : r));
  } else {
    reacciones = [...actuales, { emoji, quienes: [mia] }];
  }
  return { ...mensaje, reacciones };
}
