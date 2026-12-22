// Las cápsulas viven dentro del texto, donde no puede haber componentes: su
// cara o su icono entra como imagen de fondo. Aquí se dibujan una vez, ocultas,
// con los mismos componentes de toda la app, y se dejan como variables en el
// contenedor (`--np-i-persona-<id>`, `--np-i-tipo-<tipo>`…).
import { useLayoutEffect, useRef } from 'react';
import { DibujoPixeles } from '../../chat/Avatar.jsx';
import { usePixelesDe } from '../../../components/pixeles-de-persona.js';
import IconoProyecto from '../../../components/IconoProyecto.jsx';
import { IconEntidad } from '../../../lib/icons.js';
import { iniciales } from '../../../lib/chat.js';
import { tonoDePersona } from '../../../lib/tono-persona.js';
import { ICONO_DE_TIPO } from './rotulos.jsx';

// Nombre de variable a partir de un id cualquiera.
export const claveDeEstampa = (clase, id) => `${clase}-${String(id).replace(/[^\w-]/g, '_')}`;

function Iniciales({ persona, indice }) {
  return (
    <svg viewBox="0 0 24 24">
      <rect width="24" height="24" fill={`oklch(0.88 0.06 ${tonoDePersona(indice)})`} />
      <text x="12" y="15.6" textAnchor="middle" fontFamily="system-ui, sans-serif" fontWeight="700" fontSize="10" fill={`oklch(0.36 0.09 ${tonoDePersona(indice)})`}>
        {persona.iniciales || iniciales(persona.nombre)}
      </text>
    </svg>
  );
}

export default function EstampasDeCapsulas({ destino, personas, proyectos }) {
  const raiz = useRef(null);
  const pixelesDe = usePixelesDe();
  useLayoutEffect(() => {
    const caja = raiz.current;
    const poner = () => {
      for (const el of caja.children) {
        const svg = el.querySelector('svg');
        if (!svg) continue;
        const copia = svg.cloneNode(true);
        copia.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        destino.current?.style.setProperty(`--np-i-${el.dataset.estampa}`, `url("data:image/svg+xml,${encodeURIComponent(copia.outerHTML)}")`);
      }
    };
    poner();
    // Un icono de proyecto fuera del catálogo base llega un momento después.
    const vigia = new MutationObserver(poner);
    vigia.observe(caja, { childList: true, subtree: true });
    return () => vigia.disconnect();
  });
  return (
    <div ref={raiz} hidden aria-hidden="true">
      <span data-estampa="fuera"><IconEntidad /></span>
      {Object.entries(ICONO_DE_TIPO).filter(([, Icono]) => Icono).map(([tipo, Icono]) => <span key={tipo} data-estampa={`tipo-${tipo}`}><Icono /></span>)}
      {proyectos.map((p) => <span key={p.id} data-estampa={claveDeEstampa('proyecto', p.id)}><IconoProyecto proyecto={p} size="compacto" /></span>)}
      {personas.map((persona, i) => {
        const px = pixelesDe(persona.id);
        return (
          <span key={persona.id} data-estampa={claveDeEstampa('persona', persona.id)}>
            {px ? <DibujoPixeles px={px} /> : <Iniciales persona={persona} indice={i} />}
          </span>
        );
      })}
    </div>
  );
}
