import { useRef, useState } from 'react';
import { Dialog } from '@astryxdesign/core/Dialog';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { useToast } from '@astryxdesign/core/Toast';
import AppDateField from '../../components/AppDateField.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import BrandBootMark from '../../components/BrandBootMark.jsx';
import ChartEmptyState from '../../components/ChartEmptyState.jsx';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { KanbanBoard, KanbanCard, KanbanLane } from '../../components/KanbanBoard.jsx';
import { SelectorColor } from '../../components/Catalogos.jsx';
import {
  AnilloDistribucion, BarrasApiladas, BulletChart, ColumnasPorDia, DeltaCorte, FilaAvance, PillApilada,
} from '../../components/graficos.jsx';
import {
  Avatar, ChipCategoria, ChipDeadline, ChipEstadoProyecto, ChipPipeline, ChipRol, ChipTipo,
  DataTable, EmptyState, IconButton, Kpi, LogEntry, ModuleHeading, Progress,
  ReadInspector, ViewGrid, ViewRegion, ViewSwitch, ViewToolbar,
} from '../../components/ui.jsx';
import {
  IconAgregar, IconAlerta, IconCalendario, IconCerrar, IconEditar, IconEliminar,
  IconCarga, IconCronograma, IconHecha, IconIndicadores, IconKit, IconMas, IconPendiente,
} from '../../lib/icons.js';
import { AntesAhora, Cambio, CambioDeDias, Capsula, Destacado, Hueco, MarcaTono } from '../../components/Piezas.jsx';
import SelectorDeObjeto from '../../components/SelectorDeObjeto.jsx';
import './kit-visual.css';

function PiezasDelKit() {
  const [elegida, setElegida] = useState(0);
  const [dias, setDias] = useState(3);
  return (
    <div className="kit-piezas">
      <Destacado etiqueta="Envío final" valor="mié 17 feb" tono={dias > 0 ? 'warn' : undefined}><CambioDeDias dias={dias} /></Destacado>
      <div className="kit-piezas-linea">
        <Capsula tipo="persona" persona={RESPONSABLE_KIT} />
        <Capsula tipo="fecha" proyecto={PROYECTOS_KIT[0]} detalle="28 dic">Lunes</Capsula>
        <Capsula proyecto={PROYECTOS_KIT[0]} Icon={IconCronograma} onClick={() => setDias((d) => (d > 4 ? -2 : d + 1))}>Codificación</Capsula>
        <Cambio>Nuevo</Cambio>
        <Hueco Icon={IconEditar}>Responsable</Hueco>
        <AntesAhora Icon={IconCalendario} proyecto={PROYECTOS_KIT[0]} antes="20 ene" ahora="25 ene">Informe</AntesAhora>
      </div>
      <div className="kit-piezas-filas se-arma">
        {['Trabajo de campo', 'Codificación', 'Informe'].map((nombre, i) => (
          <button key={nombre} type="button" className="fila-tinte kit-piezas-fila" aria-pressed={elegida === i} onClick={() => setElegida(i)}>
            <MarcaTono Icon={IconCronograma} tamano="chica" proyecto={PROYECTOS_KIT[0]} />{nombre}
          </button>
        ))}
      </div>
    </div>
  );
}

const SECCIONES = [
  { id: 'fundamentos', label: 'Fundamentos' },
  { id: 'acciones', label: 'Acciones' },
  { id: 'composicion', label: 'Composición' },
  { id: 'datos', label: 'Datos' },
  { id: 'estados', label: 'Estados' },
  { id: 'movimiento', label: 'Movimiento' },
];

const ESPACIOS = [
  ['1', '4'], ['2', '8'], ['3', '12'], ['4', '16'], ['5', '20'],
  ['6', '24'], ['7', '32'], ['8', '40'], ['9', '48'],
];

const MOVIMIENTO = [
  { id: 'press', label: 'Presión', value: '120 ms', token: '--dur-press', note: 'Respuesta táctil de controles.' },
  { id: 'fast', label: 'Rápida', value: '160 ms', token: '--dur-fast', note: 'Hover, color y foco auxiliar.' },
  { id: 'base', label: 'Base', value: '220 ms', token: '--dur-base', note: 'Cambio de estado perceptible.' },
  { id: 'panel', label: 'Panel', value: '280 ms', token: '--dur-panel', note: 'Entrada ocasional de superficies.' },
];

const RESPONSABLE_KIT = {
  id: 'persona-kit', nombre: 'Andrea Torres', iniciales: 'AT', rol: 'analista',
};
const PROYECTOS_KIT = [
  {
    id: 'proyecto-kit-activo', codigo: 'EST-024', nombre: 'Estudio de servicios públicos',
    color: '#357f78', icono: null, estado: 'activo', avanceManual: 64,
    deadline: '2026-09-30', confianzaFin: 'confirmada', etapaPipeline: 'analisis',
    categoriaId: 'categoria-kit', etapas: [],
  },
  {
    id: 'proyecto-kit-pausa', codigo: 'CON-011', nombre: 'Consultoría territorial',
    color: '#a56d25', icono: null, estado: 'pausado', avanceManual: 42,
    deadline: '2026-10-24', confianzaFin: 'estimada', etapaPipeline: 'informe',
    categoriaId: 'categoria-kit', etapas: [],
  },
];
const DATA_PRODUCTO_KIT = {
  proyectos: PROYECTOS_KIT,
  macros: [],
  micros: [],
  responsables: [RESPONSABLE_KIT],
  bitacora: [],
  catalogos: {
    categorias: [{ id: 'categoria-kit', nombre: 'Evaluación', color: '#357f78' }],
    estadosProyecto: [{ id: 'pausado', nombre: 'En pausa', color: '#a56d25' }],
  },
};
const ENTRADA_KIT = {
  id: 'entrada-kit', tipo: 'decision', fecha: '2026-07-19',
  texto: 'Se confirmó el alcance y la siguiente revisión operativa.',
};

const DIAS_SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const ETAPAS_KIT = [
  { id: 'etapa-a', label: 'Etapa A' },
  { id: 'etapa-b', label: 'Etapa B' },
  { id: 'etapa-c', label: 'Etapa C' },
  { id: 'etapa-d', label: 'Etapa D' },
];

