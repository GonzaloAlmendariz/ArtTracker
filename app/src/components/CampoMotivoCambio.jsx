// Campo del motivo al cambiar una fecha oficial: elige el tipo (y, si quiere,
// un detalle). Las reglas viven en lib/motivo-cambio.js.
import { TIPOS_DE_MOTIVO, componerMotivo, enlaceValido, leerMotivo } from '../lib/motivo-cambio.js';
import './campo-motivo.css';

export { TIPOS_DE_MOTIVO, componerMotivo, leerMotivo, motivoValido, partirMotivo, pideMotivoCambio } from '../lib/motivo-cambio.js';

export default function CampoMotivoCambio({ valor, onCambio, autoFocus = false }) {
  const { tipo, detalle, enlace } = leerMotivo(valor);
  const enlaceMalo = Boolean(enlace) && !enlaceValido(enlace);
  return (
    <fieldset className="campo-motivo">
      <legend>Motivo del cambio</legend>
      <span className="campo-motivo-opciones" role="radiogroup" aria-label="Motivo del cambio">
        {TIPOS_DE_MOTIVO.map((opcion, indice) => (
          <button
            key={opcion}
            type="button"
            role="radio"
            aria-checked={tipo === opcion}
            className="campo-motivo-opcion"
            autoFocus={autoFocus && indice === 0}
            onClick={() => onCambio(componerMotivo(opcion, detalle, enlace))}
          >
            {opcion}
          </button>
        ))}
      </span>
      <input
        className="input"
        maxLength={160}
        value={tipo ? detalle : ''}
        disabled={!tipo}
        placeholder={tipo ? 'Detalle (opcional): qué se acordó o con quién' : 'Primero elige el motivo'}
        aria-label="Detalle del motivo"
        onChange={(event) => onCambio(componerMotivo(tipo, event.target.value, enlace))}
      />
      <input
        className="input"
        type="url"
        inputMode="url"
        maxLength={600}
        value={tipo ? enlace : ''}
        disabled={!tipo}
        placeholder="Enlace al correo donde se acordó (si lo hay)"
        aria-label="Enlace al correo donde se acordó"
        aria-invalid={enlaceMalo || undefined}
        onChange={(event) => onCambio(componerMotivo(tipo, detalle, event.target.value.replace(/\s+/g, '')))}
      />
      {enlaceMalo && <small className="panel-hint" role="alert">El enlace debe empezar con https://</small>}
      <small className="panel-hint">Es una fecha oficial, pactada con el cliente: el cambio queda en su historial con su motivo y el enlace al correo.</small>
    </fieldset>
  );
}
