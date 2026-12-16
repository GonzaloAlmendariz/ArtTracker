import {
  esFinDeSemana, fmtCorto, fmtDiaSemana, fmtLargo, lunesDe, parseISO,
} from '../../lib/domain.js';
import { useStoreOpcional } from '../../lib/store.jsx';

export default function GanttDateHeader({
  meses, semanas, dias, hoy, feriados = null, alcance, proyecto, col,
}) {
  // La semana en curso se resalta para anclar la lectura temporal sin
  // depender únicamente de la línea vertical de hoy.
  const semanaActual = lunesDe(hoy);
  const delEquipo = Boolean(useStoreOpcional()?.vistaDelEquipo);
  return (
    <>
      <div className="gantt-head-row is-meses">
        <div className="gantt-label gantt-corner"><span className="micro-label">Escala temporal</span></div>
        <div className="gantt-track gantt-track-meses">
          {meses.map((mes) => (
            <div key={mes.key} className="gantt-mes" style={{ '--span': mes.span }}>
              <span>{mes.label}</span>
            </div>
          ))}
          <div className="gantt-head-tail is-month" aria-hidden="true"><span>Fin del rango</span></div>
        </div>
      </div>

      <div className="gantt-head-row is-semanas">
        <div className="gantt-label gantt-corner"><span className="micro-label">Semanas</span></div>
        <div className="gantt-track gantt-track-semanas">
          {semanas.map((semana) => (
            <div key={semana.key}
              className={`gantt-semana ${semana.key === semanaActual ? 'is-actual' : ''}`}
              style={{ '--span': semana.span }} title={semana.detalle}>
              {/* D16d: en una semana cortada por el borde del rango el rango de
                  fechas no cabe; se omite (queda en el title) en vez de «…». */}
              <strong>{semana.label}</strong>{semana.span >= 5 && <span>{semana.detalle}</span>}
            </div>
          ))}
          <div className="gantt-head-tail" aria-hidden="true" />
        </div>
      </div>

      <div className="gantt-head-row is-dias">
        <div className="gantt-label gantt-corner">
          <span className="micro-label">{delEquipo ? 'Fases, actividades y productos' : 'Fases, macros, micros y entregables'}</span>
        </div>
        <div className="gantt-track gantt-track-dias">
          {dias.map((dia) => (
            <div key={dia}
              className={`gantt-dia ${esFinDeSemana(dia) ? 'is-finde' : ''} ${feriados?.has(dia) ? 'is-feriado' : ''} ${dia === hoy ? 'is-hoy' : ''} ${parseISO(dia).getDate() === 1 ? 'is-mes-inicio' : ''} ${parseISO(dia).getDay() === 1 ? 'is-lunes' : ''}`}
              title={feriados?.has(dia) ? `Feriado${feriados.get?.(dia) ? `: ${feriados.get(dia)}` : ''}; no se avanza` : undefined}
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
                aria-label="Fecha final del proyecto"
              />
            </>
          )}
          <div className="gantt-head-tail" aria-hidden="true" />
        </div>
      </div>
    </>
  );
}
