// Emojis Fluent también mientras se escribe. Un cuadro de texto solo sabe
// dibujar letras, así que el sistema pone sus propios emojis (los de Apple en
// la Mac). Encima del cuadro va una copia invisible del texto con la misma
// letra, los mismos márgenes y el mismo desplazamiento: cada emoji ocupa ahí
// el mismo lugar que en el cuadro, y sobre ese lugar se dibuja el Fluent con
// el fondo del cuadro para tapar el del sistema. El resto queda transparente:
// el cursor, la selección y el texto siguen siendo los del cuadro.
//
// Cápsulas (21 dic, dueño: «la redacción de mensajes no hace que las cosas
// tengan contenedores elegantes, cosas que en el redactor de notas sí»): con
// alguna @persona, #proyecto o $fecha elegida, una segunda copia va DEBAJO del
// cuadro: pone el fondo de su caja y dibuja todo el texto, cada pieza en su
// cápsula de color; el cuadro queda con fondo y letra transparentes, pero
// sigue siendo el que recibe el cursor y la selección. Nada cambia de ancho: la cápsula es solo fondo.
import { useLayoutEffect, useRef } from 'react';
import { partirEmojis, rutaDeEmoji } from '../../lib/emoji-dibujo.js';
import { rangosDePiezas } from '../../lib/chat-piezas.js';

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

// Mismo lugar, misma letra y mismos cortes de línea que el cuadro.
function calcar(espejo, campo, caja, estilo) {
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
  espejo.scrollTop = campo.scrollTop;
}

export default function EspejoEmojis({ texto, piezas = [], ofrecida = null, children }) {
  const cajaRef = useRef(null);
  const espejoRef = useRef(null);
  const fondoRef = useRef(null);
  const partes = partirEmojis(texto);
  const conEmojis = partes.some((p) => p.emoji);
  // La palabra que Tab va a reemplazar se tiñe: un error se nota antes de aceptar.
  const rangos = ofrecida
    ? [...rangosDePiezas(texto, piezas), { desde: ofrecida.desde, hasta: ofrecida.hasta, clase: 'ofrecida' }].sort((a, b) => a.desde - b.desde)
    : rangosDePiezas(texto, piezas);
  const conCapsulas = rangos.length > 0;

  useLayoutEffect(() => {
    const caja = cajaRef.current;
    const fondo = fondoRef.current;
    const campo = caja?.querySelector('textarea');
    if (!conCapsulas || !caja || !fondo || !campo) return undefined;
    const ajustar = () => {
      // La letra del cuadro se lee con las cápsulas apagadas: con ellas es
      // transparente.
      caja.removeAttribute('data-capsulas');
      const estilo = getComputedStyle(campo);
      const marco = campo.closest('.astryx-textarea') ?? campo;
      const estiloMarco = getComputedStyle(marco);
      fondo.style.setProperty('--campo-fondo', fondoDe(campo));
      fondo.style.setProperty('--campo-letra', estilo.color);
      fondo.style.borderRadius = estiloMarco.borderRadius;
      calcar(fondo, campo, caja, estilo);
      // La copia ocupa toda la caja del campo y pone su fondo; el texto entra
      // con el mismo margen que tiene dentro del cuadro.
      const rc = campo.getBoundingClientRect();
      const rm = marco.getBoundingClientRect();
      const rb = caja.getBoundingClientRect();
      const px = (v) => parseFloat(v) || 0;
      fondo.style.borderWidth = '0px';
      fondo.style.left = `${rm.left - rb.left}px`;
      fondo.style.top = `${rm.top - rb.top}px`;
      fondo.style.width = `${rm.width}px`;
      fondo.style.height = `${rm.height}px`;
      fondo.style.paddingLeft = `${rc.left - rm.left + px(estilo.borderLeftWidth) + px(estilo.paddingLeft)}px`;
      fondo.style.paddingTop = `${rc.top - rm.top + px(estilo.borderTopWidth) + px(estilo.paddingTop)}px`;
      fondo.style.paddingRight = `${rm.right - rc.right + px(estilo.borderRightWidth) + px(fondo.style.paddingRight)}px`;
      caja.setAttribute('data-capsulas', '');
    };
    ajustar();
    const seguir = () => { fondo.scrollTop = campo.scrollTop; };
    campo.addEventListener('input', ajustar);
    campo.addEventListener('scroll', seguir);
    campo.addEventListener('focus', ajustar);
    campo.addEventListener('blur', ajustar);
    const vigia = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(ajustar) : null;
    vigia?.observe(campo);
    return () => {
      campo.removeEventListener('scroll', seguir); campo.removeEventListener('input', ajustar);
      campo.removeEventListener('focus', ajustar); campo.removeEventListener('blur', ajustar);
      vigia?.disconnect();
      caja.removeAttribute('data-capsulas');
    };
  });

  useLayoutEffect(() => {
    const caja = cajaRef.current;
    const espejo = espejoRef.current;
    const campo = caja?.querySelector('textarea');
    if (!conEmojis || !caja || !espejo || !campo) return undefined;
    const ajustar = () => {
      const estilo = getComputedStyle(campo);
      calcar(espejo, campo, caja, estilo);
      // Con cápsulas la caja del campo es transparente: su fondo lo pone la copia.
      const conFondo = caja.hasAttribute('data-capsulas') && fondoRef.current?.style.getPropertyValue('--campo-fondo');
      espejo.style.setProperty('--campo-fondo', conFondo || fondoDe(campo));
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
      {conCapsulas && (
        <div ref={fondoRef} className="chat-campo-fondo" aria-hidden="true">
          {trozos(texto, rangos)}
          {texto.endsWith('\n') ? ' ' : null}
        </div>
      )}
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

// El texto en tramos: lo suelto tal cual y cada pieza en su cápsula.
function trozos(texto, rangos) {
  const salida = [];
  let desde = 0;
  for (const r of rangos) {
    if (r.desde > desde) salida.push(<span key={`t${desde}`}>{texto.slice(desde, r.desde)}</span>);
    salida.push(
      <span key={`${r.clase}${r.desde}`} className="chat-campo-capsula" data-clase={r.clase ?? undefined} data-desde={r.desde}>{texto.slice(r.desde, r.hasta)}</span>,
    );
    desde = r.hasta;
  }
  if (desde < texto.length) salida.push(<span key={`t${desde}`}>{texto.slice(desde)}</span>);
  return salida;
}
