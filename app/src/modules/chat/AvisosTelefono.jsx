// "Activar avisos": los mensajes para uno llegan aunque la app esté cerrada.
// Se activa en cada teléfono o computadora (24 dic 2026).
import { useEffect, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import { IconAvisosApagados, IconAvisosActivos } from '../../lib/icons.js';
import { activarAvisos, desactivarAvisos, estadoDeAvisos } from '../../lib/avisos-telefono.js';
import { useChat } from './chat-contexto.jsx';

// Con espacios que no se cortan al final del renglón.
const HORARIO = 'Días de trabajo, de 7:00 a. m. a 6:30 p. m. Fuera de ese horario llegan a las 7:00 a. m. del siguiente día de trabajo'
  .replace(/ (?=[ap]\.|m\.)/g, '\u00a0');
const ESTADO = {
  encendido: { tono: 'hecho', palabra: 'Activados' },
  apagado: { tono: 'pendiente', palabra: 'Desactivados' },
  bloqueado: { tono: 'vencido', palabra: 'Bloqueados' },
  instalar: { tono: 'pendiente', palabra: 'Desactivados' },
};

function Pasos({ titulo, pasos }) {
  return (
    <div className="avisos-pasos">
      <strong>{titulo}</strong>
      <ol>{pasos.map((p) => <li key={p}>{p}</li>)}</ol>
    </div>
  );
}

function DialogoAvisos({ estado, onEstado, onCerrar, restoreFocusRef }) {
  const { chat } = useChat();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(null);
  const encendido = estado === 'encendido';
  const cambiar = async () => {
    setOcupado(true);
    setError(null);
    const r = await (encendido ? desactivarAvisos(chat) : activarAvisos(chat));
    setOcupado(false);
    setError(r.error ?? null);
    onEstado(r.estado);
  };
  return (
    <Dialog isOpen onOpenChange={(v) => !v && onCerrar()} width="min(27rem, calc(100vw - var(--space-4)))">
      <AppDialogHeader title="Avisos en este dispositivo" onClose={onCerrar} restoreFocusRef={restoreFocusRef} />
      <div className="astryx-dialog-cuerpo avisos-telefono">
        <MarcaEstado tono={ESTADO[estado].tono}>{ESTADO[estado].palabra}</MarcaEstado>
        <dl className="avisos-datos">
          <div><dt>Mensajes</dt><dd>Directos, menciones, respuestas y recordatorios</dd></div>
          <div><dt>Horario</dt><dd>{HORARIO}</dd></div>
        </dl>
        {estado === 'instalar' && (
          <Pasos titulo="Activación en iPhone y iPad" pasos={['En Safari, toca Compartir', 'Elige "Agregar a inicio"', 'Abre ArtTracker desde la pantalla de inicio y vuelve a Chat']} />
        )}
        {estado === 'bloqueado' && (
          <Pasos titulo="Desbloqueo" pasos={['Abre los ajustes del navegador o del teléfono', 'Permite las notificaciones de ArtTracker', 'Vuelve a abrir esta ventana']} />
        )}
        {error && <p className="editor-avatar-aviso" role="alert">{error}</p>}
        <div className="dialog-actions">
          <Button label="Cerrar" variant="secondary" onClick={onCerrar} />
          {encendido && <Button label="Desactivar" variant="secondary" onClick={cambiar} disabled={ocupado} />}
          {estado === 'apagado' && <Button label={ocupado ? 'Activando…' : 'Activar avisos'} variant="primary" onClick={cambiar} disabled={ocupado} />}
        </div>
      </div>
    </Dialog>
  );
}

export default function AvisosTelefono() {
  const ctx = useChat();
  const [estado, setEstado] = useState('no-disponible');
  const [abierto, setAbierto] = useState(false);
  const botonRef = useRef(null);
  const yo = ctx?.estado?.yo;
  useEffect(() => {
    let vigente = true;
    const mirar = () => estadoDeAvisos().then((e) => { if (vigente) setEstado(e); });
    void mirar();
    // En la primera visita, lo que muestra los avisos se instala después de abrir Chat.
    void globalThis.navigator?.serviceWorker?.ready.then(mirar);
    return () => { vigente = false; };
  }, [abierto]);
  if (!yo || estado === 'no-disponible') return null;
  const encendido = estado === 'encendido';
  const Icono = encendido ? IconAvisosActivos : IconAvisosApagados;
  return (
    <>
      <button ref={botonRef} type="button" className="chat-tu-avatar chat-avisos-boton" aria-label={encendido ? 'Avisos activados' : 'Activar avisos'} onClick={() => setAbierto(true)}>
        <Icono size={16} aria-hidden="true" />
        {encendido ? <span>Avisos</span> : <><span className="chat-avisos-verbo">Activar avisos</span><span className="chat-avisos-corto">Avisos</span></>}
      </button>
      {abierto && <DialogoAvisos estado={estado} onEstado={setEstado} onCerrar={() => setAbierto(false)} restoreFocusRef={botonRef} />}
    </>
  );
}
