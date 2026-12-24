// Bitácora › Notas (dueño, 22 y 23 dic): las notas de todos los proyectos por
// día y, al lado, lo que dejaron pendiente. Reemplaza a Entradas, Seguimiento y
// Decisiones: cada cosa se ve y se cambia en un solo lugar.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { senalar } from '../../../app/llegada.js';
import Reacomodo from '../../../components/Reacomodo.jsx';
import { EmptyState, ViewToolbar } from '../../../components/ui.jsx';
import { hoyISO } from '../../../lib/domain.js';
import { IconBitacora, IconCerrar, IconSecReuniones } from '../../../lib/icons.js';
import { conDia, deIso } from '../../../lib/notas-plan/dias.js';
import { decisionesPorDia, notasPorDia, pendienteDeNotas, verConAlgo } from '../../../lib/notas-del-area.js';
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

export default function Notas({ data, mutate, modos, proyectoId, entradaId, abrirProyecto, alEscribir, alAbrirNota }) {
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
  const [personaId, setPersonaId] = useState(null);
  const [cuantos, setCuantos] = useState(DIAS_POR_VEZ);
  const proyectos = useMemo(() => new Map(data.proyectos.map((p) => [p.id, p])), [data.proyectos]);
  const personas = useMemo(() => new Map(data.responsables.map((r) => [r.id, r])), [data.responsables]);
  const notas = useMemo(() => new Map(data.bitacora.map((n) => [n.id, n])), [data.bitacora]);

  const eventoId = params.get('evento');
  const filtros = useMemo(() => verConAlgo(data, { proyectoId }), [data, proyectoId]);
  const pedido = params.get('ver') ?? 'todas';
  const ver = eventoId ? 'decisiones' : filtros.some((f) => f.id === pedido) ? pedido : 'todas';
  const dias = useMemo(() => (ver === 'decisiones' ? decisionesPorDia(data, { proyectoId, buscar, eventoId }) : notasPorDia(data, { proyectoId, ver, buscar })), [data, proyectoId, ver, buscar, eventoId]);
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
              porRegistrar={<LeccionesPorRegistrar data={data} mutate={mutate} proyectoId={proyectoId} />} />
            {!unaColumna && <Hilos medir={medirHilo} />}
            <div className="nt-diario">
              <Reacomodo raiz={raiz} piezas=".nt-diario [data-pieza]" clave={`${proyectoId ?? ''} ${ver} ${eventoId ?? ''} ${buscar}`} />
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
                  <Buscar valor={buscar} alCambiar={setBuscar} dice={ver === 'decisiones' ? 'Buscar una decisión' : 'Buscar en las notas'} />
                </div>
              )}
              {visibles.map((d) => (
                <Dia key={d.fecha} iso={d.fecha} hoy={hoy}>
                  {d.hojas
                    ? d.hojas.map((h) => <Hoja key={h.clave} hoja={h} proyectos={proyectos} personas={personas} senaladaId={entradaId} unidaId={unido?.entradaId} conDestino={!enPendiente} acciones={acciones} recientes={recientes} />)
                    : <div className="nt-hoja">{d.decisiones.map((x, i) => <Decision key={x.id} item={x} pieza={x.entradaId && !d.decisiones.slice(0, i).some((y) => y.entradaId === x.entradaId) ? `nota:${x.entradaId}` : `decision:${x.id}`} data={data} mutate={mutate} proyecto={proyectos.get(x.proyectoId)} personas={personas} nota={notas.get(x.entradaId)} alVerNota={verNota} />)}</div>}
                </Dia>
              ))}
              {dias.length > visibles.length && <button type="button" className="lin-accion nt-mas" onClick={() => setCuantos(visibles.length + DIAS_POR_VEZ)}>Ver días anteriores</button>}
              {dias.length === 0 && (buscar
                ? <EmptyState title={`Nada con "${buscar}"`} actions={<button type="button" className="btn-ghost" onClick={() => setBuscar('')}>Borrar lo buscado</button>} />
                : <EmptyState title={proyectoId ? 'Todavía no hay notas de este proyecto' : 'Todavía no hay notas'} actions={<button type="button" className="btn-ghost" onClick={alEscribir}>Escribir nota</button>} />)}
            </div>
          </div>
        )}
      </div>
      {dialogo}
    </>
  );
}
