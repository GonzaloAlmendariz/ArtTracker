// «Propuesta económica» en la ficha (solo lectura): lo ofertado al cliente y
// su recorrido hasta lo facturado, un paso por fila. Los montos se registran
// en Presupuesto (ofertado, partidas) y en Datos de cierre (facturación).
import { useMemo } from 'react';
import { fmtCorto } from '../../lib/domain.js';
import { lineaEconomica } from '../../lib/propuesta-economica.js';
import { QuietAction, ViewRegion } from '../../components/ui.jsx';

// Montos completos: «S/ 185 K» se presta a confusión.
const dinero = (valor, moneda) => new Intl.NumberFormat('es-PE', {
  style: 'currency', currency: moneda, maximumFractionDigits: 0,
}).format(valor);

const porcentaje = (parte, total) => (total > 0 ? Math.round((parte / total) * 100) : null);

function detallePaso(paso, pasos, moneda) {
  const [ofertado, asignado] = pasos;
  if (paso.id === 'asignado' && paso.monto != null && ofertado.monto) {
    const pct = porcentaje(paso.monto, ofertado.monto);
    return `${pct} % de lo ofertado`;
  }
  if (paso.id === 'ejecutado' && paso.monto != null && asignado.monto) {
    return `${porcentaje(paso.monto, asignado.monto)} % de lo asignado`;
  }
  if (paso.id === 'facturado' && paso.cobrado != null) return `Cobrado ${dinero(paso.cobrado, moneda)}`;
  return null;
}

const PENDIENTE = {
  ofertado: 'Sin registrar',
  asignado: 'Sin partidas',
  ejecutado: 'Sin gastos',
  facturado: 'Al cierre',
};

export default function PropuestaEconomicaFicha({ data, proyecto, onNavegar }) {
  const linea = useMemo(() => lineaEconomica(data, proyecto), [data, proyecto]);
  const { propuesta, pasos, moneda } = linea;
  const vacia = pasos.every((paso) => paso.monto == null);
  const meta = propuesta.fechaPresentacion
    ? `Presentada ${fmtCorto(propuesta.fechaPresentacion)}`
    : propuesta.fechaLimitePropuesta ? `Plazo ${fmtCorto(propuesta.fechaLimitePropuesta)}` : null;

  return (
    <ViewRegion
      eyebrow="Propuesta económica"
      title={propuesta.montoOfertado != null ? 'De lo ofertado a lo facturado' : 'Sin monto ofertado'}
      meta={meta && <span className="tnum">{meta}</span>}
      className="ficha-resumen-card ficha-economica"
    >
      {vacia ? (
        <p>Registra el monto ofertado y las partidas en Presupuesto para seguir la propuesta hasta la facturación.</p>
      ) : (
        <ol className="ficha-economica-linea" aria-label="De lo ofertado a lo facturado">
          {pasos.map((paso) => {
            const detalle = detallePaso(paso, pasos, moneda);
            return (
              <li key={paso.id} data-vacio={paso.monto == null || undefined}>
                <span className="ficha-economica-paso">{paso.label}</span>
                <strong className="tnum">{paso.monto != null ? dinero(paso.monto, moneda) : PENDIENTE[paso.id]}</strong>
                {detalle && <small className="tnum">{detalle}</small>}
              </li>
            );
          })}
        </ol>
      )}
      {propuesta.desdeOportunidad && (
        <small className="ficha-economica-origen">Tomado de la oportunidad «{propuesta.oportunidadNombre}».</small>
      )}
      {onNavegar && <QuietAction onClick={() => onNavegar('presupuesto')}>Abrir presupuesto</QuietAction>}
    </ViewRegion>
  );
}
