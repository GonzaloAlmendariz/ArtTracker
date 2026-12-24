import {
  esFinDeSemana, fmtCorto, fmtDiaSemana, fmtLargo, lunesDe, parseISO,
} from '../../lib/domain.js';
import { textoDePeriodo } from '../../lib/periodos.js';
import { useStoreOpcional } from '../../lib/store.jsx';

export default function GanttDateHeader({
  meses, semanas, periodos = [], dias, hoy, feriados = null, alcance, proyecto, col, diaW = 0, diaElegido = null, onElegirDia = null,
}) {
  // Un mes o una semana con pocos días al borde del rango no tiene ancho para
  // su nombre: se abrevia («Nov») o se omite, en vez de quedar cortado («NO»,
  // «50»). El nombre completo sigue en el title.
  const anchoDe = (span) => (diaW ? span * diaW : Infinity);
  const nombreMes = (mes) => {
    const ancho = anchoDe(mes.span);
    if (ancho >= mes.label.length * 8 + 16) return mes.label;
    if (ancho >= 44) return mes.label.slice(0, 3);
    return null;
  };
  // La semana en curso se resalta para anclar la lectura temporal sin
  // depender únicamente de la línea vertical de hoy.
  const semanaActual = lunesDe(hoy);
  const delEquipo = Boolean(useStoreOpcional()?.vistaDelEquipo);
  return (
    <>
      <div className="gantt-head-row is-meses">
        {/* Esquinas de mes y semana sin rótulo (18 dic): la escala se lee sola. */}
        <div className="gantt-label gantt-corner" aria-hidden="true" />
        <div className="gantt-track gantt-track-meses">
          {meses.map((mes) => (
            <div key={mes.key} className="gantt-mes" style={{ '--span': mes.span }} title={mes.label}>
              {nombreMes(mes) && <span>{nombreMes(mes)}</span>}
            </div>
          ))}
          {/* El nombre de un periodo, sobre sus días; hasta donde empieza el siguiente. */}
          {periodos.map((p, i) => (
            <span key={p.id} className="gantt-periodo-nombre" title={`${p.nombre}, ${textoDePeriodo(p, fmtCorto)}`}
              style={{ '--col': p.col, '--span': p.span ?? 1, '--hasta': (periodos[i + 1]?.col ?? dias.length) - p.col }}><span>{p.nombre}</span></span>
          ))}
          <div className="gantt-head-tail is-month" aria-hidden="true"><span>Fin del rango</span></div>
        </div>
      </div>

      <div className="gantt-head-row is-semanas">
        <div className="gantt-label gantt-corner" aria-hidden="true" />
        <div className="gantt-track gantt-track-semanas">
          {semanas.map((semana) => (
            <div key={semana.key}
              className={`gantt-semana ${semana.key === semanaActual ? 'is-actual' : ''}`}
              style={{ '--span': semana.span }} title={semana.detalle}>
              {/* D16d: en una semana cortada por el borde del rango el rango de
                  fechas no cabe; se omite (queda en el title) en vez de «…». */}
              <span className="gantt-semana-texto">
                {anchoDe(semana.span) >= 52 && <strong>{semana.label}</strong>}{semana.span >= 5 && <span>{semana.detalle}</span>}
              </span>
            </div>
          ))}
          <div className="gantt-head-tail" aria-hidden="true" />
        </div>
      </div>

      <div className="gantt-head-row is-dias">
        <div className="gantt-label gantt-corner">
          <span className="micro-label gantt-corner-largo">{delEquipo ? 'Fases, actividades y productos' : 'Fases, macros, micros y entregables'}</span>
          <span className="micro-label gantt-corner-corto" aria-hidden="true">Actividades</span>
        </div>
        <div className="gantt-track gantt-track-dias">
          {dias.map((dia) => (
            <div key={dia}
              className={`gantt-dia ${esFinDeSemana(dia) ? 'is-finde' : ''} ${feriados?.has(dia) ? 'is-feriado' : ''} ${dia === hoy ? 'is-hoy' : ''} ${parseISO(dia).getDate() === 1 ? 'is-mes-inicio' : ''} ${parseISO(dia).getDay() === 1 ? 'is-lunes' : ''} ${dia === diaElegido ? 'is-elegido' : ''}`}
              onClick={onElegirDia ? () => onElegirDia(dia === diaElegido ? null : dia) : undefined}
              title={feriados?.has(dia) ? `Feriado${feriados.get?.(dia) ? `: ${feriados.get(dia)}` : ''}, sin avance` : undefined}
              aria-label={feriados?.has(dia) ? `${fmtLargo(dia)}, feriado${feriados.get?.(dia) ? `: ${feriados.get(dia)}` : ''}` : fmtLargo(dia)}>
              <span>{fmtDiaSemana(dia)}</span>
              <strong className="tnum">{parseISO(dia).getDate()}</strong>
            </div>
          ))}
          {alcance === 'proyecto' && proyecto?.deadline && (
            <>
              <div
                className={`gantt-deadline ${proyecto.deadline < hoy ? 'is-vencido' : ''}`}
                style={{ '--col': col(proyecto.deadline) }}
                title={`Fecha final del proyecto: ${fmtCorto(proyecto.deadline)}`}
                role="img"
                aria-label={`Fecha final del proyecto: ${fmtCorto(proyecto.deadline)}`}
              />
            </>
          )}
          <div className="gantt-head-tail" aria-hidden="true" />
        </div>
      </div>
    </>
  );
}
