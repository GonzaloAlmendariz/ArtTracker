import { Switch } from '@astryxdesign/core/Switch';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { AppDataTable } from '../../components/ui.jsx';
import { contar, fmtCorto, fmtLargo, hoyISO } from '../../lib/domain.js';
import { aplicarReimportacion, planReimportacion } from '../../lib/operaciones/reimportar.js';
import { FASES_IMPORTACION, analizarLibroCronograma, conFechasDeMacrosOrdenadas, filasQueSiguenComoMacro, personaDelExcel, sinMicrosBloqueadas } from '../../lib/schedule-import.js';
import CambiosDelExcel from './CambiosDelExcel.jsx';
import { conciliarConElExcel, conLoLeido } from '../../lib/schedule-import-conciliar.js';
import OrdenarImportacion from './OrdenarImportacion.jsx';
import { aplicarImportacionCronograma, feriadosParaImportacion } from '../../lib/schedule-import-apply.js';
import { activityFieldLabel, activityFieldValidity } from '../../lib/schedule-import-accessibility.js';
import { leerArchivoCronograma } from '../../lib/schedule-import-file.js';
import {
  IconAlerta, IconCompuerta, IconCronograma, IconEntregable, IconImportar,
  IconParticipantes, IconProyecto, IconRepetir,
} from '../../lib/icons.js';
import './schedule-import.css';
import { repartoPorFuncion } from '../../lib/funciones-a-cargo.js';
import { moduloActivo } from '../../lib/modulos.js';
import { responsablesActivos } from '../../lib/team-management.js';
import SelectorFecha from '../../components/SelectorFecha.jsx';

const FORMAT_LABEL = {
  'daily-grid': 'Gantt diario',
  structured: 'Cronograma estructurado',
};
const CONFIDENCE_LABEL = { high: 'Confianza alta', medium: 'Confianza media', low: 'Confianza baja' };

// Por qué la actividad quedó en esa fase: el libro la declaraba, la persona la
// eligió aquí o en una importación anterior, una palabra del nombre la sugirió,
// la tomó de sus vecinas en el cronograma o nada la sugirió (va a la primera
// fase: conviene revisarla).
function PhaseOrigin({ activity }) {
  if (activity.phaseManual) return <small>Elegida por ti. Se recordará</small>;
  if (activity.phaseSource === 'aprendida') return <small title="La elegiste para esta actividad en una importación anterior">Como la elegiste antes</small>;
  if (!activity.phaseInferred) return <small>Venía en el Excel</small>;
  if (activity.phaseSource === 'vecinas') return <small title={`Toma la fase de "${activity.phaseNeighbor}", la actividad más cercana en el cronograma`}>Fase de la actividad más cercana. Por revisar</small>;
  if (activity.phaseTerm) return <small title="Palabra del nombre que sugirió esta fase">Por la palabra "{activity.phaseTerm}"</small>;
  return <small className="schedule-phase-sin-pista">Fase por defecto. Por revisar</small>;
}

function fileSize(bytes) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function defaultMappings(plan, data) {
  return Object.fromEntries([...new Set(plan.activities.map((item) => item.responsibleRaw).filter(Boolean))]
    .map((raw) => [raw, personaDelExcel(raw, data.responsables)?.id ?? '']));
}

function StepRail({ step }) {
  return <ol className="schedule-import-steps" aria-label="Progreso de importación">
    {['Archivo y destino', 'Revisión', 'Macros y micros', 'Confirmación'].map((label, index) => {
      const number = index + 1;
      return <li key={label} className={number === step ? 'is-active' : number < step ? 'is-done' : ''} aria-current={number === step ? 'step' : undefined}>
        <span>{number}</span><strong>{label}</strong>
      </li>;
    })}
  </ol>;
}

