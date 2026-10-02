// Espera a alguien de fuera (C1): de quién, qué y hasta cuándo debería llegar
// la respuesta. Las reglas viven en lib/esperas.js. Una espera que ya llegó
// se muestra como hecho cumplido; encender el interruptor abre una nueva.
import { Switch } from '@astryxdesign/core/Switch';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppDateField from './AppDateField.jsx';
import { fmtCorto, hoyISO } from '../lib/domain.js';
import './campo-espera.css';

export default function CampoEspera({ espera, onCambio, sugerencias = [] }) {
  const activa = Boolean(espera && !espera.llegoEn);
  const llego = espera?.llegoEn ? espera : null;
  const cambiar = (campos) => onCambio({ ...espera, ...campos });
  const opciones = sugerencias
    .filter((de) => de.toLowerCase() !== String(espera?.de ?? '').trim().toLowerCase())
    .slice(0, 4);
  return (
    <div className="campo-espera">
      <Switch label="Espera a alguien de fuera"
        description={llego
          ? `La respuesta${llego.de ? ` de ${llego.de}` : ''} llegó el ${fmtCorto(llego.llegoEn)}.`
          : 'Mientras espera, no cuenta como atraso; avisa si la respuesta no llega a tiempo.'}
        value={activa}
        onChange={(valor) => onCambio(valor ? { de: '', que: '', desde: hoyISO() } : (llego ?? null))} />
      {activa && (
        <>
          <div className="form-inline is-arriba">
            <div className="campo-espera-quien">
              <TextInput label="De quién" value={espera.de ?? ''} placeholder="Nombre (institución)"
                onChange={(de) => cambiar({ de })} />
              {opciones.length > 0 && (
                <span className="campo-espera-sugerencias" aria-label="Personas ya usadas en el proyecto">
                  {opciones.map((de) => (
                    <button key={de} type="button" className="campo-espera-sugerencia" onClick={() => cambiar({ de })}>{de}</button>
                  ))}
                </span>
              )}
            </div>
            <AppDateField label="Respuesta esperada hasta" value={espera.hasta ?? ''}
              min={espera.desde || undefined}
              ayuda="Si no llega, avisa al día siguiente"
              onChange={(hasta) => cambiar({ hasta: hasta ?? undefined })} />
          </div>
          <TextInput label="Qué se espera" value={espera.que ?? ''} placeholder="La respuesta, aprobación o insumo que falta"
            onChange={(que) => cambiar({ que })} />
        </>
      )}
    </div>
  );
}
