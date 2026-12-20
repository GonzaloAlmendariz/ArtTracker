import {
  IconPasoBorrador, IconPasoCorreccion, IconPasoEnvio, IconPasoFinal, IconPasoRevision,
} from '../../lib/icons.js';
import './icono-paso.css';

// Ícono del paso de una micro (borrador, revisión, corrección, final, envío).
const ICONOS = {
  borrador: IconPasoBorrador,
  revision: IconPasoRevision,
  correccion: IconPasoCorreccion,
  final: IconPasoFinal,
  envio: IconPasoEnvio,
};

export default function IconoPaso({ tipo, className = '', conTexto = false, oculto = false }) {
  const Icono = tipo ? ICONOS[tipo.id] : null;
  if (!Icono) return null;
  if (oculto) return <span className={`icono-paso es-${tipo.id} ${className}`.trim()} aria-hidden="true"><Icono strokeWidth={2.25} /></span>;
  return (
    <span className={`icono-paso es-${tipo.id} ${className}`.trim()} role="img" aria-label={tipo.etiqueta} title={conTexto ? undefined : tipo.etiqueta}>
      <Icono aria-hidden="true" strokeWidth={2.25} />
      {conTexto && <span className="icono-paso-texto">{tipo.etiqueta}</span>}
    </span>
  );
}
