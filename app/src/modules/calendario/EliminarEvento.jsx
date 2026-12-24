// Eliminar un evento del calendario. Si se repite, se elige entre esa fecha y
// todas, con la cantidad a la vista. Queda "Deshacer" en el aviso.
import { useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import { esTramoDeDias, fechasDeEvento, fmtCorto, fmtLargo, hoyISO } from '../../lib/domain.js';
import { cancelarEnGoogleCalendar } from '../../lib/google-calendar.js';
import { errorConPaso } from '../../lib/mensaje-error.js';
import * as mut from '../../lib/mutators.js';
import { conDia as conDiaDe, deIso } from '../../lib/notas-plan/dias.js';
import { useStore } from '../../lib/store.jsx';

const conDia = (fecha) => conDiaDe(deIso(fecha));

export default function EliminarEvento({ evento, original, tipo, fallbackFocusRef, onClose, onConfirm }) {
  const [alcance, setAlcance] = useState('esta');
  const fechas = fechasDeEvento(original);
  const seRepite = fechas.length > 1 && !esTramoDeDias(original);
  const pasadas = fechas.filter((fecha) => fecha < hoyISO()).length;
  const opciones = [
    { id: 'esta', titulo: `Solo el ${conDia(evento.fechaInicio)}` },
    { id: 'todas', titulo: `Las ${fechas.length} fechas`, detalle: `Del ${fmtCorto(fechas[0])} al ${fmtCorto(fechas.at(-1))}${pasadas ? `, incluidas ${pasadas} ya realizadas` : ''}` },
  ];
  return (
    <ConfirmActionDialog
      title="Eliminar evento"
      tone="destructive"
      eyebrow={tipo}
      confirmLabel={!seRepite ? 'Eliminar' : alcance === 'esta' ? 'Eliminar esta fecha' : `Eliminar las ${fechas.length} fechas`}
      fallbackFocusRef={fallbackFocusRef}
      onClose={onClose}
      onConfirm={() => onConfirm(seRepite && alcance === 'esta')}
      details={seRepite ? [] : [{ label: 'Fecha', value: fmtLargo(evento.fechaInicio) }]}
      opciones={seRepite ? { nombre: 'Fechas por eliminar', valor: alcance, lista: opciones, alCambiar: setAlcance } : null}
    >
      <b>{evento.titulo}</b>
    </ConfirmActionDialog>
  );
}

export function useEliminarEvento({ alFallar }) {
  const { data, mutate } = useStore();
  const toast = useToast();
  return (evento, { soloEsta }) => {
    const original = data.eventos.find((item) => item.id === evento.sourceId);
    if (!original) return;
    // En Google Calendar solo está la primera fecha. Se cancela allá cuando ya
    // no se puede deshacer, porque Google les escribe a los invitados.
    const enGoogle = (!soloEsta || evento.fechaInicio === original.fecha) && original.google?.eventoId;
    let pendiente = Boolean(enGoogle);
    const cancelar = () => {
      if (!pendiente) return;
      pendiente = false;
      window.removeEventListener('pagehide', cancelar);
      cancelarEnGoogleCalendar(enGoogle)
        .then(() => toast({ body: 'Google avisó a los invitados que se canceló', uniqueID: 'evento-google' }))
        .catch((e) => alFallar(errorConPaso('El evento se quitó aquí, pero no en Google Calendar.', 'Bórralo en Google Calendar para avisar a los invitados.', e)));
    };
    if (pendiente) window.addEventListener('pagehide', cancelar);
    const cuantas = fechasDeEvento(original).length;
    aplicarConDeshacer({
      toast, mutate, colecciones: ['eventos'], uniqueID: 'evento-eliminado',
      cambio: soloEsta ? mut.omitirFechaDeEvento(original.id, evento.fechaInicio) : mut.delEvento(original.id),
      mensaje: soloEsta ? `"${original.titulo}" ya no está el ${conDia(evento.fechaInicio)}` : `"${original.titulo}" eliminado${cuantas > 1 && !esTramoDeDias(original) ? `, ${cuantas} fechas` : ''}`,
      alDeshacer: () => { pendiente = false; window.removeEventListener('pagehide', cancelar); },
      alCerrar: cancelar,
    });
  };
}
