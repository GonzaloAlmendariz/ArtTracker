// Bitácora › Notas (dueño, 22 y 23 dic): las notas de todos los proyectos por
// día y, al lado, lo que dejaron pendiente. Reemplaza a Entradas, Seguimiento y
// Decisiones: cada cosa se ve y se cambia en un solo lugar.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { senalar } from '../../../app/llegada.js';
import Reacomodo from '../../../components/Reacomodo.jsx';
import { EmptyState, ViewToolbar } from '../../../components/ui.jsx';
import { hoyISO } from '../../../lib/domain.js';
import { palabrasBuscadas, llano } from '../../../lib/buscar.js';
import { IconBitacora, IconCerrar, IconPegarReporte, IconSecReuniones } from '../../../lib/icons.js';
import { conDia, deIso } from '../../../lib/notas-plan/dias.js';
import { decisionesPorDia, filtroOfrecido, filtrosDeNotas, notasPorDia, pendienteDeNotas, verConAlgo } from '../../../lib/notas-del-area.js';
import { rangosDe, resaltar } from '../../../lib/resaltar.js';
import { useRecienAgregados } from '../../../lib/use-recien-agregados.js';
import Hilos from '../escribir/Hilos.jsx';
import Buscar from './Buscar.jsx';
import { Decision, Dia, Hoja, useAccionesDeNota } from './NotasPorDia.jsx';
import Pendiente from './Pendiente.jsx';
import LeccionesPorRegistrar from '../LeccionesPorRegistrar.jsx';
import ProyectosEnBarra from '../ProyectosEnBarra.jsx';
import '../../../components/lineas-de-proyecto.css';
import '../escribir/escribir.css';
import './notas.css';

const DIAS_POR_VEZ = 12;
const UNA_COLUMNA = 880;

// En una columna lo pendiente va antes que las notas, y corto.
function useUnaColumna(ref) {
  const [una, setUna] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const mira = new ResizeObserver(([{ contentRect }]) => setUna(contentRect.width < UNA_COLUMNA));
    mira.observe(el);
    return () => mira.disconnect();
  }, [ref]);
  return una;
}

