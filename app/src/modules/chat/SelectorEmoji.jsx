// La biblioteca de emojis del chat: los de uso reciente, un buscador en
// castellano y todos los emojis por grupos, con el dibujo Fluent 3D. La lista se
// carga aparte (solo al abrir el selector) para no pesar en el arranque.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { REACCIONES_RAPIDAS } from '../../lib/chat-reacciones.js';
import Emoji from './Emoji.jsx';

const CLAVE_RECIENTES = 'arttracker.chat.emojisRecientes';
const MAX_RECIENTES = 24;
const MAX_RESULTADOS = 160;

let cargaEmojis = null;
const cargarEmojis = () => {
  cargaEmojis ??= import('../../lib/emojis-es.json').then((m) => m.default ?? m);
  return cargaEmojis;
};

const sinTildes = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

function leerRecientes() {
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(CLAVE_RECIENTES) ?? '[]');
    return Array.isArray(v) ? v.filter((e) => typeof e === 'string').slice(0, MAX_RECIENTES) : [];
  } catch { return []; }
}
function guardarReciente(emoji) {
  try {
    const nuevos = [emoji, ...leerRecientes().filter((e) => e !== emoji)].slice(0, MAX_RECIENTES);
    globalThis.localStorage?.setItem(CLAVE_RECIENTES, JSON.stringify(nuevos));
  } catch { /* sin almacenamiento: no se recuerdan */ }
}

// El panel: con `rapidas`, arriba van las reacciones de un toque.
export function PanelEmojis({ onElegir, rapidas = false, marcadas = [] }) {
  const [datos, setDatos] = useState(null);
  const [consulta, setConsulta] = useState('');
  const [grupo, setGrupo] = useState('recientes');
  const recientes = useMemo(leerRecientes, []);
  const rejillaRef = useRef(null);

  useEffect(() => {
    let vivo = true;
    void cargarEmojis().then((d) => { if (vivo) setDatos(d); });
    return () => { vivo = false; };
  }, []);

  const grupos = useMemo(() => [
    ...(recientes.length ? [{ id: 'recientes', nombre: 'Usados hace poco', emojis: recientes.map((e) => [e, '']) }] : []),
    ...(datos?.grupos ?? []),
  ], [datos, recientes]);
  const actual = grupos.find((g) => g.id === grupo) ?? grupos[0];

  const encontrados = useMemo(() => {
    const q = sinTildes(consulta);
    if (!q || !datos) return null;
    const palabras = q.split(/\s+/);
    const salida = [];
    for (const g of datos.grupos) {
      for (const [e, texto] of g.emojis) {
        const t = sinTildes(texto);
        if (palabras.every((p) => t.includes(p))) salida.push([e, texto]);
        if (salida.length >= MAX_RESULTADOS) return salida;
      }
    }
    return salida;
  }, [consulta, datos]);

  const elegir = (emoji) => { guardarReciente(emoji); onElegir(emoji); };
  const mostrados = encontrados ?? actual?.emojis ?? [];
  const marcadasSet = new Set(marcadas);

  return (
    <div className="chat-emojis" role="dialog" aria-label="Emojis">
      {rapidas && (
        <div className="chat-emojis-rapidas" role="group" aria-label="Reacciones rápidas">
          {REACCIONES_RAPIDAS.map((e) => (
            <button key={e} type="button" className="chat-emoji" aria-label={e} aria-pressed={marcadasSet.has(e)} onClick={() => elegir(e)}><Emoji e={e} /></button>
          ))}
        </div>
      )}
      <input
        type="search"
        className="chat-emojis-buscar"
        placeholder="Buscar emoji"
        aria-label="Buscar emoji"
        value={consulta}
        onChange={(e) => setConsulta(e.target.value)}
      />
      {!encontrados && (
        <div className="chat-emojis-grupos" role="tablist" aria-label="Grupos de emojis">
          {grupos.map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={g.id === actual?.id}
              title={g.nombre}
              aria-label={g.nombre}
              onClick={() => { setGrupo(g.id); rejillaRef.current?.scrollTo?.({ top: 0 }); }}
            >
              <Emoji e={g.id === 'recientes' ? '🕘' : g.emojis[0]?.[0]} />
            </button>
          ))}
        </div>
      )}
      <p className="chat-emojis-titulo">{encontrados ? (encontrados.length ? 'Resultados' : 'Ningún emoji con ese nombre') : actual?.nombre ?? 'Cargando…'}</p>
      <div ref={rejillaRef} className="chat-emojis-rejilla">
        {mostrados.map(([e, texto]) => (
          <button key={e} type="button" className="chat-emoji" title={texto.split(' ').slice(0, 4).join(' ') || e} aria-label={e} aria-pressed={marcadasSet.has(e)} onClick={() => elegir(e)}><Emoji e={e} /></button>
        ))}
      </div>
    </div>
  );
}

// Un botón que abre el panel en un globo (en el celular, una hoja abajo).
// Con `quedaAbierto` (al escribir) el selector no se cierra al elegir: se
// pueden poner varios emojis y se cierra al tocar fuera o con Escape.
export default function SelectorEmoji({ etiqueta, rapidas = false, marcadas = [], onElegir, children, className, placement = 'above', alignment = 'start', quedaAbierto = false }) {
  const [abierto, setAbierto] = useState(false);
  const montado = useMontadoAlSalir(abierto);
  return (
    <Popover
      isOpen={abierto}
      onOpenChange={setAbierto}
      placement={placement}
      alignment={alignment}
      label={etiqueta}
      // En pantallas táctiles no se enfoca el buscador al abrir: el teclado
      // taparía los emojis.
      hasAutoFocus={!globalThis.matchMedia?.('(pointer: coarse)').matches}
      closeButtonLabel="Cerrar emojis"
      className="chat-emojis-globo"
      content={montado ? <PanelEmojis rapidas={rapidas} marcadas={marcadas} onElegir={(e) => { if (!quedaAbierto) setAbierto(false); onElegir(e); }} /> : null}
    >
      <button type="button" className={className} aria-label={etiqueta} title={etiqueta}>{children}</button>
    </Popover>
  );
}
