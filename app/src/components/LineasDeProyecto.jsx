// Lo que se cuenta de un proyecto, en líneas: lo que pasó, lo que viene, lo que
// falta conversar y lo que se acordó. Es la misma lectura en la reunión semanal
// (una fila por proyecto), en su recorrido y en el reporte del día.
import { useLayoutEffect, useRef, useState } from 'react';
import { hoyISO } from '../lib/domain.js';
import { conDia, deIso } from '../lib/notas-plan/dias.js';
import { horaDicha } from '../lib/notas-plan/horas.js';
import { IconActual, IconAgregar, IconCerrar, IconDesplegar, IconEstadoEspera, IconEstadoVencido, IconHecha, IconNovedadComentario, IconResponder, IconSecCalendario, IconSecEntregables, IconSecEtapa, IconSecReuniones, IconSeleccionar } from '../lib/icons.js';
import { conSigno, detalleDePunto, ICONO_DE_PUNTO, rotuloDeCambio } from '../modules/bitacora/escribir/rotulos.jsx';
import Plegable from './Plegable.jsx';
import { Avatar, IconButton } from './ui.jsx';
import './lineas-de-proyecto.css';

const dia = (iso) => conDia(deIso(iso));

const ICONO_DE_AVANCE = { terminada: IconHecha, trabada: IconEstadoEspera, reprogramada: IconSecCalendario };
const TONO_DE_AVANCE = { terminada: 'listo', trabada: 'aviso', reprogramada: 'aviso' };
// Los cambios del plan que son un estado y no una fecha o una persona.
const TONO_DE_CAMBIO = { hecha: 'listo', llego: 'listo', visto_bueno: 'listo', sin_riesgo: 'listo', en_espera: 'aviso', riesgo: 'aviso', empezo: 'curso' };

// Un estado: el icono de la línea, su fondo y la palabra.
const Estado = ({ tono = 'curso', children }) => <span className="lin-estado" data-tono={tono}>{children}</span>;

// Lo que alguien quedó en hacer. Pasado su día dice "Atrasado".
function rotuloDeEncargo(c, fecha) {
  const tarde = !c.hecho && Boolean(fecha) && fecha < hoyISO();
  return {
    Icono: c.hecho ? IconHecha : IconSeleccionar, que: c.texto,
    tono: tarde ? 'aviso' : 'listo', estado: c.hecho ? 'Terminado' : tarde ? 'Atrasado' : null,
    detalle: !c.hecho && fecha ? [`${tarde ? 'Era para' : 'Para'} el ${dia(fecha)}${c.hora ? `, ${horaDicha(c.hora)}` : ''}`] : null,
  };
}

// Un icono, qué y el dato nuevo; debajo, su estado y el `detalle`.
function rotulo(c) {
  switch (c.que) {
    case 'entregado': return { Icono: IconSecEntregables, que: c.nombre, tono: c.dato && !c.hecho ? 'curso' : 'listo', estado: c.dato ?? 'Entregado' };
    case 'vencida': return { Icono: IconEstadoVencido, que: c.nombre, tono: c.fase ? 'curso' : 'aviso', estado: c.fase ?? 'Atrasado', detalle: [`Era para el ${dia(c.fecha)}`] };
    case 'encargo': return rotuloDeEncargo(c, c.fecha);
    // El que pasó al plan, con quién lo tiene (dueño, 25 dic).
    case 'pendiente': return rotuloDeEncargo({ ...c, texto: c.nombre }, c.a);
    // Lo que avisó cada persona de sus tareas.
    case 'reportado': return { Icono: ICONO_DE_AVANCE[c.avance] ?? IconNovedadComentario, que: c.nombre, tono: TONO_DE_AVANCE[c.avance], estado: c.dato, detalle: c.a ? [`Pasa al ${dia(c.a)}`] : null };
    case 'reunion': return { Icono: IconSecReuniones, que: c.nombre };
    case 'juntas': return { Icono: IconSecCalendario, que: c.nombre };
    case 'etapa': return { Icono: IconSecEtapa, que: 'Etapa', dato: <b>{c.texto}</b> };
    case 'nota': return { Icono: IconNovedadComentario, que: c.texto };
    case 'decision': return { ...rotuloDeCambio(c), que: c.texto ?? c.nombre, tono: 'curso', estado: c.enAcuerdos ? null : 'Decisión' };
    default: {
      const r = rotuloDeCambio(c);
      return r && TONO_DE_CAMBIO[c.que] ? { ...r, tono: TONO_DE_CAMBIO[c.que], estado: r.dato, dato: null } : r;
    }
  }
}
export const seDice = (c) => Boolean(rotulo(c));

const Caras = ({ quienes, porId }) => {
  const suyas = (quienes ?? []).map(porId).filter(Boolean).slice(0, 2);
  return suyas.length > 0 && <span className="lin-quienes">{suyas.map((r) => <Avatar key={r.id} resp={r} title={r.nombre} />)}</span>;
};

