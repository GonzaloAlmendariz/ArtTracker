// Fechas › Vista de árbol (dueño, 18 dic): el plan de un proyecto como un árbol
// que crece hacia arriba (abajo el inicio, arriba el final), o el Bosque: todos
// los proyectos en columnas sobre los mismos días.
// Seleccionar muestra el detalle; editar sigue en el Cronograma.
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../../lib/store.jsx';
import { contar, fmtCorto, fmtLargo, hoyISO } from '../../lib/domain.js';
import { proyectosConArbol } from '../../lib/ramas.js';
import { arbolEnGrupos } from '../../lib/arbol-del-plan.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { antetituloDe } from '../../app/destinos.js';
import { useIrA } from '../../app/ir-a.jsx';
import { Avatar, EmptyState, PageHeader, ViewSwitch } from '../../components/ui.jsx';
import { IconCerrar, IconProyecto } from '../../lib/icons.js';
import '../../components/periodos.css';
import './ramas.css';
import ArbolDelPlan from './ArbolDelPlan.jsx';
import Bosque from './Bosque.jsx';
import { bosqueDe } from '../../lib/bosque.js';

const VISTAS = [
  { id: 'arbol', label: 'Árbol' },
  { id: 'bosque', label: 'Bosque' },
];
const NOMBRES = [
  { id: 'macros', label: 'Macros' },
  { id: 'todo', label: 'Macros y micros' },
];
const ESTADO_LABEL = { pendiente: 'Pendiente', en_curso: 'En curso', hecha: 'Hecha', no_aplica: 'Ya no aplica' };
// Sin ceros: un plan sin micros o sin fases no los cuenta.
const cuentasDe = (arbol) => {
  const micros = [...arbol.ramas.flatMap((r) => r.hojas), ...arbol.sueltas].filter((h) => h.kind === 'micro').length;
  return [[arbol.fases.length, 'fase', 'fases'], [arbol.ramas.length, 'macro', 'macros'], [micros, 'micro', 'micros']]
    .filter(([n]) => n > 0).map(([n, uno, varios]) => contar(n, uno, varios)).join(', ');
};
const rango = (a, b) => (a === b ? fmtCorto(a) : `${fmtCorto(a)} al ${fmtCorto(b)}`);

