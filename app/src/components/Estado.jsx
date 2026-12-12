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

export function MarcaEstado({ tono, children, className = '', as: Etiqueta = 'span', ...resto }) {
  const Icono = ICONO_ESTADO[tono] ?? IconEstadoPendiente;
  return (
    <Etiqueta className={`estado ${className}`.trim()} data-tono={tono} {...resto}>
      <Icono aria-hidden="true" />
      <span className="estado-texto">{children}</span>
    </Etiqueta>
  );
}
