// «1 mensaje para ti»: lleva a lo dirigido a quien lee que no está en pantalla.
// Baja desde el borde y sale por donde entró.
import { useEffect, useRef, useState } from 'react';
import { IconNovedadMencion } from '../../lib/icons.js';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';

export default function ParaTi({ cuantos, onIr }) {
  // Espera a que la conversación se acomode: lo que ya se ve no lo hace asomar.
  const [listo, setListo] = useState(false);
  const hay = cuantos > 0;
  useEffect(() => {
    if (!hay) { setListo(false); return undefined; }
    const reloj = setTimeout(() => setListo(true), 150);
    return () => clearTimeout(reloj);
  }, [hay]);
  const montado = useMontadoAlSalir(hay && listo, 240);
  // Mientras sale conserva su número.
  const ultimos = useRef(cuantos);
  if (hay) ultimos.current = cuantos;
  if (!montado) return null;
  return (
    <button type="button" className="chat-para-ti" data-sale={hay ? undefined : ''} tabIndex={hay ? undefined : -1} onClick={onIr}>
      <IconNovedadMencion size={16} aria-hidden="true" />
      <span className="tnum">{ultimos.current === 1 ? '1 mensaje para ti' : `${ultimos.current} mensajes para ti`}</span>
    </button>
  );
}
