// La lista de conversaciones, como en un chat de teléfono: iniciales, nombre,
// la última línea y la hora, lo más reciente arriba. Al final, para empezar un
// mensaje directo con alguien nuevo.
import { useMemo } from 'react';
import { Selector } from '@astryxdesign/core/Selector';
import { hoyISO } from '../../lib/domain.js';
import { cuandoConHora } from '../../lib/revision.js';
import { canalesRecientes, vistaPrevia } from '../../lib/chat.js';
import { useChat } from './chat-contexto.jsx';
import { Iniciales } from './Conversacion.jsx';

export default function ListaCanales({ actual = null, onAbrir }) {
  const { estado } = useChat();
  const hoy = hoyISO();
  const canales = useMemo(() => canalesRecientes(estado.canales), [estado.canales]);
  const sinDirecto = estado.personas.filter((p) => p.canal && !estado.canales.some((c) => c.id === p.canal));

  return (
    <nav className="chat-lista" aria-label="Conversaciones" aria-busy={estado.cargando || undefined}>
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
              <Iniciales nombre={c.tipo === 'general' ? 'Equipo' : c.nombre} />
              <span className="chat-fila-texto">
                <span className="chat-fila-nombre">{c.nombre}</span>
                <span className="chat-fila-ultimo">{vistaPrevia(c, estado)}</span>
              </span>
              <span className="chat-fila-lado">
                {c.ultimo && <time className="tnum" dateTime={c.ultimo.en}>{cuandoConHora(c.ultimo.en, hoy)}</time>}
                {c.noLeidos > 0 && c.id !== actual && <span className="chat-no-leidos tnum" aria-label={`${c.noLeidos} sin leer`}>{c.noLeidos}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {sinDirecto.length > 0 && (
        <Selector
          label="Nuevo mensaje directo"
          placeholder="Elige a una persona"
          hasSearch
          options={sinDirecto.map((p) => ({ value: p.canal, label: p.nombre }))}
          value={null}
          onChange={(canal) => canal && onAbrir?.(canal)}
        />
      )}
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
