// Carga por semana: cada columna es lo que el equipo puede hacer esa semana y se
// llena con lo que ya tiene, en el color de cada proyecto. Lo que pasa del borde
// es lo que sobra. Debajo, cuánto sobra o queda libre y quién va pasado. Tocar
// una semana la lleva al mapa por día.
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { Avatar } from '../../components/ui.jsx';
import { capacidadDisponibleDias, capacidadEfectivaPorSemana } from '../../lib/capacity-planning.js';
import { semanasDeCarga } from '../../lib/carga-semanas.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { fmtCorto } from '../../lib/domain.js';
import './carga-por-semana.css';

const fmtDias = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','));

export default function CargaPorSemana({ responsables, semanas, matriz, datos, semanaActual, onSemana }) {
  const { columnas, proyectos, tope } = semanasDeCarga({
    semanas, matriz, responsables, proyectos: datos.proyectos,
    capacidad: capacidadEfectivaPorSemana(datos, responsables, semanas),
    capacidadDe: (id, semana) => capacidadDisponibleDias(datos, id, semana),
  });
  const alto = (dias) => `${(dias / tope) * 100}%`;
  return (
    <section className="cps" aria-labelledby="capacity-forecast-title">
      <header>
        <h2 id="capacity-forecast-title" className="section-title">Carga por semana</h2>
        <ul className="cps-proyectos">
          {proyectos.map((p) => <li key={p.id} style={{ '--p-color': colorPintado(p.color) }}><i aria-hidden="true" /><IconoProyecto proyecto={p} size="micro" />{p.nombre}</li>)}
        </ul>
      </header>
      <div className="cps-columnas" data-muchas={columnas.length > 8 ? '' : undefined} style={{ '--cps-n': columnas.length }}>
        {columnas.map((c, i) => {
          const estado = c.deMas > 0 ? `${fmtDias(c.deMas)} de más` : c.total === 0 ? 'Libre' : c.libres > 0 ? `${fmtDias(c.libres)} ${c.libres === 1 ? 'libre' : 'libres'}` : 'Completa';
          const pasados = c.pasados.map((p) => p.nombre);
          return (
            <button key={c.semana} type="button" className="cps-semana" aria-pressed={c.semana === semanaActual} data-sobre={c.deMas > 0 ? '' : undefined}
              onClick={() => onSemana(c.semana)}
              title={[`${fmtDias(c.total)} de ${fmtDias(c.capacidad)} días`, ...c.partes.map((p) => `${p.proyecto.nombre}: ${fmtDias(p.dias)}`)].join('\n')}
              aria-label={`Semana del ${fmtCorto(c.semana)}: ${fmtDias(c.total)} de ${fmtDias(c.capacidad)} días, ${estado}.${pasados.length ? ` Con carga de más: ${pasados.join(', ')}.` : ''}`}>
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
                <span className="cps-pasados">
                  {c.pasados.slice(0, 3).map((p) => <Avatar key={p.id} resp={p} title={`${p.nombre}, con carga de más`} />)}
                  {c.pasados.length > 3 && <small className="tnum">+{c.pasados.length - 3}</small>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
