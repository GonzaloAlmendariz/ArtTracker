// Mover una fecha de un evento que se repite: solo esa (lo elegido, porque
// afecta menos) o también las que siguen.
import { useState } from 'react';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import { fmtCorto, parseISO } from '../../lib/domain.js';
import { DIAS_CORTOS } from '../../lib/repeticion.js';

const conDia = (fecha) => `${DIAS_CORTOS[parseISO(fecha).getDay()]} ${fmtCorto(fecha)}`;

export default function MoverSerie({ serie, tipo, fallbackFocusRef, onClose, onConfirm }) {
  const [alcance, setAlcance] = useState('esta');
  const { de, fecha, horaInicio, siguientes } = serie;
  return (
    <ConfirmActionDialog
      title="Mover evento"
      eyebrow={tipo}
      confirmLabel="Mover"
      cancelLabel="No mover"
      fallbackFocusRef={fallbackFocusRef}
      onClose={onClose}
      onConfirm={() => onConfirm(alcance)}
      details={[
        { label: 'De', value: conDia(de) },
        { label: 'A', value: `${conDia(fecha)}${horaInicio ? `, ${horaInicio}` : ''}` },
      ]}
      opciones={siguientes ? { nombre: 'Fechas por mover', valor: alcance, alCambiar: setAlcance, lista: [
        { id: 'esta', titulo: `Solo el ${conDia(de)}` },
        { id: 'siguientes', titulo: siguientes === 1 ? 'Esta y la siguiente' : `Esta y las ${siguientes} siguientes` },
      ] } : null}
    >
      <b>{serie.nombre}</b>
    </ConfirmActionDialog>
  );
}
