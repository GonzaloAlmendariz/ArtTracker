// En qué etapa va una entrega, de la primera versión al visto bueno (dueño,
// 22 dic 2026). Al cambiar de etapa la línea avanza hasta la siguiente; al
// deshacer, vuelve por el mismo camino. El cambio ya está guardado: la línea
// solo lo cuenta.
import { useLayoutEffect, useRef } from 'react';
import { IconActual } from '../../lib/icons.js';
import { etapasDelCiclo, lecturaDePlazo } from '../../lib/ciclo-a-la-vista.js';
import { cicloDe } from '../../lib/revision.js';

// Lo último que se dibujó de cada entrega. La fila se vuelve a crear al pasar a
// otro grupo, y así recuerda desde dónde avanza.
const dibujadas = new Map();
const hechas = (etapas) => new Set(etapas.filter((e) => e.estado === 'hecha').map((e) => e.id));

export default function EtapasRevision({ entregable, hoy }) {
  const lista = useRef(null);
  const etapas = etapasDelCiclo(entregable, hoy);
  const firma = etapas.map((e) => `${e.id}:${e.estado}`).join();
  useLayoutEffect(() => {
    const antes = dibujadas.get(entregable.id);
    const ahora = { firma, hechas: hechas(etapasDelCiclo(entregable, hoy)) };
    dibujadas.set(entregable.id, ahora);
    const nodos = [...(lista.current?.children ?? [])];
    if (antes && antes.firma !== firma) {
      nodos.forEach((li) => {
        const id = li.dataset.etapa;
        if (ahora.hechas.has(id) && !antes.hechas.has(id)) li.dataset.avanza = '';
        else if (!ahora.hechas.has(id) && antes.hechas.has(id)) li.dataset.regresa = '';
      });
    }
    const quitar = setTimeout(() => nodos.forEach((li) => { delete li.dataset.avanza; delete li.dataset.regresa; }), 900);
    return () => {
      clearTimeout(quitar);
      // Fuera de la pantalla se olvida, salvo que vuelva enseguida en otro grupo.
      setTimeout(() => { if (dibujadas.get(entregable.id) === ahora) dibujadas.delete(entregable.id); }, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entregable.id, firma]);
  const plazo = lecturaDePlazo(cicloDe(entregable).plazo, hoy, new Date());
  const actual = etapas.findIndex((e) => e.estado === 'actual');
  return (
    <ol ref={lista} className="revision-etapas" aria-label="Etapas de la revisión">
      {etapas.map((etapa, i) => {
        const corrige = etapa.id === 'subsanacion' ? plazo : null;
        return (
          <li key={etapa.id} data-etapa={etapa.id} data-estado={etapa.estado} data-cerca={i === actual || i === actual + 1 || undefined} aria-current={etapa.estado === 'actual' ? 'step' : undefined}>
            <span className="revision-etapa-marca" aria-hidden="true">{etapa.estado === 'hecha' ? <IconActual /> : etapa.estado === 'por-definir' ? '?' : null}</span>
            <span className="revision-etapa-texto">
              <strong>{etapa.nombre}</strong>
              {/* La fecha de entrega va junto al nombre. */}
              {etapa.cuando && etapa.id !== 'entrega' && <small className="tnum">{etapa.cuando}</small>}
              {corrige?.resto && <small className="tnum" data-tono={corrige.vencido ? 'danger' : undefined}>{corrige.resto}</small>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
