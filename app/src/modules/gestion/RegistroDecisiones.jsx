// Decisiones — Gestión › Decisiones. Junta lo que se decidió en la cartera
// (líneas «Decisión:» de las notas, entradas de tipo decisión y actas de la
// reunión de estatus) y lleva a la nota que lo dice, que es la única fuente de
// verdad. Lo único que cambia aquí es qué pieza del plan cambia cada decisión
// (L8): se escribe como una referencia `#` en la propia línea de la nota.
import { useMemo, useState } from 'react';
import { fmtCorto } from '../../lib/domain.js';
import { ligarPiezaADecision, origenDeDecision, registroDeDecisiones } from '../../lib/decisiones.js';
import { MAX_TEXTO_ENTRADA, entradaBitacoraEditable, updEntrada } from '../../lib/mutators.js';
import { useToast } from '@astryxdesign/core/Toast';
import { useStore } from '../../lib/store.jsx';
import { useIrA } from '../../app/ir-a.jsx';
import {
  AppDataTable, EmptyState, FiltroProyecto, IconButton, PageHeader, PeopleGroup, ViewRegion, ViewSwitch, ViewToolbar,
} from '../../components/ui.jsx';
import { MODOS_BITACORA } from '../../lib/modos-bitacora.js';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import ColumnaOrdenable, { useOrdenTabla } from '../../components/ColumnaOrdenable.jsx';
import { IconAbrir, IconActividades, IconBuscar, IconCerrar, IconEntregable, IconHistorial } from '../../lib/icons.js';