const SERIES_GRAFICAS_KIT = [
  { nombre: 'Serie primaria', color: 'var(--data-primary)' },
  { nombre: 'Serie secundaria', color: 'var(--data-bright)' },
  { nombre: 'Serie de atención', color: 'var(--data-warn)' },
];

const CARGA_GRAFICA_KIT = [
  { etiqueta: 'P1', partes: [{ ...SERIES_GRAFICAS_KIT[0], valor: 4 }, { ...SERIES_GRAFICAS_KIT[1], valor: 2 }] },
  { etiqueta: 'P2', partes: [{ ...SERIES_GRAFICAS_KIT[0], valor: 3 }, { ...SERIES_GRAFICAS_KIT[1], valor: 3 }, { ...SERIES_GRAFICAS_KIT[2], valor: 2 }] },
  { etiqueta: 'P3', partes: [{ ...SERIES_GRAFICAS_KIT[0], valor: 5 }, { ...SERIES_GRAFICAS_KIT[2], valor: 4 }] },
  { etiqueta: 'P4', partes: [{ ...SERIES_GRAFICAS_KIT[0], valor: 2 }, { ...SERIES_GRAFICAS_KIT[1], valor: 4 }] },
  { etiqueta: 'P5', partes: [{ ...SERIES_GRAFICAS_KIT[0], valor: 4 }, { ...SERIES_GRAFICAS_KIT[1], valor: 2 }, { ...SERIES_GRAFICAS_KIT[2], valor: 1 }] },
];

const DISTRIBUCION_GRAFICA_KIT = SERIES_GRAFICAS_KIT.map((serie, index) => ({
  ...serie,
  valor: [6, 3, 1][index],
}));

const PULSO_GRAFICA_KIT = DIAS_SEMANA.map((etiqueta, index) => ({
  etiqueta,
  esHoy: index === 3,
  partes: [
    { ...SERIES_GRAFICAS_KIT[0], valor: [1, 2, 1, 3, 2, 0, 1][index] },
    { ...SERIES_GRAFICAS_KIT[1], valor: [0, 1, 0, 1, 1, 0, 0][index] },
  ],
}));

const CARGA_CERO_GRAFICA_KIT = ['P1', 'P2', 'P3'].map((etiqueta) => ({
  etiqueta,
  partes: SERIES_GRAFICAS_KIT.map((serie) => ({ ...serie, valor: 0 })),
}));

function Recipe({ id, title, description, children, wide = false }) {
  return (
    <section className={`kit-recipe ${wide ? 'is-wide' : ''}`} aria-labelledby={`kit-${id}`}>
      <header className="kit-recipe-head">
        <div>
          <span className="micro-label">{id}</span>
          <h2 id={`kit-${id}`}>{title}</h2>
        </div>
        <p>{description}</p>
      </header>
      <div className="kit-recipe-stage">{children}</div>
    </section>
  );
}

function ChartFrame({ title, description, children, className = '' }) {
  return (
    <figure className={`chart-frame ${className}`.trim()} aria-label={title}>
      {(title || description) && (
        <figcaption className="chart-frame-caption">
          {title && <strong>{title}</strong>}
          {description && <span>{description}</span>}
        </figcaption>
      )}
      {children}
    </figure>
  );
}

