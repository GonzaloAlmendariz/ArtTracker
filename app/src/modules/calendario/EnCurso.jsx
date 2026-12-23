// Lo que solo pasa por el día: actividades de varias semanas que no vencen
// hoy. Una línea cada una y plegable, para que no tape lo del día.
import { useState } from 'react';
import { fmtCorto } from '../../lib/domain.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { IconDesplegar } from '../../lib/icons.js';
import { Avatar } from '../../components/ui.jsx';

export default function EnCurso({ data, eventos, abierto: inicial = true, seleccionId, onSelect }) {
  const [abierto, setAbierto] = useState(inicial);
  if (!eventos.length) return null;
  return (
    <details className="cal-encurso" open={abierto} onToggle={(e) => setAbierto(e.currentTarget.open)}>
      <summary>En curso <b className="tnum">{eventos.length}</b><IconDesplegar aria-hidden="true" /></summary>
      <div>
        {eventos.map((evento) => {
          const persona = data.responsables.find((r) => r.id === (evento.quienesIds?.[0] ?? evento.responsableIds?.[0]));
          const proyecto = data.proyectos.find((p) => p.id === evento.proyectoId);
          return (
            <button key={evento.id} type="button" className="cal-encurso-fila fila-tinte" data-destacable={evento.id}
              aria-pressed={evento.id === seleccionId} style={{ '--p-color': colorPintado(evento.color) }}
              title={[evento.titulo, proyecto?.nombre].filter(Boolean).join('\n')} onClick={() => onSelect(evento)}>
              <span><strong>{evento.titulo}</strong>{proyecto && <small>{proyecto.nombre}</small>}
                <time className="tnum" dateTime={evento.fechaFin}>hasta el {fmtCorto(evento.fechaFin)}</time></span>
              {persona ? <Avatar resp={persona} dibujo={false} /> : <i />}
            </button>
          );
        })}
      </div>
    </details>
  );
}