const normalizar = (texto) => String(texto ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// En la nota se escribe «Decisión: ampliar…»; suelta en la tabla, la frase
// empieza con mayúscula. Solo presentación: el texto guardado no cambia.
const comoFrase = (texto) => String(texto ?? '').replace(/^\p{Ll}/u, (letra) => letra.toLocaleUpperCase('es'));

// Piezas del plan de un proyecto que una decisión puede cambiar, con su nombre
// de hoy (la etiqueta guardada en la nota puede haber quedado vieja).
function piezasDelProyecto(data, proyectoId) {
  const proyecto = (data.proyectos ?? []).find((p) => p.id === proyectoId);
  return {
    macro: (data.macros ?? []).filter((m) => m.proyectoId === proyectoId).map((m) => ({ clase: 'macro', id: m.id, nombre: m.nombre })),
    micro: (data.micros ?? []).filter((m) => m.proyectoId === proyectoId).map((m) => ({ clase: 'micro', id: m.id, nombre: m.nombre })),
    entregable: (proyecto?.entregables ?? []).map((e) => ({ clase: 'entregable', id: e.id, nombre: e.nombre })),
  };
}
const GRUPOS_PIEZA = [['macro', 'Macros'], ['micro', 'Micros'], ['entregable', 'Entregables']];

// «Cambia»: las piezas del plan que nombra la decisión, cada una lleva a su
// lugar; si la nota se puede editar, se ligan o se quitan desde aquí.
function CambiaDecision({ data, item, entrada, proyecto }) {
  const { mutate } = useStore();
  const toast = useToast();
  const irA = useIrA();
  const editable = Boolean(proyecto && entrada && entradaBitacoraEditable(entrada) && item.origen !== 'acta');
  const piezas = useMemo(() => (editable || item.cambia?.length ? piezasDelProyecto(data, item.proyectoId) : null), [data, item, editable]);
  if (!editable && !item.cambia?.length) return null;
  const nombreDe = (pieza) => piezas?.[pieza.clase]?.find((p) => p.id === pieza.id)?.nombre ?? pieza.nombre;
  const ir = (pieza) => {
    if (!proyecto) return;
    const base = `/proyectos/${encodeURIComponent(proyecto.id)}`;
    irA(pieza.clase === 'entregable'
      ? `${base}/insumos-entregables?entregable=${encodeURIComponent(pieza.id)}`
      : `${base}/plan-trabajo?actividad=${encodeURIComponent(`${pieza.clase}:${pieza.id}`)}`, { nombre: nombreDe(pieza) });
  };
  const cambiar = (pieza, quitar = false) => {
    const texto = ligarPiezaADecision(entrada.texto, item, pieza, { quitar });
    if (texto === entrada.texto) return;
    // Guardar recortaría la nota: mejor no ligar y decir por qué.
    if (texto.trim().length > MAX_TEXTO_ENTRADA) {
      toast({ body: 'La nota está al límite de largo: acórtala para ligar otra pieza', uniqueID: `ligar-${entrada.id}` });
      return;
    }
    mutate(updEntrada(entrada.id, { texto }));
  };
  const ligadas = new Set((item.cambia ?? []).map((p) => `${p.clase}:${p.id}`));
  const libres = GRUPOS_PIEZA
    .map(([clase, etiqueta]) => [clase, etiqueta, (piezas?.[clase] ?? []).filter((p) => !ligadas.has(`${clase}:${p.id}`))])
    .filter(([, , lista]) => lista.length);
  return (
    <span className="decisiones-cambia">
      {item.cambia?.length > 0 && <span className="decisiones-cambia-rotulo">Cambia</span>}
      {(item.cambia ?? []).map((pieza) => {
        const Icon = pieza.clase === 'entregable' ? IconEntregable : IconActividades;
        const nombre = nombreDe(pieza);
        return (
          <span key={`${pieza.clase}:${pieza.id}`} className="decisiones-pieza">
            <button type="button" className="decisiones-pieza-ir" onClick={() => ir(pieza)} title={`Ir a ${nombre}`}>
              <Icon aria-hidden="true" />
              <span>{nombre}</span>
            </button>
            {editable && (
              <button type="button" className="decisiones-pieza-quitar" onClick={() => cambiar(pieza, true)}
                aria-label={`Quitar ${nombre} de esta decisión`} title="Quitar">
                <IconCerrar aria-hidden="true" />
              </button>
            )}
          </span>
        );
      })}
      {editable && libres.length > 0 && (
        <label className="decisiones-ligar">
          <span className="sr-only">Ligar esta decisión a una pieza del plan que cambia</span>
          <select value="" onChange={(e) => {
            const [clase, ...resto] = e.target.value.split(':');
            const id = resto.join(':');
            const pieza = piezas?.[clase]?.find((p) => p.id === id);
            if (pieza) cambiar(pieza);
          }}>
            <option value="">{item.cambia?.length ? '+ Otra' : '+ Qué cambia'}</option>
            {libres.map(([clase, etiqueta, lista]) => (
              <optgroup key={clase} label={etiqueta}>
                {lista.map((p) => <option key={p.id} value={`${clase}:${p.id}`}>{p.nombre}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      )}
    </span>
  );
}

export default function RegistroDecisiones({ data, eventoId = null, quitarEvento, abrirNota, irABitacora }) {
  const [proyectoId, setProyectoId] = useState('todos');
  const [responsableId, setResponsableId] = useState('todos');
  const [consulta, setConsulta] = useState('');

  const registro = useMemo(() => registroDeDecisiones(data), [data]);
  const proyectos = useMemo(() => new Map((data.proyectos ?? []).map((p) => [p.id, p])), [data.proyectos]);
  const personas = useMemo(() => new Map((data.responsables ?? []).map((r) => [r.id, r])), [data.responsables]);
  const entradas = useMemo(() => new Map((data.bitacora ?? []).map((e) => [e.id, e])), [data.bitacora]);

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
          // La cuenta va en la cabecera de la región, como en Entradas y
          // Seguimiento; sin decisiones no se muestra «0 decisiones».
          meta={registro.length === 0 ? null
            : visibles.length !== registro.length ? `${visibles.length} de ${registro.length}`
              : `${registro.length} ${registro.length === 1 ? 'decisión' : 'decisiones'}`}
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
                          <CambiaDecision data={data} item={item} proyecto={proyecto} entrada={entradas.get(item.entradaId)} />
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
