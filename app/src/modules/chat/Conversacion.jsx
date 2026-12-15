// Una conversación del chat: los mensajes como globos (los tuyos a la
// derecha, los demás a la izquierda con sus iniciales) y el cuadro para
// escribir abajo. La usan la página del chat, las ventanas de abajo en la
// pantalla ancha y la pantalla completa del celular.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { IconButton } from '../../components/ui.jsx';
import { IconEnviar } from '../../lib/icons.js';
import { hoyISO } from '../../lib/domain.js';
import { cuandoConHora } from '../../lib/revision.js';
import { agruparMensajes, iniciales, nombreDeAutor, MAX_TEXTO_CHAT } from '../../lib/chat.js';
import { useChat, useConversacion } from './chat-contexto.jsx';

export function Iniciales({ nombre, tamano = 'normal' }) {
  return <span className="chat-iniciales" data-tamano={tamano} aria-hidden="true">{iniciales(nombre)}</span>;
}

export default function Conversacion({ canal, tipo, nombre, visible = true, compacta = false, autoFoco = false }) {
  const { estado } = useChat();
  const { lista, cargado, hayMas, enviar, borrar, masAntiguos, enviando, aviso } = useConversacion(canal, { visible });
  const [texto, setTexto] = useState('');
  const finRef = useRef(null);
  const hoy = hoyISO();

  useEffect(() => { setTexto(''); }, [canal]);
  const ultimoId = lista.at(-1)?.id ?? null;
  useEffect(() => { finRef.current?.scrollIntoView?.({ block: 'end' }); }, [ultimoId, visible]);

  const grupos = useMemo(() => agruparMensajes(lista), [lista]);
  const esPropio = (m) => Boolean(estado.yo) && (m.autorId ? m.autorId === estado.yo.personaId : !estado.yo.personaId && m.autorNombre === estado.yo.nombre);

  const largo = texto.trim().length;
  const demasiadoLargo = largo > MAX_TEXTO_CHAT;
  const mandar = async () => {
    if (!largo || demasiadoLargo || enviando) return;
    if (await enviar(texto)) setTexto('');
  };

  return (
    <div className="chat-conv" data-compacta={compacta ? '' : undefined}>
      <ol className="chat-mensajes" aria-live="polite" aria-label={`Mensajes de ${nombre}`}>
        {hayMas && <li className="chat-mas"><Button label="Ver mensajes anteriores" variant="ghost" size="sm" onClick={masAntiguos} /></li>}
        {cargado && !lista.length && (
          <li className="chat-vacio">
            <Iniciales nombre={nombre} tamano="grande" />
            <strong>{nombre}</strong>
            <span>{tipo === 'directo' ? 'Escribe el primer mensaje: solo lo leen ustedes.' : 'Todavía no hay mensajes aquí.'}</span>
          </li>
        )}
        {grupos.map((grupo) => {
          const primero = grupo.mensajes[0];
          const propio = esPropio(primero);
          const autor = nombreDeAutor(primero, estado);
          return (
            <li key={primero.id} className="chat-grupo-msj" data-propio={propio ? '' : undefined}>
              {!propio && tipo !== 'directo' && <Iniciales nombre={autor} tamano="chica" />}
              <div className="chat-globos">
                <p className="chat-globos-cabeza">
                  {!propio && tipo !== 'directo' && <strong>{autor}</strong>}
                  <time className="tnum" dateTime={primero.en}>{cuandoConHora(primero.en, hoy)}</time>
                </p>
                {grupo.mensajes.map((m) => (
                  <div key={m.id} className="chat-globo" data-borrado={m.borradoEn ? '' : undefined}>
                    <p>{m.borradoEn ? 'Mensaje borrado' : m.texto}</p>
                    {propio && !m.borradoEn && (
                      <button type="button" className="chat-globo-borrar" onClick={() => borrar(m.id)}>Borrar</button>
                    )}
                  </div>
                ))}
              </div>
            </li>
          );
        })}
        <li ref={finRef} aria-hidden="true" className="chat-fin" />
      </ol>
      <div className="chat-escribir">
        <TextArea
          label="Mensaje"
          isLabelHidden
          placeholder={tipo === 'directo' ? `Mensaje para ${nombre}` : `Escribe en ${nombre}`}
          value={texto}
          rows={1}
          autoFocus={autoFoco}
          onChange={setTexto}
          status={demasiadoLargo ? { type: 'error', message: `Máximo ${MAX_TEXTO_CHAT} caracteres; tiene ${largo}.` } : aviso ? { type: 'error', message: aviso } : undefined}
          onKeyDown={(evento) => {
            if (evento.key === 'Enter' && !evento.shiftKey && !evento.nativeEvent?.isComposing) { evento.preventDefault(); void mandar(); }
          }}
        />
        <IconButton className="chat-enviar" label={enviando ? 'Enviando…' : 'Enviar'} Icon={IconEnviar} onClick={mandar} disabled={!largo || demasiadoLargo || enviando} />
      </div>
    </div>
  );
}
