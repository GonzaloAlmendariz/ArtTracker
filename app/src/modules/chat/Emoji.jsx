// Un emoji con el dibujo Fluent 3D (decisión del dueño, 16 dic 2026: «todo
// en Fluent 3D»). Si Fluent no lo dibuja (banderas, familias), queda el
// carácter con la letra de emojis.
import { useState } from 'react';
import { partirEmojis, rutaDeEmoji } from '../../lib/emoji-dibujo.js';

export default function Emoji({ e, titulo }) {
  const [sinDibujo, setSinDibujo] = useState(false);
  if (sinDibujo) return <span className="emoji-letra" title={titulo}>{e}</span>;
  return (
    <img
      className="emoji-dibujo"
      src={rutaDeEmoji(e)}
      alt={e}
      title={titulo}
      draggable={false}
      loading="lazy"
      decoding="async"
      onError={() => setSinDibujo(true)}
    />
  );
}

// Un texto con sus emojis dibujados: el resto queda como texto.
export function TextoConEmojis({ texto }) {
  return partirEmojis(texto).map((p, i) => (p.emoji ? <Emoji key={i} e={p.emoji} /> : p.texto));
}
