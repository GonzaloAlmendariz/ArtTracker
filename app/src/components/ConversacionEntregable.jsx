// Conversación de un entregable (tanda 6, parte A): los mensajes junto a sus
// versiones. Cada mensaje dice quién, cuándo y sobre qué versión. Se escribe
// abajo y se envía con el botón o con Ctrl/⌘ + Enter. Borrar deja «Mensaje
// borrado» en su lugar. Solo lectura: se ve la conversación sin el cuadro.
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { borrarMensaje, MAX_TEXTO_MENSAJE, mensajesDe } from '../lib/conversacion-entregable.js';
import { cuandoConHora } from '../lib/revision.js';
import { useMensajeDeEntregable } from '../lib/use-mensaje-entregable.js';
import { marcaRecien, useRecienAgregados } from '../lib/use-recien-agregados.js';
import { observacionDe } from '../lib/ciclo-a-la-vista.js';
import './conversacion-entregable.css';

export default function ConversacionEntregable({
  proyectoId, entregable, hoy, mutate, perfilId = null, nombreDe = () => null, soloLectura = false, className = '',
}) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const { autorId, delEquipo, puedeEscribir, enviar: mandar } = useMensajeDeEntregable({ proyectoId, entregable, mutate, perfilId, soloLectura });
  const errorId = useId();
  const cajaRef = useRef(null);
  // Al crecer el cuadro, «Enviar» sigue a la vista mientras se escribe al final.
  useLayoutEffect(() => {
    const campo = cajaRef.current?.querySelector('textarea');
    if (!texto || !campo || campo.ownerDocument.activeElement !== campo || campo.selectionEnd !== texto.length) return;
    cajaRef.current.lastElementChild.scrollIntoView({ block: 'nearest' });
  }, [texto]);
  const largo = texto.trim().length;
  const demasiadoLargo = largo > MAX_TEXTO_MENSAJE;
  const ayuda = `Una duda o respuesta sobre este ${delEquipo ? 'producto' : 'entregable'}`;
  const mensajes = mensajesDe(entregable);
  // La respuesta que llega entra con un leve desplazamiento (movimiento.css).
  const recientes = useRecienAgregados(mensajes.map((m) => m.id), { desplazar: false });
  const enviar = async () => {
    if (!texto.trim() || demasiadoLargo || !puedeEscribir || enviando) return;
    setEnviando(true);
    const fallo = await mandar(texto);
    setEnviando(false);
    setError(fallo ?? '');
    if (!fallo) setTexto('');
  };
  const borrar = (mensajeId) => mutate?.(borrarMensaje({ proyectoId, entregableId: entregable.id, mensajeId }));

  if (!mensajes.length && !puedeEscribir) return null;
  return (
    <section className={`conversacion ${className}`.trim()} aria-label={`Conversación sobre ${entregable.nombre}`}>
      <h4 className="micro-label">Conversación</h4>
      {mensajes.length > 0 ? (
        <ol className="conversacion-lista">
          {mensajes.map((m) => (
            <li key={m.id} className="conversacion-mensaje" data-borrado={m.borradoEn ? '' : undefined} {...marcaRecien(recientes, m.id)}>
              <p className="conversacion-cabeza">
                <strong>{(m.autorId && nombreDe(m.autorId)) || 'Sin autor'}</strong>
                {m.ronda && <span className="conversacion-chip">Versión {m.ronda}</span>}
                {observacionDe(entregable, m.observacionId) && <span className="conversacion-chip">Observación {observacionDe(entregable, m.observacionId)}</span>}
                <time className="tnum" dateTime={m.en}>{cuandoConHora(m.en, hoy)}</time>
              </p>
              {m.borradoEn
                ? <p className="conversacion-texto is-borrado">Mensaje borrado</p>
                : <p className="conversacion-texto">{m.texto}</p>}
              {puedeEscribir && !delEquipo && !m.borradoEn && (!m.autorId || m.autorId === autorId) && (
                <Button label="Borrar" variant="ghost" size="sm" className="conversacion-borrar" onClick={() => borrar(m.id)} />
              )}
            </li>
          ))}
        </ol>
      ) : (!puedeEscribir && <p className="conversacion-vacia">Sin mensajes.</p>)}
      {puedeEscribir && (
        <div ref={cajaRef} className="conversacion-escribir">
          {/* La copia invisible del texto da el alto: el cuadro crece y se lee
              todo lo escrito, también en un Safari anterior a 26. */}
          <span className="conversacion-campo" data-texto={texto || ayuda}>
            <textarea
              aria-label="Mensaje"
              aria-invalid={demasiadoLargo || undefined}
              aria-describedby={demasiadoLargo ? errorId : undefined}
              placeholder={ayuda}
              value={texto}
              rows={1}
              onChange={(evento) => setTexto(evento.target.value)}
              onKeyDown={(evento) => {
                if (evento.key === 'Enter' && (evento.metaKey || evento.ctrlKey)) { evento.preventDefault(); enviar(); }
              }}
            />
          </span>
          <Button label="Enviar" variant="primary" size="sm" onClick={enviar} isLoading={enviando} isDisabled={!texto.trim() || demasiadoLargo || enviando} />
        </div>
      )}
      {demasiadoLargo && <p id={errorId} className="conversacion-error" role="alert">Máximo {MAX_TEXTO_MENSAJE} caracteres. Este tiene {largo}.</p>}
      {error && <p className="conversacion-error" role="alert">{error}</p>}
    </section>
  );
}
