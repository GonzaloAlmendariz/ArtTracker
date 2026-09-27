// Menú que aparece al escribir «@» dentro del editor.
//
// Va en un portal, pero el destino no puede ser siempre el body: los diálogos
// de Astryx son `<dialog>` nativos abiertos como modales, y esos se pintan en
// el top layer, por encima de cualquier `z-index`. Un menú colgado del body
// quedaría invisible detrás del diálogo. Colgándolo del propio `<dialog>` entra
// al mismo top layer, y como es `position: fixed` tampoco lo recorta el
// desplazamiento interno del diálogo.
import { createPortal } from 'react-dom';

// Alto estimado para decidir si el menú cabe debajo del cursor o tiene que ir
// arriba. No hace falta medirlo: se recalcula en cada apertura y un par de
// píxeles de más no cambian la decisión.
const ALTO_FILA = 44;
// La marca repite la tecla que abrió el menú, para que se aprenda sola.
const MARCA_POR_CLASE = {
  persona: '@', responsable: '@', fecha: '$', plazo: '$',
  accion: '/', bloque: '/', seccion: '/', estado: '/', entregable: '#', macro: '#', micro: '#',
};
const ALTO_GRUPO = 22;

export default function MenuReferencias({ items = [], indice = 0, rect = null, onElegir, ancla = null }) {
  if (!items.length || !rect) return null;

  const destino = ancla?.current?.closest('dialog') ?? document.body;

  const grupos = [];
  items.forEach((item, posicion) => {
    const ultimo = grupos[grupos.length - 1];
    if (!ultimo || ultimo.nombre !== item.grupo) grupos.push({ nombre: item.grupo, items: [{ item, posicion }] });
    else ultimo.items.push({ item, posicion });
  });

  const alto = items.length * ALTO_FILA + grupos.length * ALTO_GRUPO;
  const arriba = rect.bottom + alto > window.innerHeight && rect.top > alto;
  const estilo = {
    left: Math.min(rect.left, window.innerWidth - 320),
    ...(arriba ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
  };

  return createPortal(
    <div className="editor-ref-menu" style={estilo} role="listbox" aria-label="Sugerencias">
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
              <span className={`editor-ref-marca editor-ref-marca--${item.clase}`} aria-hidden="true">
                {MARCA_POR_CLASE[item.clase] ?? '·'}
              </span>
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