function TokenFoundations() {
  return (
    <div className="kit-foundations">
      <div className="kit-token-group">
        <h3>Escala espacial</h3>
        <div className="kit-space-scale">
          {ESPACIOS.map(([step, value]) => (
            <div key={step}>
              <i style={{ width: `var(--space-${step})` }} />
              <span>space-{step}</span><strong>{value}px</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="kit-token-group">
        <h3>Superficies y semántica</h3>
        <div className="kit-swatches">
          <span className="is-primary">Primario</span>
          <span className="is-surface">Superficie</span>
          <span className="is-success">Correcto</span>
          <span className="is-warning">Atención</span>
          <span className="is-danger">Crítico</span>
        </div>
        <div className="kit-type-scale">
          <span className="is-title">Título · 22</span>
          <span className="is-section">Sección · 17</span>
          <span className="is-body">Cuerpo · 15</span>
          <span className="is-note">Nota · 13</span>
          <span className="is-caption">Caption · 12</span>
        </div>
      </div>
    </div>
  );
}

function KitChartLibrary() {
  return (
    <div className="kit-chart-library">
      <ChartFrame title="Carga apilada" description="La misma primitiva responsive que usa Carga." className="is-wide">
        <BarrasApiladas columnas={CARGA_GRAFICA_KIT} capacidad={8} formatoTotal={(valor) => `${valor} d`} />
        <div className="leyenda" aria-label="Series de la muestra neutral">
          {SERIES_GRAFICAS_KIT.map((serie) => (
            <span className="leyenda-item" key={serie.nombre}>
              <i className="leyenda-muestra" style={{ background: serie.color }} aria-hidden="true" />
              {serie.nombre}
            </span>
          ))}
        </div>
      </ChartFrame>

      <ChartFrame title="Distribución compacta" description="Proporción legible aun cuando la superficie es breve.">
        <PillApilada partes={DISTRIBUCION_GRAFICA_KIT} titulo="Distribución neutral de tres series" />
        <div className="kit-chart-summary">
          {DISTRIBUCION_GRAFICA_KIT.map((serie) => (
            <span key={serie.nombre}>
              <i style={{ background: serie.color }} aria-hidden="true" />
              <small>{serie.nombre}</small>
              <strong className="tnum">{serie.valor}</strong>
            </span>
          ))}
        </div>
      </ChartFrame>

      <ChartFrame title="Pulso diario" description="La primitiva de Bitácora conserva cada slot y su tabla equivalente.">
        <ColumnasPorDia dias={PULSO_GRAFICA_KIT} />
      </ChartFrame>

      <ChartFrame title="Avance comparado" description="Etiqueta, progreso y extremo comparten una sola fila.">
        <div className="kit-chart-progress">
          <FilaAvance etiqueta="Serie primaria" pct={64} color="var(--data-primary)" />
          <FilaAvance etiqueta="Serie secundaria" pct={42} color="var(--data-bright)" />
          <FilaAvance etiqueta="Serie de atención" pct={18} color="var(--data-warn)" />
        </div>
      </ChartFrame>

      <ChartFrame title="Plan vs. real (bullet)" description="Medida ejecutada contra el plan comprometido; el exceso cambia a semántico.">
        <div className="kit-chart-progress">
          <BulletChart etiqueta="Dentro de plan" valor={64} objetivo={100} color="var(--data-primary)" formato={(v) => `${v}%`} />
          <BulletChart etiqueta="Excede el plan" valor={112} objetivo={100} color="var(--data-primary)" formato={(v) => `${v}%`} />
          <BulletChart etiqueta="Sin plan declarado" valor={38} color="var(--data-bright)" formato={(v) => `${v}%`} />
        </div>
      </ChartFrame>

      <ChartFrame title="Distribución con lectura central" description="Reparto real de un conjunto con su total al centro; vacío explícito.">
        <div className="kit-chart-rings">
          <AnilloDistribucion titulo="Distribución neutral" partes={DISTRIBUCION_GRAFICA_KIT} centroEtiqueta="total" />
          <AnilloDistribucion titulo="Conjunto sin datos" partes={[]} centro={0} centroEtiqueta="sin datos" />
        </div>
      </ChartFrame>

      <ChartFrame title="Delta entre cortes" description="Variación con dirección y fecha del corte anterior; sin base declara primera observación.">
        <div className="kit-chart-progress">
          <DeltaCorte delta={6} fechaAnterior="14 jul" />
          <DeltaCorte delta={-3} fechaAnterior="14 jul" />
          <DeltaCorte delta={0} fechaAnterior="14 jul" />
          <DeltaCorte />
        </div>
      </ChartFrame>

      <ChartFrame title="Estado cero" description="La escala permanece visible y la ausencia no fabrica observaciones.">
        <div className="chart-state-stack kit-chart-zero" data-empty>
          <BarrasApiladas columnas={CARGA_CERO_GRAFICA_KIT} capacidad={8} />
          <ChartEmptyState Icon={IconCalendario} eyebrow="Periodo sin datos" title="Sin observaciones" description="Conserva escala y contexto hasta que exista una serie real." />
        </div>
      </ChartFrame>
    </div>
  );
}

function MotionFoundations() {
  return (
    <div className="kit-motion-layout">
      <div className="kit-motion-grid">
        {MOVIMIENTO.map((item) => (
          <button
            key={item.id}
            type="button"
            className="kit-motion-card"
            style={{ '--kit-motion-duration': `var(${item.token})` }}
            aria-label={`${item.label}: ${item.value}. ${item.note}`}
          >
            <span className="kit-motion-track" aria-hidden="true"><i /></span>
            <span className="kit-motion-copy"><strong>{item.label}</strong><small>{item.note}</small></span>
            <span className="kit-motion-value tnum">{item.value}</span>
          </button>
        ))}
      </div>
      <dl className="kit-motion-rules">
        <div><dt>Entrada</dt><dd><code>ease-out</code> · respuesta inmediata</dd></div>
        <div><dt>Movimiento</dt><dd><code>ease-in-out</code> · continuidad espacial</dd></div>
        <div><dt>Teclado</dt><dd>sin desplazamientos ni escalado</dd></div>
        <div><dt>Reducido</dt><dd>posición inmóvil; sólo cambio útil de estado</dd></div>
      </dl>
    </div>
  );
}

function SelectorObjetoDemo({ value, onChange }) {
  return (
    <div className="kit-project-rail-demo">
      <div className="kit-selector-objeto">
        <SelectorDeObjeto
          proyectos={PROYECTOS_KIT}
          proyecto={PROYECTOS_KIT.find((proyecto) => proyecto.id === value) ?? null}
          onSeleccionar={onChange}
        />
      </div>
      <dl className="kit-project-rail-rules">
        <div><dt>Componente</dt><dd>La receta renderiza el mismo SelectorDeObjeto que vive en el panel de Proyectos.</dd></div>
        <div><dt>Escala</dt><dd>Se busca por código, nombre o cliente; recientes arriba e histórico al final.</dd></div>
        <div><dt>Activo</dt><dd>Color del proyecto, marca lateral y aria-selected; el color no es la única señal.</dd></div>
        <div><dt>Acceso</dt><dd>Combobox con flechas, Intro y Escape; el foco vuelve al disparador.</dd></div>
      </dl>
    </div>
  );
}

function TemporalWorkbenchDemo({ mode, onModeChange, inspector, onInspectorChange }) {
  const inspectorTriggerRef = useRef(null);
  const rangeTriggerRef = useRef(null);
  const rangeStartRef = useRef(null);
  const [rangeEditor, setRangeEditor] = useState(false);
  const [rangeApplied, setRangeApplied] = useState({ inicio: '', fin: '' });
  const [rangeDraft, setRangeDraft] = useState(rangeApplied);
  const ocultarInspector = () => {
    onInspectorChange(false);
  };
  const enfocarRangeTrigger = () => requestAnimationFrame(() => rangeTriggerRef.current?.focus());
  const abrirRangeEditor = () => {
    setRangeDraft(rangeApplied);
    setRangeEditor(true);
    requestAnimationFrame(() => rangeStartRef.current?.focus());
  };
  const cancelarRangeEditor = () => {
    setRangeDraft(rangeApplied);
    setRangeEditor(false);
    enfocarRangeTrigger();
  };
  const aplicarRangeEditor = (event) => {
    event.preventDefault();
    setRangeApplied(rangeDraft);
    setRangeEditor(false);
    enfocarRangeTrigger();
  };

  return (
    <div className="kit-temporal-demo">
      <div className="kit-temporal-toolbar">
        <ViewSwitch
          value={mode}
          onChange={onModeChange}
          label="Geometría temporal"
          options={[{ id: 'mes', label: 'Mes' }, { id: 'cronograma', label: 'Cronograma' }]}
        />
        <div className="kit-temporal-toolbar-actions">
          <button ref={inspectorTriggerRef} type="button" className="btn-ghost" onClick={() => onInspectorChange(!inspector)}>
            {inspector ? 'Ocultar inspector' : 'Mostrar inspector'}
          </button>
        </div>
      </div>
      <form className={`kit-temporal-range ${rangeEditor ? 'is-editing' : 'is-compact'}`} aria-label="Ventana temporal de muestra" onSubmit={aplicarRangeEditor}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !rangeEditor) return;
          event.preventDefault();
          cancelarRangeEditor();
        }}>
        {rangeEditor ? <>
          <label><span>Inicio</span><input ref={rangeStartRef} type="date" value={rangeDraft.inicio} onChange={(event) => setRangeDraft((actual) => ({ ...actual, inicio: event.target.value }))} /></label>
          <label><span>Fin</span><input type="date" value={rangeDraft.fin} onChange={(event) => setRangeDraft((actual) => ({ ...actual, fin: event.target.value }))} /></label>
          <button type="submit" className="btn-cta" disabled={!rangeDraft.inicio || !rangeDraft.fin || rangeDraft.inicio > rangeDraft.fin}>Aplicar</button>
          <button type="button" className="btn-ghost" onClick={cancelarRangeEditor}>Cancelar</button>
        </> : <>
          <span><IconCronograma aria-hidden="true" /><small>Ventana confirmada</small><strong className="tnum">{rangeApplied.inicio && rangeApplied.fin ? `${rangeApplied.inicio} — ${rangeApplied.fin}` : 'Plan completo'}</strong></span>
          <button ref={rangeTriggerRef} type="button" className="btn-ghost" aria-expanded="false" onClick={abrirRangeEditor}>Ajustar ventana</button>
        </>}
      </form>
      <div className={`kit-temporal-shell ${inspector ? '' : 'is-canvas-only'}`.trim()}>
        <section className="kit-temporal-canvas" aria-label={mode === 'mes' ? 'Canvas mensual de muestra' : 'Canvas de cronograma de muestra'}>
          {mode === 'mes' ? (
            <div className="kit-month-demo" role="img" aria-label="Retícula mensual de siete columnas sin eventos">
              <div className="kit-month-demo-head" aria-hidden="true">
                {DIAS_SEMANA.map((dia) => <span key={dia}>{dia}</span>)}
              </div>
              <div className="kit-month-demo-grid" aria-hidden="true">
                {Array.from({ length: 14 }, (_, index) => <i key={index} />)}
              </div>
            </div>
          ) : (
            <div className="kit-gantt-demo" role="img" aria-label="Geometría de cronograma sin actividades ni fechas">
              <div className="kit-gantt-demo-axis" aria-hidden="true">
                <span />{Array.from({ length: 6 }, (_, index) => <i key={index} />)}
              </div>
              <div className="kit-gantt-demo-row" aria-hidden="true"><span /><div><i className="is-start" /></div></div>
              <div className="kit-gantt-demo-row" aria-hidden="true"><span /><div><i className="is-middle" /></div></div>
              <div className="kit-gantt-demo-row" aria-hidden="true"><span /><div><i className="is-end" /></div></div>
            </div>
          )}
        </section>
        {inspector && (
          <ReadInspector eyebrow="Lectura" title="Detalle temporal" onClose={ocultarInspector} returnFocusRef={inspectorTriggerRef}>
            <div className="meta-row"><IconCalendario aria-hidden="true" /><span className="meta-row-label">Selección</span><span className="meta-row-value">Sin evento</span></div>
            <div className="meta-row"><IconCronograma aria-hidden="true" /><span className="meta-row-label">Escala</span><span className="meta-row-value">Contexto visible</span></div>
          </ReadInspector>
        )}
      </div>
      <dl className="kit-composition-rules">
        <div><dt>Canvas</dt><dd>Mes preserva siete columnas; Cronograma conserva labels y escala temporal.</dd></div>
        <div><dt>Scroll</dt><dd>El workbench es dueño del desplazamiento; nunca empuja el shell completo.</dd></div>
        <div><dt>Inspector</dt><dd>Lectura contextual de 260 px; al cerrar devuelve foco al disparador y se apila antes de recortar el canvas.</dd></div>
        <div><dt>Edición</dt><dd>La ventana inicia compacta; Aplicar, Cancelar o Escape cierran el borrador y devuelven foco al disparador.</dd></div>
        <div><dt>Editor compacto</dt><dd>La edición toma el alto útil y pausa el canvas; Cancelar o Escape restituyen lienzo y foco.</dd></div>
        <div><dt>Estado cero</dt><dd>La geometría permanece visible y no se fabrican eventos ni actividades.</dd></div>
      </dl>
    </div>
  );
}