function DetectionSummary({ plan }) {
  if (!plan) return null;
  return <section className="schedule-detection" aria-live="polite">
    <span className={`schedule-confidence is-${plan.confidence}`}><i />{CONFIDENCE_LABEL[plan.confidence]}</span>
    <div><small>Interpretación</small><strong>{FORMAT_LABEL[plan.format] ?? plan.format}</strong></div>
    <div><small>Hoja elegida</small><strong>{plan.sheet}</strong></div>
    <div><small>Fechas</small><strong className="tnum">Del {fmtLargo(plan.horizon.start)} al {fmtLargo(plan.horizon.end)}</strong></div>
    <div><small>Contenido</small><strong>{plan.stats.activities} macros y micros en {contar(plan.stats.phases, 'fase', 'fases')}</strong></div>
  </section>;
}

export default function ScheduleImportDialog({ data, defaultProjectId, onClose, onApplied }) {
  const inputRef = useRef(null);
  const [step, setStep] = useState(1);
  const [projectId, setProjectId] = useState(defaultProjectId ?? data.proyectos[0]?.id ?? '');
  const [file, setFile] = useState(null);
  const [rawSheets, setRawSheets] = useState(null);
  const [candidateSheets, setCandidateSheets] = useState([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [plan, setPlan] = useState(null);
  const [mappings, setMappings] = useState({});
  const [personasElegidas, setPersonasElegidas] = useState([]);
  // Entre ArtTracker y el Excel, cuando dicen cosas distintas.
  const [elecciones, setElecciones] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('integrate');
  const [updateDeadline, setUpdateDeadline] = useState(true);
  const [preserveBaseline, setPreserveBaseline] = useState(true);
  const [createDeliverables, setCreateDeliverables] = useState(true);
  const [registrarFeriados, setRegistrarFeriados] = useState(true);
  const [confirmed, setConfirmed] = useState(false);

  const project = data.proyectos.find((item) => item.id === projectId);
  const existingCount = (data.macros ?? []).filter((item) => item.proyectoId === projectId).length
    + (data.micros ?? []).filter((item) => item.proyectoId === projectId).length;

  useEffect(() => {
    setMode(existingCount > 0 ? 'integrate' : 'create');
    setConfirmed(false);
  }, [existingCount, projectId]);

  const receiveFile = async (nextFile) => {
    // Mientras interpreta un archivo, soltar o elegir otro no arranca otra lectura.
    if (!nextFile || loading) return;
    setLoading(true);
    setError('');
    setPlan(null);
    try {
      const sheets = await leerArchivoCronograma(nextFile);
      const next = analizarLibroCronograma({ sheets, fileName: nextFile.name, defaultYear: year >= 2020 && year <= 2100 ? year : new Date().getFullYear(), fasesAprendidas: data.fasesImportacion });
      setFile(nextFile);
      setRawSheets(sheets);
      setCandidateSheets(next.sheets.filter((sheet) => sheet.activities > 0));
      setSelectedSheet(next.sheet);
      setPlan(conLoLeido(next));
      setElecciones({});
      setPersonasElegidas([]);
      setMappings(defaultMappings(next, data));
    } catch (reason) {
      setFile(null);
      setRawSheets(null);
      setCandidateSheets([]);
      setError(reason?.message ?? String(reason));
    } finally {
      setLoading(false);
    }
  };

  const reanalyze = ({ nextYear = year >= 2020 && year <= 2100 ? year : new Date().getFullYear(), sheet = selectedSheet } = {}) => {
    if (!rawSheets || !file) return;
    setError('');
    try {
      const source = sheet ? rawSheets.filter((item) => item.sheet === sheet) : rawSheets;
      const next = analizarLibroCronograma({ sheets: source, fileName: file.name, defaultYear: nextYear, fasesAprendidas: data.fasesImportacion });
      setPlan(conLoLeido(next));
      setElecciones({});
      setPersonasElegidas([]);
      setSelectedSheet(next.sheet);
      setMappings(defaultMappings(next, data));
    } catch (reason) {
      setError(reason?.message ?? String(reason));
    }
  };

  const editActivity = (key, patch) => {
    // Lo corregido aquí se aplica sin preguntar otra vez.
    const campo = 'name' in patch ? 'nombre' : 'start' in patch || 'end' in patch ? 'fechas' : null;
    setPlan((current) => ({
      ...current,
      activities: current.activities.map((item) => item.key === key ? { ...item, ...patch, ...(campo ? { aMano: [...new Set([...(item.aMano ?? []), campo])] } : {}) } : item),
    }));
    setConfirmed(false);
  };

  // Al reimportar, las filas cuya macro ya tiene micros propias siguen como macro.
  const bloqueadas = useMemo(() => (plan && projectId && existingCount > 0
    ? filasQueSiguenComoMacro(data, projectId, plan) : new Set()), [data, projectId, plan, existingCount]);
  const actividadesOrdenables = useMemo(() => (plan ? sinMicrosBloqueadas(plan.activities, bloqueadas) : []), [plan, bloqueadas]);
  // En un proyecto sin programación, lo que el Excel no dice de quién es se
  // propone a quien tiene esa función. `porFila`: lo elegido en la lista.
  const [porFila, setPorFila] = useState({});
  const reparto = useMemo(() => (existingCount === 0 && projectId && moduloActivo(data.ajustes, 'equipo')
    ? repartoPorFuncion(data, projectId, actividadesOrdenables.map((x) => ({ clave: x.key, nombre: x.name }))) : null), [data, projectId, existingCount, actividadesOrdenables]);
  const personaDeFila = (activity) => porFila[activity.key] ?? (mappings[activity.responsibleRaw] || reparto?.[activity.key] || '');
  const reviewedPlan = useMemo(() => plan ? {
    ...plan,
    activities: conFechasDeMacrosOrdenadas(actividadesOrdenables).map((activity) => ({
      ...activity,
      responsibleId: (reparto ? personaDeFila(activity) : mappings[activity.responsibleRaw]) || null,
      ...(personasElegidas.includes(activity.responsibleRaw) ? { aMano: [...(activity.aMano ?? []), 'responsable'] } : {}),
    })),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  } : null, [mappings, plan, actividadesOrdenables, personasElegidas, reparto, porFila]);
  const selectedActivities = reviewedPlan?.activities.filter((item) => item.include !== false) ?? [];
  const invalidActivities = selectedActivities.filter((item) => !item.name.trim() || !item.phase || !item.start || !item.end || item.end < item.start);
  const conciliacion = useMemo(() => (reviewedPlan && projectId && existingCount > 0
    ? conciliarConElExcel(data, projectId, reviewedPlan, elecciones) : null), [data, projectId, reviewedPlan, existingCount, elecciones]);
  // Primero las fases del libro, luego las estándar que falten: cualquier fila
  // puede ir a cualquier fase, aunque el Excel no la nombre.
  const phaseOptions = [...new Set([...(plan?.activities.map((item) => item.phase).filter(Boolean) ?? []), ...FASES_IMPORTACION])];
  // Filas cuya fase cayó por defecto (sin pista en el nombre): se corrigen en lote.
  const sinPista = plan?.activities.filter((item) => item.include !== false && item.phaseSource === 'defecto' && !item.phaseManual) ?? [];
  const [faseLote, setFaseLote] = useState('');
  const asignarFaseLote = () => {
    if (!faseLote) return;
    const claves = new Set(sinPista.map((item) => item.key));
    setPlan((current) => ({
      ...current,
      activities: current.activities.map((item) => claves.has(item.key)
        ? { ...item, phase: faseLote, phaseInferred: false, phaseManual: true }
        : item),
    }));
    setConfirmed(false);
    setFaseLote('');
  };
  // Feriados del calendario peruano dentro de las fechas que se importan.
  const filasQueQuedan = mode === 'integrate' && conciliacion ? conciliacion.plan.activities.filter((item) => item.include !== false) : selectedActivities;
  const inicioImportado = filasQueQuedan.map((item) => item.start).filter(Boolean).sort()[0];
  const finImportado = filasQueQuedan.map((item) => item.end).filter(Boolean).sort().at(-1);
  const feriadosPropuestos = useMemo(() => feriadosParaImportacion(data, {
    inicio: inicioImportado, fin: finImportado, feriadosExcel: plan?.feriadosExcel ?? [],
  }), [data, inicioImportado, finImportado, plan?.feriadosExcel]);
  const responsibilityGroups = useMemo(() => {
    if (!plan) return [];
    const counts = new Map();
    for (const activity of plan.activities) {
      if (!activity.responsibleRaw) continue;
      counts.set(activity.responsibleRaw, (counts.get(activity.responsibleRaw) ?? 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [plan]);

  // Reimportar (dic 2026): las macros que venían de un Excel anterior y ya
  // no están en este se pueden cerrar como «ya no aplica» (no se borran).
  const desaparecidas = useMemo(() => {
    if (!reviewedPlan || !projectId || existingCount === 0) return [];
    try {
      return planReimportacion(data, projectId, reviewedPlan, { hoy: hoyISO(), elecciones }).desaparecidas
        .filter((item) => item.deImportacion && item.estado !== 'hecha');
    } catch {
      return [];
    }
  }, [data, projectId, reviewedPlan, existingCount, elecciones]);
  // Un Excel que termina antes no adelanta solo la fecha final del proyecto.
  const terminaAntes = existingCount > 0 && Boolean(project?.deadline && finImportado && finImportado < project.deadline);
  useEffect(() => { setUpdateDeadline(!terminaAntes); }, [terminaAntes, projectId]);
  const [cerrarDesaparecidas, setCerrarDesaparecidas] = useState(false);

  const apply = () => {
    try {
      const next = mode === 'integrate' && existingCount > 0 ? aplicarReimportacion(data, {
        proyectoId: projectId,
        plan: reviewedPlan,
        elecciones,
        desaparecidas: cerrarDesaparecidas ? 'no_aplica' : 'conservar',
        hoy: hoyISO(),
        updateDeadline,
        preserveBaseline,
        createDeliverables,
        feriados: registrarFeriados ? feriadosPropuestos.nuevos : [],
      }).datos : aplicarImportacionCronograma(data, {
        projectId,
        plan: reviewedPlan,
        mode,
        updateDeadline,
        preserveBaseline,
        createDeliverables,
        feriados: registrarFeriados ? feriadosPropuestos.nuevos : [],
      });
      onApplied?.({ next, projectId, count: selectedActivities.length, mode });
    } catch (reason) {
      setError(reason?.message ?? String(reason));
    }
  };

  return <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-import-revision)">
    <AppDialogHeader title="Importar cronograma Excel" onClose={onClose} />
    <div className="schedule-import-dialog">
      <StepRail step={step} />

      {step === 1 && <div className="schedule-import-stage">
        <header className="schedule-stage-intro">
          <span><IconImportar aria-hidden="true" /></span>
          <div><h3>Convierte un cronograma de Excel en un plan de trabajo</h3><p>ArtTracker lee el archivo localmente. No ejecuta fórmulas ni modifica el proyecto hasta la confirmación final.</p></div>
        </header>
        <div className="schedule-source-grid">
          <label className="schedule-field"><span><IconProyecto aria-hidden="true" />Proyecto de destino</span>
            <select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
              {data.proyectos.map((item) => <option key={item.id} value={item.id} data-detalle={item.codigo} data-color={item.color ?? undefined}>{item.nombre}</option>)}
            </select>
            <small>{existingCount ? `${existingCount} macros y micros actuales. Se propondrá una actualización.` : 'Sin programación actual. Se propondrá crear el cronograma.'}</small>
          </label>
          <label className="schedule-field"><span>Año de referencia</span>
            <input type="number" min="2020" max="2100" value={year} onChange={(event) => {
              const next = Number(event.target.value);
              setYear(next);
              if (next >= 2020 && next <= 2100) reanalyze({ nextYear: next });
            }} />
            <small>Solo se usa cuando el libro muestra día y mes, pero omite el año.</small>
          </label>
        </div>
        <div className={`schedule-dropzone ${file ? 'has-file' : ''}`} onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => { event.preventDefault(); receiveFile(event.dataTransfer.files?.[0]); }}>
          <input ref={inputRef} type="file" aria-label="Archivo Excel del cronograma" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(event) => { receiveFile(event.target.files?.[0]); event.target.value = ''; }} />
          <IconCronograma aria-hidden="true" />
          {file ? <><strong>{file.name}</strong><span>{fileSize(file.size)}, listo para revisar</span></>
            : <><strong>Arrastra un cronograma .xlsx</strong><span>o selecciona un archivo de hasta 8 MB</span></>}
          <button type="button" className="btn-ghost" onClick={() => inputRef.current?.click()} disabled={loading}>
            {loading ? 'Interpretando…' : file ? 'Cambiar archivo' : 'Seleccionar Excel'}
          </button>
        </div>
        {candidateSheets.length > 1 && <label className="schedule-field is-sheet"><span>Hoja de cronograma</span>
          <select value={selectedSheet} onChange={(event) => { const value = event.target.value; setSelectedSheet(value); reanalyze({ sheet: value }); }}>
            {candidateSheets.map((sheet) => <option key={sheet.name} value={sheet.name} data-detalle={`${sheet.activities} macros y micros`}>{sheet.name}</option>)}
          </select>
        </label>}
        <DetectionSummary plan={plan} />
      </div>}

      {step === 2 && plan && <div className="schedule-import-stage is-review">
        <header className="schedule-review-head">
          <div><span className="micro-label">Interpretación propuesta</span><h3>{file.name}</h3><p>{selectedActivities.length} de {plan.activities.filter((item) => !item.nueva).length} macros y micros seleccionadas, versión {plan.version ?? 'sin fecha declarada'}</p></div>
          <span className={`schedule-confidence is-${plan.confidence}`}><i />{CONFIDENCE_LABEL[plan.confidence]}</span>
        </header>
        {plan.warnings.length > 0 && <div className="schedule-warning"><IconAlerta aria-hidden="true" /><div><strong>Aspectos que requieren revisión</strong>{plan.warnings.map((warning) => <p key={warning}>{warning}</p>)}</div></div>}
        <section className="schedule-mapping">
          <header><div><IconParticipantes aria-hidden="true" /><span><strong>Asignación de responsables</strong><small>El Excel nombra funciones y organizaciones. Elige a la persona del equipo que asume cada grupo.</small></span></div><b>{contar(responsibilityGroups.length, 'grupo', 'grupos')}</b></header>
          <div className="schedule-mapping-list">
            {responsibilityGroups.map(([raw, count]) => <label key={raw}><span><strong>{raw}</strong><small>{count} {count === 1 ? 'macro o micro' : 'macros y micros'}</small></span>
              <select value={mappings[raw] ?? ''} onChange={(event) => { setMappings((current) => ({ ...current, [raw]: event.target.value })); setPersonasElegidas((current) => [...new Set([...current, raw])]); setConfirmed(false); }}>
                <option value="">Sin asignar todavía</option>
                {data.responsables.map((person) => <option key={person.id} value={person.id}>{person.nombre}</option>)}
              </select>
            </label>)}
          </div>
        </section>
        <section className="schedule-activity-review">
          <header><div><IconCronograma aria-hidden="true" /><span><strong>Actividades interpretadas</strong><small>Corrige nombres, fases o fechas antes de continuar.</small></span></div><span>{plan.stats.externalGates} aprobaciones o insumos externos y {plan.stats.deliverables} entregables posibles</span></header>
          {sinPista.length > 0 && (
            <div className="schedule-phase-batch" role="group" aria-label="Cambiar la fase de las actividades en fase por defecto">
              <span><strong>{sinPista.length === 1 ? '1 actividad quedó' : `${sinPista.length} actividades quedaron`} en "{sinPista[0].phase}" por defecto</strong>: su nombre no indica la fase</span>
              <select aria-label="Nueva fase para esas actividades" value={faseLote} onChange={(event) => setFaseLote(event.target.value)}>
                <option value="">Elegir fase</option>
                {phaseOptions.map((phase) => <option key={phase}>{phase}</option>)}
              </select>
              <button type="button" className="btn-ghost" disabled={!faseLote} onClick={asignarFaseLote}>{sinPista.length === 1 ? 'Cambiar su fase' : `Cambiar la fase de las ${sinPista.length}`}</button>
            </div>
          )}
          <div className="schedule-review-table-wrap">
            <AppDataTable caption="Macros y micros interpretadas de la importación" className="schedule-review-table">
              <thead><tr><th scope="col">Usar</th><th scope="col" title="Cada fila entra como macro. Una de 1 o 2 días dentro de otra puede entrar como micro">Actividad</th><th scope="col">Fase</th><th scope="col">Inicio</th><th scope="col">Fin</th>{reparto && <th scope="col">Responsable</th>}<th scope="col">Origen</th><th scope="col">Entregable</th></tr></thead>
              <tbody>{plan.activities.filter((activity) => !activity.nueva).map((activity) => {
                const fieldValidity = activityFieldValidity(activity);
                return <Fragment key={activity.key}><tr className={activity.include === false ? 'is-excluded' : ''}>
                <td><input type="checkbox" aria-label={activityFieldLabel('Incluir', activity)} checked={activity.include !== false} onChange={(event) => editActivity(activity.key, { include: event.target.checked })} /></td>
                <td><input className="schedule-name-input" aria-label={activityFieldLabel('Nombre', activity)} aria-invalid={!fieldValidity.name} value={activity.name} onChange={(event) => editActivity(activity.key, { name: event.target.value })} /><small>{activity.group ? `${activity.group}, ` : ''}fila {activity.row}{activity.product ? `, ${activity.product}` : ''}</small></td>
                <td><select aria-label={activityFieldLabel('Fase', activity)} aria-invalid={!fieldValidity.phase} value={activity.phase} onChange={(event) => editActivity(activity.key, { phase: event.target.value, phaseInferred: false, phaseManual: true })}>{phaseOptions.map((phase) => <option key={phase}>{phase}</option>)}</select><PhaseOrigin activity={activity} /></td>
                <td><SelectorFecha etiqueta={activityFieldLabel('Inicio', activity)} invalido={!fieldValidity.start} valor={activity.start || null} onCambio={(v) => editActivity(activity.key, { start: v ?? '', serie: undefined })} /></td>
                <td><SelectorFecha etiqueta={activityFieldLabel('Fin', activity)} invalido={!fieldValidity.end} valor={activity.end || null} onCambio={(v) => editActivity(activity.key, { end: v ?? '', serie: undefined })} /></td>
                {reparto && <td><select aria-label={activityFieldLabel('Responsable', activity)} value={personaDeFila(activity)}
                  onChange={(event) => { const { value } = event.target; setPorFila((current) => ({ ...current, [activity.key]: value })); setConfirmed(false); }}>
                  <option value="">Sin asignar</option>
                  {responsablesActivos(data).map((person) => <option key={person.id} value={person.id}>{person.nombre}</option>)}
                </select></td>}
                <td><span className={`schedule-source-tag is-${activity.responsibilityType}`}>{activity.externalGate && <IconCompuerta aria-hidden="true" />}{activity.responsibleRaw || 'Sin responsable'}</span><small>{activity.dateEvidence === 'columns' ? 'Fechas declaradas' : activity.dateEvidence === 'grid' ? `Marcas ${activity.markers.join('/') || 'X'}` : 'Periodo escrito'}</small></td>
                <td><label className="schedule-deliverable-toggle"><input type="checkbox" aria-label={activityFieldLabel('Crear entregable', activity)} checked={activity.deliverableCandidate} onChange={(event) => editActivity(activity.key, { deliverableCandidate: event.target.checked })} /><IconEntregable aria-hidden="true" /></label></td>
              </tr>
              {/* Una serie (reportes semanales) se explica en su propia fila: cuántas entregas y cuándo. */}
              {activity.serie && <tr className={`schedule-serie-fila ${activity.include === false ? 'is-excluded' : ''}`}><td /><td colSpan={reparto ? 7 : 6}><IconRepetir aria-hidden="true" />{`Se repite ${activity.serie.semanal ? 'cada semana' : 'cada dos semanas'}: ${activity.serie.fechas.length} entregas (${activity.serie.fechas.map(fmtCorto).join(', ')}). Cada una será una micro de un día con su entregable.`}</td></tr>}
              </Fragment>;
              })}</tbody>
            </AppDataTable>
          </div>
          {plan.unresolved.length > 0 && <p className="schedule-unresolved"><IconAlerta aria-hidden="true" />{plan.unresolved.length === 1 ? '1 fila quedó fuera porque no contiene una fecha aplicable. Permanece visible' : `${plan.unresolved.length} filas quedaron fuera porque no contienen una fecha aplicable. Permanecen visibles`} en el Excel fuente.</p>}
        </section>
      </div>}

      {step === 3 && plan && <div className="schedule-import-stage is-review">
        <OrdenarImportacion activities={actividadesOrdenables} bloqueadas={bloqueadas} phaseOptions={phaseOptions}
          onChange={(activities) => { setPlan((current) => ({ ...current, activities })); setConfirmed(false); }} />
      </div>}

      {step === 4 && reviewedPlan && project && <div className="schedule-import-stage is-confirm">
        <header className="schedule-confirm-hero"><span><IconCompuerta aria-hidden="true" /></span><div><small>Confirmación final</small><h3>{project.nombre} ({project.codigo})</h3><p>No se aplicará ningún cambio hasta que confirmes.</p></div></header>
        {existingCount > 0 ? <section className="schedule-mode-grid">
          <label className={mode === 'integrate' ? 'is-selected' : ''}><input type="radio" name="import-mode" value="integrate" checked={mode === 'integrate'} onChange={() => { setMode('integrate'); setConfirmed(false); }} /><span><strong>Actualizar e integrar</strong><small>Aplica los cambios del Excel y conserva lo que se hizo en ArtTracker.</small></span><b>Recomendado</b></label>
          <label className={mode === 'replace' ? 'is-selected is-danger' : ''}><input type="radio" name="import-mode" value="replace" checked={mode === 'replace'} onChange={() => { setMode('replace'); setConfirmed(false); }} /><span><strong>Reemplazar el cronograma</strong><small>Retira fases, macros y micros actuales del proyecto antes de crear el plan importado.</small></span></label>
        </section> : <div className="schedule-create-mode"><IconCronograma aria-hidden="true" /><div><strong>Crear un cronograma nuevo</strong><span>El proyecto no tiene macros ni micros. Se crearán {selectedActivities.length} elementos en {contar(new Set(selectedActivities.map((item) => item.phase)).size, 'fase', 'fases')}.</span></div></div>}
        {mode === 'integrate' && conciliacion ? (
          <CambiosDelExcel conciliacion={conciliacion} responsables={data.responsables} elecciones={elecciones}
            onElegir={(siguientes) => { setElecciones(siguientes); setConfirmed(false); }} />
        ) : (
          <dl className="schedule-change-summary">
            <div><dt>Macros y micros</dt><dd>{selectedActivities.length}</dd></div>
            <div><dt>Fechas</dt><dd className="is-date tnum">Del {fmtLargo(inicioImportado)}<br />al {fmtLargo(finImportado)}</dd></div>
          </dl>
        )}
        <section className="schedule-options">
          {/* Opciones de sí o no: interruptores, no casillas. */}
          <div><Switch label="Actualizar la fecha final del proyecto" description={project.deadline && finImportado && project.deadline !== finImportado ? `Pasa del ${fmtLargo(project.deadline)} al ${fmtLargo(finImportado)}.` : 'Usará el último día confirmado del cronograma.'} value={updateDeadline} onChange={(valor) => { setUpdateDeadline(valor); setConfirmed(false); }} /></div>
          <div><Switch label="Conservar el plan actual como referencia" description="Si aún no hay un plan aprobado guardado, ArtTracker guardará el actual." value={preserveBaseline} onChange={(valor) => { setPreserveBaseline(valor); setConfirmed(false); }} /></div>
          {feriadosPropuestos.nuevos.length > 0 && <div><Switch
            label={feriadosPropuestos.nuevos.length === 1 ? 'Registrar el feriado nacional del periodo' : `Registrar los ${feriadosPropuestos.nuevos.length} feriados nacionales del periodo`}
            description={`Según el calendario de feriados del Perú: ${feriadosPropuestos.nuevos.map((item) => `${fmtCorto(item.fecha)} (${item.nombre})`).join(', ')}. Valen para todos los proyectos y se descuentan de la carga.`}
            value={registrarFeriados} onChange={(valor) => { setRegistrarFeriados(valor); setConfirmed(false); }} /></div>}
          {mode === 'integrate' && desaparecidas.length > 0 && <div><Switch
            label={desaparecidas.length === 1 ? 'Marcar "ya no aplica" la macro que ya no está en el Excel' : `Marcar "ya no aplica" las ${desaparecidas.length} macros que ya no están en el Excel`}
            description={`${desaparecidas.slice(0, 4).map((item) => item.nombre).join(', ')}${desaparecidas.length > 4 ? ` y ${desaparecidas.length - 4} más` : ''}. No se borran: quedan cerradas con esa marca y se pueden reabrir.`}
            value={cerrarDesaparecidas} onChange={(valor) => { setCerrarDesaparecidas(valor); setConfirmed(false); }} /></div>}
          <div><Switch label="Crear entregables identificados" description={`Se vincularán ${selectedActivities.reduce((n, item) => n + (item.serie ? item.serie.fechas.length : item.deliverableCandidate ? 1 : 0), 0)} entregables al final de sus macros o en cada entrega de una serie, sin duplicar los existentes.`} value={createDeliverables} onChange={(valor) => { setCreateDeliverables(valor); setConfirmed(false); }} /></div>
        </section>
        {feriadosPropuestos.excelNoOficiales.length > 0 && <div className="schedule-replace-warning is-info"><IconAlerta aria-hidden="true" /><span><strong>{feriadosPropuestos.excelNoOficiales.length === 1 ? 'El Excel marca un feriado que no es nacional' : `El Excel marca ${feriadosPropuestos.excelNoOficiales.length} feriados que no son nacionales`}</strong><small>{feriadosPropuestos.excelNoOficiales.map(fmtCorto).join(', ')} no {feriadosPropuestos.excelNoOficiales.length === 1 ? 'está' : 'están'} en el calendario de feriados del Perú, así que no se registra. Si es un feriado regional, agrégalo en Equipo.</small></span></div>}
        {mode === 'replace' && <div className="schedule-replace-warning"><IconAlerta aria-hidden="true" /><span><strong>Reemplazo total del plan de trabajo</strong><small>Las macros y micros actuales de {project.codigo} dejarán de estar activas. ArtTracker conservará el plan anterior como referencia y registrará la decisión en la bitácora.</small></span></div>}
        <label className="schedule-final-check"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span>Confirmo que revisé el proyecto, las fechas, las fases y las asignaciones de responsables.</span></label>
      </div>}

      {error && <div className="schedule-import-error" role="alert"><IconAlerta aria-hidden="true" />{error}</div>}
      <footer className="schedule-import-footer">
        <button type="button" className="btn-ghost" onClick={step === 1 ? onClose : () => { setStep((current) => current - 1); setConfirmed(false); }}>{step === 1 ? 'Cancelar' : 'Atrás'}</button>
        {step < 4 ? <button type="button" className="btn-cta" disabled={!plan || selectedActivities.length === 0 || invalidActivities.length > 0 || loading}
          onClick={() => setStep((current) => current + 1)}>{step === 1 ? 'Revisar interpretación' : step === 2 ? 'Ordenar macros y micros' : 'Preparar confirmación'}</button>
          : <button type="button" className="btn-cta" disabled={!confirmed || invalidActivities.length > 0} onClick={apply}>
            {mode === 'replace' ? 'Reemplazar cronograma' : mode === 'create' ? 'Crear cronograma' : 'Aplicar actualización'}
          </button>}
      </footer>
    </div>
  </Dialog>;
}
