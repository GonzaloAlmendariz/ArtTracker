// Fechas › Vista de árbol › Bosque (dueño, 20 dic): todos los proyectos en
// marcha uno al lado del otro sobre la misma regla de días. Tocar un día lo
// marca de borde a borde en todos los árboles y lista lo que pasa en él.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fmtCorto } from '../../lib/domain.js';
import { bosqueDeProyectos, enElDia } from '../../lib/bosque.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { IconCerrar } from '../../lib/icons.js';

const rango = (a, b) => (a === b ? fmtCorto(a) : `${fmtCorto(a)} al ${fmtCorto(b)}`);
const mesCorto = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { month: 'short' }).replace('.', '').toUpperCase();
// «DIC 2026»: con el año entero no se confunde con un día («FEB 27»).
const mesConAnio = (iso) => `${mesCorto(iso)} ${iso.slice(0, 4)}`;
const diaLargo = (fecha) => {
  const t = new Date(`${fecha}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export default function Bosque({ data, hoy, onAbrirProyecto }) {
  const lienzoRef = useRef(null);
  // Las columnas de nombres se reparten el ancho de la vista.
  const [anchoVisible, setAnchoVisible] = useState(0);
  useLayoutEffect(() => {
    const l = lienzoRef.current;
    if (!l || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setAnchoVisible(Math.round(l.clientWidth / 10) * 10));
    ro.observe(l);
    return () => ro.disconnect();
  }, []);
  const bosque = useMemo(() => bosqueDeProyectos(data, { hoy, pxDia: 12, anchoVisible }), [data, hoy, anchoVisible]);
  const [elegido, setElegido] = useState(null);
  useLayoutEffect(() => {
    const l = lienzoRef.current;
    if (!l || bosque.vacio) return;
    l.scrollTop = Math.max(0, (bosque.hoy?.y ?? 0) - l.clientHeight * 0.7);
  }, [bosque.vacio]); // eslint-disable-line react-hooks/exhaustive-deps
  if (bosque.vacio) return null;
  const { regla, pxDia } = bosque;
  const elegirDia = (fecha) => setElegido((a) => (a?.kind === 'dia' && a.inicio === fecha ? null
    : { kind: 'dia', inicio: fecha, fin: fecha, nombre: diaLargo(fecha), grupos: enElDia(bosque, fecha) }));
  const elegirMacro = (c, r) => (event) => { event.stopPropagation(); setElegido({ ...r, proyecto: c.proyecto }); };
  const franja = elegido?.inicio ? { top: bosque.y(elegido.fin ?? elegido.inicio), alto: bosque.y(elegido.inicio) - bosque.y(elegido.fin ?? elegido.inicio) + pxDia } : null;

  return (
    <div className="ramas-marco bosque-marco" style={{ '--ramas-color': '#5B4B8A', '--ramas-regla-ancho': `${regla}px` }}>
      <div className="ramas-lienzo bosque-lienzo" ref={lienzoRef} onClick={() => setElegido(null)}>
        <div className="bosque-cabezas" style={{ width: bosque.ancho }}>
          <span className="bosque-cabeza-regla" style={{ width: regla }} />
          {bosque.columnas.map((c) => (
            <button key={c.proyecto.id} type="button" className="bosque-cabeza" title={c.proyecto.nombre} style={{ left: c.x, width: c.ancho, paddingLeft: c.troncoX - c.x - 3, '--ramas-color': colorPintado(c.proyecto.color ?? '#134E4A') }}
              onClick={(e) => { e.stopPropagation(); onAbrirProyecto?.(c.proyecto.id); }}>
              <strong>{c.proyecto.nombre}</strong>
              <span>{rango(c.inicio, c.fin)} · {c.ramas.length} {c.ramas.length === 1 ? 'macro' : 'macros'}</span>
            </button>
          ))}
        </div>
        <div className="ramas-contenido bosque-contenido" style={{ width: bosque.ancho }}>
          <svg className="ramas-svg-regla" width={regla} height={bosque.alto} aria-hidden="true">
            <g className="ramas-regla">
              <rect className="ramas-regla-fondo" x="0" y="0" width={regla} height={bosque.alto} />
              {bosque.dias.filter((d) => d.finde).map((d) => <rect key={`f${d.fecha}`} className="ramas-regla-finde" x="0" y={d.y} width={regla} height={pxDia} />)}
              {franja && (
                <g className="ramas-regla-elegido">
                  <rect x="0" width={regla} y={franja.top} height={franja.alto} />
                  <line x1="0" x2={regla} y1={franja.top + 0.75} y2={franja.top + 0.75} />
                  <line x1="0" x2={regla} y1={franja.top + franja.alto - 0.75} y2={franja.top + franja.alto - 0.75} />
                </g>
              )}
              {bosque.dias.map((d) => (
                <rect key={`z${d.fecha}`} className="ramas-regla-zona" x="0" y={d.y} width={regla} height={pxDia}
                  onClick={(e) => { e.stopPropagation(); elegirDia(d.fecha); }} />
              ))}
              {bosque.dias.map((d) => (
                <line key={`t${d.fecha}`} className={`ramas-regla-marca ${d.lunes ? 'es-lunes' : ''}`.trim()} x1={regla - (d.lunes ? 10 : 5)} x2={regla} y1={d.y + pxDia} y2={d.y + pxDia} />
              ))}
              {bosque.dias.filter((d) => d.lunes && !(bosque.hoy && Math.abs(d.y + pxDia / 2 - bosque.hoy.y) < 16) && !bosque.meses.some((m) => Math.abs(m.y - 5 - (d.y + pxDia / 2)) < 14)).map((d) => (
                <text key={`n${d.fecha}`} className="ramas-regla-dia es-lunes" x={regla - 13} y={d.y + pxDia / 2 + 3.5} textAnchor="end">{`${d.corto} ${d.numero}`}</text>
              ))}
              {bosque.meses.map((m) => (
                <g key={m.fecha} className="ramas-mes"><line x1="0" x2={regla} y1={m.y} y2={m.y} /><text x="6" y={m.y - 5}>{mesConAnio(m.fecha)}</text></g>
              ))}
              {bosque.hoy && (
                <g className="ramas-hoy">
                  <rect x="4" y={bosque.hoy.y - 10} width={regla - 8} height="20" rx="10" />
                  <text x={regla / 2} y={bosque.hoy.y + 4} textAnchor="middle">{`Hoy ${Number(bosque.hoy.fecha.slice(8, 10))}`}</text>
                </g>
              )}
              <line className="ramas-regla-borde" x1={regla} x2={regla} y1="0" y2={bosque.alto} />
            </g>
          </svg>
          <svg className="ramas-svg bosque-svg" style={{ marginLeft: -regla }} width={bosque.ancho} height={bosque.alto}
            role="group" aria-label="Todos los proyectos en marcha sobre la misma regla de días">
            {bosque.lunes.map((l) => <line key={l.fecha} className="ramas-semana" x1={regla} x2={bosque.ancho} y1={l.y} y2={l.y} />)}
            {bosque.meses.map((m) => <g key={m.fecha} className="ramas-mes"><line x1={regla} x2={bosque.ancho} y1={m.y} y2={m.y} /></g>)}
            {bosque.hoy && <line className="ramas-hoy-linea" x1="0" x2={bosque.ancho} y1={bosque.hoy.y} y2={bosque.hoy.y} />}
            {bosque.columnas.map((c) => {
              const color = colorPintado(c.proyecto.color ?? '#134E4A');
              return (
                <g key={c.proyecto.id} className="bosque-arbol" style={{ '--ramas-color': color }}>
                  {/* Cada árbol en su claro: un tono apenas visible separa un proyecto del siguiente. */}
                  <rect className="bosque-claro" x={c.x} y="0" width={c.ancho} height={bosque.alto} />
                  {c.ramas.map((r) => {
                    const clase = `${r.estado === 'hecha' ? 'es-hecha' : ''} ${elegido?.id === r.id ? 'is-elegida' : ''}`.trim();
                    return (
                      <g key={r.id} className={`bosque-rama ${clase}`.trim()}
                        role="button" tabIndex={0} aria-label={`${r.nombre}, ${rango(r.inicio, r.fin)}, ${c.proyecto.nombre}`}
                        onClick={elegirMacro(c, r)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') elegirMacro(c, r)(e); }}>
                        <path className="bosque-guia" d={r.guia} />
                        <path className="bosque-rama-trazo" d={r.d} />
                        <path className="bosque-rama-zona" d={r.d} />
                        {r.puntos.map((p) => (p.entrega
                          ? <rect key={p.id} className="bosque-punto es-entrega" x={r.x - 3.5} y={p.y - 3.5} width="7" height="7" transform={`rotate(45 ${r.x} ${p.y})`} />
                          : <circle key={p.id} className="bosque-punto" cx={r.x} cy={p.y} r="2.6" />))}
                        {/* El nombre en la columna de la derecha, con sus fechas debajo. */}
                        <rect className="bosque-nombre-zona" x={r.etiqueta.x - 4} y={r.etiqueta.top - 2} width={c.x + c.ancho - r.etiqueta.x - 8} height={r.etiqueta.lineas.length * 14 + 16} rx="6" />
                        <text className="bosque-rama-nombre" x={r.etiqueta.x} y={r.etiqueta.top + 10}>
                          {r.etiqueta.lineas.map((l, i) => <tspan key={i} x={r.etiqueta.x} dy={i ? 14 : 0}>{l}</tspan>)}
                        </text>
                        <text className="bosque-rama-fecha" x={r.etiqueta.x} y={r.etiqueta.top + r.etiqueta.lineas.length * 14 + 9}>{r.etiqueta.fecha}</text>
                      </g>
                    );
                  })}
                  {c.tramos.map((t) => (
                    <rect key={t.id} className={`bosque-tramo ${t.indice % 2 ? 'es-impar' : 'es-par'}`} x={c.troncoX - 3} y={t.yCopa + 1.5} width="6" height={Math.max(3, t.yBase - t.yCopa - 3)} rx="3">
                      <title>{`Fase ${t.nombre}, ${rango(t.inicio, t.fin)}`}</title>
                    </rect>
                  ))}
                  {c.final && <circle className="ramas-final" cx={c.troncoX} cy={c.final.y} r="5" />}
                  {c.sueltas.map((p) => (p.entrega
                    ? <rect key={`s:${p.id}`} className="bosque-punto es-entrega" x={c.troncoX - 3.5} y={p.y - 3.5} width="7" height="7" transform={`rotate(45 ${c.troncoX} ${p.y})`}><title>{p.nombre}</title></rect>
                    : <circle key={`s:${p.id}`} className="bosque-punto" cx={c.troncoX} cy={p.y} r="3"><title>{p.nombre}</title></circle>))}
                </g>
              );
            })}
          </svg>
          {franja && <div className="ramas-franja-dias" aria-hidden="true" style={{ left: regla, width: bosque.ancho - regla, top: franja.top, height: franja.alto }} />}
        </div>
      </div>
      {elegido && (
        <aside className="ramas-detalle" aria-label="Detalle">
          <header>
            <span className="ramas-detalle-tipo">{elegido.kind === 'dia' ? 'Día' : 'Macro'}</span>
            <button type="button" className="icon-btn" onClick={() => setElegido(null)} aria-label="Cerrar detalle"><IconCerrar aria-hidden="true" /></button>
          </header>
          {elegido.proyecto && <p className="ramas-detalle-macro">{elegido.proyecto.nombre}</p>}
          <h2>{elegido.nombre}</h2>
          {elegido.kind === 'dia' ? (
            <section className="ramas-detalle-micros es-dia">
              {!elegido.grupos.length && <h3>Nada del plan cae en este día</h3>}
              {elegido.grupos.map((g) => (
                <div key={g.proyecto.id} className="bosque-detalle-grupo" style={{ '--ramas-color': colorPintado(g.proyecto.color ?? '#134E4A') }}>
                  <h3>{g.proyecto.nombre}</h3>
                  <ol>
                    {g.piezas.flatMap(({ macro, puntos }) => [
                      macro && <li key={`m:${macro.id}`}><button type="button" onClick={(e) => { e.stopPropagation(); setElegido({ ...macro, proyecto: g.proyecto }); }}>
                        <time>{rango(macro.inicio, macro.fin)}</time><span className="ramas-detalle-micro-nombre es-macro">{macro.nombre}</span>
                        <small>{['macro', macro.quienes?.join(' y ')].filter(Boolean).join(' · ')}</small>
                      </button></li>,
                      ...puntos.map((p) => (
                        <li key={p.id}><button type="button" onClick={(e) => e.stopPropagation()}>
                          <time>{rango(p.inicio, p.fin)}</time><span className="ramas-detalle-micro-nombre">{p.nombre}</span>
                          <small>{[p.quienes?.join(' y '), p.entrega && 'entrega'].filter(Boolean).join(' · ')}</small>
                        </button></li>
                      )),
                    ])}
                  </ol>
                </div>
              ))}
            </section>
          ) : (
            <dl>
              <div><dt>Cuándo</dt><dd>{rango(elegido.inicio, elegido.fin)}</dd></div>
              {elegido.quienes?.length > 0 && <div><dt>Quién</dt><dd>{elegido.quienes.join(' y ')}</dd></div>}
              <div><dt>Micros</dt><dd>{elegido.puntos?.length ?? 0}</dd></div>
            </dl>
          )}
        </aside>
      )}
    </div>
  );
}
