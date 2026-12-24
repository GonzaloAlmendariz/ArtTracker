// Carga por semana: arriba, todo el equipo; debajo, cada persona, en las mismas
// columnas. La caja clara es lo que cabe esa semana y se llena con el color de
// cada proyecto; lo que pasa del borde, sobra. Tocar una celda la lleva al
// detalle de esa persona.
import { useEffect, useRef } from 'react';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import MedidorCarga from '../../components/MedidorCarga.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import { fmtCorto } from '../../lib/domain.js';
import { fmtDias, QuienEs } from '../equipo/piezas-equipo.jsx';
import './carga-por-semana.css';

const estadoDe = ({ dias, deMas, libres, capacidad, sinTerminar }) => (deMas > 0 ? `${fmtDias(deMas)} de más`
  : sinTerminar > 0 ? `${sinTerminar} sin terminar`
  : capacidad === 0 ? 'No trabaja'
  : dias === 0 ? 'Libre' : libres > 0 ? `${fmtDias(libres)} ${libres === 1 ? 'libre' : 'libres'}` : 'Completa');
const detalleDe = (partes) => partes.map((p) => `${p.proyecto.nombre}: ${fmtDias(p.dias)}`);

function SemanaEquipo({ c, i, alto, elegida, onElegir }) {
  const estado = estadoDe({ ...c, dias: c.total });
  return (
    <button type="button" className="cps-semana" aria-pressed={elegida} data-sobre={c.deMas > 0 ? '' : undefined} data-semana={c.semana}
      onClick={() => onElegir(c.semana)}
      title={[`${fmtDias(c.total)} de ${fmtDias(c.capacidad)} días`, ...detalleDe(c.partes)].join('\n')}
      aria-label={`Todo el equipo, semana del ${fmtCorto(c.semana)}: ${fmtDias(c.total)} de ${fmtDias(c.capacidad)} días, ${estado}`}>
      <span className="cps-grafico" aria-hidden="true">
        {c.total > 0 && <span className="cps-total tnum" style={{ bottom: alto(Math.max(c.total, c.capacidad)) }}><b>{fmtDias(c.total)}</b> <small>de {fmtDias(c.capacidad)}</small></span>}
        <span className="cps-capacidad" style={{ height: alto(c.capacidad) }} />
        <span className="cps-lleno" style={{ height: alto(c.total), '--cps-i': i }}>
          {c.partes.map((p) => <i key={p.proyecto.id} style={{ '--p-color': colorPintado(p.proyecto.color), flexGrow: p.dias }} />)}
        </span>
        {c.deMas > 0 && <span className="cps-borde" style={{ bottom: alto(c.capacidad) }} />}
      </span>
      <span className="cps-pie" aria-hidden="true">
        <span className="cps-fecha tnum">{fmtCorto(c.semana)}</span>
        <span className="cps-estado tnum">{estado}</span>
      </span>
    </button>
  );
}

export default function CargaPorSemana({ columnas, proyectos, tope, filas, seleccion, onElegir, onElegirSemana, acciones }) {
  const alto = (dias) => `${(dias / tope) * 100}%`;
  // La semana elegida queda a la vista cuando no entran todas.
  const tabla = useRef(null);
  useEffect(() => {
    const caja = tabla.current;
    const cabeza = caja?.querySelector(`[data-semana="${seleccion?.semana}"]`);
    if (!cabeza || caja.scrollWidth <= caja.clientWidth) return;
    const fija = caja.querySelector('.cps-fijo')?.offsetWidth ?? 0;
    const izquierda = cabeza.offsetLeft - fija;
    if (izquierda >= caja.scrollLeft && cabeza.offsetLeft + cabeza.offsetWidth <= caja.scrollLeft + caja.clientWidth) return;
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    caja.scrollTo({ left: izquierda, behavior: quieto ? 'auto' : 'smooth' });
  }, [seleccion?.semana, columnas.length]);
  return (
    <section className="cps" aria-labelledby="carga-semana-titulo">
      <header>
        <h2 id="carga-semana-titulo" className="section-title">Carga por semana</h2>
        <div className="cps-acciones">{acciones}</div>
        <ul className="cps-proyectos">
          {proyectos.map((p) => <li key={p.id} style={{ '--p-color': colorPintado(p.color) }}><i aria-hidden="true" /><IconoProyecto proyecto={p} size="micro" />{p.nombre}</li>)}
        </ul>
      </header>
      <div className="cps-tabla" ref={tabla} style={{ '--cps-n': columnas.length }}>
        <div className="cps-fila cps-equipo">
          <span className="cps-fijo"><strong>Todo el equipo</strong></span>
          {columnas.map((c, i) => <SemanaEquipo key={c.semana} c={c} i={i} alto={alto} elegida={c.semana === seleccion?.semana} onElegir={onElegirSemana} />)}
        </div>
        {filas.map(({ persona, celdas }) => (
          <div key={persona.id} className="cps-fila" role="group" aria-label={persona.nombre}>
            <span className="cps-fijo"><QuienEs persona={persona} /></span>
            {celdas.map((c) => {
              const elegida = seleccion?.personaId === persona.id && seleccion?.semana === c.semana;
              const estado = estadoDe({ ...c, libres: Math.round((c.capacidad - c.dias) * 10) / 10 });
              return (
                <button key={c.semana} type="button" className="cps-celda" aria-pressed={elegida}
                  data-sobre={c.deMas > 0 ? '' : undefined} data-vacia={c.dias === 0 ? '' : undefined}
                  onClick={() => onElegir({ personaId: persona.id, semana: c.semana })}
                  title={[`${fmtDias(c.dias)} de ${fmtDias(c.capacidad)} días, ${estado}`, ...detalleDe(c.partes)].join('\n')}
                  aria-label={`${persona.nombre}, semana del ${fmtCorto(c.semana)}: ${fmtDias(c.dias)} de ${fmtDias(c.capacidad)} días, ${estado}`}>
                  <span className="tnum" aria-hidden="true">{c.dias > 0 && <><b>{fmtDias(c.dias)}</b> <small>de {fmtDias(c.capacidad)}</small></>}</span>
                  <MedidorCarga partes={c.partes} dias={c.dias} capacidad={c.capacidad} />
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