function KanbanDemo({ stage, onMove }) {
  return (
    <div className="kit-kanban-demo">
      <KanbanBoard label="Muestra interactiva de tablero Kanban">
        {ETAPAS_KIT.map((item) => (
          <KanbanLane
            key={item.id}
            id={`kit-${item.id}`}
            title={item.label}
            count={stage === item.id ? 1 : 0}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (event.dataTransfer.getData('text/plain') === 'tarjeta-neutral') onMove(item.id);
            }}
            empty={<p className="kit-kanban-empty"><IconCarga aria-hidden="true" /><span><strong>Destino disponible</strong><small>Sin tarjetas</small></span></p>}
          >
            {stage === item.id && (
              <KanbanCard
                draggable
                ariaLabel="Tarjeta neutral — arrastra a otra etapa"
                onDragStart={(event) => {
                  event.dataTransfer.setData('text/plain', 'tarjeta-neutral');
                  event.dataTransfer.effectAllowed = 'move';
                }}
              >
                <div className="kit-kanban-card-content"><strong>Tarjeta neutral</strong><span>Sin datos del producto</span></div>
                <DropdownMenu
                  placement="below"
                  className="app-dropdown-menu is-below"
                  button={{
                    label: 'Mover tarjeta neutral a otra etapa',
                    icon: <IconMas aria-hidden="true" />,
                    variant: 'ghost',
                    size: 'sm',
                    className: 'kit-kanban-card-menu',
                    isIconOnly: true,
                  }}
                  hasChevron={false}
                  menuWidth="var(--popover-menu-width)"
                  items={ETAPAS_KIT.map((destination) => ({
                    label: destination.label,
                    isDisabled: destination.id === stage,
                    onClick: () => onMove(destination.id),
                  }))}
                />
              </KanbanCard>
            )}
          </KanbanLane>
        ))}
      </KanbanBoard>
      <dl className="kit-composition-rules">
        <div><dt>Eje</dt><dd>Etapas en una fila; nombre y conteo sobreviven al modo compacto, y la continuación horizontal queda contenida en el tablero.</dd></div>
        <div><dt>Componente</dt><dd>KanbanBoard, KanbanLane y KanbanCard son los mismos componentes que usa Cartera.</dd></div>
        <div><dt>Tarjeta</dt><dd>Una superficie, un título y una acción secundaria ligada al objeto.</dd></div>
        <div><dt>Destino cero</dt><dd>La columna vacía sigue siendo un destino de trabajo, no una ausencia rota.</dd></div>
        <div><dt>Acceso</dt><dd>El menú ofrece la misma mutación que el arrastre, con etapa actual deshabilitada.</dd></div>
      </dl>
    </div>
  );
}

