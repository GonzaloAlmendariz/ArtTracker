// Carga por semana: arriba, todo el equipo; debajo, cada persona, en las mismas
// columnas. La caja clara es lo que cabe esa semana y se llena con el color de
// cada proyecto; lo que pasa del borde, sobra. Tocar una celda la lleva al
// detalle de esa persona.
import { useEffect, useRef, useState } from 'react';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import MedidorCarga from '../../components/MedidorCarga.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import { fmtCorto } from '../../lib/domain.js';
import { vaciasAlFinal } from '../../lib/carga-semanas.js';
import { enDias, fmtDias, iconoDeAusencia, palabraDeAusencia, QuienEs } from '../equipo/piezas-equipo.jsx';
import '../../components/lineas-de-proyecto.css';
import './carga-por-semana.css';

const estadoDe = ({ dias, deMas, libres, capacidad, sinTerminar, queda }) => (deMas > 0 ? `${fmtDias(deMas)} de más`
  : sinTerminar > 0 ? `${sinTerminar} sin terminar`
  : capacidad === 0 ? (queda ? 'Terminada' : 'No trabaja')
  : dias === 0 ? 'Libre' : libres > 0 ? `${fmtDias(libres)} ${libres === 1 ? 'libre' : 'libres'}` : 'Completa');
const detalleDe = (partes) => partes.map((p) => `${p.proyecto.nombre}: ${fmtDias(p.dias)}`);

const estadoDelEquipo = ({ total, deMas, conEspacio, capacidad, queda }) => (total > 0 && !(deMas > 0) && conEspacio > 0
  ? `${conEspacio} con espacio` : estadoDe({ dias: total, deMas, capacidad, queda }));

function SemanaEquipo({ c, i, queda, alto, elegida, enfocable, angosta, onElegir }) {
  const estado = estadoDelEquipo({ ...c, queda });
  return (
    <button type="button" className="cps-semana" tabIndex={enfocable ? 0 : -1} data-fila={0} data-columna={i} data-angosta={angosta ? '' : undefined} aria-pressed={elegida} data-sobre={c.deMas > 0 ? '' : undefined} data-semana={c.semana}
      onClick={() => onElegir(c.semana)}
      title={[`${fmtDias(c.total)} ${enDias(c.capacidad, queda)}`, ...detalleDe(c.partes)].join('\n')}
      aria-label={`Todo el equipo, semana del ${fmtCorto(c.semana)}: ${fmtDias(c.total)} ${enDias(c.capacidad, queda)}, ${estado}`}>
      <span className="cps-grafico" aria-hidden="true">
        {c.total > 0 && <span className="cps-total tnum" data-largo={c.capacidad >= 100 ? '' : undefined} style={{ bottom: alto(Math.max(c.total, c.capacidad)) }}><b>{fmtDias(c.total)}</b> <small>{queda ? 'en' : 'de'} {fmtDias(c.capacidad)}</small></span>}
        <span className="cps-capacidad" style={{ height: alto(c.capacidad) }} />
        <span className="cps-lleno" style={{ height: alto(c.total), '--cps-i': i }}>
          {c.partes.map((p) => <i key={p.proyecto.id} style={{ '--p-color': colorPintado(p.proyecto.color), flexGrow: p.dias }} />)}
        </span>
        {c.deMas > 0 && <span className="cps-borde" style={{ bottom: alto(c.capacidad) }} />}
      </span>
      <span className="cps-pie" aria-hidden="true">
        <span className="cps-fecha tnum">{queda ? 'Desde hoy' : fmtCorto(c.semana)}</span>
        <span className="cps-estado tnum">{estado}</span>
      </span>
    </button>
  );
}

// Con muchos proyectos la lista llenaba la pantalla del teléfono antes del
// gráfico: se ven los primeros y el resto se pide.
const A_LA_VISTA = 6;

// Quien no está: la palabra y cuántas actividades tiene en esos días. "13 de 0"
// no decía nada.
function Ausente({ ausencia, actividades }) {
  const Icono = iconoDeAusencia(ausencia.motivo);
  return (
    <span className="cps-ausente" aria-hidden="true">
      <span><Icono /><b>{palabraDeAusencia(ausencia.motivo)}</b></span>
      {actividades > 0 && <small className="tnum">{actividades} <i>{actividades === 1 ? 'actividad' : 'actividades'}</i></small>}
    </span>
  );
}

