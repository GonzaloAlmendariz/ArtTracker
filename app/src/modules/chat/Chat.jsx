// Chat del equipo (versión 2, tanda 8): canal «General», uno por proyecto y
// mensajes directos. Los mensajes llegan al instante en la web (WebSocket) y
// cada pocos segundos en la app de escritorio. Funciona solo conectado al
// servidor: el chat vive allí, aparte de los datos del plan.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { useStore } from '../../lib/store.jsx';
import { hoyISO } from '../../lib/domain.js';
import { cuandoConHora } from '../../lib/revision.js';
import { PageHeader } from '../../components/ui.jsx';
import { agruparCanales, mezclarMensajes, nombreDeAutor, MAX_TEXTO_CHAT } from '../../lib/chat.js';
import './chat.css';

const CADA_MS = 5000;

export default function Chat({ canal: canalUrl = null, onCanal }) {
  const { chat } = useStore();
  const hoy = hoyISO();
  const [estado, setEstado] = useState({ cargando: true, error: null, codigo: null, yo: null, canales: [], personas: [] });
  const [mensajes, setMensajes] = useState({ canal: null, lista: [], hayMas: false });
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [vivo, setVivo] = useState(false);
  const finRef = useRef(null);

  const canales = estado.canales;
  const canalId = canales.some((c) => c.id === canalUrl) || (canalUrl?.startsWith('d:') && estado.personas.some((p) => p.canal === canalUrl))
    ? canalUrl : (canales[0]?.id ?? null);
  // En el celular sin canal elegido se ve la lista: nada se da por leído.
  const conversacionVisible = Boolean(canalUrl) || Boolean(globalThis.matchMedia?.('(min-width: 768px)').matches);
  const canalActual = canales.find((c) => c.id === canalId)
    ?? (canalId ? { id: canalId, tipo: 'directo', nombre: estado.personas.find((p) => p.canal === canalId)?.nombre ?? 'Mensaje directo', noLeidos: 0 } : null);

  const cargarEstado = useCallback(async () => {
    if (!chat) return;
    const r = await chat.estado();
    setEstado((previo) => (r.ok
      ? { cargando: false, error: null, codigo: null, yo: r.yo, canales: r.canales, personas: r.personas }
      : { ...previo, cargando: false, error: r.error, codigo: r.codigo }));
  }, [chat]);

  const cargarMensajes = useCallback(async (canal) => {
    if (!chat || !canal) return;
    const r = await chat.mensajes(canal);
    if (!r.ok) return;
    setMensajes((previo) => ({
      canal,
      lista: previo.canal === canal ? mezclarMensajes(previo.lista, r.mensajes) : r.mensajes,
      hayMas: previo.canal === canal ? previo.hayMas || r.hayMas : r.hayMas,
    }));
  }, [chat]);

  useEffect(() => { void cargarEstado(); }, [cargarEstado]);
  useEffect(() => {
    if (!canalId) return;
    setTexto('');
    void cargarMensajes(canalId).then(() => (conversacionVisible ? chat?.leido(canalId) : null)).then(cargarEstado);
  }, [canalId, cargarMensajes, cargarEstado, chat, conversacionVisible]);

  // Al instante en la web; sin WebSocket, cada pocos segundos.
  useEffect(() => {
    if (!chat) return undefined;
    const cerrar = chat.vivo?.((evento) => {
      if (evento?.tipo === 'reconectado') {
        if (canalId) void cargarMensajes(canalId);
        void cargarEstado();
        return;
      }
      if (!evento?.mensaje) return;
      setVivo(true);
      setMensajes((previo) => (previo.canal === evento.mensaje.canal ? { ...previo, lista: mezclarMensajes(previo.lista, [evento.mensaje]) } : previo));
      void cargarEstado();
    });
    // También con la conexión en vivo se repasa el canal abierto de vez en
    // cuando, por si algo se perdió en un corte.
    const reloj = setInterval(() => {
      void cargarEstado();
      if (canalId) void cargarMensajes(canalId);
    }, cerrar ? CADA_MS * 6 : CADA_MS);
    return () => { clearInterval(reloj); cerrar?.(); };
  }, [chat, canalId, cargarEstado, cargarMensajes]);

  // Lo nuevo del canal abierto se da por leído.
  const ultimoId = mensajes.lista.at(-1)?.id ?? null;
  useEffect(() => {
    if (!ultimoId) return;
    finRef.current?.scrollIntoView?.({ block: 'end' });
    if (canalId && mensajes.canal === canalId && conversacionVisible) void chat?.leido(canalId);
  }, [ultimoId, canalId, mensajes.canal, chat, conversacionVisible]);

  const largo = texto.trim().length;
  const demasiadoLargo = largo > MAX_TEXTO_CHAT;
  const enviar = async () => {
    if (!canalId || !largo || demasiadoLargo || enviando) return;
    setEnviando(true);
    const r = await chat.enviar(canalId, texto);
    setEnviando(false);
    if (!r.ok) { setAviso(r.error); return; }
    setAviso(null);
    setTexto('');
    setMensajes((previo) => (previo.canal === canalId ? { ...previo, lista: mezclarMensajes(previo.lista, [r.mensaje]) } : previo));
    void cargarEstado();
  };
  const borrar = async (id) => {
    const r = await chat.borrar(id);
    if (!r.ok) { setAviso(r.error); return; }
    setMensajes((previo) => ({ ...previo, lista: mezclarMensajes(previo.lista, [r.mensaje]) }));
  };
  const masAntiguos = async () => {
    const primero = mensajes.lista[0];
    if (!primero) return;
    const r = await chat.mensajes(canalId, { antes: primero.en });
    if (r.ok) setMensajes((previo) => ({ ...previo, lista: mezclarMensajes(r.mensajes, previo.lista), hayMas: r.hayMas }));
  };

  const grupos = useMemo(() => agruparCanales(canales), [canales]);
  const sinDirecto = estado.personas.filter((p) => p.canal && !canales.some((c) => c.id === p.canal));

  if (!chat) {
    return (
      <div className="page-frame chat-frame">
        <PageHeader eyebrow="Chat" title="Chat del equipo" />
        <EmptyState title="El chat necesita el servidor" description="Funciona en la web y en la app conectada al servidor, en Ajustes › Servidor." />
      </div>
    );
  }
  if (estado.codigo && !estado.canales.length) {
    return (
      <div className="page-frame chat-frame">
        <PageHeader eyebrow="Chat" title="Chat del equipo" />
        <EmptyState title="El chat no está disponible" description={estado.error} />
      </div>
    );
  }

  return (
    <div className="page-frame chat-frame">
      <PageHeader eyebrow="Chat" title={canalUrl && canalActual ? canalActual.nombre : 'Chat del equipo'} />
      <div className="chat" data-con-canal={canalUrl ? '' : undefined}>
        <nav className="chat-canales" aria-label="Canales">
          {grupos.map((grupo) => (
            <section key={grupo.id} className="chat-grupo" aria-label={grupo.titulo}>
              <h2 className="micro-label">{grupo.titulo}</h2>
              <ul>
                {grupo.canales.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="chat-canal" aria-current={c.id === canalId ? 'page' : undefined} onClick={() => onCanal?.(c.id)}>
                      <span className="chat-canal-nombre">{c.nombre}</span>
                      {c.noLeidos > 0 && c.id !== canalId && <span className="chat-no-leidos tnum" aria-label={`${c.noLeidos} sin leer`}>{c.noLeidos}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {sinDirecto.length > 0 && (
            <Selector
              label="Nuevo mensaje directo"
              placeholder="Elige a una persona"
              hasSearch
              options={sinDirecto.map((p) => ({ value: p.canal, label: p.nombre }))}
              value={null}
              onChange={(canal) => canal && onCanal?.(canal)}
            />
          )}
        </nav>

        <section className="chat-conversacion" aria-label={canalActual ? `Mensajes de ${canalActual.nombre}` : 'Mensajes'} aria-busy={estado.cargando || undefined}>
          <Button className="chat-volver" label="Canales" variant="ghost" size="sm" onClick={() => onCanal?.(null)} />
          <ol className="chat-mensajes" aria-live="polite">
            {mensajes.hayMas && mensajes.canal === canalId && (
              <li className="chat-mas"><Button label="Ver mensajes anteriores" variant="ghost" size="sm" onClick={masAntiguos} /></li>
            )}
            {mensajes.canal === canalId && mensajes.lista.map((m) => {
              const propio = Boolean(estado.yo) && (m.autorId ? m.autorId === estado.yo.personaId : !estado.yo.personaId && m.autorNombre === estado.yo.nombre);
              return (
                <li key={m.id} className="chat-mensaje" data-propio={propio ? '' : undefined} data-borrado={m.borradoEn ? '' : undefined}>
                  <p className="chat-mensaje-cabeza">
                    <strong>{nombreDeAutor(m, estado)}</strong>
                    <time className="tnum" dateTime={m.en}>{cuandoConHora(m.en, hoy)}</time>
                  </p>
                  {m.borradoEn
                    ? <p className="chat-mensaje-texto is-borrado">Mensaje borrado</p>
                    : <p className="chat-mensaje-texto">{m.texto}</p>}
                  {propio && !m.borradoEn && <Button className="chat-borrar" label="Borrar" variant="ghost" size="sm" onClick={() => borrar(m.id)} />}
                </li>
              );
            })}
            {mensajes.canal === canalId && !mensajes.lista.length && (
              <li className="chat-vacio">
                {canalActual?.tipo === 'directo' ? 'Escribe el primer mensaje: solo lo leen ustedes.' : 'Todavía no hay mensajes en este canal.'}
              </li>
            )}
            <li ref={finRef} aria-hidden="true" className="chat-fin" />
          </ol>
          {canalId && (
            <div className="chat-escribir">
              <TextArea
                label="Mensaje"
                isLabelHidden
                placeholder={`Escribe en ${canalActual?.nombre ?? 'el canal'}`}
                value={texto}
                rows={2}
                onChange={setTexto}
                status={demasiadoLargo ? { type: 'error', message: `Máximo ${MAX_TEXTO_CHAT} caracteres; tiene ${largo}.` } : aviso ? { type: 'error', message: aviso } : undefined}
                onKeyDown={(evento) => {
                  if (evento.key === 'Enter' && !evento.shiftKey && !evento.nativeEvent?.isComposing) { evento.preventDefault(); void enviar(); }
                }}
              />
              <Button label={enviando ? 'Enviando…' : 'Enviar'} variant="primary" onClick={enviar} isDisabled={!largo || demasiadoLargo || enviando} />
            </div>
          )}
          <p className="chat-nota">{vivo ? 'Los mensajes llegan al instante.' : 'Enter envía; Mayús + Enter hace un salto de línea.'}</p>
        </section>
      </div>
    </div>
  );
}
