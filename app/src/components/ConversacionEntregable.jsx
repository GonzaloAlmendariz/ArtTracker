// Conversación de un entregable (tanda 6, parte A): los mensajes junto a sus
// versiones. Cada mensaje dice quién, cuándo y sobre qué versión. Se escribe
// abajo y se envía con el botón o con Ctrl/⌘ + Enter. Borrar deja «Mensaje
// borrado» en su lugar. Solo lectura: se ve la conversación sin el cuadro.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { borrarMensaje, comentarEntregable, MAX_TEXTO_MENSAJE, mensajesDe } from '../lib/conversacion-entregable.js';
import { cuandoConHora } from '../lib/revision.js';
import { useStoreOpcional } from '../lib/store.jsx';
import { marcaRecien, useRecienAgregados } from '../lib/use-recien-agregados.js';
import { autorDeSesion } from '../lib/mutators.js';
import { esVistaDelEquipo } from '../lib/como-equipo.js';
import { usePersonaDelEquipo } from './AccionesDelEquipo.jsx';
import './conversacion-entregable.css';

export default function ConversacionEntregable({
  proyectoId, entregable, hoy, mutate, perfilId = null, nombreDe = () => null, soloLectura = false, className = '',
}) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const store = useStoreOpcional();
  const lecturaDelStore = Boolean(store?.soloLectura);
  // Quién escribe: con servidor, la persona de la sesión (nunca el perfil, que
  // es un ajuste compartido del documento); sin servidor, el perfil local.
  const conServidor = Boolean(store?.leerDrive);
  const autorId = autorDeSesion() ?? (conServidor ? null : perfilId);
  const largo = texto.trim().length;
  const demasiadoLargo = largo > MAX_TEXTO_MENSAJE;
  const mensajes = mensajesDe(entregable);
  // La respuesta que llega entra con un leve desplazamiento (movimiento.css).
  const recientes = useRecienAgregados(mensajes.map((m) => m.id), { desplazar: false });
  // Vista del equipo (tanda 7): se escribe por el servidor con
  // «entregable.comentar», firmado con la persona de la sesión.
  const accionDelEquipo = store?.accionDelEquipo ?? null;
  const personaEquipo = usePersonaDelEquipo(store?.data, { entregable });
  const delEquipo = Boolean(accionDelEquipo) && esVistaDelEquipo(store?.data) && Boolean(personaEquipo) && !soloLectura;
  const puedeEscribir = delEquipo || (Boolean(mutate) && !soloLectura && !lecturaDelStore);
  const enviar = async () => {
    if (!texto.trim() || demasiadoLargo || !puedeEscribir || enviando) return;
    if (delEquipo) {
      setEnviando(true);
      setError('');
      const r = await accionDelEquipo([{ op: 'entregable.comentar', args: { proyectoId, entregableId: entregable.id, texto } }], { personaId: personaEquipo });
      setEnviando(false);
      if (!r?.ok) { setError(r?.error || 'No se pudo enviar. Vuelve a intentarlo.'); return; }
      setTexto('');
      return;
    }
    mutate(comentarEntregable({ proyectoId, entregableId: entregable.id, texto, autorId }));
    setTexto('');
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
      ) : (
        <p className="conversacion-vacia">{delEquipo ? 'Las dudas y respuestas sobre este producto quedan aquí, junto a sus versiones.' : 'Las dudas y respuestas sobre este entregable quedan aquí, junto a sus versiones.'}</p>
      )}
      {puedeEscribir && (
        <div className="conversacion-escribir">
          <TextArea
            label="Mensaje"
            isLabelHidden
            placeholder="Escribe un mensaje"
            value={texto}
            rows={2}
            onChange={setTexto}
            status={demasiadoLargo ? { type: 'error', message: `Máximo ${MAX_TEXTO_MENSAJE} caracteres; tiene ${largo}.` } : undefined}
            onKeyDown={(evento) => {
              if (evento.key === 'Enter' && (evento.metaKey || evento.ctrlKey)) { evento.preventDefault(); enviar(); }
            }}
          />
          <Button label="Enviar" variant="primary" size="sm" onClick={enviar} isLoading={enviando} isDisabled={!texto.trim() || demasiadoLargo || enviando} />
        </div>
      )}
      {error && <p className="conversacion-error" role="alert">{error}</p>}
    </section>
  );
}