// Varias en una línea: las que se movieron los mismos días (`juntarRepetidos`) o
// lo anotado en la reunión de ese día. Al tocarla salen una por una.
export function LineaJunta({ c, porId }) {
  const [abierta, setAbierta] = useState(false);
  const { Icono } = rotulo(c);
  return (
    <li className="lin-junta" data-de={c.quienes?.join(' ') || undefined}>
      <button type="button" className="lin" data-que={c.corrida ? 'fecha' : c.que} aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
        <Icono aria-hidden="true" />
        <span className="lin-que">{c.nombre} {c.corrida ? <em data-cambio={c.corrida > 0 ? 'tarde' : 'antes'}>{conSigno(c.corrida)}</em> : <span className="lin-dato tnum">{c.dato}</span>}</span>
        <IconDesplegar className="lin-flecha" aria-hidden="true" />
      </button>
      <Plegable abierto={abierta}><ul>{c.items.map((x, i) => <LineaDeCambio key={i} c={x} porId={porId} />)}</ul></Plegable>
    </li>
  );
}

// `accion`: { escrita, conTab, alTocar }, para escribir la línea en el reporte.
// Escrita, lleva un visto y sin `alTocar` ya no se toca.
export function LineaDeCambio({ c, porId, accion = null }) {
  const fila = useRef(null);
  const conTab = Boolean(accion?.conTab);
  // La línea que lleva "Tab" se ve entera dentro de su lista.
  useLayoutEffect(() => {
    const lista = conTab ? fila.current?.closest('.lin-desliza') : null;
    if (!lista) return;
    const [a, b] = [fila.current.getBoundingClientRect(), lista.getBoundingClientRect()];
    if (a.bottom > b.bottom - 24) lista.scrollTop += a.bottom - b.bottom + 24;
    else if (a.top < b.top) lista.scrollTop -= b.top - a.top + 24;
  }, [conTab]);
  const r = rotulo(c);
  if (!r) return null;
  if (c.que === 'juntas' || c.que === 'reunion') return <LineaJunta c={c} porId={porId} />;
  const { Icono } = r;
  const detalle = [...(r.detalle ?? []), c.motivo].filter(Boolean);
  return (
    <li ref={fila} className={accion ? 'lin es-tocable' : 'lin'} data-que={c.que} data-hecho={c.hecho || undefined} data-tono={(r.estado && r.tono) || undefined}
      data-de={c.quienes?.join(' ') || undefined} data-escrita={accion?.escrita || undefined} data-tab={conTab || undefined}>
      <Icono aria-hidden="true" />
      <span className="lin-que">
        <span className="lin-nombre">{r.que}</span>{r.que && r.dato ? ' ' : ''}{r.dato && <span className="lin-dato">{r.dato}</span>}
        {(r.estado || detalle.length > 0) && <small>{r.estado && <Estado tono={r.tono}>{r.estado}</Estado>}{detalle.map((d, i) => <span key={i}>{d}</span>)}</small>}
      </span>
      {accion ? <span className="lin-quien"><Caras quienes={c.quienes} porId={porId} /></span> : <Caras quienes={c.quienes} porId={porId} />}
      {accion && <Agregar accion={accion} que={r.que} />}
    </li>
  );
}

function Agregar({ accion: { escrita, conTab, alTocar }, que }) {
  const signo = escrita ? <IconActual aria-hidden="true" /> : conTab ? <kbd>Tab</kbd> : <IconAgregar aria-hidden="true" />;
  if (!alTocar) return <span className="lin-agregar" role="img" aria-label="En el reporte">{signo}</span>;
  return (
    <button type="button" className="lin-agregar" aria-label={escrita ? `Ver en el reporte: ${que}` : `Agregar al reporte: ${que}`} aria-keyshortcuts={conTab ? 'Tab' : undefined}
      onMouseDown={(e) => e.preventDefault()} onClick={(e) => alTocar(e.currentTarget.closest('.lin').querySelector('.lin-nombre'))}>{signo}</button>
  );
}

// Una entrega o una actividad: su día, qué es y quién la tiene.
// `conHoy`: falso al mirar otro día, donde "Hoy" se confundiría con ese día.
export function LineaConFecha({ e, porId, conHoy = true, children = null }) {
  return (
    <li className="lin lin--fecha" data-de={e.quienes?.join(' ') || undefined}>
      <span className="lin-cuando tnum">
        {conHoy && e.fecha === hoyISO() ? 'Hoy' : dia(e.fecha)}
        {Boolean(e.corrida) && <em data-cambio={e.corrida > 0 ? 'tarde' : 'antes'}>{conSigno(e.corrida)}</em>}
      </span>
      <span className="lin-que">
        {e.nombre}
        {(e.tarde || e.fase || e.dependeDe || children) && (
          <small>{e.tarde && <Estado tono="aviso">Atrasado</Estado>}{e.fase && <Estado>{e.fase}</Estado>}{e.dependeDe && <span>Depende de {e.dependeDe}</span>}{children}</small>
        )}
      </span>
      <Caras quienes={e.quienes} porId={porId} />
    </li>
  );
}

