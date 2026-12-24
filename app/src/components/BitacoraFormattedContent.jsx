import { bloquesBitacora, fragmentosInline } from '../lib/bitacora-format.js';
import { partesConContexto } from '../lib/contexto-de-nota.js';

export function ContenidoInline({ texto }) {
  const partes = partesConContexto(String(texto ?? ''));
  if (partes.length === 1 && !partes[0].contexto) return <Fragmentos texto={texto} />;
  return partes.map((parte, index) => (parte.contexto
    ? <span key={index} className="bitacora-contexto"><Fragmentos texto={parte.texto} /></span>
    : <Fragmentos key={index} texto={parte.texto} />));
}

function Fragmentos({ texto }) {
  return fragmentosInline(texto).map((fragmento, index) => {
    if (fragmento.tipo === 'negrita') return <strong key={index}>{fragmento.texto}</strong>;
    if (fragmento.tipo === 'resaltado') return <mark key={index}>{fragmento.texto}</mark>;
    if (fragmento.tipo === 'referencia') {
      // La fecha se anota como `<time>` para que el dato quede legible por
      // máquinas —y disponible el día que alimente el calendario—, no solo
      // pintado. La persona no tiene un elemento propio equivalente.
      const Tag = fragmento.clase === 'fecha' ? 'time' : 'span';
      return (
        <Tag
          key={index}
          className={`bitacora-ref bitacora-ref--${fragmento.clase}`}
          dateTime={fragmento.clase === 'fecha' ? fragmento.valor : undefined}
          data-valor={fragmento.valor}
        >
          {fragmento.texto}
        </Tag>
      );
    }
    return <span key={index}>{fragmento.texto}</span>;
  });
}

// `onToggleTarea` es opcional: sin él las tareas se pintan como lectura, igual
// que siempre. Con él, cada compromiso se puede marcar como cumplido; recibe su
// índice global dentro del texto, el mismo que consume `alternarCompromiso`.
export default function BitacoraFormattedContent({ texto, className = '', onToggleTarea = null }) {
  const bloques = bloquesBitacora(texto);
  // Las tareas se numeran a lo largo de todo el texto, no por bloque: dos
  // listas separadas por un párrafo siguen siendo la misma secuencia.
  let indiceTarea = -1;
  return (
    <div className={`bitacora-contenido ${className}`.trim()}>
      {bloques.map((bloque, index) => {
        if (bloque.tipo === 'titulo') {
          const Tag = bloque.nivel === 1 ? 'h2' : bloque.nivel === 2 ? 'h3' : 'h4';
          return <Tag key={index}><ContenidoInline texto={bloque.texto} /></Tag>;
        }
        if (bloque.tipo === 'separador') return <hr key={index} />;
        if (bloque.tipo === 'cita') return <blockquote key={index}><ContenidoInline texto={bloque.texto} /></blockquote>;
        if (bloque.tipo === 'lista' || bloque.tipo === 'lista-ordenada') {
          const Tag = bloque.tipo === 'lista' ? 'ul' : 'ol';
          // Viñetas justo debajo de una casilla: son su detalle (lo que dirá el
          // correo, los pasos de la tarea) y se leen con sangría bajo ella.
          const esDetalle = bloques[index - 1]?.tipo === 'tareas';
          return <Tag key={index} start={bloque.desde} className={esDetalle ? 'bitacora-lista-detalle' : undefined}>{bloque.items.map((item, itemIndex) => <li key={itemIndex}><ContenidoInline texto={item} /></li>)}</Tag>;
        }
        if (bloque.tipo === 'tareas') {
          return (
            <ul key={index} className="bitacora-tareas">
              {bloque.items.map((item, itemIndex) => {
                indiceTarea += 1;
                const posicion = indiceTarea;
                const marca = (
                  <span className="bitacora-tarea-check" aria-hidden="true">{item.completada ? '✓' : ''}</span>
                );
                return (
                  <li key={itemIndex} className={item.completada ? 'is-completada' : ''}>
                    {onToggleTarea ? (
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={item.completada}
                        className="bitacora-tarea-toggle"
                        onClick={(event) => {
                          // M13: reinicia la marca para que la casilla responda en cada clic.
                          const boton = event.currentTarget;
                          delete boton.dataset.cambio;
                          void boton.offsetWidth;
                          boton.dataset.cambio = '';
                          onToggleTarea(posicion);
                        }}
                      >
                        {marca}
                        {/* Los fragmentos inline van envueltos: sueltos serían
                            flex items y cada palabra caería a su propia línea. */}
                        <span className="bitacora-tarea-texto"><ContenidoInline texto={item.texto} /></span>
                      </button>
                    ) : (
                      <>
                        {marca}
                        {/* Igual que arriba: la `li` es una grilla de dos
                            columnas, y cada pieza suelta ocuparía su propia fila. */}
                        <span className="bitacora-tarea-texto"><ContenidoInline texto={item.texto} /></span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          );
        }
        return <p key={index}><ContenidoInline texto={bloque.texto} /></p>;
      })}
    </div>
  );
}
