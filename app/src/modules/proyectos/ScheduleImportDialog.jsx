import { Switch } from '@astryxdesign/core/Switch';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { contar, fmtCorto, hoyISO } from '../../lib/domain.js';
import { aplicarReimportacion, planReimportacion } from '../../lib/operaciones/reimportar.js';
import { FASES_IMPORTACION, analizarLibroCronograma, conFechasDeMacrosOrdenadas, filasQueSiguenComoMacro, personaDelExcel, sinMicrosBloqueadas } from '../../lib/schedule-import.js';
import CambiosDelExcel, { FechaFinalDelExcel } from './CambiosDelExcel.jsx';
import { conciliarConElExcel, conLoLeido } from '../../lib/schedule-import-conciliar.js';
import VistaPreviaDelPlan from './VistaPreviaDelPlan.jsx';
import { fechasSinTrabajo, personasPorElegir } from '../../lib/plan-del-excel.js';
import { aplicarImportacionCronograma, feriadosParaImportacion } from '../../lib/schedule-import-apply.js';
import { activityFieldLabel, activityFieldValidity } from '../../lib/schedule-import-accessibility.js';
import { leerArchivoCronograma } from '../../lib/schedule-import-file.js';
import { IconAlerta, IconCronograma, IconDesplegar, IconEntregable, IconProyecto } from '../../lib/icons.js';
import './schedule-import.css';
import { DIAS_CORTOS } from '../../lib/selector-fecha.js';
import { repartoPorFuncion } from '../../lib/funciones-a-cargo.js';
import { moduloActivo } from '../../lib/modulos.js';
import { responsablesActivos } from '../../lib/team-management.js';
import SelectorFecha from '../../components/SelectorFecha.jsx';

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

const conDia = (iso) => `${DIAS_CORTOS[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${fmtCorto(iso)}`;

