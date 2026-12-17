import { useEffect, useRef, useState } from 'react';
import {
  IconEnCurso, IconEstadoEspera, IconEstadoPendiente, IconEstadoPorVencer, IconEstadoRevision, IconEstadoVencido, IconHecha,
} from '../lib/icons.js';
import './estado.css';

// Un estado = un tono, siempre con icono y palabra (oleada 1 de estética,
// dic 2026; WCAG 1.4.1). El ámbar queda solo para «por vencer»; vencido es
// rojo en todas las vistas; lo que espera a otro no se pinta de alarma.
export const ICONO_ESTADO = Object.freeze({
  vencido: IconEstadoVencido,
  'por-vencer': IconEstadoPorVencer,
  revision: IconEstadoRevision,
  espera: IconEstadoEspera,
  curso: IconEnCurso,
  hecho: IconHecha,
  pendiente: IconEstadoPendiente,
});

// Estado de un entregable → tono.
export const TONO_ENTREGABLE = Object.freeze({
  pendiente: 'pendiente',
  en_curso: 'curso',
  en_revision: 'revision',
  aprobado: 'hecho',
  entregado: 'hecho',
});

// Al pasar a otro estado (no al dibujarse) la marca da un pulso corto
// (movimiento.css): quien la cambió ve que tomó, y quien mira la lista ve
// qué se movió. Sin volver a montar el elemento, para no perder el foco
// cuando la marca es un botón.
export function usePulsoAlCambiar(valor) {
  const previo = useRef(valor);
  const [pulso, setPulso] = useState(false);
  useEffect(() => {
    if (previo.current === valor) return undefined;
    previo.current = valor;
    setPulso(true);
    const timer = window.setTimeout(() => setPulso(false), 450);
    return () => window.clearTimeout(timer);
  }, [valor]);
  return pulso;
}

export function MarcaEstado({ tono, children, className = '', as: Etiqueta = 'span', ...resto }) {
  const Icono = ICONO_ESTADO[tono] ?? IconEstadoPendiente;
  const pulso = usePulsoAlCambiar(tono);
  return (
    <Etiqueta className={`estado ${className}`.trim()} data-tono={tono} data-estado-cambia={pulso ? '' : undefined} {...resto}>
      <Icono aria-hidden="true" />
      <span className="estado-texto">{children}</span>
    </Etiqueta>
  );
}
