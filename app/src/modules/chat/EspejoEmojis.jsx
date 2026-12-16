// Emojis Fluent también mientras se escribe. Un cuadro de texto solo sabe
// dibujar letras, así que el sistema pone sus propios emojis (los de Apple en
// la Mac). Encima del cuadro va una copia invisible del texto con la misma
// letra, los mismos márgenes y el mismo desplazamiento: cada emoji ocupa ahí
// el mismo lugar que en el cuadro, y sobre ese lugar se dibuja el Fluent con
// el fondo del cuadro para tapar el del sistema. El resto queda transparente:
// el cursor, la selección y el texto siguen siendo los del cuadro.
import { useLayoutEffect, useRef } from 'react';
import { partirEmojis, rutaDeEmoji } from '../../lib/emoji-dibujo.js';

const COPIAR = [
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'textTransform', 'wordSpacing', 'textIndent',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'tabSize',
];

// El fondo que se ve detrás del texto: el del cuadro o, si es transparente,
// el de su contenedor más cercano.
function fondoDe(el) {
  for (let n = el; n; n = n.parentElement) {
    const c = getComputedStyle(n).backgroundColor;
    if (c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c)) return c;
  }
  return 'var(--surface)';
}

export default function EspejoEmojis({ texto, children }) {
  const cajaRef = useRef(null);
  const espejoRef = useRef(null);
  const partes = partirEmojis(texto);
  const conEmojis = partes.some((p) => p.emoji);

  useLayoutEffect(() => {
    const caja = cajaRef.current;
    const espejo = espejoRef.current;
    const campo = caja?.querySelector('textarea');
    if (!conEmojis || !caja || !espejo || !campo) return undefined;
    const ajustar = () => {
      const estilo = getComputedStyle(campo);
      for (const p of COPIAR) espejo.style[p] = estilo[p];
      const rc = campo.getBoundingClientRect();
      const rb = caja.getBoundingClientRect();
      espejo.style.left = `${rc.left - rb.left}px`;
      espejo.style.top = `${rc.top - rb.top}px`;
      espejo.style.width = `${rc.width}px`;
      espejo.style.height = `${rc.height}px`;
      // Barra de desplazamiento del cuadro (si no flota): el espejo reserva el
      // mismo hueco a la derecha para que las líneas corten en el mismo sitio.
      const bordes = parseFloat(estilo.borderLeftWidth) + parseFloat(estilo.borderRightWidth);
      const barra = Math.max(0, campo.offsetWidth - campo.clientWidth - bordes);
      espejo.style.paddingRight = `${parseFloat(estilo.paddingRight) + barra}px`;
      espejo.style.setProperty('--campo-fondo', fondoDe(campo));
      espejo.scrollTop = campo.scrollTop;
    };
    ajustar();
    const seguir = () => { espejo.scrollTop = campo.scrollTop; };
    campo.addEventListener('input', ajustar);
    campo.addEventListener('scroll', seguir);
    const vigia = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(ajustar) : null;
    vigia?.observe(campo);
    return () => { campo.removeEventListener('scroll', seguir); campo.removeEventListener('input', ajustar); vigia?.disconnect(); };
  });

  return (
    <div ref={cajaRef} className="chat-campo">
      {children}
      {conEmojis && (
        <div ref={espejoRef} className="chat-campo-espejo" aria-hidden="true">
          {/* La clave lleva el emoji: si cambia, el span se rehace y no hereda
              la marca «sin-dibujo» del emoji que estaba antes en ese lugar. */}
          {partes.map((p, i) => (p.emoji
            ? <span key={`${i}:${p.emoji}`} className="chat-campo-emoji">{p.emoji}<img src={rutaDeEmoji(p.emoji)} alt="" onError={(e) => { e.currentTarget.parentElement?.classList.add('sin-dibujo'); }} /></span>
            : <span key={i}>{p.texto}</span>))}
          {/* Un salto al final se ve en el cuadro: el espejo también lo cuenta. */}
          {texto.endsWith('\n') ? ' ' : null}
        </div>
      )}
    </div>
  );
}