// Lo que dijo alguien junto a lo que dice el plan, cuando no coinciden.
const EstadosDePunto = ({ p, quien }) => (
  <>
    {p.segunPlan && <Estado tono="listo">{p.segunPlan}, según el plan</Estado>}
    {p.estado && <Estado tono="aviso">{p.segunPlan && quien ? `${p.estado}, según ${quien.nombre.split(' ')[0]}` : p.estado}</Estado>}
  </>
);

// `alResponder`: escribirle por el chat a quien respondió con dudas o trabado.
// `children`: lo que se responde de un acuerdo abierto.
export function LineaDePunto({ p, porId, alQuitar = null, alResponder = null, children = null }) {
  const Icono = ICONO_DE_PUNTO[p.que];
  const detalle = detalleDePunto(p);
  const quien = p.quien ? porId(p.quien) : null;
  return (
    <li className="lin" data-que={p.que}>
      {quien ? <Avatar resp={quien} title={quien.nombre} /> : <Icono aria-hidden="true" />}
      <span className="lin-que">{p.texto}{(p.estado || p.segunPlan || detalle.length > 0) && <small><EstadosDePunto p={p} quien={quien} />{detalle.map((d) => <span key={d}>{d}</span>)}</small>}</span>
      <Caras quienes={p.quienes} porId={porId} />
      {alResponder && <IconButton label={`Responder a ${quien?.nombre ?? 'la persona'} por el chat`} tooltip="Responder por el chat" Icon={IconResponder} onClick={alResponder} />}
      {alQuitar && <IconButton label={`Quitar ${p.texto}`} tooltip="Quitar" Icon={IconCerrar} onClick={alQuitar} />}
      {children}
    </li>
  );
}

// La lista entera en un alto fijo: lo que no cabe se desliza por dentro y no
// empuja lo de abajo (dueño, 23 dic). El borde se desvanece hacia donde hay más.
function ListaQueDesliza({ titulo, children }) {
  const lista = useRef(null);
  const [hayMas, setHayMas] = useState({ arriba: false, abajo: false });
  useLayoutEffect(() => {
    const el = lista.current;
    const medir = () => {
      const arriba = el.scrollTop > 1;
      const abajo = el.scrollHeight - el.clientHeight - el.scrollTop > 1;
      setHayMas((h) => (h.arriba === arriba && h.abajo === abajo ? h : { arriba, abajo }));
    };
    medir();
    const mira = new ResizeObserver(medir);
    mira.observe(el);
    for (const linea of el.children) mira.observe(linea);
    el.addEventListener('scroll', medir, { passive: true });
    return () => { mira.disconnect(); el.removeEventListener('scroll', medir); };
  }, [children]);
  // Safari no lleva el foco a lo que se desliza si no se le dice.
  const desliza = hayMas.arriba || hayMas.abajo;
  return (
    <ul ref={lista} className="lin-desliza" data-arriba={hayMas.arriba || undefined} data-abajo={hayMas.abajo || undefined}
      tabIndex={desliza ? 0 : undefined} aria-label={desliza ? titulo : undefined}>{children}</ul>
  );
}

// `aLaVista`: cuántas líneas se ven antes de "N más". `desliza`: todas, en una
// lista que se desliza por dentro.
export function GrupoDeLineas({ titulo, Titulo = 'h4', vacio = null, items, dibujar, aLaVista = 6, desliza = null, children = null }) {
  const [todo, setTodo] = useState(false);
  if (desliza && items.length) {
    return (
      <div className="lin-grupo">
        {titulo && <Titulo>{titulo}</Titulo>}
        <ListaQueDesliza titulo={desliza}>{items.map(dibujar)}</ListaQueDesliza>
        {children}
      </div>
    );
  }
  // Esconder una sola línea ocupa lo mismo que mostrarla.
  const corta = items.length > aLaVista + 1;
  const visibles = corta ? items.slice(0, aLaVista) : items;
  return (
    <div className="lin-grupo" data-vacio={items.length || children ? undefined : ''}>
      {titulo && <Titulo>{titulo}</Titulo>}
      {items.length > 0 ? <ul>{visibles.map(dibujar)}</ul> : vacio && <p className="lin-nada">{vacio}</p>}
      {items.length > aLaVista + 1 && <Plegable abierto={todo} className="lin-mas"><ul>{items.slice(aLaVista).map((x, i) => dibujar(x, aLaVista + i))}</ul></Plegable>}
      {corta && <button type="button" className="lin-accion" aria-expanded={todo} onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : `${items.length - visibles.length} más`}</button>}
      {children}
    </div>
  );
}
