// La lista de conversaciones, como en un chat de teléfono: la cara, el nombre,
// la última línea y la hora, lo más reciente arriba. Arriba, un solo campo
// busca conversaciones y personas; al final, con quién aún no se escribe.
import { useMemo, useState } from 'react';
import { hoyISO } from '../../lib/domain.js';
import { leerBorrador } from '../../lib/borrador.js';
import { textoLegible } from '../../lib/chat-piezas.js';
import { buscarConversaciones, canalesRecientes, cuandoEnLista, vistaPrevia } from '../../lib/chat.js';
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

export default function ListaCanales({ actual = null, onAbrir }) {
  const { estado, porEnviar } = useChat();
  const hoy = hoyISO();
  const [consulta, setConsulta] = useState('');
  const canales = useMemo(() => canalesRecientes(estado.canales), [estado.canales]);
  const hallado = useMemo(() => buscarConversaciones(consulta, { canales, personas: estado.personas }), [consulta, canales, estado.personas]);
  const buscando = Boolean(consulta.trim());
  const abrir = (id) => { setConsulta(''); onAbrir?.(id); };

  return (
    <nav className="chat-lista" aria-label="Conversaciones" aria-busy={estado.cargando || undefined}>
      <div className="chat-buscar">
        <IconBuscar size={16} aria-hidden="true" />
        <input
          type="text"
          inputMode="search"
          enterKeyHint="go"
          aria-label="Buscar persona o proyecto"
          placeholder="Persona o proyecto"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && consulta) { e.preventDefault(); setConsulta(''); }
            const primero = hallado.canales[0]?.id ?? hallado.personas[0]?.canal;
            if (e.key === 'Enter' && buscando && primero && !e.nativeEvent?.isComposing) { e.preventDefault(); abrir(primero); }
          }}
        />
        {consulta && <button type="button" className="chat-accion" aria-label="Borrar la búsqueda" onClick={() => setConsulta('')}><IconCerrar aria-hidden="true" /></button>}
      </div>
      {hallado.canales.length > 0 && (
        <ul>
          {hallado.canales.map((c) => {
            const borrador = c.id === actual ? null : borradorDe(c.id, estado.yo);
            const sinEnviar = c.id !== actual && porEnviar.some((m) => m.canal === c.id && m.fallo);
            const sinLeer = c.noLeidos > 0 && c.id !== actual;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  className="chat-fila"
                  aria-current={c.id === actual ? 'page' : undefined}
                  data-sin-leer={sinLeer ? '' : undefined}
                  onClick={() => abrir(c.id)}
                >
                  <AvatarCanal canal={c} estado={estado} />
                  <span className="chat-fila-texto">
                    <span className="chat-fila-arriba">
                      {c.ultimo && <time className="tnum" dateTime={c.ultimo.en}>{cuandoEnLista(c.ultimo.en, hoy)}</time>}
                      <span className="chat-fila-nombre">{c.nombre}</span>
                    </span>
                    <span className="chat-fila-abajo">
                      {sinEnviar
                        ? <span className="chat-fila-ultimo" data-sin-enviar=""><IconAlerta size={12} aria-hidden="true" />No enviado</span>
                        : borrador
                        ? <span className="chat-fila-ultimo" data-borrador=""><IconEditar size={12} aria-hidden="true" /><span className="sr-only">Borrador: </span>{borrador}</span>
                        : <span className="chat-fila-ultimo">{vistaPrevia(c, estado)}</span>}
                      {sinLeer && <span className="chat-no-leidos tnum" data-urgente={c.urgentes ? '' : undefined} aria-label={`${c.noLeidos} sin leer${c.urgentes ? ', urgente' : ''}`}>{c.noLeidos}</span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {hallado.personas.length > 0 && (
        <section className="chat-lista-personas" aria-label="Escribir a">
          <h2>Escribir a</h2>
          <ul>
            {hallado.personas.map((p) => (
              <li key={p.id}>
                <button type="button" className="chat-fila chat-fila--persona" onClick={() => abrir(p.canal)}>
                  <Avatar nombre={p.nombre} clave={p.id} tamano="chica" />
                  <span className="chat-fila-nombre">{p.nombre}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {buscando && !hallado.canales.length && !hallado.personas.length && <p className="chat-lista-nada">Sin resultados</p>}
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
