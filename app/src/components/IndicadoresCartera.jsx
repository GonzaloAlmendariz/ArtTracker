import { leerEspacio } from '../lib/espacio.js';
import { useMemo, useState } from 'react';
import { calcularIndicadores } from '../lib/indicators.js';
import { IconBuscar, IconIndicadores } from '../lib/icons.js';
import { AnilloAvance, AnilloDistribucion, PillApilada } from './graficos.jsx';
import { AppDataTable, EmptyState, ViewGrid, ViewRegion } from './ui.jsx';
import ColumnaOrdenable, { useOrdenTabla } from './ColumnaOrdenable.jsx';

// Orden por columna (U24): «Valor» ordena por el número medido; sin datos al final.
const ORDEN_INDICADORES = {
  id: (i) => i.id,
  nombre: (i) => i.nombre,
  valor: (i) => (typeof i.valor === 'number' ? i.valor : null),
  completitud: (i) => i.completitud,
  fuente: (i) => i.fuente,
};
import './indicadores-cartera.css';

const GRUPOS = {
  todos: 'Todos', comercial: 'Comercial', ejecucion: 'Ejecución',
  calidad: 'Calidad', financiero: 'Financiero', eficiencia: 'Eficiencia',
};

const ESTADO_LABEL = { medido: 'Con datos', parcial: 'Parcial', instrumentar: 'Sin datos' };

// Pantalla de captura por familia: comercial se registra en Oportunidades (un
// solo destino); las de cierre se llenan por proyecto en Control y riesgos ›
// Desempeño, así que el CTA apunta al espacio de proyectos.
const CAPTURA_POR_GRUPO = {
  comercial: { path: '/panorama/indicadores?panel=oportunidades', label: 'Registrar oportunidades' },
  ejecucion: { path: '/proyectos', label: 'Completar en el cierre' },
  calidad: { path: '/proyectos', label: 'Completar en el cierre' },
  financiero: { path: '/proyectos', label: 'Completar en el cierre' },
  eficiencia: { path: '/proyectos', label: 'Completar en el cierre' },
};

