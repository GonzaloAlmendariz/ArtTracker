// La lista de conversaciones, como en un chat de teléfono: iniciales, nombre,
// la última línea y la hora, lo más reciente arriba. Al final, para empezar un
// mensaje directo con alguien nuevo.
import { useMemo } from 'react';
import { Selector } from '@astryxdesign/core/Selector';
import { hoyISO } from '../../lib/domain.js';
import { canalesRecientes, cuandoEnLista, vistaPrevia } from '../../lib/chat.js';
import { useChat } from './chat-contexto.jsx';
import Avatar, { claveDeCanal } from './Avatar.jsx';

export default function ListaCanales({ actual = null, onAbrir }) {
  const { estado } = useChat();
  const hoy = hoyISO();
  const canales = useMemo(() => canalesRecientes(estado.canales), [estado.canales]);
  const sinDirecto = estado.personas.filter((p) => p.canal && !estado.canales.some((c) => c.id === p.canal));

  return (
    <nav className="chat-lista" aria-label="Conversaciones" aria-busy={estado.cargando || undefined}>
      {sinDirecto.length > 0 && (
        <Selector
          label="Nuevo mensaje directo"
          isLabelHidden
          placeholder="Escribir a una persona…"
          hasSearch
          searchPlaceholder="Buscar persona"
          options={sinDirecto.map((p) => ({ value: p.canal, label: p.nombre }))}
          value={null}
          onChange={(canal) => canal && onAbrir?.(canal)}
        />
      )}
      <ul>
        {canales.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              className="chat-fila"
              aria-current={c.id === actual ? 'page' : undefined}
              data-sin-leer={c.noLeidos > 0 && c.id !== actual ? '' : undefined}
              onClick={() => onAbrir?.(c.id)}
            >
              <Avatar nombre={c.nombre} clave={claveDeCanal(c, estado)} />
              <span className="chat-fila-texto">
                <span className="chat-fila-nombre">{c.nombre}</span>
                <span className="chat-fila-ultimo">{vistaPrevia(c, estado)}</span>
              </span>
              <span className="chat-fila-lado">
                {c.ultimo && <time className="tnum" dateTime={c.ultimo.en}>{cuandoEnLista(c.ultimo.en, hoy)}</time>}
                {c.noLeidos > 0 && c.id !== actual && <span className="chat-no-leidos tnum" data-urgente={c.urgentes ? '' : undefined} aria-label={`${c.noLeidos} sin leer${c.urgentes ? ', urgente' : ''}`}>{c.noLeidos}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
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
