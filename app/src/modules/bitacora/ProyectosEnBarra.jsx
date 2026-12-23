// Los proyectos en la barra de la Bitácora: "Todos" y uno por uno, con su icono.
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import './escribir/escribir.css';

export const conColor = (proyecto) => ({ '--p-color': colorPintado(proyecto?.color ?? 'var(--primary)') });

export default function ProyectosEnBarra({ proyectos, elegido, alElegir }) {
  if (proyectos.length < 2) return null;
  return (
    <div className="np-proyectos" role="group" aria-label="Proyecto">
      <button type="button" className="np-proyecto" aria-pressed={!elegido} style={conColor(null)} onClick={() => alElegir(null)}><span>Todos</span></button>
      {proyectos.map((p) => (
        <button key={p.id} type="button" className="np-proyecto" aria-pressed={p.id === elegido} title={p.nombre} style={conColor(p)} onClick={() => alElegir(p.id)}>
          <IconoProyecto proyecto={p} size="compacto" /><span>{p.codigo || p.nombre}</span>
        </button>
      ))}
    </div>
  );
}
