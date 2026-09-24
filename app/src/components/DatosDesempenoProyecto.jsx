import * as mut from '../lib/mutators.js';
import { ViewRegion } from './ui.jsx';
import './datos-desempeno-proyecto.css';

const ADENDAS = [
  ['ninguna', 'Sin adenda'], ['alcance', 'Por alcance'], ['plazo', 'Por plazo'],
  ['presupuesto', 'Por presupuesto'], ['equipo', 'Por equipo consultor'], ['otro', 'Otro motivo'],
];

export default function DatosDesempenoProyecto({ proyecto, mutate }) {
  const d = proyecto.desempeno ?? {};
  const upd = (patch) => mutate(mut.updDesempenoProyecto(proyecto.id, patch));
  const plan = Number(d.presupuestoPlan || 0);
  const usado = Number(d.presupuestoUsado || 0);
  const pct = plan > 0 ? Math.round((usado / plan) * 100) : null;

  return (
    <ViewRegion
      eyebrow="Indicadores 14–26"
      title="Contrato y cierre"
      meta={pct != null ? <span className={`chip tnum ${pct > 100 ? 'chip--danger' : pct <= 95 ? 'chip--success' : 'chip--warn'}`}>{pct}% usado</span> : undefined}
      className="desempeno-panel"
      label="Datos de desempeño del proyecto"
    >
      <p className="desempeno-hint">Completa estos datos al cierre para alimentar el Observatorio sin cálculos manuales.</p>
      <div className="desempeno-grid">
        <label>Fecha de cierre real<input type="date" value={d.fechaCierreReal ?? ''} onChange={(e) => upd({ fechaCierreReal: e.target.value })} /></label>
        <label>Uso de imprevistos<select value={d.usoImprevistos ?? ''} onChange={(e) => upd({ usoImprevistos: e.target.value })}><option value="">Por confirmar</option><option value="no">No</option><option value="si">Sí</option></select></label>
        <label>Presupuesto planificado<input type="number" min="0" step="0.01" value={d.presupuestoPlan ?? ''} onChange={(e) => upd({ presupuestoPlan: e.target.value })} placeholder="S/ 0.00" /></label>
        <label>Presupuesto usado<input type="number" min="0" step="0.01" value={d.presupuestoUsado ?? ''} onChange={(e) => upd({ presupuestoUsado: e.target.value })} placeholder="S/ 0.00" /></label>
        <label>Adenda principal<select value={d.adendaMotivo ?? ''} onChange={(e) => upd({ adendaMotivo: e.target.value })}><option value="">Por confirmar</option>{ADENDAS.map(([v, l]) => <option value={v} key={v}>{l}</option>)}</select></label>
        <label>Conformidad<select value={d.conformidadCalificacion ?? ''} onChange={(e) => upd({ conformidadCalificacion: e.target.value })}><option value="">Sin calificar</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} de 5</option>)}</select></label>
        <label>Facturación total<input type="number" min="0" step="0.01" value={d.facturaTotal ?? ''} onChange={(e) => upd({ facturaTotal: e.target.value })} placeholder="S/ 0.00" /></label>
        <label>Monto cobrado<input type="number" min="0" step="0.01" value={d.facturaCobrada ?? ''} onChange={(e) => upd({ facturaCobrada: e.target.value })} placeholder="S/ 0.00" /></label>
        <label className="desempeno-ancho">Cobranza en plazo<select value={d.cobroEnPlazo ?? ''} onChange={(e) => upd({ cobroEnPlazo: e.target.value })}><option value="">Por confirmar</option><option value="si">Sí</option><option value="no">No</option></select></label>
      </div>
    </ViewRegion>
  );
}
