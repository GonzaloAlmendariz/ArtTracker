// El chat abajo a la derecha en la pantalla ancha, como en Messenger web:
// una barra «Chat» que despliega la lista de conversaciones y, a su
// izquierda, las conversaciones abiertas como ventanas que se pliegan en su
// barra de título o se cierran. Se puede seguir trabajando en el plan con el
// chat abierto. En el celular no hay ventanas: el chat es una pantalla propia.
import { useNavigate, useLocation } from 'react-router-dom';
import { IconButton } from '../../components/ui.jsx';
import { IconAmpliar, IconCerrar, IconChat, IconMinimizar } from '../../lib/icons.js';
import { useChat } from './chat-contexto.jsx';
import Conversacion, { Iniciales } from './Conversacion.jsx';
import ListaCanales, { datosDeCanal } from './ListaCanales.jsx';
import './chat.css';

export default function DockChat() {
  const ctx = useChat();
  const navigate = useNavigate();
  const location = useLocation();
  if (!ctx?.chat || ctx.caben === 0 || location.pathname.startsWith('/equipo/chat')) return null;
  if (ctx.estado.codigo && !ctx.estado.canales.length) return null;
  const { estado, ventanas, listaAbierta, setListaAbierta, abrir, plegar, cerrar, noLeidos } = ctx;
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
            {noLeidos > 0 && <span className="chat-no-leidos tnum" aria-label={`${noLeidos} sin leer`}>{noLeidos}</span>}
          </button>
          {listaAbierta && <IconButton className="btn-ghost" label="Abrir el chat en grande" Icon={IconAmpliar} onClick={() => ampliar(null)} />}
          {listaAbierta && <IconButton className="btn-ghost" label="Plegar" Icon={IconMinimizar} onClick={() => setListaAbierta(false)} />}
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
                <Iniciales nombre={datos.tipo === 'general' ? 'Equipo' : datos.nombre} tamano="chica" />
                <span className="chat-barra-nombre">{datos.nombre}</span>
                {plegada && datos.noLeidos > 0 && <span className="chat-no-leidos tnum" aria-label={`${datos.noLeidos} sin leer`}>{datos.noLeidos}</span>}
              </button>
              {!plegada && <IconButton className="btn-ghost" label="Abrir en grande" Icon={IconAmpliar} onClick={() => ampliar(canal)} />}
              {!plegada && <IconButton className="btn-ghost" label="Plegar" Icon={IconMinimizar} onClick={() => plegar(canal, true)} />}
              <IconButton className="btn-ghost" label="Cerrar" Icon={IconCerrar} onClick={() => cerrar(canal)} />
            </header>
            {!plegada && <Conversacion canal={canal} tipo={datos.tipo} nombre={datos.nombre} compacta autoFoco />}
          </section>
        );
      })}
    </aside>
  );
}
