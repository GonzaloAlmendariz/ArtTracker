// Una reunión que no estaba agendada: de qué se habla y en qué proyectos. Con eso
// se abre la misma vista de la reunión semanal. Si hay una transcripción, se
// pega aparte (ReunionParticular.jsx).
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import AppDateField from '../../components/AppDateField.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import ProyectosDeReunion from '../../components/ProyectosDeReunion.jsx';
import { hoyISO } from '../../lib/domain.js';
import { proyectosParaReunionParticular } from '../../lib/transcripcion.js';
import './gestion-area.css';

export default function EmpezarParticular({ data, alEmpezar, alPegar, onCerrar, restoreFocusRef = null }) {
  const proyectos = useMemo(() => proyectosParaReunionParticular(data), [data]);
  const hoy = hoyISO();
  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const [proyectoIds, setProyectoIds] = useState(() => (proyectos.length === 1 ? [proyectos[0].id] : []));
  const valida = Boolean(titulo.trim()) && proyectoIds.length > 0 && fecha <= hoy;
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title="Reunión particular" onClose={onCerrar} restoreFocusRef={restoreFocusRef} />
      <form className="astryx-dialog-cuerpo agendar-form" onSubmit={(e) => { e.preventDefault(); if (valida) alEmpezar({ titulo: titulo.trim(), fecha, proyectoIds }); }}>
        <div className="agendar-meta">
          <div className="field">
            <label htmlFor="particular-titulo-nuevo">Título de la reunión</label>
            <input id="particular-titulo-nuevo" className="input" value={titulo} maxLength={160} autoFocus placeholder="Por ejemplo: Muestra con el cliente" onChange={(e) => setTitulo(e.target.value)} />
          </div>
          <AppDateField label="Fecha" value={fecha} onChange={(valor) => setFecha(valor || hoy)} />
        </div>
        {fecha > hoy && <small className="estatus-programar-alerta" role="alert">Para una fecha futura, usa "Agendar reunión".</small>}
        <ProyectosDeReunion proyectos={proyectos} elegidos={proyectoIds} alCambiar={setProyectoIds} />
        <div className="dialog-actions">
          <Button label="Pegar transcripción" variant="ghost" onClick={alPegar} />
          <Button label="Empezar" variant="primary" type="submit" isDisabled={!valida} />
        </div>
      </form>
    </Dialog>
  );
}
