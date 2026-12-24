// La lista de conversaciones, como en un chat de teléfono: la cara, el nombre,
// la última línea y la hora, lo más reciente arriba. Arriba, un solo campo
// busca conversaciones, personas y lo que dicen los mensajes; al final, con
// quién aún no se escribe.
import { useEffect, useMemo, useRef, useState } from 'react';
import Reacomodo from '../../components/Reacomodo.jsx';
import { hoyISO } from '../../lib/domain.js';
import { leerBorrador } from '../../lib/borrador.js';
import { textoLegible } from '../../lib/chat-piezas.js';
import { claveDeAvatar } from '../../lib/avatar-pixeles.js';
import { palabrasBuscadas, pedazoHallado } from '../../lib/chat-buscar.js';
import { buscarConversaciones, canalesRecientes, cuandoDeCanal, cuandoEnLista, nombreDeAutor, vistaPrevia } from '../../lib/chat.js';
import { IconAlerta, IconBuscar, IconCerrar, IconEditar } from '../../lib/icons.js';
import { useChat } from './chat-contexto.jsx';
import Avatar, { AvatarCanal } from './Avatar.jsx';
import { claveBorradorChat } from './Conversacion.jsx';

// Lo que quedó a medio escribir en una conversación, en una línea.
function borradorDe(canal, yo) {
  const b = leerBorrador(claveBorradorChat(canal, yo?.personaId ?? yo?.nombre ?? null), { campos: ['texto', 'recordar'] });
  if (!b) return null;
  return textoLegible(b.texto ?? '').replace(/\s+/g, ' ').trim() || (b.recordar ? 'Recordatorio' : null);
}

// Los mensajes que dicen lo buscado. Se pregunta al servidor en una pausa; mientras
// llega lo nuevo se queda lo de antes. `mensajes`: null si todavía no se buscó.
const PAUSA_AL_BUSCAR = 280;
function useMensajesHallados(chat, consulta) {
  const [hallados, setHallados] = useState({ consulta: '', mensajes: null });
  const [falla, setFalla] = useState(false);
  const limpia = consulta.trim();
  const sirve = palabrasBuscadas(limpia).length > 0 && Boolean(chat?.buscar);
  useEffect(() => {
    setFalla(false);
    if (!sirve) { setHallados({ consulta: '', mensajes: null }); return undefined; }
    let vigente = true;
    const espera = window.setTimeout(async () => {
      const r = await chat.buscar(limpia);
      if (!vigente) return;
      if (r.ok) setHallados({ consulta: limpia, mensajes: r.mensajes });
      else { setHallados({ consulta: '', mensajes: null }); setFalla(true); }
    }, PAUSA_AL_BUSCAR);
    return () => { vigente = false; window.clearTimeout(espera); };
  }, [chat, limpia, sirve]);
  return { mensajes: sirve ? hallados.mensajes : null, consulta: hallados.consulta, buscando: sirve && !falla && hallados.consulta !== limpia, falla: sirve && falla };
}

