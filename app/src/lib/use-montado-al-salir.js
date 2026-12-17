// Un globo (Popover de Astryx) que vacía su contenido al cerrarse lo hacía
// desaparecer de golpe: la salida animada de astryx-bridge.css dibujaba una
// caja vacía. Este hook mantiene el contenido montado mientras dura la salida
// y lo suelta después, de modo que el estado interno (vista, búsqueda, mes
// visible) se sigue reiniciando al cerrar, como antes.
//
//   const montado = useMontadoAlSalir(abierto);
//   <Popover isOpen={abierto} content={montado ? <Panel /> : null} />
import { useEffect, useState } from 'react';

// Un poco más que la salida más larga (hoja del teléfono, --dur-base 200ms).
export const DURACION_SALIDA_GLOBO = 260;

export function useMontadoAlSalir(abierto, duracion = DURACION_SALIDA_GLOBO) {
  const [montado, setMontado] = useState(abierto);
  useEffect(() => {
    if (abierto) { setMontado(true); return undefined; }
    const reloj = globalThis.setTimeout(() => setMontado(false), duracion);
    return () => globalThis.clearTimeout(reloj);
  }, [abierto, duracion]);
  return abierto || montado;
}
