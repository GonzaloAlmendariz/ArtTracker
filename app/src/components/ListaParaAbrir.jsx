// Antes de abrir la app al equipo (tanda 7): quiénes prueban primero y lo que
// tiene que estar listo, leído de los datos y del servidor. Solo coordinación,
// en Ajustes del espacio, junto al interruptor «Abrir la app al equipo».
import { useEffect, useState } from 'react';
import { CheckboxList, CheckboxListItem } from '@astryxdesign/core/CheckboxList';
import { IconEstadoPendiente, IconEstadoVencido, IconHecha } from '../lib/icons.js';
import { leerEspacio } from '../lib/espacio.js';
import { listaParaAbrir, servidorDePreparacion } from '../lib/lista-para-abrir.js';
import './lista-para-abrir.css';

const EN_LA_NUBE = import.meta.env.VITE_BACKEND === 'nube';

// Lo que dice el servidor; null en la app de escritorio, la demo o sin red.
export function usePreparacion() {
  const [servidor, setServidor] = useState(null);
  useEffect(() => {
    if (!EN_LA_NUBE || typeof fetch !== 'function') return undefined;
    let vivo = true;
    fetch('/api/equipo/preparacion', { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => { if (vivo) setServidor(servidorDePreparacion(r)); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);
  return servidor;
}

const ICONO = { listo: IconHecha, falta: IconEstadoVencido, por_confirmar: IconEstadoPendiente };
const PALABRA = { listo: 'Listo', falta: 'Falta', por_confirmar: 'Por confirmar' };

export function PuntosParaAbrir({ lista }) {
  return (
    <ul className="lista-abrir" aria-label="Antes de abrir la app al equipo">
      {lista.puntos.map((p) => {
        const Icono = ICONO[p.estado];
        return (
          <li key={p.id} className="lista-abrir-punto" data-estado={p.estado}>
            <Icono className="lista-abrir-icono" aria-hidden="true" />
            <span className="lista-abrir-texto">
              <strong>{p.texto}</strong>
              {p.estado !== 'listo' && <span>{p.ayuda}</span>}
            </span>
            <span className="lista-abrir-estado">{PALABRA[p.estado]}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function PersonasEnPrueba({ data, onCambio }) {
  const espacio = leerEspacio(data);
  const activas = (data?.responsables ?? []).filter((r) => r.estado !== 'retirado');
  if (!activas.length) return <span className="ajustes-espacio-detalle">Todavía no hay personas en el equipo.</span>;
  return (
    <CheckboxList
      label="Quiénes prueban primero"
      description="Sus medidas se ven con «Ver las medidas de la prueba»."
      density="compact"
      value={espacio.personasPrueba.filter((id) => activas.some((r) => r.id === id))}
      onChange={onCambio}
    >
      {activas.map((r) => <CheckboxListItem key={r.id} value={r.id} label={r.nombre} />)}
    </CheckboxList>
  );
}

export function useListaParaAbrir(data) {
  const servidor = usePreparacion();
  return listaParaAbrir(data, servidor);
}
