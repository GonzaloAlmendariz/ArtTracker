// Menú que aparece al escribir «@» dentro del editor.
//
// Va en un portal, pero el destino no puede ser siempre el body: los diálogos
// de Astryx son `<dialog>` nativos abiertos como modales, y esos se pintan en
// el top layer, por encima de cualquier `z-index`. Un menú colgado del body
// quedaría invisible detrás del diálogo. Colgándolo del propio `<dialog>` entra
// al mismo top layer, y como es `position: fixed` tampoco lo recorta el
// desplazamiento interno del diálogo.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { DibujoPixeles } from '../modules/chat/Avatar.jsx';
import { iniciales } from '../lib/chat.js';
import { usePixelesDe } from './pixeles-de-persona.js';
import { iconoDeReferencia } from './iconos-referencias.js';

// Alto estimado para decidir si el menú cabe debajo del cursor o tiene que ir
// arriba. No hace falta medirlo: se recalcula en cada apertura y un par de
// píxeles de más no cambian la decisión.
const ALTO_FILA = 44;
const ALTO_GRUPO = 22;
// El tope de `.editor-ref-menu` en editor-rico.css: de ahí en más se desplaza.
const ALTO_MAXIMO = 448;
// 6 px hasta el cursor y 8 hasta el borde de la ventana.
const MARGEN = 14;

// Una persona se ve con su cara (su dibujo o sus iniciales); lo demás, con el
// icono de lo que es.
function Marca({ item }) {
  const pixelesDe = usePixelesDe();
  if (item.clase === 'persona') {
    const px = pixelesDe(item.valor);
    return (
      <span className="editor-ref-marca editor-ref-marca--persona" aria-hidden="true">
        {px ? <DibujoPixeles px={px} /> : iniciales(item.etiqueta)}
      </span>
    );
  }
  const Icono = iconoDeReferencia(item);
  return <span className={`editor-ref-marca editor-ref-marca--${item.clase}`} aria-hidden="true"><Icono /></span>;
}

export default function MenuReferencias({ items = [], indice = 0, rect = null, onElegir, ancla = null }) {
  const menuRef = useRef(null);
  // La fila elegida con las flechas siempre queda a la vista.
  useEffect(() => {
    menuRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [indice, items]);

  if (!items.length || !rect) return null;

  const destino = ancla?.current?.closest('dialog') ?? document.body;

  const grupos = [];
  items.forEach((item, posicion) => {
    const ultimo = grupos[grupos.length - 1];
    if (!ultimo || ultimo.nombre !== item.grupo) grupos.push({ nombre: item.grupo, items: [{ item, posicion }] });
    else ultimo.items.push({ item, posicion });
  });

  const alto = Math.min(ALTO_MAXIMO, items.length * ALTO_FILA + grupos.length * ALTO_GRUPO);
  // Va abajo si cabe; si no, al lado con más espacio y con el alto que quede,
  // para que ninguna opción salga de la ventana.
  const abajo = window.innerHeight - rect.bottom - MARGEN;
  const encima = rect.top - MARGEN;
  const arriba = abajo < alto && encima > abajo;
  const estilo = {
    left: Math.max(8, Math.min(rect.left, window.innerWidth - 320)),
    maxHeight: Math.min(ALTO_MAXIMO, arriba ? encima : abajo),
    ...(arriba ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
  };

  return createPortal(
    <div ref={menuRef} className="editor-ref-menu" style={estilo} role="listbox" aria-label="Sugerencias">
      {grupos.map((grupo) => (
        <div className="editor-ref-grupo" key={grupo.nombre}>
          <span className="editor-ref-grupo-titulo">{grupo.nombre}</span>
          {grupo.items.map(({ item, posicion }) => (
            <button
              key={`${item.clase}-${item.valor}`}
              type="button"
              role="option"
              aria-selected={posicion === indice}
              className={`editor-ref-opcion ${posicion === indice ? 'is-activa' : ''}`.trim()}
              // El clic no debe sacar el foco del editor: la sugerencia se
              // cerraría antes de poder insertarse.
              onMouseDown={(evento) => evento.preventDefault()}
              onClick={() => onElegir(posicion)}
            >
              <Marca item={item} />
              <span className="editor-ref-texto">
                <strong>{item.etiqueta}</strong>
                {item.detalle && <small>{item.detalle}</small>}
              </span>
            </button>
          ))}
        </div>
      ))}
    </div>,
    destino,
  );
}