export default function Notas({ data, mutate, modos, proyectoId, entradaId, abrirProyecto, alEscribir, alAbrirNota, alPegarCorreo }) {
  const hoy = hoyISO();
  const raiz = useRef(null);
  const unaColumna = useUnaColumna(raiz);
  const [params, setParams] = useSearchParams();
  const cambiar = (cambios) => {
    const siguientes = new URLSearchParams(params);
    for (const [clave, valor] of Object.entries(cambios)) if (valor) siguientes.set(clave, valor); else siguientes.delete(clave);
    setParams(siguientes, { replace: true });
  };
  const [buscar, setBuscar] = useState('');
  const [puestos, setPuestos] = useState([]);
  const [personaId, setPersonaId] = useState(null);
  const [cuantos, setCuantos] = useState(DIAS_POR_VEZ);
  const proyectos = useMemo(() => new Map(data.proyectos.map((p) => [p.id, p])), [data.proyectos]);
  const personas = useMemo(() => new Map(data.responsables.map((r) => [r.id, r])), [data.responsables]);
  const notas = useMemo(() => new Map(data.bitacora.map((n) => [n.id, n])), [data.bitacora]);

  const eventoId = params.get('evento');
  const filtros = useMemo(() => verConAlgo(data, { proyectoId }), [data, proyectoId]);
  const pedido = params.get('ver') ?? 'todas';
  const ver = eventoId ? 'decisiones' : filtros.some((f) => f.id === pedido) ? pedido : 'todas';
  const ofrecidos = useMemo(() => filtrosDeNotas(data, { proyectoId, hoy }), [data, proyectoId, hoy]);
  const oferta = useMemo(() => filtroOfrecido(buscar, ofrecidos, puestos), [buscar, ofrecidos, puestos]);
  const dias = useMemo(() => {
    const busqueda = { proyectoId, buscar, filtros: puestos, oferta };
    return ver === 'decisiones' ? decisionesPorDia(data, { ...busqueda, eventoId }) : notasPorDia(data, { ...busqueda, ver });
  }, [data, proyectoId, ver, buscar, puestos, oferta, eventoId]);
  // Lo que se resalta en cada nota: las palabras y los nombres de los filtros.
  const buscadas = useMemo(() => [...new Set([...(buscar.trim() ? palabrasBuscadas(buscar).filter((p) => p.length > 1) : []), ...puestos.filter((f) => f.tipo !== 'mes').map((f) => llano(f.texto))])].join('\n'), [buscar, puestos]);
  useEffect(() => {
    const cuadro = requestAnimationFrame(() => resaltar(buscadas ? rangosDe(raiz.current?.querySelector('.nt-diario'), buscadas.split('\n'), '.np-nota-texto, .np-cambios, .nt-nota h3, .nt-decision > :is(p, ul)') : []));
    return () => cancelAnimationFrame(cuadro);
  });
  useEffect(() => () => resaltar([]), []);
  const buscando = Boolean(buscar.trim() || puestos.length);
  const encontradas = buscando ? dias.reduce((n, d) => n + (d.decisiones ?? d.hojas.flatMap((h) => h.notas)).length, 0) : 0;
  const pendiente = useMemo(() => pendienteDeNotas(data, { proyectoId, personaId, hoy }), [data, proyectoId, personaId, hoy]);
  // Los proyectos que tienen una nota o algo pendiente, en el orden de siempre.
  const conAlgo = useMemo(() => {
    const todo = pendienteDeNotas(data, { hoy });
    const ids = new Set([{ proyectoId }, ...data.bitacora, ...todo.hacer, ...todo.espera, ...todo.resolver].map((x) => x.proyectoId));
    return data.proyectos.filter((p) => ids.has(p.id));
  }, [data, hoy, proyectoId]);

  const recientes = useRecienAgregados(data.bitacora.map((n) => n.id));
  const { acciones, dialogo } = useAccionesDeNota({ data, mutate, abrirProyecto, alAbrirNota });

  // Al llegar con una nota en la dirección se va hasta ella, una sola vez: en lo
  // pendiente si se venía a atenderla; si ya no está ahí, en las notas.
  const enPendiente = params.get('modo') === 'pendientes' && [...pendiente.resolver, ...pendiente.resueltos].some((x) => x.entradaId === entradaId);
  const lugar = dias.findIndex((d) => d.hojas?.some((h) => h.notas.some((n) => n.id === entradaId)));
  const visibles = dias.slice(0, Math.max(cuantos, lugar + 1));
  const senalada = useRef(null);
  useEffect(() => {
    if (!entradaId || senalada.current === entradaId) return undefined;
    const cuadro = requestAnimationFrame(() => {
      const el = raiz.current?.querySelector(`${enPendiente ? '[data-entrada' : '[data-nota'}="${CSS.escape(entradaId)}"]`);
      if (!el) return;
      senalada.current = entradaId;
      senalar(el);
    });
    return () => cancelAnimationFrame(cuadro);
  }, [entradaId, enPendiente, dias]);
  const verNota = (nota) => {
    senalada.current = null;
    setBuscar('');
    setPuestos([]);
    cambiar({ modo: 'diario', entrada: nota.id, ver: null, evento: null, ...(proyectoId && proyectoId !== nota.proyectoId ? { proyecto: null } : {}) });
  };

  // Al señalar un pendiente, una línea lo une con la nota de donde salió. Si
  // alguno de los dos no está a la vista, no se dibuja.
  const [unido, setUnido] = useState(null);
  const medirHilo = () => {
    const nota = unido && raiz.current?.querySelector(`[data-nota="${CSS.escape(unido.entradaId)}"]`);
    const linea = unido && raiz.current?.querySelector(`[data-linea="${CSS.escape(unido.id)}"]`);
    if (!nota || !linea) return [];
    const marco = raiz.current.getBoundingClientRect();
    const de = nota.getBoundingClientRect();
    const a = linea.getBoundingClientRect();
    const [y0, y1] = [de.top + 26, a.top + 20];
    if ([y0, y1].some((y) => y < marco.top || y > marco.bottom)) return [];
    return [{ clave: `${unido.id}:${unido.entradaId}`, grupo: unido.id, x0: de.right, y0, x1: a.left - 6, y1, tono: getComputedStyle(nota).getPropertyValue('--p-color') }];
  };
  const evento = eventoId ? (data.eventos ?? []).find((e) => e.id === eventoId) : null;
  const vacia = data.bitacora.length === 0 && conAlgo.length === 0;
  const conNotas = data.bitacora.some((n) => !proyectoId || n.proyectoId === proyectoId);
  return (
    <>
      <ViewToolbar
        as="section"
        className="page-frame-toolbar bitacora-filtros"
        label="Vista y proyecto"
        modes={modos}
        filters={conAlgo.length > 1 && <ProyectosEnBarra proyectos={conAlgo} elegido={proyectoId} alElegir={(id) => cambiar({ proyecto: id, entrada: null })} />}
      />
      <div className="page-frame-body es-workbench nt-cuerpo" ref={raiz}>
        {vacia ? (
          <EmptyState Icon={IconBitacora} title="Todavía no hay notas" actions={<button type="button" className="btn-cta" onClick={alEscribir}>Escribir nota</button>} />
        ) : (
          <div className="nt">
            <Pendiente key={`${proyectoId ?? ''}:${enPendiente ? entradaId : ''}`} data={data} mutate={mutate} hoy={hoy} pendiente={pendiente} personaId={personaId} alElegirPersona={setPersonaId}
              conProyecto={!proyectoId} unaColumna={unaColumna} entradaId={entradaId} conDestino={enPendiente} alVerNota={verNota} alSenalar={unaColumna ? null : setUnido}
              porRegistrar={!unaColumna && <LeccionesPorRegistrar data={data} mutate={mutate} proyectoId={proyectoId} />} />
            {!unaColumna && <Hilos medir={medirHilo} />}
            <div className="nt-diario">
              <Reacomodo raiz={raiz} piezas=".nt-diario [data-pieza]" clave={`${proyectoId ?? ''} ${ver} ${eventoId ?? ''} ${buscar} ${puestos.map((f) => f.id).join()}`} />
              {conNotas && (
                <div className="nt-filtros">
                  {evento || eventoId ? (
                    <button type="button" className="filter-chip" aria-pressed="true" title="Ver todas las decisiones" onClick={() => cambiar({ evento: null, ver: 'decisiones' })}>
                      <IconSecReuniones aria-hidden="true" />Reunión{evento?.fecha ? ` del ${conDia(deIso(evento.fecha))}` : ''}<IconCerrar aria-hidden="true" />
                    </button>
                  ) : filtros.length > 1 && (
                    <div className="filter-chips" role="group" aria-label="Filtrar notas">
                      {filtros.map((f) => <button key={f.id} type="button" className="filter-chip" aria-pressed={ver === f.id} onClick={() => cambiar({ ver: f.id === 'todas' ? null : f.id, entrada: null })}>{f.label}</button>)}
                    </div>
                  )}
                  <Buscar valor={buscar} alCambiar={setBuscar} dice={ver === 'decisiones' ? 'Buscar una decisión' : 'Buscar en las notas'} filtros={puestos} alFiltrar={setPuestos} oferta={oferta} />
                  <span className="sr-only" role="status">{buscando ? `${encontradas} ${ver === 'decisiones' ? (encontradas === 1 ? 'decisión' : 'decisiones') : (encontradas === 1 ? 'nota' : 'notas')}` : ''}</span>
                  <button type="button" className="btn-ghost nt-pegar" onClick={(e) => alPegarCorreo(e.currentTarget)}><IconPegarReporte aria-hidden="true" />Pegar correo</button>
                </div>
              )}
              {visibles.map((d) => (
                <Dia key={d.fecha} iso={d.fecha} hoy={hoy}>
                  {d.hojas
                    ? d.hojas.map((h) => <Hoja key={h.clave} hoja={h} proyectos={proyectos} personas={personas} senaladaId={entradaId} unidaId={unido?.entradaId} conDestino={!enPendiente} acciones={acciones} recientes={recientes} data={data} buscadas={buscadas} />)
                    : <div className="nt-hoja">{d.decisiones.map((x, i) => <Decision key={x.id} item={x} pieza={x.entradaId && !d.decisiones.slice(0, i).some((y) => y.entradaId === x.entradaId) ? `nota:${x.entradaId}` : `decision:${x.id}`} data={data} mutate={mutate} proyecto={proyectos.get(x.proyectoId)} personas={personas} nota={notas.get(x.entradaId)} alVerNota={verNota} />)}</div>}
                </Dia>
              ))}
              {dias.length > visibles.length && <button type="button" className="lin-accion nt-mas" onClick={() => setCuantos(visibles.length + DIAS_POR_VEZ)}>Ver días anteriores</button>}
              {dias.length === 0 && (buscando
                ? <EmptyState title={`Nada con ${[...puestos.map((f) => f.texto), buscar.trim()].filter(Boolean).map((t) => `"${t}"`).join(' y ')}`} actions={<button type="button" className="btn-ghost" onClick={() => { setBuscar(''); setPuestos([]); }}>Borrar lo buscado</button>} />
                : <EmptyState title={proyectoId ? 'Todavía no hay notas de este proyecto' : 'Todavía no hay notas'} actions={<button type="button" className="btn-ghost" onClick={alEscribir}>Escribir nota</button>} />)}
            </div>
          </div>
        )}
      </div>
      {dialogo}
    </>
  );
}