export default function Ramas() {
  const { data } = useStore();
  const irA = useIrA();
  const hoy = hoyISO();
  const [sp, setSp] = useSearchParams();
  const proyectos = useMemo(() => proyectosConArbol(data, hoy), [data, hoy]);
  const pedido = sp.get('proyecto');
  const proyectoId = proyectos.some((p) => p.id === pedido) ? pedido : proyectos[0]?.id ?? null;
  const [vista, setVista] = useState('arbol');
  const [nombres, setNombres] = useState('todo');
  const nombresMicros = nombres === 'todo';
  const arbol = useMemo(() => (proyectoId ? arbolEnGrupos(data, proyectoId, { hoy, conMicros: nombresMicros }) : null), [data, proyectoId, hoy, nombresMicros]);
  // Bosque: todos los proyectos sobre los mismos días; uno se abre en su sitio.
  const bosque = useMemo(() => (vista === 'bosque' ? bosqueDe(proyectos.map((p) => arbolEnGrupos(data, p.id, { hoy })), { hoy }) : null), [vista, proyectos, data, hoy]);
  const [abiertoId, setAbiertoId] = useState(null);
  const [elegido, setElegido] = useState(null);
  useEffect(() => { setElegido(null); }, [proyectoId, vista]);
  const elegirProyecto = (id) => setSp((actual) => {
    const siguiente = new URLSearchParams(actual);
    siguiente.set('proyecto', id);
    return siguiente;
  }, { replace: true });
  const personas = useMemo(() => new Map((data.responsables ?? []).map((r) => [r.id, r])), [data.responsables]);
  const color = colorPintado(arbol?.proyecto?.color ?? '#134E4A');
  const abrirEnCronograma = (pieza) => irA(`/proyectos/${encodeURIComponent(pieza?.proyectoId ?? proyectoId)}/cronograma${pieza && ['macro', 'micro'].includes(pieza.kind) ? `?actividad=${pieza.kind}:${encodeURIComponent(pieza.id)}` : ''}`);

  // pid: el proyecto de la pieza (en el Bosque hay varios a la vez).
  const seleccionar = (pieza, macro = null, pid = null) => (event) => {
    event.stopPropagation();
    setElegido({ ...pieza, macroNombre: macro?.nombre ?? null, proyectoId: pid ?? proyectoId });
  };
  const detalle = elegido && (
            <aside className="ramas-detalle" aria-label="Detalle">
              <header>
                <span className="ramas-detalle-tipo">{elegido.kind === 'macro' ? 'Macro' : elegido.kind === 'micro' ? 'Micro' : 'Entregable'}</span>
                <button type="button" className="icon-btn" onClick={() => setElegido(null)} aria-label="Cerrar detalle"><IconCerrar aria-hidden="true" /></button>
              </header>
              {elegido.macroNombre && <p className="ramas-detalle-macro">{elegido.macroNombre}</p>}
              <h2>{elegido.nombre}</h2>
              <dl>
                <div><dt>Fechas</dt><dd>{elegido.inicio === elegido.fin ? fmtLargo(elegido.inicio) : `del ${fmtLargo(elegido.inicio)} al ${fmtLargo(elegido.fin)}`}</dd></div>
                {elegido.quienes?.length > 0 && (
                  <div><dt>{elegido.quienes.length === 1 ? 'Responsable' : 'Responsables'}</dt><dd className="ramas-detalle-quien">
                    {(elegido.quienesIds ?? []).map((id) => personas.get(id)).filter(Boolean).map((r) => (
                      <span key={r.id} className="ramas-detalle-persona"><Avatar resp={r} title={r.nombre} dibujo /><span>{r.nombre}</span></span>
                    ))}
                    {!elegido.quienesIds?.length && <span>{elegido.quienes.join(' y ')}</span>}
                  </dd></div>
                )}
                {elegido.kind !== 'entregable' && <div><dt>Estado</dt><dd>{elegido.atrasada ? 'Vencida' : ESTADO_LABEL[elegido.estado] ?? 'Pendiente'}</dd></div>}
                {elegido.entrega && <div><dt>Entrega</dt><dd>{elegido.entrega.nombre}, {fmtLargo(elegido.entrega.fecha)}</dd></div>}
                {elegido.nota && <div><dt>Nota</dt><dd className="ramas-nota">{elegido.nota}</dd></div>}
              </dl>
              {elegido.kind === 'macro' && elegido.hojas?.length > 0 && (
                <section className="ramas-detalle-micros" aria-label="Micros y entregas de esta macro">
                  <h3>Micros y entregas</h3>
                  <ol>
                    {[...elegido.hojas].sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0)).map((h) => (
                      <li key={`${h.kind}:${h.id}`}>
                        <button type="button" onClick={(event) => { event.stopPropagation(); setElegido({ ...h, macroNombre: elegido.nombre, proyectoId: elegido.proyectoId }); }}>
                          <time dateTime={h.inicio}>{rango(h.inicio, h.fin)}</time>
                          <span className="ramas-detalle-micro-nombre">{h.kind === 'entregable' ? h.titulo : h.nombre}</span>
                          <small>{[h.quienes?.join(' y '), (h.entrega || h.kind === 'entregable') && 'entrega', h.estado === 'hecha' && 'hecha', h.atrasada && 'vencida'].filter(Boolean).join(', ')}</small>
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              <button type="button" className="btn-cta" onClick={() => abrirEnCronograma(elegido)}>Abrir en Cronograma</button>
            </aside>
          );

  return (
    <div className="page-frame has-toolbar ramas-page">
      <PageHeader
        eyebrow={antetituloDe('calendario', 'ramas') ?? 'Fechas'}
        title="Vista de árbol"
        meta={vista === 'bosque' ? `${proyectos.length} ${proyectos.length === 1 ? 'proyecto' : 'proyectos'} en marcha` : arbol && !arbol.vacio ? cuentasDe(arbol) : undefined}
      />
      {proyectos.length > 0 && (
        <section className="page-frame-toolbar view-toolbar ramas-toolbar" aria-label="Opciones de la vista de árbol">
          <ViewSwitch label="Vista" value={vista} onChange={setVista} options={VISTAS} />
          {vista === 'arbol' && <label className="view-filter">
            <span className="sr-only">Proyecto</span>
            <select value={proyectoId ?? ''} onChange={(e) => elegirProyecto(e.target.value)} aria-label="Proyecto">
              {proyectos.map((p) => <option key={p.id} value={p.id} data-detalle={p.codigo} data-color={p.color ?? undefined}>{p.nombre}</option>)}
            </select>
          </label>}
          {vista === 'arbol' && <div className="ramas-nombres"><ViewSwitch label="Nombres visibles" value={nombres} onChange={setNombres} options={NOMBRES} /></div>}
          {vista === 'bosque' && <p className="ramas-leyenda" aria-hidden="true"><span><i className="ramas-leyenda-tronco" />Fases</span><span><i className="ramas-leyenda-fruto" />Entregas</span></p>}
        </section>
      )}
      {vista === 'bosque' ? (
        !bosque ? (
          <EmptyState Icon={IconProyecto} title="Todavía no hay un plan que dibujar"
            description="Cuando un proyecto tenga macros con fechas en su Cronograma, aquí crece su árbol." />
        ) : (
          <div className="ramas-marco es-bosque" style={{ '--ramas-color': colorPintado(proyectos.find((p) => p.id === elegido?.proyectoId)?.color ?? '#134E4A') }}>
            <Bosque bosque={bosque} data={data} hoy={hoy} personas={personas} abiertoId={abiertoId} elegidoId={elegido?.id}
              onAbrir={(id) => { setAbiertoId(id); setElegido(null); }} onElegir={seleccionar} onCerrarDetalle={() => setElegido(null)} />
            {detalle}
          </div>
        )
      ) : !arbol || arbol.vacio ? (
        <EmptyState Icon={IconProyecto} title="Todavía no hay un plan que dibujar"
          description="Cuando un proyecto tenga macros con fechas en su Cronograma, aquí crece su árbol." />
      ) : (
        <div className="ramas-marco es-arbol" style={{ '--ramas-color': color }}>
          <ArbolDelPlan arbol={arbol} data={data} hoy={hoy} personas={personas} conMicros={nombresMicros} elegidoId={elegido?.id} onElegir={seleccionar} onCerrar={() => setElegido(null)} />
          {detalle}
        </div>
      )}
    </div>
  );
}
