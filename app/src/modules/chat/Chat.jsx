// Chat del equipo (versión 2): canal «General», uno por proyecto y mensajes
// directos. Esta es la vista grande (Chat en el menú). En la pantalla ancha,
// la lista a la izquierda y la conversación a la derecha; además, las
// ventanas de abajo (DockChat) dejan chatear desde cualquier pantalla. En el
// celular es como un chat de teléfono: la lista ocupa la pantalla y la
// conversación se abre encima, a pantalla completa, con «atrás» arriba.
import { useEffect, useRef } from 'react';
import { EmptyState, PageHeader, ViewRegion } from '../../components/ui.jsx';
import { IconChat, IconVolver } from '../../lib/icons.js';
import { useChat } from './chat-contexto.jsx';
import Conversacion from './Conversacion.jsx';
import Avatar, { claveDeCanal } from './Avatar.jsx';
import EditorAvatar from './EditorAvatar.jsx';
import ListaCanales, { datosDeCanal } from './ListaCanales.jsx';
import './chat.css';
import './emoji-letra.css';

// En el iPhone el teclado tapa la parte de abajo de una capa fija: la
// conversación se ajusta a lo que queda visible (visualViewport), así el
// cuadro para escribir y el botón de enviar quedan siempre a la vista.
function useAltoVisible(ref, activo) {
  useEffect(() => {
    const vista = globalThis.visualViewport;
    const el = ref.current;
    if (!activo || !vista || !el) return undefined;
    const ajustar = () => {
      el.style.setProperty('--alto-visible', `${Math.round(vista.height)}px`);
      el.style.setProperty('--arriba-visible', `${Math.round(vista.offsetTop)}px`);
      // Con el teclado abierto no hace falta el margen de la barra de inicio
      // del iPhone: sin esto queda un hueco entre el cuadro y el teclado.
      const teclado = (globalThis.innerHeight || 0) - vista.height > 120;
      if (teclado) el.dataset.teclado = 'si'; else delete el.dataset.teclado;
    };
    ajustar();
    vista.addEventListener('resize', ajustar);
    vista.addEventListener('scroll', ajustar);
    return () => {
      vista.removeEventListener('resize', ajustar);
      vista.removeEventListener('scroll', ajustar);
      delete el.dataset.teclado;
    };
  }, [ref, activo]);
}

const esAncha = () => Boolean(globalThis.matchMedia?.('(min-width: 768px)').matches);

// Qué hace cada símbolo al escribir, en una línea corta: la tecla y su uso.
const SIMBOLOS = [
  ['@', 'persona'],
  ['#', 'proyecto o entregable'],
  ['$', 'fecha'],
  ['/', 'pendiente o estado'],
];
function LeyendaSimbolos() {
  return (
    <ul className="chat-nota chat-simbolos" aria-label="Símbolos al escribir">
      {SIMBOLOS.map(([s, que]) => <li key={s}><kbd>{s}</kbd>{que}</li>)}
    </ul>
  );
}

export default function Chat({ canal: canalUrl = null, onCanal }) {
  const ctx = useChat();
  const convRef = useRef(null);
  useAltoVisible(convRef, Boolean(canalUrl) && !esAncha());

  if (!ctx?.chat) {
    return (
      <div className="page-frame chat-frame">
        <PageHeader eyebrow="Chat" title="Chat del equipo" />
        {/* El aviso quedaba suelto sobre el fondo; va en su caja con icono,
            como los demás estados vacíos. */}
        <ViewRegion center flat label="Chat sin servidor">
          <EmptyState Icon={IconChat} title="El chat necesita el servidor" description="Funciona en la web y en la app conectada al servidor, en Ajustes › Servidor." />
        </ViewRegion>
      </div>
    );
  }
  const { estado } = ctx;
  if (estado.codigo && !estado.canales.length) {
    return (
      <div className="page-frame chat-frame">
        <PageHeader eyebrow="Chat" title="Chat del equipo" />
        <ViewRegion center flat label="Chat no disponible">
          <EmptyState Icon={IconChat} title="El chat no está disponible" description={estado.error} />
        </ViewRegion>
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
          <section ref={convRef} className="chat-pagina-conv" aria-label={actual.nombre}>
            <header className="chat-pagina-cabeza">
              <button type="button" className="chat-atras" aria-label="Volver a las conversaciones" onClick={() => onCanal?.(null)}><IconVolver aria-hidden="true" /></button>
              <Avatar nombre={actual.nombre} clave={claveDeCanal(actual, estado)} />
              <span className="chat-pagina-titulo">
                <strong>{actual.nombre}</strong>
                <span>{actual.tipo === 'directo' ? 'Mensaje directo, solo ustedes' : actual.tipo === 'general' ? 'Todo el equipo' : 'Canal del proyecto'}</span>
              </span>
            </header>
            <Conversacion key={actual.id} canal={actual.id} tipo={actual.tipo} nombre={actual.nombre} cara={claveDeCanal(actual, estado)} />
            <LeyendaSimbolos />
          </section>
        )}
      </div>
    </div>
  );
}
