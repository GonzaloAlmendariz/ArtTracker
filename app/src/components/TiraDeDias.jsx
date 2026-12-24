import CifraViva from './CifraViva.jsx';
import { colorPintado } from '../lib/colorProyecto.js';
import { nombreCortoFeriado } from '../lib/feriados-peru.js';
import './tira-de-dias.css';

const MAX_MARCAS = 4;

// Los días que vienen, cada uno con cuánto tiene y una marca del color de cada
// proyecto (22 dic 2026). Tocar un día filtra la lista; otra vez, la muestra
// entera. Las celdas salen de lib/tira-dias.js.
export default function TiraDeDias({ celdas, elegida = null, onElegir, colorDe, label }) {
  return (
    <div className="tira-dias" role="group" aria-label={label} data-filtrada={elegida ? '' : undefined}>
      {celdas.map((c) => (
        <button
          key={c.id}
          type="button"
          className="tira-dia"
          aria-pressed={elegida === c.id}
          aria-label={`${c.titulo}: ${c.valor}${c.feriado ? `, feriado: ${c.feriado}` : ''}`}
          disabled={!c.valor}
          title={c.feriado ? `Feriado: ${c.feriado}` : undefined}
          data-celda={c.id}
          data-dia={/^\d{4}-/.test(c.id) ? '' : undefined}
          data-feriado={c.feriado ? '' : undefined}
          data-tono={c.valor ? c.tono : undefined}
          onClick={() => onElegir(elegida === c.id ? null : c.id)}
        >
          <span className="tira-dia-valor tnum">{c.valor ? <CifraViva valor={c.valor} /> : <i className="tira-dia-punto" aria-hidden="true" />}</span>
          <span className="tira-dia-nombre">{c.etiqueta}</span>
          <span className="tira-dia-marcas" aria-hidden="true">
            {c.proyectos.slice(0, MAX_MARCAS).map((id) => <i key={id} style={{ '--p-color': colorPintado(colorDe(id) ?? 'var(--primary)') }} />)}
          </span>
          {c.feriado && <span className="tira-dia-feriado">{nombreCortoFeriado(c.feriado)}</span>}
        </button>
      ))}
    </div>
  );
}
