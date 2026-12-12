// Decisiones — Gestión › Decisiones. Solo lectura: junta lo que
// se decidió en la cartera (líneas «Decisión:» de las notas, entradas de tipo
// decisión y actas de la reunión de estatus) y lleva a la nota que lo dice,
// que es la única fuente de verdad. Nada de esta vista cambia datos.
import { useMemo, useState } from 'react';
import { fmtCorto } from '../../lib/domain.js';
import { origenDeDecision, registroDeDecisiones } from '../../lib/decisiones.js';
import {
  AppDataTable, EmptyState, FiltroProyecto, IconButton, PageHeader, PeopleGroup, ViewRegion, ViewSwitch, ViewToolbar,
} from '../../components/ui.jsx';
import { MODOS_BITACORA } from '../../lib/modos-bitacora.js';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import ColumnaOrdenable, { useOrdenTabla } from '../../components/ColumnaOrdenable.jsx';
import { IconAbrir, IconBuscar, IconCerrar, IconHistorial } from '../../lib/icons.js';

const normalizar = (texto) => String(texto ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// En la nota se escribe «Decisión: ampliar…»; suelta en la tabla, la frase
// empieza con mayúscula. Solo presentación: el texto guardado no cambia.
const comoFrase = (texto) => String(texto ?? '').replace(/^\p{Ll}/u, (letra) => letra.toLocaleUpperCase('es'));

export default function RegistroDecisiones({ data, eventoId = null, quitarEvento, abrirNota, irABitacora }) {
  const [proyectoId, setProyectoId] = useState('todos');
  const [responsableId, setResponsableId] = useState('todos');
  const [consulta, setConsulta] = useState('');

  const registro = useMemo(() => registroDeDecisiones(data), [data]);
  const proyectos = useMemo(() => new Map((data.proyectos ?? []).map((p) => [p.id, p])), [data.proyectos]);
  const personas = useMemo(() => new Map((data.responsables ?? []).map((r) => [r.id, r])), [data.responsables]);

  // Solo se ofrecen los proyectos y las personas que tienen decisiones: un
  // filtro que no puede devolver nada es una trampa.
  const proyectosConDecisiones = useMemo(() => [...new Set(registro.map((item) => item.proyectoId))]
    .map((id) => proyectos.get(id)).filter(Boolean)
    .sort((a, b) => String(a.codigo).localeCompare(String(b.codigo))), [registro, proyectos]);
  const responsablesConDecisiones = useMemo(() => [...new Set(registro.flatMap((item) => item.responsableIds))]
    .map((id) => personas.get(id)).filter(Boolean)
    .sort((a, b) => a.nombre.localeCompare(b.nombre)), [registro, personas]);

  const evento = eventoId ? (data.eventos ?? []).find((item) => item.id === eventoId) : null;

  const visibles = useMemo(() => {
    const aguja = normalizar(consulta.trim());
    return registro.filter((item) => {
      if (eventoId && item.reunion?.id !== eventoId) return false;
      if (proyectoId !== 'todos' && item.proyectoId !== proyectoId) return false;
      if (responsableId !== 'todos' && !item.responsableIds.includes(responsableId)) return false;
      if (!aguja) return true;
      const proyecto = proyectos.get(item.proyectoId);
      const nombres = item.responsableIds.map((id) => personas.get(id)?.nombre ?? '');
      return normalizar([item.texto, item.tema, proyecto?.nombre, proyecto?.codigo, ...nombres].join(' ')).includes(aguja);
    });
  }, [registro, eventoId, proyectoId, responsableId, consulta, proyectos, personas]);
  // Orden por columna (U24); sin elegir, de la más reciente a la más antigua.
  const accesoresOrden = useMemo(() => ({
    fecha: (item) => item.fecha,
    proyecto: (item) => proyectos.get(item.proyectoId)?.nombre ?? null,
    texto: (item) => item.texto,
    responsable: (item) => personas.get(item.responsableIds[0])?.nombre ?? null,
  }), [proyectos, personas]);
  const ordenDecisiones = useOrdenTabla(visibles, accesoresOrden);

  const hayFiltros = proyectoId !== 'todos' || responsableId !== 'todos' || consulta.trim() || eventoId;
  const limpiar = () => {
    setProyectoId('todos');
    setResponsableId('todos');
    setConsulta('');
    if (eventoId) quitarEvento?.();
  };

  return (
    <div className="page-frame has-toolbar gestion-frame decisiones-frame">
      <PageHeader
        eyebrow="Notas"
        title="Bitácora"
        descripcion="Todas las notas de tus proyectos: las que escribes aquí y las que llegan del Reporte del día y de Reuniones. Para algo puntual, «Escribir nota»."
        meta={`${registro.length} ${registro.length === 1 ? 'decisión' : 'decisiones'}`}
      />
      <ViewToolbar
        as="section"
        className="page-frame-toolbar"
        label="Filtros del registro de decisiones"
        modes={irABitacora ? (
          <ViewSwitch
            label="Modo de la bitácora"
            value="decisiones"
            onChange={(valor) => valor !== 'decisiones' && irABitacora(valor)}
            options={MODOS_BITACORA}
          />
        ) : undefined}
        filters={(
          <>
            {eventoId && (
              <span className="filter-chips">
                <button type="button" className="filter-chip" aria-pressed="true" onClick={() => quitarEvento?.()}
                  title="Quitar el filtro de la reunión">
                  Reunión de estatus{evento?.fecha ? ` · ${fmtCorto(evento.fecha)}` : ''}
                  <IconCerrar aria-hidden="true" />
                </button>
              </span>
            )}
            <FiltroProyecto proyectos={proyectosConDecisiones} value={proyectoId} onChange={setProyectoId} />
            <label className={`view-filter ${responsableId !== 'todos' ? 'is-active' : ''}`}>
              <span className="sr-only">Responsable</span>
              <select value={responsableId} onChange={(e) => setResponsableId(e.target.value)} aria-label="Filtrar por responsable">
                <option value="todos">Todo el equipo</option>
                {responsablesConDecisiones.map((persona) => <option key={persona.id} value={persona.id}>{persona.nombre}</option>)}
              </select>
            </label>
            <div className="decisiones-busqueda">
              <IconBuscar aria-hidden="true" />
              <input value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="Buscar decisión" aria-label="Buscar en el registro de decisiones" />
              {consulta && <IconButton label="Limpiar búsqueda" Icon={IconCerrar} onClick={() => setConsulta('')} />}
            </div>
          </>
        )}
      />
      <section className="page-frame-body es-workbench decisiones-body">
        <ViewRegion
          eyebrow="Todas las reuniones y notas"
          title="Decisiones por fecha"
          meta={visibles.length !== registro.length ? `${visibles.length} de ${registro.length}` : null}
          label="Decisiones de todos los proyectos"
          className="gestion-region decisiones-region"
          flush={visibles.length > 0}
          center={visibles.length === 0}
        >
          {visibles.length === 0 ? (
            registro.length === 0 ? (
              <EmptyState
                Icon={IconHistorial}
                title="Todavía no hay decisiones registradas"
                description="Escribe /Decisión en una nota de reunión para que aparezca aquí, con quien la lleva y su fecha."
              />
            ) : (
              <EmptyState
                Icon={IconHistorial}
                title="Ninguna decisión con estos filtros"
                description="Cambia el proyecto, el responsable o la búsqueda."
                actions={hayFiltros ? <button type="button" className="btn-ghost" onClick={limpiar}>Quitar filtros</button> : null}
              />
            )
          ) : (
            <AppDataTable density="standard" caption="Decisiones de todos los proyectos, de la más reciente a la más antigua" className="gestion-tabla decisiones-tabla">
              <thead>
                <tr>
                  <ColumnaOrdenable clave="fecha" orden={ordenDecisiones.orden} onOrdenar={ordenDecisiones.alternar} className="decisiones-col-fecha">Fecha</ColumnaOrdenable>
                  <ColumnaOrdenable clave="proyecto" orden={ordenDecisiones.orden} onOrdenar={ordenDecisiones.alternar} className="decisiones-col-proyecto">Proyecto</ColumnaOrdenable>
                  <ColumnaOrdenable clave="texto" orden={ordenDecisiones.orden} onOrdenar={ordenDecisiones.alternar}>Decisión</ColumnaOrdenable>
                  <ColumnaOrdenable clave="responsable" orden={ordenDecisiones.orden} onOrdenar={ordenDecisiones.alternar} className="decisiones-col-responsable">Responsable</ColumnaOrdenable>
                  <th scope="col" className="decisiones-col-origen">Origen</th>
                  <th scope="col" className="gestion-cell-action"><span className="sr-only">Abrir nota</span></th>
                </tr>
              </thead>
              <tbody>
                {ordenDecisiones.ordenadas.map((item) => {
                  const proyecto = proyectos.get(item.proyectoId);
                  const responsables = item.responsableIds.map((id) => personas.get(id)).filter(Boolean);
                  const autor = personas.get(item.autorId);
                  const detalle = [
                    item.tema,
                    item.seguimiento?.estadoLabel,
                    item.seguimiento?.fecha ? `seguimiento ${fmtCorto(item.seguimiento.fecha)}` : null,
                  ].filter(Boolean).join(' · ');
                  return (
                    <tr key={item.id}>
                      <td className="tnum decisiones-cell-fecha">{fmtCorto(item.fecha)}</td>
                      <td>
                        {proyecto
                          ? <ProyectoIdentidad proyecto={proyecto} />
                          : <span className="decisiones-sin-dato">Toda la cartera</span>}
                      </td>
                      <td>
                        <span className="decisiones-cell-texto">
                          <strong>{comoFrase(item.texto)}</strong>
                          {item.puntos?.length > 0 && (
                            <ul className="decisiones-puntos">
                              {item.puntos.map((punto, indice) => <li key={indice}>{comoFrase(punto)}</li>)}
                            </ul>
                          )}
                          {detalle && <small>{detalle}</small>}
                        </span>
                      </td>
                      <td>
                        {responsables.length ? (
                          <span className="decisiones-cell-personas">
                            <PeopleGroup people={responsables} limit={3} />
                            <span>{responsables.map((persona) => persona.nombre).join(', ')}</span>
                          </span>
                        ) : (
                          <span className="decisiones-sin-dato">
                            Sin nombrar{autor ? <small>Anotó {autor.nombre}</small> : null}
                          </span>
                        )}
                      </td>
                      <td className="decisiones-cell-origen">{origenDeDecision(item, fmtCorto)}</td>
                      <td className="gestion-cell-action">
                        {item.entradaId && proyecto && (
                          <IconButton
                            label={`Abrir la nota de la decisión: ${item.texto}`}
                            tooltip="Abrir la nota en la bitácora"
                            Icon={IconAbrir}
                            onClick={() => abrirNota(item)}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </AppDataTable>
          )}
        </ViewRegion>
      </section>
    </div>
  );
}