// `previendo`: las cifras son las de un cambio que se está mirando; las celdas
// que cambian traen `antes`.
export default function CargaPorSemana({ queda = false, previendo = false, columnas, proyectos, tope, filas, orden = '', seleccion, onElegir, onElegirSemana, acciones }) {
  const alto = (dias) => `${(dias / tope) * 100}%`;
  const [todos, setTodos] = useState(false);
  const plegable = proyectos.length > A_LA_VISTA + 2;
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
  // Una sola parada de Tab en la tabla: las flechas cambian de semana y de
  // persona, y Enter abre el detalle.
  const elegidaFila = filas.findIndex((f) => f.persona.id === seleccion?.personaId) + 1;
  const elegidaColumna = Math.max(0, columnas.findIndex((c) => c.semana === seleccion?.semana));
  const sinNada = (f) => f.celdas.every((c) => c.dias === 0 && c.antes === undefined && !c.sinTerminar && c.capacidad > 0);
  const flechas = (e) => {
    const paso = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    const celda = e.target.closest('[data-columna]');
    if (!paso || !celda || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const fila = Math.min(filas.length, Math.max(0, Number(celda.dataset.fila) + paso[0]));
    const columna = Math.min(columnas.length - 1, Math.max(0, (celda.dataset.entera ? Number(tabla.current.dataset.columna ?? 0) : Number(celda.dataset.columna)) + paso[1]));
    tabla.current.dataset.columna = columna;
    (tabla.current.querySelector(`[data-fila="${fila}"][data-columna="${columna}"]`) ?? tabla.current.querySelector(`[data-fila="${fila}"]`))?.focus();
  };
  const angostas = columnas.length - vaciasAlFinal(columnas);
  const anchos = `repeat(${angostas}, minmax(var(--cps-ancha), 1fr))${angostas < columnas.length ? ` repeat(${columnas.length - angostas}, minmax(var(--cps-angosta), 3.25rem))` : ''}`;
  return (
    <section className="cps" data-previendo={previendo ? '' : undefined} aria-labelledby="carga-semana-titulo">
      <header>
        <h2 id="carga-semana-titulo" className="section-title">Carga por semana</h2>
        <div className="cps-acciones">{acciones}</div>
        <ul className="cps-proyectos">
          {(plegable && !todos ? proyectos.slice(0, A_LA_VISTA) : proyectos).map((p) => <li key={p.id} style={{ '--p-color': colorPintado(p.color) }}><i aria-hidden="true" /><IconoProyecto proyecto={p} size="micro" />{p.nombre}</li>)}
          {plegable && <li><button type="button" className="lin-accion" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : `Ver ${proyectos.length - A_LA_VISTA} proyectos más`}</button></li>}
        </ul>
      </header>
      <div className="cps-tabla" ref={tabla} onKeyDown={flechas} style={{ '--cps-n': columnas.length, '--cps-anchos': anchos }}>
        <Reacomodo clave={orden} raiz={tabla} piezas="[data-pieza]" />
        <div className="cps-fila cps-equipo">
          <span className="cps-fijo"><strong>Todo el equipo</strong></span>
          {columnas.map((c, i) => <SemanaEquipo key={c.semana} c={c} i={i} queda={queda && i === 0} alto={alto} angosta={i >= angostas} enfocable={elegidaFila === 0 && i === elegidaColumna} elegida={c.semana === seleccion?.semana} onElegir={onElegirSemana} />)}
        </div>
        {filas.map(({ persona, celdas }, f) => (
          <div key={persona.id} data-pieza={persona.id} className="cps-fila" role="group" aria-label={persona.nombre}>
            <span className="cps-fijo"><QuienEs persona={persona} /></span>
            {sinNada({ celdas }) ? (
              <button type="button" className="cps-celda cps-sin-nada" tabIndex={elegidaFila === f + 1 ? 0 : -1} data-fila={f + 1} data-columna={0} data-entera="1" aria-pressed={elegidaFila === f + 1}
                onClick={() => onElegir({ personaId: persona.id, semana: columnas[elegidaColumna].semana })}>Sin actividades</button>
            ) : celdas.map((c, i) => {
              const elegida = seleccion?.personaId === persona.id && seleccion?.semana === c.semana;
              const cuantas = c.actividades === 1 ? '1 actividad' : `${c.actividades} actividades`;
              const lectura = c.ausencia ? [c.ausencia.motivo || 'No está', c.actividades > 0 && `${cuantas} en esos días`].filter(Boolean).join(', ')
                : `${fmtDias(c.dias)} ${enDias(c.capacidad, c.queda)}, ${estadoDe({ ...c, libres: Math.round((c.capacidad - c.dias) * 10) / 10 })}`;
              return (
                <button key={c.semana} type="button" className="cps-celda" tabIndex={elegida ? 0 : -1} data-fila={f + 1} data-columna={i} data-angosta={i >= angostas ? '' : undefined} aria-pressed={elegida}
                  data-sobre={c.deMas > 0 && !c.ausencia ? '' : undefined} data-vacia={c.dias === 0 ? '' : undefined}
                  onClick={() => onElegir({ personaId: persona.id, semana: c.semana })}
                  data-cambia={c.antes === undefined ? undefined : ''} data-ausente={c.ausencia ? '' : undefined}
                  title={[lectura, ...detalleDe(c.partes)].join('\n')}
                  aria-label={`${persona.nombre}, semana del ${fmtCorto(c.semana)}: ${lectura}`}>
                  {c.ausencia ? <Ausente ausencia={c.ausencia} actividades={c.actividades} /> : <><span className="tnum" aria-hidden="true">{c.dias > 0 && <><b>{fmtDias(c.dias)}</b> <small>{c.queda ? 'en' : 'de'} {fmtDias(c.capacidad)}</small></>}</span>
                  <MedidorCarga partes={c.partes} dias={c.dias} capacidad={c.capacidad} /></>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
