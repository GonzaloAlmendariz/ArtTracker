// En el teléfono, con el teclado abierto, lo que está al pie de la hoja queda
// tapado. Esta barra va justo encima del teclado: a la izquierda la sugerencia
// completa y a la derecha el botón para guardar.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './barra-de-teclado.css';

// Menos que esto es la barra del navegador que se esconde, no un teclado.
const ALTO_DE_TECLADO = 120;

// Dónde termina lo que se ve, o null sin teclado en pantalla.
function useBordeDelTeclado(activa) {
  const [borde, setBorde] = useState(null);
  useEffect(() => {
    const vista = globalThis.visualViewport;
    if (!activa || !vista || !globalThis.matchMedia?.('(pointer: coarse)').matches) return undefined;
    const medir = () => setBorde(vista.scale <= 1.01 && globalThis.innerHeight - vista.height > ALTO_DE_TECLADO ? Math.round(vista.offsetTop + vista.height) : null);
    medir();
    vista.addEventListener('resize', medir);
    vista.addEventListener('scroll', medir);
    return () => { vista.removeEventListener('resize', medir); vista.removeEventListener('scroll', medir); setBorde(null); };
  }, [activa]);
  return borde;
}

function desplazable(el) {
  for (let x = el?.parentElement; x; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(x).overflowY)) return x;
  return document.scrollingElement;
}

// `cursor`: dónde termina en pantalla el renglón que se escribe, para que la
// barra no lo tape; `renglon` cambia cuando el cursor se mueve.
export default function BarraDeTeclado({ activa, sugerencia = '', alAceptar, guardar, dice = 'Guardar', puedeGuardar = true, cursor = null, renglon = null, hoja = null }) {
  const borde = useBordeDelTeclado(activa);
  const barra = useRef(null);
  const abierta = borde != null;
  useLayoutEffect(() => {
    const abajo = abierta ? cursor?.() : null;
    const arriba = barra.current?.getBoundingClientRect().top;
    if (abajo != null && arriba != null && abajo + 8 > arriba) desplazable(hoja?.current)?.scrollBy({ top: abajo + 8 - arriba });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [borde, renglon]);
  if (!abierta) return null;
  // Tocarla no quita el foco de la nota: el teclado sigue abierto.
  const sinQuitarFoco = (e) => e.preventDefault();
  return createPortal(
    <div ref={barra} className="barra-teclado" role="toolbar" aria-label="Escribir" style={{ '--borde': `${borde}px` }} onPointerDown={sinQuitarFoco} onMouseDown={sinQuitarFoco}>
      {sugerencia && <button key={sugerencia} type="button" className="barra-teclado-sugerencia" aria-label={`Completar con ${sugerencia}`} onClick={alAceptar}>{sugerencia}</button>}
      <button type="button" className="btn-cta" disabled={!puedeGuardar} onClick={guardar}>{dice}</button>
    </div>,
    document.body,
  );
}
