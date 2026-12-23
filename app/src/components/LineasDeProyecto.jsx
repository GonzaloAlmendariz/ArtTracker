// Lo que se cuenta de un proyecto, en líneas: lo que pasó, lo que viene, lo que
// falta conversar y lo que se acordó. Es la misma lectura en la reunión semanal
// (una fila por proyecto), en su recorrido y en el reporte del día.
import { useState } from 'react';
import { hoyISO } from '../lib/domain.js';
import { conDia, deIso } from '../lib/notas-plan/dias.js';
import { IconCerrar, IconEstadoEspera, IconEstadoVencido, IconHecha, IconNovedadComentario, IconSecCalendario, IconSecEntregables, IconSeleccionar } from '../lib/icons.js';
import { conSigno, detalleDePunto, ICONO_DE_PUNTO, rotuloDeCambio } from '../modules/bitacora/escribir/rotulos.jsx';
import { Avatar, IconButton } from './ui.jsx';
import './lineas-de-proyecto.css';

const dia = (iso) => conDia(deIso(iso));

const ICONO_DE_AVANCE = { terminada: IconHecha, trabada: IconEstadoEspera, reprogramada: IconSecCalendario };
// Un icono, qué y el dato nuevo; con `detalle`, un renglón debajo.
function rotulo(c) {
  switch (c.que) {
    case 'entregado': return { Icono: IconSecEntregables, que: c.nombre, dato: <b>{c.dato ?? 'Entregado'}</b> };
    case 'vencida': return { Icono: IconEstadoVencido, que: c.nombre, detalle: [<b key="e">{c.fase ?? 'Atrasado'}</b>, `Era para el ${dia(c.fecha)}`] };
    case 'encargo': return {
      Icono: c.hecho ? IconHecha : IconSeleccionar, que: c.texto,
      dato: c.hecho ? <b>Terminado</b> : null, detalle: !c.hecho && c.fecha ? [`Para el ${dia(c.fecha)}`] : null,
    };
    // Lo que avisó cada persona de sus tareas.
    case 'reportado': return { Icono: ICONO_DE_AVANCE[c.avance] ?? IconNovedadComentario, que: c.nombre, dato: c.dato && <b>{c.dato}</b> };
    case 'nota': return { Icono: IconNovedadComentario, que: c.texto, dato: null };
    case 'decision': return { ...rotuloDeCambio(c), que: c.texto ?? c.nombre };
    default: return rotuloDeCambio(c);
  }
}
export const seDice = (c) => Boolean(rotulo(c));

const Caras = ({ quienes, porId }) => {
  const suyas = (quienes ?? []).map(porId).filter(Boolean).slice(0, 2);
  return suyas.length > 0 && <span className="lin-quienes">{suyas.map((r) => <Avatar key={r.id} resp={r} title={r.nombre} />)}</span>;
};

export function LineaDeCambio({ c, porId }) {
  const r = rotulo(c);
  if (!r) return null;
  const { Icono } = r;
  const detalle = [...(r.detalle ?? []), c.motivo].filter(Boolean);
  return (
    <li className="lin" data-que={c.que} data-hecho={c.hecho || undefined} data-fase={c.fase ? '' : undefined}>
      <Icono aria-hidden="true" />
      <span className="lin-que">
        {r.que}{r.que && r.dato ? ' ' : ''}{r.dato && <span className="lin-dato">{r.dato}</span>}
        {detalle.length > 0 && <small>{detalle.map((d, i) => <span key={i}>{d}</span>)}</small>}
      </span>
      <Caras quienes={c.quienes} porId={porId} />
    </li>
  );
}

// Una entrega o una actividad: su día, qué es y quién la tiene.
export function LineaConFecha({ e, porId, children = null }) {
  return (
    <li className="lin lin--fecha">
      <span className="lin-cuando tnum">
        {e.fecha === hoyISO() ? 'Hoy' : dia(e.fecha)}
        {Boolean(e.corrida) && <em data-cambio={e.corrida > 0 ? 'tarde' : 'antes'}>{conSigno(e.corrida)}</em>}
      </span>
      <span className="lin-que">
        {e.nombre}
        {(e.tarde || e.fase || e.dependeDe || children) && (
          <small>{e.tarde && <b>Atrasado</b>}{e.fase && <span>{e.fase}</span>}{e.dependeDe && <span>Depende de {e.dependeDe}</span>}{children}</small>
        )}
      </span>
      <Caras quienes={e.quienes} porId={porId} />
    </li>
  );
}

export function LineaDePunto({ p, porId, alQuitar = null }) {
  const Icono = ICONO_DE_PUNTO[p.que];
  const detalle = detalleDePunto(p);
  const quien = p.quien ? porId(p.quien) : null;
  return (
    <li className="lin" data-que={p.que}>
      {quien ? <Avatar resp={quien} title={quien.nombre} /> : <Icono aria-hidden="true" />}
      <span className="lin-que">{p.texto}{detalle.length > 0 && <small>{detalle.map((d) => <span key={d}>{d}</span>)}</small>}</span>
      {alQuitar && <IconButton label={`Quitar ${p.texto}`} tooltip="Quitar" Icon={IconCerrar} onClick={alQuitar} />}
    </li>
  );
}

// `aLaVista`: cuántas líneas se ven antes de "N más".
export function GrupoDeLineas({ titulo, Titulo = 'h4', vacio = null, items, dibujar, aLaVista = 6, children = null }) {
  const [todo, setTodo] = useState(false);
  // Esconder una sola línea ocupa lo mismo que mostrarla.
  const corta = items.length > aLaVista + 1 && !todo;
  const visibles = corta ? items.slice(0, aLaVista) : items;
  return (
    <div className="lin-grupo" data-vacio={items.length || children ? undefined : ''}>
      {titulo && <Titulo>{titulo}</Titulo>}
      {items.length > 0 ? <ul>{visibles.map(dibujar)}</ul> : vacio && <p className="lin-nada">{vacio}</p>}
      {(corta || todo) && <button type="button" className="lin-accion" aria-expanded={todo} onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : `${items.length - visibles.length} más`}</button>}
      {children}
    </div>
  );
}
