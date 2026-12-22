import { useId, useLayoutEffect, useRef, useState } from 'react';
import { RESPONSABILIDADES_PROYECTO, RESPONSABILIDAD_LABEL, ROL_LABEL } from '../lib/domain.js';
import { IconAbrir, IconParticipantes } from '../lib/icons.js';
import ProyectoIdentidad from './ProyectoIdentidad.jsx';
import './matriz-responsabilidades.css';

// Una sigla por cada función del proyecto; la leyenda se arma con la misma
// lista para que ninguna quede sin explicar.
const SIGLA = { coordina: 'CO', ejecuta: 'EJ', campo: 'CA', cuali: 'CU', informa: 'IN', recopilador: 'RE', procesamiento: 'PR' };
const ESTADO = {
  concentrada: 'Concentración alta', vigilada: 'Muchas funciones', distribuida: 'Funciones repartidas',
};

// «0 coordinaciones, 1 función» (17 dic): el cero no informa; solo se nombra
// lo que hay.
const detalleEstado = (fila) => [
  fila.coordinaciones > 0 && `${fila.coordinaciones} ${fila.coordinaciones === 1 ? 'coordinación' : 'coordinaciones'}`,
  `${fila.funciones} ${fila.funciones === 1 ? 'función' : 'funciones'}`,
].filter(Boolean).join(', ');

