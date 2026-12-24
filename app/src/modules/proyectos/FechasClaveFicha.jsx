// «Fechas clave» en la ficha (solo lectura): aprobación, entregables al
// cliente, controles de etapa con fecha límite y fecha final, en orden de fecha.
// Seleccionar una fila lleva a la sección donde se edita; aquí no se cambia
// ningún dato.
import { useMemo, useState } from 'react';
import { contar, fmtCorto, hoyISO } from '../../lib/domain.js';
import { fechasClaveDeProyecto } from '../../lib/fechas-clave.js';
import { Avatar, EmptyState, ViewRegion } from '../../components/ui.jsx';
import { IconCompuerta, IconDeadline, IconEntregable, IconHecha } from '../../lib/icons.js';

const ICONO_TIPO = {
  aprobacion: IconHecha,
  'fecha-final': IconDeadline,
  entregable: IconEntregable,
  control: IconCompuerta,
};

const TIPO_LABEL = {
  aprobacion: 'Aprobación',
  'fecha-final': 'Fecha final',
  entregable: 'Entregable',
  control: 'Control de etapa',
};

const SECCION_LABEL = {
  'insumos-entregables': 'Entregables',
  'control-riesgos': 'Controles y riesgos',
};

const TOPE = 5;

const textoPlazo = (item) => {
  if (item.estado === 'cumplida') return 'Cumplida';
  if (item.estado === 'vencida') return `Vencida hace ${contar(Math.abs(item.dias), 'día', 'días')}`;
  if (item.dias === 0) return 'Hoy';
  return `En ${contar(item.dias, 'día', 'días')}`;
};

// Un campo de «Datos del proyecto»: la ficha abre su edición con el foco en
// él. Sin permiso de edición (proyecto finalizado), solo se lleva a la vista.
export default function FechasClaveFicha({ data, proyecto, aprobado, onNavegar, onEditarCampo = null, ensayado = null }) {
  const enfocarCampo = (id) => {
    if (onEditarCampo) { onEditarCampo(id); return; }
    document.querySelector('.ficha-region-datos')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const hoy = hoyISO();
  const items = useMemo(() => fechasClaveDeProyecto(data, proyecto, hoy), [data, proyecto, hoy]);
  // `ensayado`: el proyecto con las fechas que se están mirando en el Plan.
  const fechasEnsayadas = useMemo(() => new Map(ensayado
    ? fechasClaveDeProyecto(data, ensayado, hoy).map((item) => [`${item.tipo}:${item.id}`, item]) : []), [data, ensayado, hoy]);
  // Las primeras cinco; el resto, a un toque.
  const [todas, setTodas] = useState(false);
  const visibles = todas || items.length <= TOPE + 1 ? items : items.slice(0, TOPE);
  const personaDe = (id) => (data.responsables ?? []).find((persona) => persona.id === id);
  const vencidas = items.filter((item) => item.estado === 'vencida').length;
  const abrir = (item) => {
    const { seccion, query, campo } = item.destino;
    if (campo) enfocarCampo(campo);
    else onNavegar?.(query ? `${seccion}?${query}` : seccion);
  };
  const tituloFila = (item) => {
    const { seccion, campo } = item.destino;
    const tipo = TIPO_LABEL[item.tipo];
    if (campo) return `${tipo}: editar "${campo === 'f-aprobacion' ? 'Aprobado el' : 'Fecha final'}" en Datos del proyecto`;
    return `${tipo}: abrir ${item.titulo} en ${SECCION_LABEL[seccion] ?? 'su sección'}`;
  };
  const meta = vencidas > 0
    ? `${vencidas} ${vencidas === 1 ? 'vencida' : 'vencidas'}`
    : null;

  return (
    <ViewRegion
      title="Fechas clave"
      meta={meta && <span className={`tnum ${vencidas > 0 ? 'ficha-fechas-meta-vencida' : ''}`}>{meta}</span>}
      className="ficha-resumen-card ficha-fechas-clave"
    >
      {!aprobado && onEditarCampo && (
        <p className="ficha-fechas-sin-aprobacion">
          Sin fecha de aprobación.{' '}
          <button type="button" className="ficha-fechas-enlace" onClick={() => enfocarCampo('f-aprobacion')}>Registrar fecha</button>
        </p>
      )}
      {items.length === 0 ? (
        <EmptyState variant="compact" Icon={IconDeadline} title="Sin fechas clave" />
      ) : (
        <ul className="ficha-fechas-lista" aria-label="Fechas clave en orden de fecha">
          {visibles.map((item) => {
            const Icono = ICONO_TIPO[item.tipo] ?? IconDeadline;
            const nueva = fechasEnsayadas.get(`${item.tipo}:${item.id}`) ?? item;
            const personas = item.responsableIds.map(personaDe).filter(Boolean);
            return (
              <li key={`${item.tipo}:${item.id}`} data-estado={item.estado}>
                <button type="button" onClick={() => abrir(item)} title={tituloFila(item)}>
                  <span className="ficha-fechas-icono" aria-hidden="true"><Icono /></span>
                  <span className="ficha-fechas-detalle">
                    <strong>{item.titulo}</strong>
                    {/* Fecha, plazo y responsable en una sola línea (dic 2026): el
                        avatar en su propia línea alargaba cada fila sin decir más. */}
                    <span className="ficha-fechas-meta">
                      <span className="tnum ficha-fechas-fecha">{nueva.fecha === item.fecha ? fmtCorto(item.fecha) : <><s>{fmtCorto(item.fecha)}</s> {fmtCorto(nueva.fecha)}</>}</span>
                      <b className="ficha-fechas-plazo tnum">{textoPlazo(nueva)}</b>
                      {/* La aprobación no tiene responsable: es un hecho registrado. */}
                      {item.tipo !== 'aprobacion' && (personas.length > 0 ? (
                        // Con avatar en la misma línea (18 dic): el nombre completo
                        // bajaba solo a un tercer renglón. El nombre, en su globo.
                        <span className="ficha-fechas-resp ficha-fechas-avatares" aria-label={personas.map((persona) => persona.nombre).join(', ')}>
                          {personas.map((persona) => <Avatar key={persona.id} resp={persona} title={persona.nombre} />)}
                        </span>
                      ) : (
                        <span className="ficha-fechas-resp ficha-fechas-sin">Sin responsable</span>
                      ))}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {items.length > TOPE + 1 && (
        <button type="button" className="btn-quiet" aria-expanded={todas} onClick={() => setTodas((valor) => !valor)}>
          {todas ? 'Ver menos' : `Ver ${items.length - TOPE} más`}
        </button>
      )}
    </ViewRegion>
  );
}
