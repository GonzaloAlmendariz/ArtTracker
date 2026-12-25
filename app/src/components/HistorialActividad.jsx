import { useState } from 'react';
import { ESTADO_LABEL, fmtCorto, fmtFechaHora } from '../lib/domain.js';
import { lineasDeHistorial } from '../lib/historial-actividad.js';
import { IconBitacora, IconCita, IconDesplegar, IconHistorial, IconPasaA, IconSecReuniones } from '../lib/icons.js';
import './historial-actividad.css';

// «Cambios recientes» de una macro o micro (U31): lectura, sin editar. Una
// línea de tiempo: cuándo y quién arriba; cada cambio de cómo estaba a cómo
// quedó; el motivo o la reunión que lo explican. Las cinco últimas.
const VISIBLES = 5;

// `sinVacio`: sin cambios no se muestra nada (en el detalle, «Sin cambios
// registrados» era una caja que no decía nada).
export default function HistorialActividad({ data, actividad, className = '', sinVacio = false, contraido = false }) {
  const [abierto, setAbierto] = useState(!contraido);
  const nombrePersona = (id) => (data.responsables ?? []).find((persona) => persona.id === id)?.nombre ?? 'alguien';
  const lineas = lineasDeHistorial(actividad, {
    nombrePersona,
    fmtFecha: (iso) => (iso ? fmtCorto(iso) : iso),
    estadoLabel: (estado) => (ESTADO_LABEL[estado] ?? estado ?? 'sin estado').toLocaleLowerCase('es'),
  });
  if (sinVacio && lineas.length === 0) return null;
  const restantes = lineas.length - VISIBLES;
  // De dónde salió el cambio, por su fecha: una nota o una reunión.
  const entradaDe = (id) => (data.bitacora ?? []).find((item) => item.id === id);
  const deNota = (id) => { const e = entradaDe(id); return Boolean(e?.fecha && !e.reunionId && e.tipo !== 'reunion'); };
  const salioDe = (id) => {
    const entrada = entradaDe(id);
    if (deNota(id)) return `Nota del ${fmtCorto(entrada.fecha)}`;
    return entrada?.fecha ? `Acordado en la reunión del ${fmtCorto(entrada.fecha)}` : 'Acordado en una reunión';
  };
  return (
    <section className={`historial-actividad ${className}`.trim()} aria-label={`Cambios recientes de ${actividad.nombre}`}>
      {contraido ? (
        <button type="button" className="historial-actividad-abrir" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
          <IconHistorial aria-hidden="true" /><span>Cambios recientes</span><span className="tnum">{lineas.length}</span><IconDesplegar aria-hidden="true" />
        </button>
      ) : <header>
        <IconHistorial aria-hidden="true" />
        <span>
          <small>Cambios recientes</small>
          <strong>{lineas.length === 0 ? 'Sin cambios registrados' : lineas.length === 1 ? '1 cambio' : `${lineas.length} cambios`}</strong>
        </span>
      </header>}
      {abierto && lineas.length > 0 && (
        <ol className="historial-actividad-linea">
          {lineas.slice(0, VISIBLES).map((linea, indice) => (
            <li key={`${linea.cuando}-${indice}`}>
              <div className="historial-actividad-cuando">
                <time className="tnum" dateTime={linea.cuando}>{fmtFechaHora(linea.cuando)}</time>
                {linea.autor && <span>{linea.autor}</span>}
              </div>
              <dl className="historial-actividad-partes">
                {linea.partes.map((parte) => (
                  <div key={parte.etiqueta}>
                    <dt>{parte.etiqueta}</dt>
                    <dd>
                      <span className="historial-actividad-antes tnum"><span className="sr-only">Antes: </span>{parte.antes}</span>
                      <IconPasaA className="historial-actividad-flecha" aria-hidden="true" />
                      <strong className="tnum"><span className="sr-only">Ahora: </span>{parte.ahora}</strong>
                    </dd>
                  </div>
                ))}
              </dl>
              {linea.motivo && (
                <p className="historial-actividad-nota"><IconCita aria-hidden="true" /><span>{linea.motivo}</span></p>
              )}
              {linea.enlace && (
                <p className="historial-actividad-nota"><a href={linea.enlace} target="_blank" rel="noreferrer noopener">Ver el correo donde se acordó</a></p>
              )}
              {linea.entradaId && (
                <p className="historial-actividad-nota">{deNota(linea.entradaId) ? <IconBitacora aria-hidden="true" /> : <IconSecReuniones aria-hidden="true" />}<span>{salioDe(linea.entradaId)}</span></p>
              )}
              {linea.pasos > 1 && <span className="historial-actividad-pasos">{linea.pasos} movimientos seguidos</span>}
            </li>
          ))}
        </ol>
      )}
      {abierto && restantes > 0 && <p className="historial-actividad-mas">Y {restantes} {restantes === 1 ? 'cambio anterior' : 'cambios anteriores'}</p>}
    </section>
  );
}
