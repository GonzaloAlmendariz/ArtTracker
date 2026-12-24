// Lo que toca hacer con un entregable, al inicio de su detalle: un título, el
// dato que lo acompaña y una sola acción principal (dueño, 23 dic 2026).
import {
  IconEstadoEspera, IconPasoBorrador, IconPasoCorreccion, IconPasoEnvio, IconPasoRevision,
} from '../lib/icons.js';
import './lo-que-toca.css';

const ICONO = {
  revisar: IconPasoRevision,
  corregir: IconPasoCorreccion,
  enviar: IconPasoEnvio,
  entregar: IconPasoEnvio,
  para_quien: IconPasoEnvio,
  preparar: IconPasoBorrador,
  esperar: IconEstadoEspera,
};

export default function LoQueToca({ clave, titulo, detalle = [], tarde = false, children = null }) {
  const Icono = ICONO[clave] ?? IconEstadoEspera;
  const lineas = (Array.isArray(detalle) ? detalle : [detalle]).filter(Boolean);
  return (
    <section className="lo-que-toca" data-clave={clave} data-tarde={tarde || undefined} aria-label={titulo}>
      {/* La clave cambia al actuar: lo nuevo entra en el mismo lugar. */}
      <div className="lo-que-toca-texto" key={titulo}>
        <Icono aria-hidden="true" />
        <h4>{titulo}</h4>
        {lineas.map((linea, i) => <p key={i}>{linea}</p>)}
      </div>
      {children}
    </section>
  );
}
