// Programa la reunión de estatus de proyectos como UN evento semanal del
// calendario (los lunes, por defecto 09:00–10:00). Es la única acción que crea
// datos aquí y solo ocurre al confirmar; editar o cancelar la serie después
// es trabajo del Calendario.
import { useMemo, useState } from 'react';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { fmtLargo, hoyISO } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { responsablesActivos } from '../../lib/team-management.js';
import {
  camposEventoEstatus, etiquetaProgramacion, participantesSugeridos, proximoLunes, TITULO_REUNION_ESTATUS,
} from '../../lib/reunion-estatus.js';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import SelectorHora from '../../components/SelectorHora.jsx';
import { finTrasInicio } from '../../lib/selector-hora.js';
import { Avatar } from '../../components/ui.jsx';

export default function ProgramarEstatusSemanal({ data, mutate, onCerrar, onProgramada, restoreFocusRef = null }) {
  const toast = useToast();
  const personas = useMemo(() => responsablesActivos(data), [data]);
  const [fecha, setFecha] = useState(() => proximoLunes(hoyISO()));
  const [horaInicio, setHoraInicio] = useState('09:00');
  const [horaFin, setHoraFin] = useState('10:00');
  const [responsableIds, setResponsableIds] = useState(() => participantesSugeridos(data));

  const horarioValido = Boolean(horaInicio && horaFin && horaFin > horaInicio);
  const valido = Boolean(fecha) && horarioValido;
  const campos = camposEventoEstatus({ fecha, horaInicio, horaFin, responsableIds });
  const repeticion = etiquetaProgramacion(campos).replace(/^Programada/, 'Se repite');

  const alternar = (id) => setResponsableIds((actual) => (
    actual.includes(id) ? actual.filter((item) => item !== id) : [...actual, id]
  ));

  const programar = () => {
    if (!valido) return;
    mutate(mut.addEvento(campos));
    toast({ body: `${TITULO_REUNION_ESTATUS} programada: ${repeticion.toLocaleLowerCase('es')}`, uniqueID: 'estatus-semanal' });
    onProgramada?.();
    onCerrar();
  };

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader
        title="Programar reunión de estatus"
        subtitle="Un solo evento del calendario que se repite cada semana"
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
      />
      <form
        className="astryx-dialog-cuerpo estatus-programar"
        onSubmit={(evento) => { evento.preventDefault(); programar(); }}
      >
        <p className="estatus-programar-titulo">
          <strong>{TITULO_REUNION_ESTATUS}</strong>
          <span>{repeticion}, desde el {fmtLargo(fecha)} por un año</span>
        </p>
        <div className="estatus-programar-horario">
          <AppDateField
            label="Primera reunión"
            value={fecha}
            onChange={(valor) => setFecha(valor || proximoLunes(hoyISO()))}
          />
          <div className="field">
            <label htmlFor="estatus-inicio">Inicio</label>
            <SelectorHora id="estatus-inicio" etiqueta="Inicio" valor={horaInicio || null}
              invalido={!horarioValido} onCambio={(v) => { setHoraInicio(v ?? ''); setHoraFin(finTrasInicio({ horaInicio, horaFin }, v)); }} />
          </div>
          <div className="field">
            <label htmlFor="estatus-fin">Fin</label>
            <SelectorHora id="estatus-fin" etiqueta="Fin" valor={horaFin || null} min={horaInicio || null}
              invalido={!horarioValido} onCambio={(v) => setHoraFin(v ?? '')} />
          </div>
        </div>
        {!horarioValido && (
          <small className="estatus-programar-alerta" role="alert">La hora de fin debe ser posterior al inicio.</small>
        )}
        <fieldset className="estatus-participantes">
          <legend>
            Participantes <span className="tnum">{responsableIds.length} de {personas.length}</span>
          </legend>
          <div>
            {personas.map((persona) => {
              const marcado = responsableIds.includes(persona.id);
              return (
                <label key={persona.id} className={marcado ? 'is-checked' : ''}>
                  <input type="checkbox" checked={marcado} onChange={() => alternar(persona.id)} />
                  <Avatar resp={persona} />
                  <span>{persona.nombre}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="dialog-actions">
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label="Programar reunión" variant="primary" isDisabled={!valido} onClick={programar} />
        </div>
      </form>
    </Dialog>
  );
}
