// Chat del equipo (versión 2): canal «General», uno por proyecto y mensajes
// directos. Esta es la vista grande (Chat en el menú). En la pantalla ancha,
// la lista a la izquierda y la conversación a la derecha; además, las
// ventanas de abajo (DockChat) dejan chatear desde cualquier pantalla. En el
// celular es como un chat de teléfono: la lista ocupa la pantalla y la
// conversación se abre encima, a pantalla completa, con «atrás» arriba.
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { PageHeader } from '../../components/ui.jsx';
import { IconVolver } from '../../lib/icons.js';
import { useChat } from './chat-contexto.jsx';
import Conversacion from './Conversacion.jsx';
import Avatar, { claveDeCanal } from './Avatar.jsx';
import EditorAvatar from './EditorAvatar.jsx';
import ListaCanales, { datosDeCanal } from './ListaCanales.jsx';
import './chat.css';
import './emoji-letra.css';

const esAncha = () => Boolean(globalThis.matchMedia?.('(min-width: 768px)').matches);

export default function Chat({ canal: canalUrl = null, onCanal }) {
  const ctx = useChat();

  if (!ctx?.chat) {
    return (
      <div className="page-frame chat-frame">
        <PageHeader eyebrow="Chat" title="Chat del equipo" />
        <EmptyState title="El chat necesita el servidor" description="Funciona en la web y en la app conectada al servidor, en Ajustes › Servidor." />
      </div>
    );
  }
  const { estado, vivo } = ctx;
  if (estado.codigo && !estado.canales.length) {
    return (
      <div className="page-frame chat-frame">
        <PageHeader eyebrow="Chat" title="Chat del equipo" />
        <EmptyState title="El chat no está disponible" description={estado.error} />
      </div>
    );
  }

  const ancha = esAncha();
  // En la pantalla ancha siempre hay una conversación abierta; en el celular,
  // solo la que se eligió.
  const canalId = canalUrl ?? (ancha ? estado.canales[0]?.id ?? null : null);
  const actual = datosDeCanal(estado, canalId);

  return (
    <div className="page-frame chat-frame">
      <PageHeader eyebrow="Chat" title="Chat del equipo" action={<EditorAvatar />} />
      <div className="chat-pagina" data-con-canal={canalUrl ? '' : undefined}>
        <ListaCanales actual={canalId} onAbrir={(id) => onCanal?.(id)} />
        {actual && (
          <section className="chat-pagina-conv" aria-label={actual.nombre}>
            <header className="chat-pagina-cabeza">
              <button type="button" className="chat-atras" aria-label="Volver a las conversaciones" onClick={() => onCanal?.(null)}><IconVolver aria-hidden="true" /></button>
              <Avatar nombre={actual.nombre} clave={claveDeCanal(actual, estado)} />
              <span className="chat-pagina-titulo">
                <strong>{actual.nombre}</strong>
                <span>{actual.tipo === 'directo' ? 'Mensaje directo, solo ustedes' : actual.tipo === 'general' ? 'Todo el equipo' : 'Canal del proyecto'}</span>
              </span>
            </header>
            <Conversacion key={actual.id} canal={actual.id} tipo={actual.tipo} nombre={actual.nombre} cara={claveDeCanal(actual, estado)} />
            <p className="chat-nota">@ nombra a una persona, # un proyecto o entregable y $ una fecha.{vivo ? ' Los mensajes llegan al instante.' : ''}</p>
          </section>
        )}
      </div>
    </div>
  );
}