function defaultMappings(plan, data) {
  return Object.fromEntries([...new Set(plan.activities.map((item) => item.responsibleRaw).filter(Boolean))]
    .map((raw) => [raw, personaDelExcel(raw, data.responsables)?.id ?? '']));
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
  const [porFila, setPorFila] = useState({});
  // Entre ArtTracker y el Excel, cuando dicen cosas distintas.
  const [elecciones, setElecciones] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('integrate');
  const [updateDeadline, setUpdateDeadline] = useState(true);
  const [preserveBaseline, setPreserveBaseline] = useState(true);
  const [createDeliverables, setCreateDeliverables] = useState(true);
  const [registrarFeriados, setRegistrarFeriados] = useState(true);
  const [verOpciones, setVerOpciones] = useState(false);
  // Al dejar una persona del Excel sin asignar a propósito, no se vuelve a pedir.
  const [sinAsignar, setSinAsignar] = useState([]);

  const project = data.proyectos.find((item) => item.id === projectId);
  const existingCount = (data.macros ?? []).filter((item) => item.proyectoId === projectId).length
    + (data.micros ?? []).filter((item) => item.proyectoId === projectId).length;

  useEffect(() => {
    setMode(existingCount > 0 ? 'integrate' : 'create');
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
      setPorFila({});
      setMappings(defaultMappings(next, data));
      setSinAsignar([]);
      setStep(2);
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
      setPorFila({});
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
     };

  // Al reimportar, las filas cuya macro ya tiene micros propias siguen como macro.
  const bloqueadas = useMemo(() => (plan && projectId && existingCount > 0
    ? filasQueSiguenComoMacro(data, projectId, plan) : new Set()), [data, projectId, plan, existingCount]);
  const actividadesOrdenables = useMemo(() => (plan ? sinMicrosBloqueadas(plan.activities, bloqueadas) : []), [plan, bloqueadas]);
  // En un proyecto sin programación, lo que el Excel no dice de quién es se
  // propone a quien tiene esa función. `porFila`: lo elegido en la lista.
  const reparto = useMemo(() => (existingCount === 0 && projectId && moduloActivo(data.ajustes, 'equipo')
    ? repartoPorFuncion(data, projectId, actividadesOrdenables.map((x) => ({ clave: x.key, nombre: x.name }))) : null), [data, projectId, existingCount, actividadesOrdenables]);
  const personaDeFila = (activity) => porFila[activity.key] ?? (mappings[activity.responsibleRaw] || (activity.responsibleRaw ? '' : reparto?.[activity.key]) || '');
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
  const asignarFaseLote = (faseLote) => {
    if (!faseLote) return;
    const claves = new Set(sinPista.map((item) => item.key));
    setPlan((current) => ({
      ...current,
      activities: current.activities.map((item) => claves.has(item.key)
        ? { ...item, phase: faseLote, phaseInferred: false, phaseManual: true }
        : item),
    }));
     };
  // Feriados del calendario peruano dentro de las fechas que se importan.
  const filasQueQuedan = mode === 'integrate' && conciliacion ? conciliacion.plan.activities.filter((item) => item.include !== false) : selectedActivities;
  const inicioImportado = filasQueQuedan.map((item) => item.start).filter(Boolean).sort()[0];
  const finImportado = filasQueQuedan.map((item) => item.end).filter(Boolean).sort().at(-1);
  const feriadosPropuestos = useMemo(() => feriadosParaImportacion(data, {
    inicio: inicioImportado, fin: finImportado, feriadosExcel: plan?.feriadosExcel ?? [],
  }), [data, inicioImportado, finImportado, plan?.feriadosExcel]);
  const personas = plan ? personasPorElegir(plan.activities, mappings).filter((p) => !sinAsignar.includes(p.nombre)) : [];
  const sinTrabajo = useMemo(() => (plan ? fechasSinTrabajo(plan.activities, data) : []), [plan, data]);
  const asignar = (nombre, id) => {
    if (id === 'nadie') { setSinAsignar((actual) => [...actual, nombre]); return; }
    setMappings((actual) => ({ ...actual, [nombre]: id }));
    setPersonasElegidas((actual) => [...new Set([...actual, nombre])]);
  };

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
  const terminaAntes = Boolean(project?.deadline && finImportado && finImportado < project.deadline);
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

  const actualiza = mode === 'integrate' && existingCount > 0;
  const entregables = selectedActivities.reduce((n, item) => n + (item.serie ? item.serie.fechas.length : item.deliverableCandidate ? 1 : 0), 0);
  const porResolver = personas.length + sinTrabajo.length + invalidActivities.length + (sinPista.length ? 1 : 0);

  // Lo que se corrige de una fila, con el lápiz.
  const edicion = (activity) => {
    const vale = activityFieldValidity(activity);
    return <div className="excel-edicion">
      <label><span>Nombre</span><input aria-label={activityFieldLabel('Nombre', activity)} aria-invalid={!vale.name} value={activity.name} onChange={(event) => editActivity(activity.key, { name: event.target.value })} /></label>
      <label><span>Fase</span><select aria-label={activityFieldLabel('Fase', activity)} aria-invalid={!vale.phase} value={activity.phase} onChange={(event) => editActivity(activity.key, { phase: event.target.value, phaseInferred: false, phaseManual: true })}>{phaseOptions.map((phase) => <option key={phase}>{phase}</option>)}</select><PhaseOrigin activity={activity} /></label>
      {!activity.nueva && <>
        <div><span>Inicio</span><SelectorFecha etiqueta={activityFieldLabel('Inicio', activity)} invalido={!vale.start} valor={activity.start || null} onCambio={(v) => editActivity(activity.key, { start: v ?? '', serie: undefined })} /></div>
        <div><span>Fin</span><SelectorFecha etiqueta={activityFieldLabel('Fin', activity)} invalido={!vale.end} valor={activity.end || null} onCambio={(v) => editActivity(activity.key, { end: v ?? '', serie: undefined })} /></div>
        {reparto && <label><span>Responsable</span><select aria-label={activityFieldLabel('Responsable', activity)} value={personaDeFila(activity)}
          onChange={(event) => { const { value } = event.target; setPorFila((current) => ({ ...current, [activity.key]: value })); }}>
          <option value="">Sin asignar</option>
          {responsablesActivos(data).map((person) => <option key={person.id} value={person.id}>{person.nombre}</option>)}
        </select></label>}
        <button type="button" className="btn-ghost" aria-pressed={activity.deliverableCandidate === true} onClick={() => editActivity(activity.key, { deliverableCandidate: !activity.deliverableCandidate })}><IconEntregable aria-hidden="true" />{activity.deliverableCandidate ? 'Con entregable' : 'Sin entregable'}</button>
        <button type="button" className="btn-ghost" onClick={() => editActivity(activity.key, { include: false })}>No incluir</button>
      </>}
    </div>;
  };

  return <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-import-revision)">
    <AppDialogHeader title={existingCount > 0 ? 'Actualizar desde Excel' : 'Importar desde Excel'} onClose={onClose} />
    <div className="schedule-import-dialog">
      {step === 1 && <div className="schedule-import-stage">
        {!defaultProjectId && <label className="schedule-field"><span><IconProyecto aria-hidden="true" />Proyecto</span>
          <select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
            {data.proyectos.map((item) => <option key={item.id} value={item.id} data-detalle={item.codigo} data-color={item.color ?? undefined}>{item.nombre}</option>)}
          </select>
        </label>}
        <div className="schedule-dropzone" onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => { event.preventDefault(); receiveFile(event.dataTransfer.files?.[0]); }}>
          <IconCronograma aria-hidden="true" />
          <strong>Cronograma en Excel (.xlsx)</strong>
          <button type="button" className="btn-ghost" onClick={() => inputRef.current?.click()} disabled={loading}>
            {loading ? 'Leyendo el archivo' : 'Elegir archivo'}
          </button>
        </div>
      </div>}
      <input ref={inputRef} className="sr-only" tabIndex={-1} type="file" aria-label="Archivo Excel del cronograma" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onChange={(event) => { receiveFile(event.target.files?.[0]); event.target.value = ''; }} />

      {step === 2 && plan && project && <div className="schedule-import-stage excel-previa">
        <header className="excel-archivo">
          <strong>{file.name}</strong>
          <button type="button" className="btn-quiet" onClick={() => inputRef.current?.click()} disabled={loading}>Cambiar archivo</button>
          {candidateSheets.length > 1 && <label><span>Hoja</span>
            <select value={selectedSheet} onChange={(event) => { const value = event.target.value; setSelectedSheet(value); reanalyze({ sheet: value }); }}>
              {candidateSheets.map((sheet) => <option key={sheet.name} value={sheet.name} data-detalle={`${sheet.activities} macros y micros`}>{sheet.name}</option>)}
            </select>
          </label>}
        </header>

        {porResolver > 0 && <section className="excel-resolver" aria-label="Por resolver">
          <h3>Por resolver <span className="tnum">{porResolver}</span></h3>
          <ul>
            {personas.map((p) => <li key={p.nombre}>
              <span><strong>"{p.nombre}" no está en el equipo</strong><small>{contar(p.actividades, 'actividad', 'actividades')}</small></span>
              <select aria-label={`Quién lleva lo de "${p.nombre}"`} value="" onChange={(event) => asignar(p.nombre, event.target.value)}>
                <option value="">Elegir persona</option>
                {data.responsables.map((person) => <option key={person.id} value={person.id}>{person.nombre}</option>)}
                <option value="nadie">Dejar sin responsable</option>
              </select>
            </li>)}
            {sinTrabajo.map((f) => <li key={f.key}>
              <span><strong>{f.nombre}</strong><small>{f.feriado ? 'Cae en feriado' : 'Cae en fin de semana'}: {conDia(f.fecha)}</small></span>
              <span className="excel-opciones">{f.opciones.map((dia) => <button key={dia} type="button" className="btn-ghost" onClick={() => editActivity(f.key, { start: dia, end: dia })}>{conDia(dia)}</button>)}</span>
            </li>)}
            {sinPista.length > 0 && <li>
              <span><strong>{contar(sinPista.length, 'actividad sin fase', 'actividades sin fase')} en el Excel</strong><small>Van en "{sinPista[0].phase}"</small></span>
              <select aria-label="Fase de esas actividades" value="" onChange={(event) => asignarFaseLote(event.target.value)}>
                <option value="">Elegir fase</option>
                {phaseOptions.map((phase) => <option key={phase}>{phase}</option>)}
              </select>
            </li>}
            {invalidActivities.map((a) => <li key={`falta:${a.key}`} className="is-alto">
              <span><strong>{a.name.trim() || 'Actividad sin nombre'}</strong><small>{!a.name.trim() ? 'Falta el nombre' : !a.phase ? 'Falta la fase' : !a.start || !a.end ? 'Falta la fecha' : 'Termina antes de empezar'}</small></span>
            </li>)}
          </ul>
        </section>}

        {actualiza && conciliacion && <CambiosDelExcel conciliacion={conciliacion} responsables={data.responsables} elecciones={elecciones} onElegir={setElecciones} />}

        {project.deadline && finImportado && finImportado !== project.deadline && <FechaFinalDelExcel actual={project.deadline} delExcel={finImportado} usar={updateDeadline} alElegir={setUpdateDeadline} />}

        <VistaPreviaDelPlan activities={plan.activities} reviewed={(actualiza && conciliacion ? conciliacion.plan : reviewedPlan).activities} responsables={data.responsables} bloqueadas={bloqueadas} phaseOptions={phaseOptions}
          onChange={(activities) => setPlan((current) => ({ ...current, activities }))} nuevas={actualiza ? new Set(conciliacion?.cambios.filter((c) => c.nueva).map((c) => c.clave)) : null} edicion={edicion} incluir={(key) => editActivity(key, { include: true })} />
        {plan.unresolved.length > 0 && <p className="excel-nota"><IconAlerta aria-hidden="true" />{plan.unresolved.length === 1 ? '1 fila del Excel no tiene fecha y queda fuera' : `${plan.unresolved.length} filas del Excel no tienen fecha y quedan fuera`}</p>}

        <section className="excel-ajustes">
          <button type="button" className="btn-quiet" aria-expanded={verOpciones} onClick={() => setVerOpciones((v) => !v)}><IconDesplegar aria-hidden="true" />Opciones</button>
          {verOpciones && <div className="excel-ajustes-lista">
            <label className="schedule-field"><span>Año, si el Excel no lo dice</span>
              <input type="number" min="2020" max="2100" value={year} onChange={(event) => {
                const next = Number(event.target.value);
                setYear(next);
                if (next >= 2020 && next <= 2100) reanalyze({ nextYear: next });
              }} />
            </label>
            {existingCount > 0 && <Switch label="Reemplazar todo el plan" description="Quita las fases, macros y micros actuales antes de crear las del Excel. Se puede deshacer." value={mode === 'replace'} onChange={(valor) => setMode(valor ? 'replace' : 'integrate')} />}
            {existingCount > 0 && <Switch label="Guardar el plan actual como referencia" description="Solo si todavía no hay un plan aprobado." value={preserveBaseline} onChange={setPreserveBaseline} />}
            {feriadosPropuestos.nuevos.length > 0 && <Switch
              label={feriadosPropuestos.nuevos.length === 1 ? 'Registrar el feriado de esas fechas' : `Registrar los ${feriadosPropuestos.nuevos.length} feriados de esas fechas`}
              description={`${feriadosPropuestos.nuevos.map((item) => `${fmtCorto(item.fecha)} (${item.nombre})`).join(', ')}. Valen para todos los proyectos.`}
              value={registrarFeriados} onChange={setRegistrarFeriados} />}
            {actualiza && desaparecidas.length > 0 && <Switch
              label={desaparecidas.length === 1 ? 'Marcar "ya no aplica" la macro que no está en el Excel' : `Marcar "ya no aplica" las ${desaparecidas.length} macros que no están en el Excel`}
              description={`${desaparecidas.slice(0, 4).map((item) => item.nombre).join(', ')}${desaparecidas.length > 4 ? ` y ${desaparecidas.length - 4} más` : ''}. No se borran.`}
              value={cerrarDesaparecidas} onChange={setCerrarDesaparecidas} />}
            {entregables > 0 && <Switch label={entregables === 1 ? 'Crear 1 entregable' : `Crear ${entregables} entregables`} description="Los que el Excel nombra como producto o entrega." value={createDeliverables} onChange={setCreateDeliverables} />}
            {feriadosPropuestos.excelNoOficiales.length > 0 && <p className="excel-nota"><IconAlerta aria-hidden="true" />El Excel marca como feriado {feriadosPropuestos.excelNoOficiales.map(fmtCorto).join(', ')}, que no es feriado nacional. Si es regional, agrégalo en Equipo.</p>}
          </div>}
        </section>
      </div>}

      {error && <div className="schedule-import-error" role="alert"><IconAlerta aria-hidden="true" />{error}</div>}
      <footer className="schedule-import-footer">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
        {step === 2 && <button type="button" className={mode === 'replace' ? 'btn-cta btn-peligro' : 'btn-cta'} disabled={selectedActivities.length === 0 || invalidActivities.length > 0 || loading} onClick={apply}>
          {mode === 'replace' ? 'Reemplazar plan' : actualiza ? 'Actualizar plan' : 'Crear plan'}
        </button>}
      </footer>
    </div>
  </Dialog>;
}
