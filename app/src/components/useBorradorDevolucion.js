// Las observaciones que se escriben al devolver una entrega: quedan en el equipo
// hasta devolverla o descartarlas, cada versión aparte. Las comparten el panel del
// entregable y Por revisar.
import { useEffect, useState } from 'react';
import { borrarBorrador, guardarBorrador, leerBorrador } from '../lib/borrador.js';
import { conBorradorDeDevolucion, devolucionConPendientes, mismaDevolucion } from '../lib/devolucion.js';

const claveDe = (entregableId, ronda) => `arttracker:borrador-devolucion:${entregableId}:${ronda}`;
const CON_TEXTO = { campos: ['devolucion'] };

export const hayBorradorDevolucion = (entregableId, ronda) => Boolean(leerBorrador(claveDe(entregableId, ronda), CON_TEXTO));

// `observado`: lo que quedó sin resolver en la versión anterior, con lo que
// empieza la lista. `abierta`: mientras no se devuelve no se lee ni se guarda.
export function useBorradorDevolucion({ entregableId, ronda, observado, plazoPropuesto, hoy, abierta = true }) {
  const clave = claveDe(entregableId, ronda);
  const empezar = () => {
    const guardado = leerBorrador(clave, CON_TEXTO);
    return {
      clave,
      devolucion: guardado ? conBorradorDeDevolucion(guardado.devolucion, observado) : devolucionConPendientes(observado),
      plazo: guardado?.plazo >= hoy ? guardado.plazo : plazoPropuesto(),
    };
  };
  const [valor, setValor] = useState(() => (abierta ? empezar() : null));
  if (abierta && valor?.clave !== clave) setValor(empezar());
  if (!abierta && valor) setValor(null);
  const devolucion = valor?.devolucion ?? null;
  const cambiada = Boolean(devolucion) && !mismaDevolucion(devolucion, devolucionConPendientes(observado));
  const plazo = valor?.plazo ?? null;
  useEffect(() => {
    if (!devolucion) return;
    if (cambiada) guardarBorrador(clave, { devolucion, plazo }, CON_TEXTO); else borrarBorrador(clave);
  }, [clave, devolucion, plazo, cambiada]);
  return {
    devolucion, plazo, cambiada,
    setDevolucion: (cambio) => setValor((v) => ({ ...v, devolucion: typeof cambio === 'function' ? cambio(v.devolucion) : cambio })),
    setPlazo: (nuevo) => setValor((v) => ({ ...v, plazo: nuevo })),
    descartar: () => { borrarBorrador(clave); setValor({ clave, devolucion: devolucionConPendientes(observado), plazo: plazoPropuesto() }); },
    // Al devolver sale del equipo; si se deshace, vuelve tal como estaba.
    entregar: () => borrarBorrador(clave),
    recuperar: () => guardarBorrador(clave, { devolucion, plazo }, CON_TEXTO),
  };
}