export default function MatrizResponsabilidades({ matriz, abrirProyecto, mostrarResumen = true }) {
  const overflowHintId = useId();
  const scrollRef = useRef(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return undefined;
    const measure = () => setHasOverflow(node.scrollWidth > node.clientWidth);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(node);
    return () => observer?.disconnect();
  }, [matriz.proyectos.length, matriz.filas.length]);
  const onScrollKeyDown = (event) => {
    if (!hasOverflow || event.target !== event.currentTarget) return;
    const column = event.currentTarget.querySelector('thead th:nth-child(2)');
    const step = column?.getBoundingClientRect().width ?? event.currentTarget.clientWidth;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      event.currentTarget.scrollBy({ left: step });
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.currentTarget.scrollBy({ left: -step });
    } else if (event.key === 'Home') {
      event.preventDefault();
      event.currentTarget.scrollTo({ left: 0 });
    } else if (event.key === 'End') {
      event.preventDefault();
      event.currentTarget.scrollTo({ left: event.currentTarget.scrollWidth });
    }
  };

  return (
    <div className="matriz-responsabilidades">
      {mostrarResumen && <header className="matriz-resumen">
        <span><small>Integrantes activos</small><strong className="tnum">{matriz.filas.length}</strong></span>
        <span className={matriz.concentradas ? 'is-alerta' : ''}><small>Concentración alta</small><strong className="tnum">{matriz.concentradas}</strong></span>
        <span><small>Funciones asignadas</small><strong className="tnum">{matriz.funciones}</strong></span>
        <span><small>Sin función asignada</small><strong className="tnum">{matriz.historicas}</strong></span>
        <span className={matriz.proyectosSinCoordinacion ? 'is-alerta' : ''}><small>Proyectos sin coordinador</small><strong className="tnum">{matriz.proyectosSinCoordinacion}</strong></span>
      </header>}
      <div
        ref={scrollRef}
        className="matriz-scroll"
        data-overflow={hasOverflow ? '' : undefined}
        role={hasOverflow ? 'region' : undefined}
        aria-label={hasOverflow ? 'Funciones por integrante y proyecto (desplazable)' : undefined}
        aria-describedby={hasOverflow ? overflowHintId : undefined}
        tabIndex={hasOverflow ? 0 : undefined}
        onKeyDown={onScrollKeyDown}
      >
        <table aria-label="Funciones por integrante y proyecto">
          <thead><tr>
            <th>Integrante</th>
            {matriz.proyectos.map((proyecto) => <th key={proyecto.id}><ProyectoIdentidad proyecto={proyecto} size="compacto" secundario={proyecto.codigo ?? 'S/C'} /></th>)}
            <th>Estado</th>
          </tr></thead>
          <tbody>
            {/* Sin funciones todavía: cada columna lleva a asignarlas en su
                proyecto, en vez de decir dónde se hace y dejar sin camino. */}
            {matriz.filas.length === 0 && (
              <tr className="matriz-sin-filas-fila">
                <th scope="row" className="matriz-sin-filas">Nadie tiene todavía una función asignada.</th>
                {matriz.proyectos.map((proyecto) => (
                  <td key={proyecto.id}>
                    <button type="button" className="matriz-asignar" onClick={() => abrirProyecto(proyecto.id)}
                      aria-label={`Asignar funciones en ${proyecto.nombre}`}>
                      Asignar funciones <IconAbrir aria-hidden="true" />
                    </button>
                  </td>
                ))}
                <td />
              </tr>
            )}
            {matriz.filas.map((fila) => (
              <tr data-estado={fila.estado} key={fila.responsableId}>
                <th scope="row"><div className="matriz-integrante"><span className="matriz-avatar" aria-hidden="true">{fila.nombre.split(/\s+/).slice(0, 2).map((parte) => parte[0]).join('')}</span><span><strong>{fila.nombre}</strong><small>{ROL_LABEL[fila.rol] ?? 'Cargo por confirmar'}, {fila.proyectos} {fila.proyectos === 1 ? 'proyecto' : 'proyectos'}</small></span></div></th>
                {matriz.proyectos.map((proyecto) => {
                  const celda = fila.celdas.get(proyecto.id);
                  return <td key={proyecto.id}>
                    {celda ? <button type="button" data-tipo={celda.tipo} onClick={() => abrirProyecto(proyecto.id)} aria-label={`Abrir ${proyecto.nombre}; ${fila.nombre}: ${celda.tipo === 'historica' ? 'participó sin función asignada' : celda.funciones.map((funcion) => RESPONSABILIDAD_LABEL[funcion] ?? funcion).join(', ')}`}>
                      {celda.tipo === 'historica' ? <span className="matriz-historica"><IconParticipantes aria-hidden="true" />Histórico</span> : celda.funciones.map((funcion) => <span title={RESPONSABILIDAD_LABEL[funcion] ?? funcion} key={funcion}>{SIGLA[funcion] ?? funcion.slice(0, 2).toUpperCase()}</span>)}
                      <IconAbrir className="matriz-abrir" aria-hidden="true" />
                    </button> : <span className="matriz-vacia" aria-hidden="true">—</span>}
                  </td>;
                })}
                <td><span className="matriz-estado"><i aria-hidden="true" /><strong>{ESTADO[fila.estado]}</strong><small className="tnum">{detalleEstado(fila)}</small></span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Revisión estética 16 dic, punto 12: en el teléfono la matriz se lee
          como tarjetas apiladas, una por proyecto, con las funciones escritas. */}
      <ul className="matriz-tarjetas" aria-label="Funciones por proyecto">
        {matriz.proyectos.map((proyecto) => {
          const personas = matriz.filas
            .map((fila) => ({ fila, celda: fila.celdas.get(proyecto.id) }))
            .filter(({ celda }) => celda);
          return (
            <li key={proyecto.id} className="matriz-tarjeta">
              <button type="button" className="matriz-tarjeta-cabeza" onClick={() => abrirProyecto(proyecto.id)}
                aria-label={`Abrir funciones de ${proyecto.nombre}`}>
                <ProyectoIdentidad proyecto={proyecto} size="compacto" secundario={proyecto.codigo ?? 'S/C'} />
                <IconAbrir className="matriz-abrir" aria-hidden="true" />
              </button>
              {personas.length === 0 ? (
                <p className="matriz-tarjeta-vacia">Nadie tiene todavía una función asignada.</p>
              ) : (
                <ul>
                  {personas.map(({ fila, celda }) => (
                    <li key={fila.responsableId} data-tipo={celda.tipo}>
                      <strong>{fila.nombre}</strong>
                      <span>{celda.tipo === 'historica'
                        ? 'Histórico, sin función asignada'
                        : celda.funciones.map((funcion) => RESPONSABILIDAD_LABEL[funcion] ?? funcion).join(', ')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <footer className="matriz-leyenda">
        {RESPONSABILIDADES_PROYECTO.map((funcion) => <span key={funcion}><b>{SIGLA[funcion]}</b> {RESPONSABILIDAD_LABEL[funcion]}</span>)}
        <span className="is-historica"><IconParticipantes aria-hidden="true" /> Histórico: participó en el proyecto, sin función asignada</span>
        <strong id={overflowHintId}>{hasOverflow ? 'Usa ← → o desplázate horizontalmente para ver todos los proyectos.' : 'Selecciona una celda para abrir la ficha y ajustar sus funciones.'}</strong>
      </footer>
    </div>
  );
}