export default function IndicadoresCartera({ data, navegar }) {
  const [mostrarTodos, setMostrarTodos] = useState(true);
  const [grupo, setGrupo] = useState('todos');
  const [busqueda, setBusqueda] = useState('');
  const indicadores = useMemo(() => calcularIndicadores(data), [data]);
  const titulo = `Indicadores de ${leerEspacio(data).metodologia}`;
  const medidos = indicadores.filter((i) => i.estado === 'medido').length;
  const parciales = indicadores.filter((i) => i.estado === 'parcial').length;
  const instrumentar = indicadores.length - medidos - parciales;
  const preparacion = Math.round(indicadores.reduce((acc, i) => acc + i.completitud, 0) / indicadores.length);
  const brechasPorGrupo = useMemo(() => Object.entries(GRUPOS)
    .filter(([id]) => id !== 'todos')
    .map(([id, label]) => ({
      id,
      label,
      valor: indicadores.filter((indicador) => indicador.grupo === id && indicador.estado === 'instrumentar').length,
    })), [indicadores]);
  const mayorBrecha = Math.max(1, ...brechasPorGrupo.map((brecha) => brecha.valor));
  const familias = useMemo(() => Object.entries(GRUPOS)
    .filter(([id]) => id !== 'todos')
    .map(([id, label]) => {
      const items = indicadores.filter((indicador) => indicador.grupo === id);
      const total = Math.max(1, items.length);
      return {
        id,
        label,
        items,
        cobertura: Math.round(items.reduce((suma, indicador) => suma + indicador.completitud, 0) / total),
        medidos: items.filter((indicador) => indicador.estado === 'medido').length,
        parciales: items.filter((indicador) => indicador.estado === 'parcial').length,
        instrumentar: items.filter((indicador) => indicador.estado === 'instrumentar').length,
        fuentes: new Set(items.map((indicador) => indicador.fuente).filter(Boolean)).size,
      };
    }), [indicadores]);
  const visibles = indicadores.filter((i) =>
    (mostrarTodos || i.estado !== 'instrumentar') &&
    (grupo === 'todos' || i.grupo === grupo) &&
    (!busqueda.trim() || `${i.id} ${i.nombre}`.toLowerCase().includes(busqueda.trim().toLowerCase()))
  );
  const ordenIndicadores = useOrdenTabla(visibles, ORDEN_INDICADORES);

  const controlesMatriz = (
    <>
      <div className="seg-switch indicadores-filtros" role="group" aria-label="Filtrar indicadores por grupo">
        {Object.entries(GRUPOS).map(([id, label]) => <button key={id} className={grupo === id ? 'is-active' : ''}
          aria-pressed={grupo === id} onClick={() => setGrupo(id)}>{label}</button>)}
      </div>
      <label className="indicadores-buscar"><IconBuscar aria-hidden="true" /><span className="sr-only">Buscar indicador</span><input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar indicador…" /></label>
      <button
        type="button"
        className={`indicadores-vista ${mostrarTodos ? '' : 'is-active'}`}
        aria-pressed={!mostrarTodos}
        onClick={() => {
          setMostrarTodos((actual) => !actual);
          setGrupo('todos');
          setBusqueda('');
        }}
      >
        Solo con datos
      </button>
    </>
  );

  return (
    <ViewGrid template="rows-band-main" className="indicadores-page">
      <div className="indicadores-banda">
        <header className="view-toolbar indicadores-summary">
          <div className="indicadores-summary-copy"><IconIndicadores aria-hidden="true" /><span><span className="micro-label">{titulo}</span><strong>{indicadores.length} indicadores</strong></span></div>
          <div className="indicadores-preparacion" aria-label={`Datos completos: ${preparacion}% en promedio`}>
            <AnilloAvance className="indicadores-anillo" tamano="mini" valor={preparacion} total={100} centro={<>{preparacion}<small>%</small></>} de={null} ariaLabel={`Datos completos: ${preparacion}% en promedio`} />
            <div><small>Datos completos</small><span><i data-estado="medido" />{medidos} con datos</span><span><i data-estado="parcial" />{parciales} parciales</span><span><i data-estado="instrumentar" />{instrumentar} sin datos</span></div>
          </div>
        </header>
        <section className="indicadores-familias" aria-label="Datos por grupo de indicadores">
          {familias.map((familia) => (
            <article className="panel indicador-familia" key={familia.id} data-grupo={familia.id}>
              <header><span><span className="micro-label">{familia.items.length} {familia.items.length === 1 ? 'indicador' : 'indicadores'}</span><strong>{familia.label}</strong></span><span className="indicador-familia-cobertura" title="Promedio de datos completos del grupo"><b className="tnum">{familia.cobertura}%</b><small>con datos</small></span></header>
              {/* Barra segmentada por estado de medición: no existe historia
                  temporal por familia, así que nada debe parecer una serie. */}
              <PillApilada
                size="compact"
                titulo={`Datos de ${familia.label}: ${familia.medidos} con datos, ${familia.parciales} parciales, ${familia.instrumentar} sin datos`}
                partes={[
                  { nombre: 'Con datos', valor: familia.medidos, color: 'var(--success)' },
                  { nombre: 'Parciales', valor: familia.parciales, color: 'var(--warn)' },
                  { nombre: 'Sin datos', valor: familia.instrumentar, color: 'var(--dato-resto)' },
                ]}
              />
              <div className="indicador-familia-reparto">
                <AnilloDistribucion
                  titulo={`Datos de ${familia.label}`}
                  centroEtiqueta={familia.items.length === 1 ? 'indicador' : 'indicadores'}
                  partes={[
                    { nombre: 'Con datos', valor: familia.medidos, color: 'var(--success)' },
                    { nombre: 'Parciales', valor: familia.parciales, color: 'var(--warn)' },
                    { nombre: 'Sin datos', valor: familia.instrumentar, color: 'var(--dato-resto)' },
                  ]}
                />
                <div className="indicador-familia-leyenda" aria-hidden="true">
                  <span><i data-estado="medido" />{familia.medidos} con datos</span>
                  <span><i data-estado="parcial" />{familia.parciales} parciales</span>
                  <span><i data-estado="instrumentar" />{familia.instrumentar} sin datos</span>
                </div>
              </div>
              <footer>
                <span>{familia.fuentes} {familia.fuentes === 1 ? 'fuente' : 'fuentes'} de datos</span>
                {familia.instrumentar > 0 && CAPTURA_POR_GRUPO[familia.id] && navegar && (
                  <button
                    type="button"
                    className="indicador-familia-captura"
                    onClick={() => navegar(CAPTURA_POR_GRUPO[familia.id].path)}
                    title={`${familia.instrumentar} sin datos · ${CAPTURA_POR_GRUPO[familia.id].label}`}
                  >
                    {CAPTURA_POR_GRUPO[familia.id].label} →
                  </button>
                )}
              </footer>
            </article>
          ))}
        </section>
      </div>

      <ViewGrid template={mostrarTodos ? undefined : 'cols-main-context'} className="indicadores-main">
        <ViewRegion
          eyebrow={mostrarTodos ? 'Todos los indicadores' : 'Solo con datos'}
          title={`${visibles.length} ${visibles.length === 1 ? 'indicador' : 'indicadores'}`}
          actions={controlesMatriz}
          flush
          className="indicadores-matriz"
          bodyClassName="indicadores-columnas"
          label={titulo}
        >
          {/* La región conserva su composición aun con filtro vacío: la grilla
              mantiene el alto, el vacío se centra en la celda de datos y la
              nota de segmentación queda como pie fijo de la región. */}
          <div className="indicadores-tabla-scroll">
            <AppDataTable density="comfortable" caption={titulo} className="indicadores-tabla">
              <thead>
                <tr>
                  <ColumnaOrdenable clave="id" orden={ordenIndicadores.orden} onOrdenar={ordenIndicadores.alternar} className="indicador-col-id">N.º</ColumnaOrdenable>
                  <ColumnaOrdenable clave="nombre" orden={ordenIndicadores.orden} onOrdenar={ordenIndicadores.alternar}>Indicador</ColumnaOrdenable>
                  <ColumnaOrdenable clave="valor" orden={ordenIndicadores.orden} onOrdenar={ordenIndicadores.alternar} className="indicador-col-valor">Valor</ColumnaOrdenable>
                  <ColumnaOrdenable clave="completitud" orden={ordenIndicadores.orden} onOrdenar={ordenIndicadores.alternar} className="indicador-col-cobertura">Datos</ColumnaOrdenable>
                  <ColumnaOrdenable clave="fuente" orden={ordenIndicadores.orden} onOrdenar={ordenIndicadores.alternar} className="indicador-col-fuente">Fuente</ColumnaOrdenable>
                </tr>
              </thead>
              <tbody>
                {ordenIndicadores.ordenadas.map((indicador) => (
                  <tr className="indicador-row" data-estado={indicador.estado} key={indicador.id}>
                    <td className="indicador-col-id"><span className="indicador-id tnum">{String(indicador.id).padStart(2, '0')}</span></td>
                    <th scope="row" className="indicador-nombre"><strong>{indicador.nombre}</strong><small>{GRUPOS[indicador.grupo]}</small></th>
                    <td className="indicador-valor tnum"><strong>{indicador.display}</strong><small><i />{ESTADO_LABEL[indicador.estado]}</small></td>
                    <td className="indicador-cobertura"><span className="indicador-cobertura-barra"><span><b style={{ width: `${indicador.completitud}%` }} /></span><small className="tnum">{indicador.completitud}%</small></span></td>
                    <td className="indicador-col-fuente indicador-fuente">{indicador.fuente}</td>
                  </tr>
                ))}
              </tbody>
            </AppDataTable>
            {visibles.length === 0 && (
              <div className="indicadores-vacio">
                <EmptyState
                  variant="compact"
                  Icon={IconBuscar}
                  title="Sin indicadores con este filtro"
                  description="Ajusta el grupo o la búsqueda; los indicadores sin fuente siguen visibles como «Sin datos»."
                  actions={<button type="button" className="btn-ghost" onClick={() => {
                    setGrupo('todos');
                    setBusqueda('');
                    setMostrarTodos(true);
                  }}>Quitar filtros</button>}
                />
              </div>
            )}
          </div>
          {mostrarTodos && <footer className="indicadores-nota">
            <strong>Desgloses previstos</strong>
            <span>Interno / externo · sector público / privado / otros · cualitativo / cuantitativo / mixto.</span>
            {/* En piezas, sin punto y coma (dueño, 3 oct). */}
            <p className="indicadores-piezas"><span>Los indicadores sin datos siguen a la vista para que sepas qué falta registrar</span><span>Nunca se rellenan con estimaciones</span></p>
          </footer>}
        </ViewRegion>

        {!mostrarTodos && (
          <ViewRegion
            eyebrow="Por grupo"
            title="Faltan datos"
            meta={`${instrumentar} sin datos`}
            className="indicadores-brechas"
            label={`${instrumentar} ${instrumentar === 1 ? 'indicador' : 'indicadores'} sin datos, por grupo`}
          >
            <div className="indicadores-brechas-lista" role="list">
              {brechasPorGrupo.map((brecha) => <span className="indicadores-brecha" role="listitem" key={brecha.id}>
                <span><strong>{brecha.label}</strong><small className="tnum">{brecha.valor}</small></span>
                <span
                  className="indicadores-brecha-barra"
                  role="meter"
                  aria-label={`${brecha.label}: ${brecha.valor} sin datos`}
                  aria-valuenow={brecha.valor}
                  aria-valuemin="0"
                  aria-valuemax={instrumentar}
                ><i style={{ '--brecha-share': brecha.valor / mayorBrecha }} /></span>
              </span>)}
            </div>
            <footer className="indicadores-brechas-nota"><strong>Solo informa, no prioriza.</strong><span>El equipo decide qué registrar primero; ArtTracker muestra dónde faltan datos.</span></footer>
          </ViewRegion>
        )}
      </ViewGrid>
    </ViewGrid>
  );
}
