// La pauta de revisión del tipo de producto (tanda 6, parte A): lo que se
// repasa al registrar una versión. Es una ayuda, no un candado: se puede
// seguir con puntos sin marcar, y la versión guarda cuáles quedaron.
import { CheckboxList, CheckboxListItem } from '@astryxdesign/core/CheckboxList';

export default function PautaRevision({ puntos, marcados, onChange }) {
  if (!puntos?.length) return null;
  return (
    <CheckboxList
      label="Pauta de revisión"
      description="Se puede continuar sin marcar todos los puntos."
      density="compact"
      value={marcados}
      onChange={onChange}
    >
      {puntos.map((texto) => <CheckboxListItem key={texto} value={texto} label={texto} />)}
    </CheckboxList>
  );
}