export default function KitVisual() {
  const toast = useToast();
  const [seccion, setSeccion] = useState('fundamentos');
  const [densidad, setDensidad] = useState('standard');
  const [dialogo, setDialogo] = useState(false);
  const [confirmacion, setConfirmacion] = useState(false);
  const [fechaMuestra, setFechaMuestra] = useState('');
  const [inspector, setInspector] = useState(true);
  const [alertaDemo, setAlertaDemo] = useState(true);
  const [railItem, setRailItem] = useState('proyecto-kit-activo');
  const [colorMuestra, setColorMuestra] = useState('#357f78');
  const [temporalMode, setTemporalMode] = useState('mes');
  const [temporalInspector, setTemporalInspector] = useState(true);
  const [kanbanStage, setKanbanStage] = useState('etapa-a');
  const [bootReplay, setBootReplay] = useState(0);
  const alertaCloseRef = useRef(null);
  const alertaRestoreRef = useRef(null);
  const readInspectorTriggerRef = useRef(null);

  const cerrarAlertaDemo = () => {
    setAlertaDemo(false);
    requestAnimationFrame(() => alertaRestoreRef.current?.focus());
  };
  const restaurarAlertaDemo = () => {
    setAlertaDemo(true);
    requestAnimationFrame(() => alertaCloseRef.current?.focus());
  };

  return (
    <div className="page-frame kit-page has-toolbar">
      <header className="page-frame-header kit-header">
        <ModuleHeading
          eyebrow="Identidad 1.2.0 · Harmony Contract 1.2.19"
          title="Kit visual de ArtTracker"
          description="Catálogo vivo de los componentes que gobiernan la aplicación."
          Icon={IconKit}
        />
        <span className="chip chip--success"><IconHecha aria-hidden="true" /> Fuente operativa</span>
      </header>

      <ViewToolbar className="page-frame-toolbar kit-toolbar" label="Secciones del kit visual">
        <ViewSwitch value={seccion} onChange={setSeccion} options={SECCIONES} label="Sección del catálogo" />
        <p><strong>Regla:</strong> tokens compartidos, una receta por elemento y estados verificables.</p>
      </ViewToolbar>

      <div className="page-frame-body kit-body" tabIndex="-1">
        {seccion === 'fundamentos' && <>
          <Recipe id="F01" title="Fundamentos" description="La geometría, tipografía y semántica que toda superficie debe consumir." wide>
            <TokenFoundations />
          </Recipe>
          <Recipe id="F02" title="Selector de proyecto" description="El objeto de las secciones de proyecto: se elige en el panel del riel, no en una franja de tarjetas." wide>
            <SelectorObjetoDemo value={railItem} onChange={setRailItem} />
          </Recipe>
        </>}

        {seccion === 'acciones' && <>
          <Recipe id="A01" title="Acciones" description="Primaria, secundaria, iconográfica, destructiva y deshabilitada. Toda acción solo-icono usa IconButton + Tooltip y conserva un nombre contextual.">
            <div className="kit-actions-row">
              <button className="btn-cta"><IconAgregar aria-hidden="true" />Crear</button>
              <button className="btn-ghost"><IconEditar aria-hidden="true" />Editar</button>
              <IconButton label="Editar elemento" Icon={IconEditar} />
              <IconButton label="Eliminar elemento" Icon={IconEliminar} danger />
              <IconButton
                label="Acción no disponible"
                Icon={IconEliminar}
                disabled
                disabledReason="Disponible cuando no existan vínculos activos"
              />
              <button className="btn-cta" disabled>Procesando…</button>
            </div>
          </Recipe>
          <Recipe id="A02" title="Selector de vista" description="Una selección de N con teclado, foco roving y estado activo único.">
            <ViewSwitch
              value={densidad}
              onChange={setDensidad}
              label="Densidad de ejemplo"
              options={[{ id: 'compact', label: 'Compacta' }, { id: 'standard', label: 'Estándar' }, { id: 'comfortable', label: 'Cómoda' }]}
            />
          </Recipe>
          <Recipe id="A03" title="Campos" description="Texto, selección y fecha comparten altura, radio, etiqueta y foco.">
            <div className="kit-form-grid">
              <div className="field"><label htmlFor="kit-text">Texto</label><input id="kit-text" className="input" defaultValue="Valor editable" /></div>
              <div className="field"><label htmlFor="kit-select">Selección</label><select id="kit-select" className="select" defaultValue="uno"><option value="uno">Opción uno</option><option value="dos">Opción dos</option></select></div>
              <AppDateField label="Fecha" value={fechaMuestra} onChange={setFechaMuestra} />
              <div className="field"><label htmlFor="kit-disabled">Deshabilitado</label><input id="kit-disabled" className="input" value="Sin edición" disabled readOnly /></div>
            </div>
          </Recipe>
          <Recipe id="A04" title="Diálogo y confirmación" description="Overlay centrado, foco inicial, cierre explícito y retorno al disparador.">
            <div className="kit-actions-row">
              <button className="btn-ghost" onClick={() => setDialogo(true)}>Abrir diálogo informativo</button>
              <button className="btn-ghost" onClick={() => setConfirmacion(true)}><IconAlerta aria-hidden="true" />Abrir confirmación sensible</button>
            </div>
          </Recipe>
          <Recipe id="A05" title="Menú contextual" description="Popover ligero, anclado al trigger y con navegación de teclado." wide>
            <div className="kit-popover-demo">
              <DropdownMenu
                placement="below"
                className="app-dropdown-menu is-below"
                button={{ label: 'Abrir menú', icon: <IconMas aria-hidden="true" />, variant: 'secondary', size: 'sm' }}
                menuWidth="var(--popover-menu-width)"
                items={[
                  { label: 'Ver detalle', icon: <IconIndicadores aria-hidden="true" />, onClick: () => {} },
                  { label: 'Editar configuración', icon: <IconEditar aria-hidden="true" />, onClick: () => {} },
                  { type: 'divider' },
                  { label: 'Acción no disponible', isDisabled: true },
                ]}
              />
              <dl className="kit-popover-rules">
                <div><dt>Origen</dt><dd>Crece desde el trigger; el diálogo permanece centrado.</dd></div>
                <div><dt>Ritmo</dt><dd>4 px de borde interior, 32 px por acción y texto de 13 px.</dd></div>
                <div><dt>Salida</dt><dd>Escape, selección o clic exterior devuelven el foco.</dd></div>
                <div><dt>Tarjeta</dt><dd>La acción secundaria se ancla al objeto y ofrece una vía equivalente al arrastre.</dd></div>
              </dl>
            </div>
          </Recipe>
        </>}

        {seccion === 'composicion' && <>
          <Recipe id="C01" title="Workbench temporal" description="Una gramática compartida para Mes y Cronograma: toolbar, canvas completo, scroll propio e inspector de lectura." wide>
            <TemporalWorkbenchDemo
              mode={temporalMode}
              onModeChange={setTemporalMode}
              inspector={temporalInspector}
              onInspectorChange={setTemporalInspector}
            />
          </Recipe>
          <Recipe id="C02" title="Tablero Kanban" description="Etapas continuas, tarjeta operativa, destino vacío y acción accesible equivalente al arrastre." wide>
            <KanbanDemo stage={kanbanStage} onMove={setKanbanStage} />
          </Recipe>
          <Recipe id="C03" title="Grilla de armonía (Contrato v1)" description="ViewGrid reparte todo el alto disponible; cada ViewRegion es dueña de su scroll y los hermanos igualan altura; el vacío ocupa su celda." wide>
            <div className="kit-harmony-stage">
              <ViewGrid template={['rows-band-main']}>
                <div className="mod-kpi-band">
                  <Kpi label="Fila auto" value="1" />
                  <Kpi label="Regiones" value="3" />
                  <Kpi label="Scroll de página" value="0" />
                </div>
                <ViewGrid template={['cols-main-aside']}>
                  <ViewRegion eyebrow="Región dominante" title="Lista con scroll propio" meta="12 filas" flush>
                    <DataTable density="compact" caption="Muestra de región con desborde interno">
                      <thead><tr><th>Elemento</th><th>Valor</th></tr></thead>
                      <tbody>
                        {Array.from({ length: 12 }, (_, i) => (
                          <tr key={i}><td>Registro {i + 1}</td><td className="tnum">{(i + 1) * 4}</td></tr>
                        ))}
                      </tbody>
                    </DataTable>
                  </ViewRegion>
                  <ViewRegion eyebrow="Región hermana" title="Vacío que ocupa su celda" center>
                    <EmptyState variant="compact" Icon={IconPendiente} title="Sin datos" description="La región conserva la altura de su fila." />
                  </ViewRegion>
                </ViewGrid>
              </ViewGrid>
            </div>
          </Recipe>
        </>}

        {seccion === 'datos' && <>
          <Recipe id="D01" title="Banda KPI" description="Una sola fuente visual para indicadores; color semántico sólo con brecha real." wide>
            <div className="mod-kpi-band">
              <Kpi label="Indicador A" value="24" />
              <Kpi label="Indicador B" value="8" />
              <Kpi label="Atención" value="3" tone="mod-kpi--warn" />
              <Kpi label="Crítico" value="1" tone="mod-kpi--danger" />
            </div>
          </Recipe>
          <Recipe id="D02" title="Tabla de datos" description="Tres densidades gobernadas por la misma primitiva." wide>
            <div className="kit-table-controls">
              <ViewSwitch value={densidad} onChange={setDensidad} label="Densidad de tabla" options={[{ id: 'compact', label: 'Compacta' }, { id: 'standard', label: 'Estándar' }, { id: 'comfortable', label: 'Cómoda' }]} />
            </div>
            <div className="kit-table-wrap">
              <DataTable density={densidad} caption="Muestra neutral de la tabla del kit">
                <thead><tr><th>Elemento</th><th>Estado</th><th>Valor</th><th>Acción</th></tr></thead>
                <tbody>
                  <tr><td>Registro A</td><td><span className="chip chip--success">Listo</span></td><td>64%</td><td><IconButton label="Editar registro A" Icon={IconEditar} /></td></tr>
                  <tr><td>Registro B</td><td><span className="chip chip--warn">Atención</span></td><td>42%</td><td><IconButton label="Editar registro B" Icon={IconEditar} /></td></tr>
                  <tr><td>Registro C</td><td><span className="chip">Pendiente</span></td><td>78%</td><td><IconButton label="Editar registro C" Icon={IconEditar} /></td></tr>
                </tbody>
              </DataTable>
            </div>
            <dl className="kit-table-rules">
              <div><dt>Columna clave</dt><dd>La identidad inicial puede fijarse; la lectura final cede antes de cubrir datos.</dd></div>
              <div><dt>Overflow</dt><dd>El viewport horizontal tiene nombre, foco, scrollbar y teclas ← → propias.</dd></div>
              <div><dt>Foco</dt><dd>Ninguna celda enfocada queda detrás de una columna sticky.</dd></div>
              <div><dt>Continuación</dt><dd>El pie explica el desplazamiento sólo cuando la tabla realmente desborda.</dd></div>
            </dl>
          </Recipe>
          <Recipe id="D03" title="Gráficas y leyendas" description="Catálogo vivo de las primitivas compartidas por Puerto, Carga, Bitácora y Equipo." wide>
            <KitChartLibrary />
            <dl className="kit-chart-rules">
              <div><dt>Color</dt><dd>Identifica una serie o proyecto; nunca sustituye un estado semántico.</dd></div>
              <div><dt>Leyenda</dt><dd>Sólo aparece con series presentes y abre el objeto cuando es interactiva.</dd></div>
              <div><dt>Estado cero</dt><dd>Conserva escala y contexto, explica la ausencia y no fabrica observaciones.</dd></div>
              <div><dt>Acceso</dt><dd>Todo SVG informativo tiene nombre y tabla equivalente para lectura asistida.</dd></div>
            </dl>
          </Recipe>
          <Recipe id="D04" title="Identidad y metadatos de producto" description="Componentes productivos reales para persona, proyecto, avance, estado y memoria operativa." wide>
            <div className="kit-product-components">
              <section className="kit-product-identity" aria-label="Identidad de persona y proyecto">
                <div><Avatar resp={RESPONSABLE_KIT} /><ChipRol resp={RESPONSABLE_KIT} /></div>
                <div><IconoProyecto proyecto={PROYECTOS_KIT[0]} size="proyecto" /><strong>{PROYECTOS_KIT[0].codigo}</strong></div>
                <SelectorColor valor={colorMuestra} etiqueta="la muestra del kit" onChange={setColorMuestra} />
              </section>
              <section className="kit-product-status" aria-label="Estado y avance de proyecto">
                <div className="kit-product-chips">
                  <ChipCategoria proyecto={PROYECTOS_KIT[0]} data={DATA_PRODUCTO_KIT} />
                  <ChipPipeline proyecto={PROYECTOS_KIT[0]} />
                  <ChipDeadline proyecto={PROYECTOS_KIT[0]} />
                  <ChipEstadoProyecto proyecto={PROYECTOS_KIT[1]} data={DATA_PRODUCTO_KIT} siempre />
                  <ChipTipo tipo="decision" />
                </div>
                <Progress pct={64} />
              </section>
              <LogEntry entrada={ENTRADA_KIT} resp={RESPONSABLE_KIT} proyecto={PROYECTOS_KIT[0]} />
            </div>
          </Recipe>
          <Recipe id="D05" title="Piezas de Notas" description="Destacado, cambio, cápsulas, hueco, antes y ahora, fila con tinte y marca en tono." wide>
            <PiezasDelKit />
          </Recipe>
        </>}

        {seccion === 'estados' && <>
          <Recipe id="E01" title="Estados vacíos" description="Variantes compacta, estándar y de marca con un ritmo común." wide>
            <div className="kit-empty-grid">
              <EmptyState variant="compact" Icon={IconPendiente} title="Sin resultados" description="Ajusta los filtros para ampliar la búsqueda." />
              <EmptyState Icon={IconCalendario} title="Todavía no hay contenido" description="La superficie explica el siguiente paso sin inventar datos." actions={<button className="btn-ghost">Acción contextual</button>} />
              <EmptyState variant="brand" title="Listo para empezar" description="La marca se reserva para momentos realmente vacíos." />
            </div>
          </Recipe>
          <Recipe id="E02" title="Carga y feedback" description="La espera conserva la geometría; el aviso persiste y la confirmación no bloquea." wide>
            <div className="kit-feedback-grid">
              <section className="kit-feedback-card" aria-labelledby="kit-feedback-loading">
                <span className="micro-label" id="kit-feedback-loading">Carga de ruta</span>
                <div className="panel module-loading-card" role="status" aria-label="Muestra neutral de carga de módulo">
                  <span className="micro-label">Preparando módulo</span>
                  <div className="module-loading-line is-title" aria-hidden="true" />
                  <ul className="module-loading-filas" aria-hidden="true">
                    {[0, 1, 2].map((i) => <li key={i}><i /><span><b /><b /></span></li>)}
                  </ul>
                </div>
              </section>

              <section className="kit-feedback-card" aria-labelledby="kit-feedback-alert">
                <span className="micro-label" id="kit-feedback-alert">Aviso persistente</span>
                {alertaDemo ? (
                  <div className="app-error-banner" role="status" aria-label="Muestra visual de aviso persistente">
                    <span><strong>Revisa esta operación.</strong> El detalle técnico permanece disponible. <code>DET-001</code></span>
                    <IconButton buttonRef={alertaCloseRef} className="btn-ghost" label="Cerrar muestra de aviso" Icon={IconCerrar} onClick={cerrarAlertaDemo} />
                  </div>
                ) : (
                  <button ref={alertaRestoreRef} className="btn-ghost" onClick={restaurarAlertaDemo}>Restaurar muestra de aviso</button>
                )}
              </section>

              <section className="kit-feedback-card" aria-labelledby="kit-feedback-toast">
                <span className="micro-label" id="kit-feedback-toast">Confirmación transitoria</span>
                <div className="kit-feedback-copy">
                  <IconHecha aria-hidden="true" />
                  <span><strong>Breve y no bloqueante</strong><small>Confirma una acción; no reemplaza un error persistente ni una decisión.</small></span>
                </div>
                <button
                  className="btn-ghost"
                  onClick={() => toast({ body: 'Muestra del Kit: acción confirmada.', uniqueID: 'kit-feedback-preview' })}
                >
                  Mostrar notificación
                </button>
              </section>
            </div>
            <dl className="kit-feedback-rules">
              <div><dt>Carga</dt><dd>Reproduce la estructura del módulo y respeta movimiento reducido.</dd></div>
              <div><dt>Aviso</dt><dd>Permanece en contexto, explica el problema y ofrece cierre explícito.</dd></div>
              <div><dt>Toast</dt><dd>Confirma sin interrumpir; usa el viewport y la deduplicación de Astryx.</dd></div>
              <div><dt>Datos</dt><dd>Las muestras son neutrales: nunca simulan personas, proyectos ni resultados.</dd></div>
            </dl>
          </Recipe>
          <Recipe id="E03" title="Inspector de lectura" description="Consulta primero; la edición es una acción inequívoca." wide>
            {inspector ? (
              <ReadInspector eyebrow="Detalle" title="Elemento seleccionado" onClose={() => setInspector(false)} returnFocusRef={readInspectorTriggerRef} footer={<button className="btn-cta"><IconEditar aria-hidden="true" />Editar</button>}>
                <div className="meta-row"><IconIndicadores aria-hidden="true" /><span className="meta-row-label">Estado</span><span className="meta-row-value"><span className="chip chip--success">Listo</span></span></div>
                <div className="meta-row"><IconCalendario aria-hidden="true" /><span className="meta-row-label">Periodo</span><span className="meta-row-value">Dato contextual</span></div>
                <div className="meta-row"><IconAlerta aria-hidden="true" /><span className="meta-row-label">Observación</span><span className="meta-row-value">Sin incidencias</span></div>
              </ReadInspector>
            ) : <button ref={readInspectorTriggerRef} className="btn-ghost" onClick={() => setInspector(true)}>Mostrar inspector</button>}
            <dl className="kit-inspector-rules">
              <div><dt>Prioridad</dt><dd>El lienzo principal conserva completa su unidad de lectura antes de ceder ancho al contexto.</dd></div>
              <div><dt>Rail compacto</dt><dd>El inspector usa el rail contextual de 260 px cuando convive con un workbench estrecho.</dd></div>
              <div><dt>Reflujo</dt><dd>Si la pareja ya no cabe, el contexto sale de la composición lateral sin recortar el lienzo.</dd></div>
              <div><dt>Salida</dt><dd>Cerrar o Escape desmontan la lectura y devuelven foco al disparador exacto; un diálogo abierto conserva prioridad.</dd></div>
            </dl>
          </Recipe>
        </>}

        {seccion === 'movimiento' && <>
          <Recipe id="M01" title="Ritmo de interacción" description="Cuatro duraciones canónicas; pasa el puntero o enfoca cada muestra para comparar el ritmo." wide>
            <MotionFoundations />
          </Recipe>
          <Recipe id="M02" title="Feedback de presión" description="Breve, reversible y reservado al puntero; el teclado responde sin desplazamiento.">
            <div className="kit-actions-row">
              <button className="btn-cta"><IconAgregar aria-hidden="true" />Presiona</button>
              <button className="btn-ghost"><IconEditar aria-hidden="true" />Compara</button>
              <IconButton label="Probar presión de icono" Icon={IconEditar} />
            </div>
          </Recipe>
          <Recipe id="M03" title="Principio de frecuencia" description="Cuanto más frecuente es una acción, menos movimiento debe interponerse.">
            <div className="kit-frequency">
              <span><strong>Frecuente</strong><small>instantánea</small></span>
              <i aria-hidden="true" />
              <span><strong>Ocasional</strong><small>transición breve</small></span>
              <i aria-hidden="true" />
              <span><strong>Excepcional</strong><small>entrada explicativa</small></span>
            </div>
          </Recipe>
          <Recipe id="M04" title="Firma de arranque" description="El isotipo es la única firma de marca secuencial: slow, easing productivo y stagger tokenizado." wide>
            <div className="kit-brand-motion">
              <div className="kit-brand-motion-mark" key={bootReplay}><BrandBootMark label="Muestra de la firma de arranque de ArtTracker" /></div>
              <div className="kit-brand-motion-copy">
                <span className="micro-label">Momento de marca</span>
                <strong>Cuatro elementos, una sola secuencia</strong>
                <p>La geometría vive en un componente compartido por Splash y Kit; color, tamaño, duración y stagger salen de tokens.</p>
                <button className="btn-ghost" onClick={() => setBootReplay((value) => value + 1)}>Reproducir firma</button>
              </div>
              <dl className="kit-motion-rules">
                <div><dt>Duración</dt><dd><code>--dur-slow</code> · 420 ms</dd></div>
                <div><dt>Stagger</dt><dd><code>--dur-stagger</code> · 60 ms</dd></div>
                <div><dt>Easing</dt><dd><code>--ease-productive</code></dd></div>
                <div><dt>Reducido</dt><dd>Sin secuencia; la marca aparece completa.</dd></div>
              </dl>
            </div>
          </Recipe>
        </>}
      </div>

      {dialogo && (
        <Dialog isOpen onOpenChange={(open) => !open && setDialogo(false)} purpose="info" width="var(--dialog-width-medium)">
          <AppDialogHeader title="Diálogo del kit" subtitle="Estado real de overlay y foco" onClose={() => setDialogo(false)} />
          <div className="kit-dialog-body">
            <p>Esta muestra no modifica datos. Verifica jerarquía, foco, espaciado y cierre por teclado.</p>
            <div className="kit-dialog-actions"><button className="btn-ghost" onClick={() => setDialogo(false)}><IconCerrar aria-hidden="true" />Cerrar</button><button className="btn-cta" onClick={() => setDialogo(false)}>Confirmar muestra</button></div>
          </div>
        </Dialog>
      )}
      {confirmacion && (
        <ConfirmActionDialog
          title="Confirmar acción de muestra"
          subtitle="Muestra del Kit visual"
          eyebrow="No cambia ningún dato"
          tone="destructive"
          details={[
            { label: 'Afecta a', value: 'Solo esta muestra' },
            { label: 'Datos guardados', value: 'Ningún cambio' },
          ]}
          note="Una acción que no se puede deshacer se confirma solo cuando se ve qué afecta y qué pasará."
          confirmLabel="Confirmar muestra"
          onClose={() => setConfirmacion(false)}
          onConfirm={() => {
            setConfirmacion(false);
            toast({ body: 'Muestra del Kit confirmada sin modificar datos.', uniqueID: 'kit-confirm-preview' });
          }}
        >
          <p>Así se ve la confirmación de una acción que no se puede deshacer. Esta muestra no cambia nada.</p>
        </ConfirmActionDialog>
      )}
    </div>
  );
}
