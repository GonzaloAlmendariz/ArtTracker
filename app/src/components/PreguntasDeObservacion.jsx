// Lo que se pregunta y se responde sobre una observación, debajo de ella
// (propuesta del 23 dic 2026). Son los mismos mensajes de la conversación del
// entregable: se leen en los dos lugares y avisan una sola vez.
import { useId, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Avatar } from './ui.jsx';
import { MAX_TEXTO_MENSAJE, preguntasDe } from '../lib/conversacion-entregable.js';
import { cuandoConHora } from '../lib/revision.js';
import { IconChat } from '../lib/icons.js';
import './preguntas-de-observacion.css';

// `puedePreguntar`: el equipo abre la pregunta; coordinación responde.
export default function PreguntasDeObservacion({ entregable, punto, numero, hoy, personaDe, mensaje, puedePreguntar = false }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const mensajes = preguntasDe(entregable, punto.ids).filter((m) => !m.borradoEn);
  const puede = mensaje?.puedeEscribir && (puedePreguntar || mensajes.length > 0);
  if (!mensajes.length && !puede) return null;
  const verbo = mensajes.length ? 'Responder' : 'Preguntar';
  const enviar = async () => {
    if (!texto.trim() || ocupado) return;
    setOcupado(true);
    const fallo = await mensaje.enviar(texto, punto.ids[0]);
    setOcupado(false);
    setError(fallo ?? '');
    if (!fallo) { setTexto(''); setAbierto(false); }
  };
  return (
    <div className="preguntas-observacion">
      {mensajes.length > 0 && (
        <ol aria-label={`Preguntas sobre la observación ${numero}`}>
          {mensajes.map((m) => {
            const persona = personaDe(m.autorId);
            return (
              <li key={m.id}>
                {persona && <Avatar resp={persona} title={persona.nombre} />}
                <p><strong>{persona?.nombre ?? 'Sin autor'}</strong> <time className="tnum" dateTime={m.en}>{cuandoConHora(m.en, hoy)}</time></p>
                <p>{m.texto}</p>
              </li>
            );
          })}
        </ol>
      )}
      {puede && (abierto ? (
        <div className="preguntas-observacion-escribir" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setAbierto(false); } }}>
          <label className="sr-only" htmlFor={id}>{verbo} sobre la observación {numero}</label>
          <textarea id={id} rows={2} autoFocus maxLength={MAX_TEXTO_MENSAJE} value={texto} placeholder={mensajes.length ? 'Respuesta' : 'Pregunta'}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.stopPropagation(); void enviar(); } }} />
          <span>
            <Button label="Cancelar" variant="ghost" size="sm" onClick={() => { setAbierto(false); setError(''); }} />
            <Button label="Enviar" variant="primary" size="sm" isLoading={ocupado} isDisabled={!texto.trim() || ocupado} onClick={enviar} />
          </span>
          {error && <p role="alert">{error}</p>}
        </div>
      ) : (
        <button type="button" className="btn-quiet" aria-label={`${verbo} sobre la observación ${numero}`} onClick={() => setAbierto(true)}>
          <IconChat aria-hidden="true" />{verbo}
        </button>
      ))}
    </div>
  );
}
