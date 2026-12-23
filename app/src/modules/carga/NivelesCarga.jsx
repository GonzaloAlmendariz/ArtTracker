// Definir niveles: desde cuándo un día se marca con carga alta o crítica y
// cuánto puede hacer el equipo en una semana distinta a lo que dan sus horarios.
import { Button } from '@astryxdesign/core/Button';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { AJUSTES_CARGA_DEFAULT, fmtCorto } from '../../lib/domain.js';
import './niveles-carga.css';

const plural = (valor, singular, pluralForm = `${singular}s`) => `${valor} ${valor === 1 ? singular : pluralForm}`;
const fmtDias = (valor) => (Number.isInteger(valor) ? String(valor) : valor.toFixed(1).replace('.', ','));

function NivelStepper({ etiqueta, ayuda, valor, onMenos, onMas, menosDeshabilitado }) {
  return (
    <div className="niveles-field">
      <div className="niveles-field-copy">
        <strong>{etiqueta}</strong>
        <span>{ayuda}</span>
      </div>
      <div className="niveles-paso" role="group" aria-label={`Umbral de ${etiqueta.toLowerCase()}`}>
        <button type="button" onClick={onMenos} disabled={menosDeshabilitado} aria-label={`Reducir umbral de ${etiqueta.toLowerCase()}`}>−</button>
        <span className="tnum" aria-live="polite">{valor}</span>
        <button type="button" onClick={onMas} aria-label={`Aumentar umbral de ${etiqueta.toLowerCase()}`}>+</button>
      </div>
    </div>
  );
}

export default function NivelesCarga({ ajustes, semanas, capacidad, onChange, onClose }) {
  const margenAlto = ajustes.margenAlto ?? AJUSTES_CARGA_DEFAULT.margenAlto;
  const margenCritico = ajustes.margenCritico ?? AJUSTES_CARGA_DEFAULT.margenCritico;
  const tolerancia = ajustes.toleranciaGrupoDias ?? AJUSTES_CARGA_DEFAULT.toleranciaGrupoDias;
  const ajustar = (clave, delta) => onChange({ ...ajustes, [clave]: (ajustes[clave] ?? AJUSTES_CARGA_DEFAULT[clave]) + delta });
  const overrides = ajustes.capacidadSemanal ?? {};
  // Fija/ajusta el override de una semana partiendo de su capacidad efectiva
  // actual; nunca baja de medio día.
  const ajustarSemana = (semana, delta) => {
    const actual = capacidad.get(semana)?.efectiva ?? 0;
    const siguiente = Math.max(0.5, actual + delta);
    onChange({ ...ajustes, capacidadSemanal: { ...overrides, [semana]: siguiente } });
  };
  const restablecerSemana = (semana) => {
    const siguiente = { ...overrides };
    delete siguiente[semana];
    onChange({ ...ajustes, capacidadSemanal: siguiente });
  };
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-planning)">
      <AppDialogHeader
        title="Definir niveles"
        subtitle="Niveles de carga por integrante y capacidad del grupo por semana"
        onClose={onClose}
      />
      <div className="astryx-dialog-cuerpo niveles-form">
        <section className="niveles-grupo">
          <h3 className="niveles-titulo">Nivel de carga por integrante</h3>
          <p className="niveles-intro">
            Se mide según la <strong>capacidad diaria</strong> de cada integrante (en Horarios).
            Define cuántas actividades por encima de esa capacidad se aceptan antes de subir de nivel.
          </p>
          <NivelStepper
            etiqueta="Carga alta"
            ayuda={`Cuando las actividades del día superan la capacidad diaria${margenAlto > 0 ? ` por más de ${margenAlto}` : ''}.`}
            valor={margenAlto}
            onMenos={() => ajustar('margenAlto', -1)}
            onMas={() => ajustar('margenAlto', 1)}
            menosDeshabilitado={margenAlto <= 0}
          />
          <NivelStepper
            etiqueta="Carga crítica"
            ayuda={`Cuando la supera por más de ${margenCritico}.`}
            valor={margenCritico}
            onMenos={() => ajustar('margenCritico', -1)}
            onMas={() => ajustar('margenCritico', 1)}
            menosDeshabilitado={margenCritico <= margenAlto + 1}
          />
        </section>

        <section className="niveles-grupo">
          <h3 className="niveles-titulo">Capacidad del grupo por semana</h3>
          <p className="niveles-intro">
            La capacidad de cada semana sale de los horarios del equipo. Ajústala cuando una semana
            tenga más o menos capacidad real (feriados, ausencias, entregas urgentes) y define cuánto puede superarse antes de
            marcarse <strong>sobre capacidad</strong>.
          </p>
          <NivelStepper
            etiqueta="Tolerancia del grupo"
            ayuda={tolerancia > 0
              ? `La semana se marca sobre capacidad al superarla por más de ${plural(tolerancia, 'día')}.`
              : 'La semana se marca sobre capacidad apenas la supera.'}
            valor={tolerancia}
            onMenos={() => ajustar('toleranciaGrupoDias', -1)}
            onMas={() => ajustar('toleranciaGrupoDias', 1)}
            menosDeshabilitado={tolerancia <= 0}
          />
          <ul className="niveles-semana-lista">
            {semanas.map((semana) => {
              const cap = capacidad.get(semana);
              const efectiva = cap?.efectiva ?? 0;
              const derivada = cap?.derivada ?? 0;
              const editada = cap?.tieneOverride;
              return (
                <li key={semana} className={`niveles-semana-item ${editada ? 'is-editada' : ''}`}>
                  <div className="niveles-semana-copy">
                    <strong>Semana del {fmtCorto(semana)}</strong>
                    <span>{editada ? `Ajustada, según horarios: ${plural(derivada, 'día')}` : 'Según los horarios'}</span>
                  </div>
                  <div className="niveles-paso" role="group" aria-label={`Capacidad de la semana del ${fmtCorto(semana)}`}>
                    <button type="button" onClick={() => ajustarSemana(semana, -1)} disabled={efectiva <= 0.5}
                      aria-label={`Reducir capacidad de la semana del ${fmtCorto(semana)}`}>−</button>
                    <span className="tnum" aria-live="polite">{fmtDias(efectiva)}</span>
                    <button type="button" onClick={() => ajustarSemana(semana, 1)}
                      aria-label={`Aumentar capacidad de la semana del ${fmtCorto(semana)}`}>+</button>
                  </div>
                  <button type="button" className="btn-quiet" onClick={() => restablecerSemana(semana)}
                    disabled={!editada} aria-label={`Restablecer capacidad de la semana del ${fmtCorto(semana)}`}>
                    Restablecer
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="dialog-actions">
          <Button label="Listo" variant="primary" onClick={onClose} />
        </div>
      </div>
    </Dialog>
  );
}