export default function ListaCanales({ actual = null, onAbrir }) {
  const { estado, porEnviar, chat } = useChat();
  const hoy = hoyISO();
  const [consulta, setConsulta] = useState('');
  // Con el puntero sobre la lista, el orden espera: nadie toca la fila que no era.
  const listaRef = useRef(null);
  const [encima, setEncima] = useState(false);
  const orden = useRef([]);
  const canales = useMemo(() => {
    const recientes = canalesRecientes(estado.canales);
    if (!encima || !orden.current.length) return recientes;
    const lugar = (c) => { const i = orden.current.indexOf(c.id); return i < 0 ? orden.current.length : i; };
    return [...recientes].sort((a, b) => lugar(a) - lugar(b));
  }, [estado.canales, encima]);
  useEffect(() => { orden.current = canales.map((c) => c.id); }, [canales]);
  const hallado = useMemo(() => buscarConversaciones(consulta, { canales, personas: estado.personas }), [consulta, canales, estado.personas]);
  const buscando = Boolean(consulta.trim());
  // Un proyecto donde nadie ha escrito va al final, en una línea, con las personas.
  const conAlgo = (c) => c.ultimo || c.id === 'general' || porEnviar.some((m) => m.canal === c.id) || borradorDe(c.id, estado.yo);
  const conversaciones = hallado.canales.filter(conAlgo);
  const vacias = hallado.canales.filter((c) => !conAlgo(c));
  const paraMi = buscando ? 0 : conversaciones.filter((c) => c.paraMi > 0).length;
  const primero = conversaciones[0]?.id ?? hallado.personas[0]?.canal ?? vacias[0]?.id;
  const enMensajes = useMensajesHallados(chat, consulta);
  const mensajes = enMensajes.mensajes ?? [];
  const abrir = (id, mensajeId = null) => { setConsulta(''); onAbrir?.(id, mensajeId); };
  const nada = buscando && !hallado.canales.length && !hallado.personas.length && !mensajes.length;

  return (
    <nav ref={listaRef} className="chat-lista" onPointerEnter={(e) => setEncima(e.pointerType === 'mouse')} onPointerLeave={() => setEncima(false)} aria-label="Conversaciones" aria-busy={estado.cargando || undefined}>
      <div className="chat-buscar">
        <IconBuscar size={16} aria-hidden="true" />
        <input
          type="text"
          inputMode="search"
          enterKeyHint="go"
          aria-label="Buscar persona, proyecto o mensaje"
          placeholder="Persona, proyecto o mensaje"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && consulta) { e.preventDefault(); setConsulta(''); }
            if (e.key === 'Enter' && buscando && !e.nativeEvent?.isComposing && (primero || mensajes.length)) {
              e.preventDefault();
              if (primero) abrir(primero); else abrir(mensajes[0].canal, mensajes[0].id);
            }
          }}
        />
        {consulta && <button type="button" className="chat-accion" aria-label="Borrar la búsqueda" onClick={() => setConsulta('')}><IconCerrar aria-hidden="true" /></button>}
      </div>
      {!buscando && <Reacomodo clave={conversaciones.map((c) => c.id).join()} raiz={listaRef} piezas=".chat-lista-canales > li, .chat-lista-personas" />}
      {conversaciones.length > 0 && (
        <ul className="chat-lista-canales">
          {conversaciones.map((c, i) => {
            const borrador = c.id === actual ? null : borradorDe(c.id, estado.yo);
            const sinEnviar = c.id !== actual && porEnviar.some((m) => m.canal === c.id && m.fallo);
            const mios = c.id === actual ? 0 : c.paraMi ?? 0;
            const sinLeer = c.noLeidos > 0 && c.id !== actual && !mios;
            const cuando = cuandoDeCanal(c);
            return (
              <li key={c.id} data-pieza={c.id} data-corte={paraMi > 0 && i === paraMi && !encima ? '' : undefined}>
                <button
                  type="button"
                  className="chat-fila"
                  aria-current={c.id === actual ? 'page' : undefined}
                  data-para-mi={mios ? '' : undefined}
                  onClick={() => abrir(c.id, mios && c.mio?.faltan ? c.mio.id : null)}
                >
                  <AvatarCanal canal={c} estado={estado} />
                  <span className="chat-fila-texto">
                    <span className="chat-fila-arriba">
                      {cuando && <time className="tnum" dateTime={cuando}>{cuandoEnLista(cuando, hoy)}</time>}
                      <span className="chat-fila-nombre">{c.nombre}</span>
                    </span>
                    <span className="chat-fila-abajo">
                      {sinEnviar
                        ? <span className="chat-fila-ultimo" data-sin-enviar=""><IconAlerta size={12} aria-hidden="true" />No enviado</span>
                        : borrador
                        ? <span className="chat-fila-ultimo" data-borrador=""><IconEditar size={12} aria-hidden="true" />Borrador: {borrador}</span>
                        : <span className="chat-fila-ultimo">{vistaPrevia(c, estado)}</span>}
                      {c.urgentes > 0 && c.id !== actual && <span className="chat-urgente"><IconAlerta size={12} aria-hidden="true" />Urgente</span>}
                      {mios > 0 && <span className="chat-no-leidos tnum" aria-label={mios === 1 ? '1 mensaje para ti' : `${mios} mensajes para ti`}>{mios}</span>}
                      {sinLeer && !c.urgentes && <span className="chat-punto"><span className="sr-only">Sin leer</span></span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {hallado.personas.length + vacias.length > 0 && (
        <section className="chat-lista-personas" aria-label="Sin mensajes">
          <h2>Sin mensajes</h2>
          <ul>
            {hallado.personas.map((p) => (
              <li key={p.id}>
                <button type="button" className="chat-fila chat-fila--persona" onClick={() => abrir(p.canal)}>
                  <Avatar nombre={p.nombre} clave={p.id} tamano="chica" />
                  <span className="chat-fila-nombre">{p.nombre}</span>
                </button>
              </li>
            ))}
            {vacias.map((c) => (
              <li key={c.id}>
                <button type="button" className="chat-fila chat-fila--persona" aria-current={c.id === actual ? 'page' : undefined} onClick={() => abrir(c.id)}>
                  <AvatarCanal canal={c} estado={estado} tamano="chica" />
                  <span className="chat-fila-nombre">{c.nombre}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {mensajes.length > 0 && (
        <section className="chat-lista-personas chat-hallados" aria-label="Mensajes">
          <h2>Mensajes</h2>
          <ul>
            {mensajes.map((m) => {
              const canal = datosDeCanal(estado, m.canal);
              const autor = nombreDeAutor(m, estado);
              return (
                <li key={m.id}>
                  <button type="button" className="chat-fila" onClick={() => abrir(m.canal, m.id)}>
                    <Avatar nombre={autor} clave={claveDeAvatar({ autorId: m.autorId })} tamano="chica" />
                    <span className="chat-fila-texto">
                      <span className="chat-fila-arriba">
                        <time className="tnum" dateTime={m.en}>{cuandoEnLista(m.en, hoy)}</time>
                        <span className="chat-fila-nombre">{autor}</span>
                      </span>
                      <span className="chat-hallado">{pedazoHallado(m.texto, enMensajes.consulta).map((p, i) => (p.si ? <mark key={i}>{p.t}</mark> : p.t))}</span>
                      {canal.tipo !== 'directo' && <span className="chat-hallado-donde">{canal.nombre}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {enMensajes.falla && <p className="chat-lista-nada" role="status">No se pudo buscar en los mensajes</p>}
      {nada && !enMensajes.falla && <p className="chat-lista-nada" role="status">{enMensajes.buscando ? 'Buscando…' : 'Sin resultados'}</p>}
    </nav>
  );
}

// Nombre y tipo de un canal, también de un directo que todavía no existe.
export function datosDeCanal(estado, canal) {
  const existente = estado.canales.find((c) => c.id === canal);
  if (existente) return existente;
  const persona = estado.personas.find((p) => p.canal === canal);
  return canal ? { id: canal, tipo: canal.startsWith('d:') ? 'directo' : 'proyecto', nombre: persona?.nombre ?? 'Conversación', noLeidos: 0 } : null;
}
