// El chat abajo a la derecha en la pantalla ancha, como en Messenger web:
// una barra «Chat» que despliega la lista de conversaciones y, a su
// izquierda, las conversaciones abiertas como ventanas que se pliegan en su
// barra de título o se cierran. Se puede seguir trabajando en el plan con el
// chat abierto. En el celular no hay ventanas: el chat es una pantalla propia.
import { useNavigate, useLocation } from 'react-router-dom';
import { IconAmpliar, IconCerrar, IconChat, IconMinimizar } from '../../lib/icons.js';
import { useChat } from './chat-contexto.jsx';
import Conversacion from './Conversacion.jsx';
import Avatar, { claveDeCanal } from './Avatar.jsx';
import ListaCanales, { datosDeCanal } from './ListaCanales.jsx';
import './chat.css';
import './emoji-letra.css';

export default function DockChat() {
  const ctx = useChat();
  const navigate = useNavigate();
  const location = useLocation();
  if (!ctx?.chat || ctx.caben === 0 || location.pathname.startsWith('/equipo/chat')) return null;
  if (ctx.estado.codigo && !ctx.estado.canales.length) return null;
  const { estado, ventanas, listaAbierta, setListaAbierta, abrir, plegar, cerrar, noLeidos, urgentes } = ctx;
  const ampliar = (canal) => {
    if (canal) cerrar(canal);
    navigate(canal ? `/equipo/chat?canal=${encodeURIComponent(canal)}` : '/equipo/chat');
  };

  return (
    <aside className="chat-dock" aria-label="Chat del equipo">
      <section className="chat-dock-lista" data-abierta={listaAbierta ? '' : undefined}>
        <header className="chat-barra">
          <button type="button" className="chat-barra-titulo" aria-expanded={listaAbierta} onClick={() => setListaAbierta(!listaAbierta)}>
            <IconChat aria-hidden="true" />
            <span>Chat</span>
            {noLeidos > 0 && <span className="chat-no-leidos tnum" data-urgente={urgentes > 0 ? '' : undefined} aria-label={`${noLeidos} sin leer${urgentes ? `, ${urgentes} urgente${urgentes === 1 ? '' : 's'}` : ''}`}>{noLeidos}</span>}
          </button>
          {listaAbierta && <button type="button" className="chat-accion" aria-label="Abrir el chat en grande" title="Abrir el chat en grande" onClick={() => ampliar(null)}><IconAmpliar aria-hidden="true" /></button>}
          {listaAbierta && <button type="button" className="chat-accion" aria-label="Plegar" title="Plegar" onClick={() => setListaAbierta(false)}><IconMinimizar aria-hidden="true" /></button>}
        </header>
        {listaAbierta && <ListaCanales onAbrir={abrir} />}
      </section>

      {ventanas.map(({ canal, plegada }) => {
        const datos = datosDeCanal(estado, canal);
        if (!datos) return null;
        return (
          <section key={canal} className="chat-ventana" data-plegada={plegada ? '' : undefined} aria-label={datos.nombre}>
            <header className="chat-barra">
              <button type="button" className="chat-barra-titulo" aria-expanded={!plegada} onClick={() => plegar(canal, !plegada)}>
                <Avatar nombre={datos.nombre} clave={claveDeCanal(datos, estado)} tamano="chica" />
                <span className="chat-barra-nombre">{datos.nombre}</span>
                {plegada && datos.noLeidos > 0 && <span className="chat-no-leidos tnum" data-urgente={datos.urgentes ? '' : undefined} aria-label={`${datos.noLeidos} sin leer${datos.urgentes ? ', urgente' : ''}`}>{datos.noLeidos}</span>}
              </button>
              {!plegada && <button type="button" className="chat-accion" aria-label="Abrir en grande" title="Abrir en grande" onClick={() => ampliar(canal)}><IconAmpliar aria-hidden="true" /></button>}
              {!plegada && <button type="button" className="chat-accion" aria-label="Plegar" title="Plegar" onClick={() => plegar(canal, true)}><IconMinimizar aria-hidden="true" /></button>}
              <button type="button" className="chat-accion" aria-label="Cerrar" title="Cerrar" onClick={() => cerrar(canal)}><IconCerrar aria-hidden="true" /></button>
            </header>
            {/* Plegada sigue montada (oculta): lo que se estaba escribiendo no se pierde. */}
            <div className="chat-ventana-cuerpo" hidden={plegada}>
              <Conversacion canal={canal} tipo={datos.tipo} nombre={datos.nombre} cara={claveDeCanal(datos, estado)} visible={!plegada} compacta autoFoco />
            </div>
          </section>
        );
      })}
    </aside>
  );
}
