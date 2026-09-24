import { useId, useMemo, useState } from 'react';
import { LogEntry } from '../../components/ui.jsx';
import { bloquesBitacora } from '../../lib/bitacora-format.js';
import { IconDesplegar } from '../../lib/icons.js';

const UMBRAL_PALABRAS = 90;
const UMBRAL_BLOQUES = 6;

function metricasLectura(texto) {
  const palabras = String(texto ?? '').trim().split(/\s+/).filter(Boolean).length;
  const bloques = bloquesBitacora(texto).length;
  return {
    palabras,
    bloques,
    esExtensa: palabras >= UMBRAL_PALABRAS || bloques >= UMBRAL_BLOQUES,
  };
}

export default function BitacoraEntryCard({ entrada, resp, proyecto, acciones }) {
  const [expandida, setExpandida] = useState(false);
  const contenidoId = useId();
  const metricas = useMemo(() => metricasLectura(entrada.texto), [entrada.texto]);

  return (
    <div
      className={`bitacora-item ${metricas.esExtensa ? 'is-collapsible' : ''} ${expandida ? 'is-expanded' : ''}`.trim()}
      data-tipo={entrada.tipo}
    >
      <div id={contenidoId} className="bitacora-item-contenido">
        <LogEntry entrada={entrada} resp={resp} proyecto={proyecto} />
      </div>
      {acciones}
      {metricas.esExtensa && (
        <footer className="bitacora-item-lectura">
          <span className="bitacora-item-metrica">
            <span className="bitacora-item-metrica-dot" aria-hidden="true" />
            {metricas.bloques} bloques · {metricas.palabras} palabras
          </span>
          <button
            type="button"
            className="bitacora-item-toggle"
            aria-expanded={expandida}
            aria-controls={contenidoId}
            onClick={() => setExpandida((valor) => !valor)}
          >
            {expandida ? 'Mostrar menos' : 'Leer completa'}
            <IconDesplegar aria-hidden="true" />
          </button>
        </footer>
      )}
    </div>
  );
}
