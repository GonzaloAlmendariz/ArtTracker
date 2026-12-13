import { useEffect, useMemo, useState } from 'react';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import {
  capacidadDisponibleDias, capacidadEfectivaPorSemana, diagnosticoEsfuerzoDiario, nivelCargaDiaria,
} from '../../lib/capacity-planning.js';
import {
  addDays, AJUSTES_CARGA_DEFAULT, fmtCorto, fmtDiaSemana, fmtLargo, lunesDe,
  responsablesDeActividad, ROL_LABEL,
} from '../../lib/domain.js';
import { IconAbrir, IconAlerta, IconCronograma } from '../../lib/icons.js';
import { Avatar, ReadInspector } from '../../components/ui.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { BarrasApiladas, LeyendaDistribucion } from '../../components/graficos.jsx';
import './capacity-diagnosis.css';

const SERIES = ['primary', 'bright', 'warning', 'success', 'neutral'];
const serieDe = (index) => SERIES[index % SERIES.length];
// Una dimensión de dato = una dimensión de color: cada integrante conserva su
// serie categórica tanto en las columnas apiladas como en la leyenda.
const SERIE_COLOR = {
  primary: 'var(--data-primary)',
  bright: 'var(--data-bright)',
  warning: 'var(--warning)',
  success: 'var(--success)',
  neutral: 'var(--text-soft)',
};

const plural = (valor, singular, pluralForm = `${singular}s`) =>
  `${valor} ${valor === 1 ? singular : pluralForm}`;

// Nombre accesible del nivel de carga (nivelCargaDiaria → 0..4): el lector de
// pantalla anuncia la severidad, no solo el conteo de unidades.
const NIVEL_ARIA = ['sin asignación', 'carga normal', 'carga normal', 'carga alta', 'carga crítica'];
// Etiqueta visible de la señal del inspector, derivada del nivel calculado
// (respeta los umbrales configurables, no un mapeo fijo del conteo).
const NIVEL_SIGNAL = ['Disponible', 'Carga normal', 'Carga normal', 'Carga alta', 'Carga crítica'];
// Etiqueta corta para chips densos (la tarjeta ya implica "carga").
const NIVEL_BADGE = ['Disponible', 'Normal', 'Normal', 'Alta', 'Crítica'];

// Días ponderados por esfuerzo (1 a 10; 5 = ×1): pueden ser fraccionarios.
const fmtDias = (valor) => (Number.isInteger(valor) ? String(valor) : valor.toFixed(1).replace('.', ','));
// Unidad legible: "día" en singular, "días" en plural (evita la abreviatura "d").
const unidadDias = (valor) => (valor === 1 ? 'día' : 'días');

// Leyenda con lo que significa cada nivel, con los umbrales vigentes
// (capacity-planning.js › nivelCargaDiaria).
function nivelesLeyenda(ajustes = {}) {
  const margenAlto = ajustes.margenAlto ?? AJUSTES_CARGA_DEFAULT.margenAlto;
  const margenCritico = ajustes.margenCritico ?? AJUSTES_CARGA_DEFAULT.margenCritico;
  // Actividades por encima de su capacidad diaria, en frases cortas.
  const altaDesde = margenAlto + 1;
  const alta = altaDesde >= margenCritico ? `${margenCritico} por encima` : `${altaDesde} a ${margenCritico} por encima`;
  return [
    { clave: 'nivel-0', nombre: 'Sin asignación', significa: 'Nada activo ese día' },
    { clave: 'nivel-2', nombre: 'Normal', significa: margenAlto > 0 ? `Hasta ${margenAlto} por encima` : 'Hasta su capacidad' },
    { clave: 'nivel-3', nombre: 'Alta', significa: alta },
    { clave: 'nivel-4', nombre: 'Crítica', significa: `${margenCritico + 1} o más por encima` },
    { clave: 'is-feriado', nombre: 'Feriado', significa: 'No suma carga' },
  ];
}

function TrayectoriaSemanal({ responsables, semanas, matriz, datos }) {
  // Días-persona reales por semana (matriz vigente) contra la capacidad
  // efectiva (respeta el override manual) y el umbral de sobrecapacidad
  // (efectiva + tolerancia del grupo); las semanas sin carga quedan en cero.
  const capacidad = capacidadEfectivaPorSemana(datos, responsables, semanas);
  const columnas = semanas.map((semana) => {
    const cap = capacidad.get(semana);
    return {
      etiqueta: fmtCorto(semana),
      capacidad: cap?.efectiva ?? 0,
      umbral: cap?.umbral ?? cap?.efectiva ?? 0,
      partes: responsables.map((persona, index) => ({
        nombre: persona.nombre,
        valor: matriz.get(semana)?.get(persona.id)?.dias ?? 0,
        color: SERIE_COLOR[serieDe(index)],
      })),
    };
  });

  return (
    <section className="capacity-forecast" aria-labelledby="capacity-forecast-title">
      <header className="capacity-section-head">
        <span>
          <span className="micro-label">Carga frente a capacidad</span>
          <h2 id="capacity-forecast-title" className="section-title">Carga por semana</h2>
        </span>
        <div className="capacity-forecast-keys">
          <span className="capacity-threshold"><i aria-hidden="true" /> capacidad</span>
          <span className="capacity-over-key"><i aria-hidden="true" /> sobre capacidad</span>
        </div>
      </header>
      <BarrasApiladas columnas={columnas} size="wide" formatoTotal={(valor) => `${fmtDias(valor)} ${unidadDias(valor)}`} formatoCorto={fmtDias} />
      <footer className="capacity-series-legend">
        <LeyendaDistribucion
          label="Carga por integrante"
          items={responsables.map((persona, index) => ({
            id: persona.id, nombre: persona.nombre, color: SERIE_COLOR[serieDe(index)],
          }))}
        />
      </footer>
    </section>
  );
}

function WorkloadHeatmap({ responsables, semanas, datos, diagnostico, seleccion, onSelect, ajustes, onEditarNiveles }) {
  const resumenes = responsables.map((persona) => {
    const celdas = diagnostico.dias.map((dia) => ({
      dia,
      ...(diagnostico.porResponsable.get(persona.id)?.get(dia) ?? { esfuerzo: 0, macros: 0, micros: 0 }),
    }));
    const total = celdas.reduce((suma, celda) => suma + celda.esfuerzo, 0);
    const macros = celdas.reduce((suma, celda) => suma + celda.macros, 0);
    const micros = celdas.reduce((suma, celda) => suma + celda.micros, 0);
    const pico = celdas.reduce((mayor, celda) => celda.esfuerzo > mayor.esfuerzo ? celda : mayor, celdas[0]);
    // La ocupación media se mide sobre días laborables reales: los feriados no
    // son días de trabajo, así que no diluyen el promedio.
    const diasHabiles = diagnostico.dias.filter((dia) => !diagnostico.feriados?.has(dia)).length;
    const ocupacionMedia = diasHabiles ? Math.round((total / diasHabiles) * 100) : 0;
    // Nivel de la persona = el mismo umbral del mapa aplicado a su ocupación
    // media (capacidad = 1 = 100%): une la síntesis con el lenguaje del mapa.
    const nivel = nivelCargaDiaria(ocupacionMedia / 100, 1, ajustes);
    return { persona, total, macros, micros, pico, ocupacionMedia, nivel };
  });

  return (
    <section className="capacity-heatmap-panel panel" aria-labelledby="capacity-heatmap-title">
      <header className="capacity-section-head capacity-heatmap-head">
        <span>
          <span className="micro-label">Por día</span>
          <h2 id="capacity-heatmap-title" className="section-title">Carga diaria por integrante</h2>
        </span>
      </header>
      <section className="capacity-heatmap-scroll" tabIndex="0" aria-label="Carga diaria por integrante">
        <table className="capacity-heatmap">
          <thead>
            <tr>
              <th rowSpan="2" className="capacity-person-head">Integrante</th>
              {semanas.map((semana) => <th key={semana} colSpan="5" className="capacity-week-head">Semana del {fmtCorto(semana)}</th>)}
            </tr>
            <tr>
              {diagnostico.dias.map((dia) => (
                <th key={dia} className={`capacity-day-head ${diagnostico.feriados?.has(dia) ? 'is-feriado' : ''}`}>
                  <span>{fmtDiaSemana(dia)}</span><strong>{fmtCorto(dia).split(' ')[0]}</strong>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {responsables.map((persona) => (
              <tr key={persona.id}>
                <th scope="row" className="capacity-person-cell">
                  <Avatar resp={persona} />
                  <span><strong>{persona.nombre}</strong><small>{ROL_LABEL[persona.rol] ?? 'Cargo por confirmar'}</small></span>
                </th>
                {diagnostico.dias.map((dia) => {
                  if (diagnostico.feriados?.has(dia)) {
                    return (
                      <td key={dia}>
                        <span className="capacity-heat is-feriado"
                          aria-label={`${persona.nombre}, ${fmtLargo(dia)}: feriado, no laborable`}
                          title="Feriado · no laborable">
                          <span aria-hidden="true">·</span>
                        </span>
                      </td>
                    );
                  }
                  const celda = diagnostico.porResponsable.get(persona.id)?.get(dia);
                  const capacidad = capacidadDisponibleDias(datos, persona.id, lunesDe(dia)) / 5;
                  const nivel = nivelCargaDiaria(celda?.esfuerzo ?? 0, capacidad, ajustes);
                  const activa = seleccion?.personaId === persona.id && seleccion?.dia === dia;
                  return (
                    <td key={dia}>
                      <button type="button" className={`capacity-heat nivel-${nivel} ${activa ? 'is-active' : ''}`}
                        aria-pressed={activa}
                        aria-label={`${persona.nombre}, ${fmtLargo(dia)}: ${plural(celda?.esfuerzo ?? 0, 'actividad', 'actividades')}, ${NIVEL_ARIA[nivel]}`}
                        title={`${NIVEL_ARIA[nivel].replace(/^\w/, (c) => c.toUpperCase())} · ${plural(celda?.esfuerzo ?? 0, 'actividad', 'actividades')} · ${celda?.macros ?? 0} macro · ${celda?.micros ?? 0} micro`}
                        onClick={() => onSelect({ personaId: persona.id, dia })}>
                        {(celda?.esfuerzo ?? 0) > 0 ? celda.esfuerzo : <span aria-hidden="true">·</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="capacity-horizon-summary" aria-label="Resumen por integrante">
        {resumenes.map((resumen) => {
          // Barra-medidor en escala 0–200% (capacidad = 100% = línea media):
          // el relleno hasta la línea es carga dentro de capacidad; lo que la
          // cruza es sobrecarga, en el color del nivel.
          const dentro = Math.min(resumen.ocupacionMedia, 100) / 2;
          const sobre = Math.min(Math.max(resumen.ocupacionMedia - 100, 0), 100) / 2;
          return (
            <article key={resumen.persona.id} className={`capacity-horizon-card nivel-${resumen.nivel}`}
              aria-label={`${resumen.persona.nombre}: ${NIVEL_ARIA[resumen.nivel]}, ${resumen.ocupacionMedia}% de su capacidad en promedio. ${plural(resumen.total, 'día de carga', 'días de carga')}${resumen.total > 0 ? `, pico de ${plural(resumen.pico.esfuerzo, 'actividad', 'actividades')} el ${fmtLargo(resumen.pico.dia)}` : ''}. ${resumen.macros} macros, ${resumen.micros} micros.`}>
              {/* Quién arriba; su ocupación y su nivel juntos debajo; el medidor
                  es una barra fina al pie (no roba alto al mapa). El cargo ya está
                  en la fila del mapa. */}
              <header>
                <span className="chz-persona">
                  <Avatar resp={resumen.persona} title="" />
                  <strong title={resumen.persona.nombre}>{resumen.persona.nombre}</strong>
                </span>
              </header>
              <div className="chz-ocupacion" title="Porcentaje de su capacidad, en promedio">
                <strong className="tnum">{resumen.ocupacionMedia}<span>%</span></strong>
                <span className="chz-nivel">{NIVEL_BADGE[resumen.nivel]}</span>
              </div>
              <div className="chz-medidor" aria-hidden="true">
                <span className="chz-medidor-dentro" style={{ width: `${dentro}%` }} />
                {sobre > 0 && <span className="chz-medidor-sobre" style={{ width: `${sobre}%` }} />}
                <i className="chz-medidor-ref" title="Capacidad (100%)" />
              </div>
              <p className="chz-meta">{resumen.total > 0
                ? <><strong className="tnum">{resumen.total}</strong> {unidadDias(resumen.total)} de carga; el pico, <strong className="tnum">{resumen.pico.esfuerzo}</strong> el {fmtCorto(resumen.pico.dia)}</>
                : 'Sin asignación futura'}</p>
              <footer><span>Macros <b className="tnum">{resumen.macros}</b></span><span>Micros <b className="tnum">{resumen.micros}</b></span></footer>
            </article>
          );
        })}
      </section>
      <footer className="capacity-heatmap-legend" aria-label="Cómo leer el mapa">
        <div className="capacity-legend-head">
          <span className="micro-label">Cómo leer el mapa</span>
          {/* En piezas, sin punto y coma (dueño, 3 oct). */}
          <p className="capacity-piezas"><span>Cada casilla cuenta las actividades activas de la persona ese día hábil</span><span>El nivel dice cuántas pasan su capacidad diaria</span></p>
          {onEditarNiveles && <button type="button" className="capacity-niveles-btn" onClick={onEditarNiveles}>Definir niveles</button>}
        </div>
        <ul className="capacity-legend-scale">
          {nivelesLeyenda(ajustes).map((item) => (
            <li key={item.clave}>
              <i className={item.clave} aria-hidden="true" />
              <span><strong>{item.nombre}</strong><small>{item.significa}</small></span>
            </li>
          ))}
        </ul>
      </footer>
    </section>
  );
}

function DailyInspector({ persona, dia, celda, abrirProyecto, capacidad = 1, ajustes }) {
  const esfuerzo = celda?.esfuerzo ?? 0;
  const macros = celda?.macros ?? 0;
  const micros = celda?.micros ?? 0;
  const nivel = nivelCargaDiaria(esfuerzo, capacidad, ajustes);
  return (
    // Inspector de lectura común, siempre visible: la selección parte en el
    // día pico, así que no tiene «cerrar».
    <ReadInspector
      className="capacity-inspector"
      ariaLabel={`Carga de ${persona?.nombre ?? 'el integrante'} el ${fmtLargo(dia)}`}
      eyebrow="Día seleccionado"
      title={persona?.nombre ?? 'Integrante'}
    >
      <p className="capacity-inspector-dia">
        <span className={`capacity-load-signal nivel-${nivel}`}>{NIVEL_SIGNAL[nivel]}</span>
        <span>{fmtLargo(dia)}</span>
      </p>
      <dl className="capacity-day-summary">
        <span><dt>Actividades</dt><dd>{esfuerzo}</dd></span>
        <span><dt>Macros</dt><dd>{macros}</dd></span>
        <span><dt>Micros</dt><dd>{micros}</dd></span>
      </dl>
      <section className="capacity-activity-section">
        <header>
          <h3 className="section-title">Actividades del día</h3>
          <span>{plural(celda?.actividades.length ?? 0, 'actividad', 'actividades')}</span>
        </header>
        {(celda?.actividades.length ?? 0) > 0 ? (
          <ol className="capacity-activity-list">
            {celda.actividades.map((actividad) => (
              <li key={`${actividad.kind}-${actividad.id}`}>
                <button type="button" onClick={() => abrirProyecto(actividad.proyectoId, `plan-trabajo?actividad=${encodeURIComponent(`${actividad.kind}:${actividad.id}`)}`)}>
                  <span className="capacity-activity-topline">
                    <span className={`capacity-kind is-${actividad.kind}`}>{actividad.kind === 'macro' ? 'Macro' : 'Micro'}</span>
                    <span className={`capacity-effort-tag is-${actividad.nivel.id}`}>{actividad.nivel.label}</span>
                  </span>
                  <strong>{actividad.nombre}</strong>
                  <span className="capacity-project-line">
                    <ProyectoIdentidad size="micro" proyecto={{
                      nombre: actividad.proyectoNombre,
                      codigo: actividad.proyectoCodigo,
                      color: actividad.proyectoColor,
                      icono: actividad.proyectoIcono,
                    }} />
                    <span className="capacity-project-meta">
                      <span title="Días hábiles de la actividad">{actividad.diasEquivalentes} {unidadDias(actividad.diasEquivalentes)}</span>
                      <IconAbrir aria-hidden="true" />
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <section className="capacity-day-empty">
            <IconCronograma aria-hidden="true" />
            <strong>Sin actividades este día</strong>
            <p>El integrante tiene el día libre en el plan actual.</p>
          </section>
        )}
      </section>
      <aside className="capacity-method-note">
        <IconAlerta aria-hidden="true" />
        <p className="capacity-piezas"><strong>Cómo se calcula</strong><span>Las macros cuentan en todos sus días hábiles</span><span>Las micros suman carga en sus propios días</span></p>
      </aside>
    </ReadInspector>
  );
}

function NivelStepper({ etiqueta, ayuda, valor, onMenos, onMas, menosDeshabilitado }) {
  return (
    <div className="capacity-niveles-field">
      <div className="capacity-niveles-field-copy">
        <strong>{etiqueta}</strong>
        <span>{ayuda}</span>
      </div>
      <div className="capacity-stepper" role="group" aria-label={`Umbral de ${etiqueta.toLowerCase()}`}>
        <button type="button" onClick={onMenos} disabled={menosDeshabilitado} aria-label={`Reducir umbral de ${etiqueta.toLowerCase()}`}>−</button>
        <span className="tnum" aria-live="polite">{valor}</span>
        <button type="button" onClick={onMas} aria-label={`Aumentar umbral de ${etiqueta.toLowerCase()}`}>+</button>
      </div>
    </div>
  );
}

function AjustesNivelesDialog({ ajustes, semanas, capacidad, onChange, onClose }) {
  const margenAlto = ajustes.margenAlto ?? AJUSTES_CARGA_DEFAULT.margenAlto;
  const margenCritico = ajustes.margenCritico ?? AJUSTES_CARGA_DEFAULT.margenCritico;
  const tolerancia = ajustes.toleranciaGrupoDias ?? AJUSTES_CARGA_DEFAULT.toleranciaGrupoDias;
  const ajustar = (clave, delta) => onChange({ ...ajustes, [clave]: (ajustes[clave] ?? AJUSTES_CARGA_DEFAULT[clave]) + delta });
  const overrides = ajustes.capacidadSemanal ?? {};
  // Fija/ajusta el override de una semana partiendo de su capacidad efectiva
  // actual; nunca baja de medio día.
  const ajustarSemana = (semana, delta) => {
    const actual = capacidad.get(semana)?.efectiva ?? 0;
    const siguiente = Math.max(0.5, actual + delta);
    onChange({ ...ajustes, capacidadSemanal: { ...overrides, [semana]: siguiente } });
  };
  const restablecerSemana = (semana) => {
    const siguiente = { ...overrides };
    delete siguiente[semana];
    onChange({ ...ajustes, capacidadSemanal: siguiente });
  };
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-planning)">
      <AppDialogHeader
        title="Definir niveles y capacidad"
        subtitle="Niveles de carga por integrante y capacidad del grupo por semana"
        onClose={onClose}
      />
      <div className="astryx-dialog-cuerpo capacity-niveles-form">
        <section className="capacity-niveles-grupo">
          <h3 className="capacity-niveles-titulo">Nivel de carga por integrante</h3>
          <p className="capacity-niveles-intro">
            Se mide según la <strong>capacidad diaria</strong> de cada integrante (en Disponibilidad).
            Define cuántas actividades por encima de esa capacidad se aceptan antes de subir de nivel.
          </p>
          <NivelStepper
            etiqueta="Carga alta"
            ayuda={`Cuando las actividades del día superan la capacidad diaria${margenAlto > 0 ? ` por más de ${margenAlto}` : ''}.`}
            valor={margenAlto}
            onMenos={() => ajustar('margenAlto', -1)}
            onMas={() => ajustar('margenAlto', 1)}
            menosDeshabilitado={margenAlto <= 0}
          />
          <NivelStepper
            etiqueta="Carga crítica"
            ayuda={`Cuando la supera por más de ${margenCritico}.`}
            valor={margenCritico}
            onMenos={() => ajustar('margenCritico', -1)}
            onMas={() => ajustar('margenCritico', 1)}
            menosDeshabilitado={margenCritico <= margenAlto + 1}
          />
        </section>

        <section className="capacity-niveles-grupo">
          <h3 className="capacity-niveles-titulo">Capacidad del grupo por semana</h3>
          <p className="capacity-niveles-intro">
            La capacidad de cada semana sale de la disponibilidad del equipo. Ajústala cuando una semana
            tenga más o menos capacidad real (feriados, ausencias, entregas urgentes) y define cuánto puede superarse antes de
            marcarse <strong>sobre capacidad</strong>.
          </p>
          <NivelStepper
            etiqueta="Tolerancia del grupo"
            ayuda={tolerancia > 0
              ? `La semana se marca sobre capacidad al superarla por más de ${plural(tolerancia, 'día')}.`
              : 'La semana se marca sobre capacidad apenas la supera.'}
            valor={tolerancia}
            onMenos={() => ajustar('toleranciaGrupoDias', -1)}
            onMas={() => ajustar('toleranciaGrupoDias', 1)}
            menosDeshabilitado={tolerancia <= 0}
          />
          <ul className="capacity-semana-lista">
            {semanas.map((semana) => {
              const cap = capacidad.get(semana);
              const efectiva = cap?.efectiva ?? 0;
              const derivada = cap?.derivada ?? 0;
              const editada = cap?.tieneOverride;
              return (
                <li key={semana} className={`capacity-semana-item ${editada ? 'is-editada' : ''}`}>
                  <div className="capacity-semana-copy">
                    <strong>Semana del {fmtCorto(semana)}</strong>
                    <span>{editada ? `Ajustada · según disponibilidad: ${plural(derivada, 'día')}` : 'Según la disponibilidad'}</span>
                  </div>
                  <div className="capacity-stepper" role="group" aria-label={`Capacidad de la semana del ${fmtCorto(semana)}`}>
                    <button type="button" onClick={() => ajustarSemana(semana, -1)} disabled={efectiva <= 0.5}
                      aria-label={`Reducir capacidad de la semana del ${fmtCorto(semana)}`}>−</button>
                    <span className="tnum" aria-live="polite">{fmtDias(efectiva)}</span>
                    <button type="button" onClick={() => ajustarSemana(semana, 1)}
                      aria-label={`Aumentar capacidad de la semana del ${fmtCorto(semana)}`}>+</button>
                  </div>
                  <button type="button" className="capacity-semana-reset" onClick={() => restablecerSemana(semana)}
                    disabled={!editada} aria-label={`Restablecer capacidad de la semana del ${fmtCorto(semana)}`}>
                    Restablecer
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="dialog-actions">
          <Button label="Listo" variant="primary" onClick={onClose} />
        </div>
      </div>
    </Dialog>
  );
}

export default function CapacityDiagnosis({ data, semanas, matriz, abrirProyecto, onGuardarAjustes }) {
  const responsables = data.responsables;
  const ajustes = data.ajustesCarga ?? AJUSTES_CARGA_DEFAULT;
  const [editandoNiveles, setEditandoNiveles] = useState(false);
  const fin = addDays(semanas.at(-1), 4);
  // Responsables múltiples: el diagnóstico diario lee `responsableId` directo,
  // así que cada actividad compartida se proyecta una vez por asignado para
  // que aparezca en la fila diaria de CADA persona (regla del dominio: cada
  // asignada carga el esfuerzo completo).
  const datosDiagnostico = useMemo(() => {
    const porAsignado = (actividad) => responsablesDeActividad(actividad)
      .map((responsableId) => ({ ...actividad, responsableId, responsableIds: [responsableId] }));
    return {
      ...data,
      macros: (data.macros ?? []).flatMap(porAsignado),
      micros: (data.micros ?? []).flatMap(porAsignado),
    };
  }, [data]);
  const diagnostico = useMemo(() => diagnosticoEsfuerzoDiario(
    datosDiagnostico, responsables.map((persona) => persona.id), semanas[0], fin
  ), [datosDiagnostico, fin, responsables, semanas]);
  const pico = useMemo(() => {
    let mayor = { personaId: responsables[0]?.id, dia: diagnostico.dias[0], esfuerzo: -1 };
    for (const persona of responsables) {
      for (const dia of diagnostico.dias) {
        const esfuerzo = diagnostico.porResponsable.get(persona.id)?.get(dia)?.esfuerzo ?? 0;
        if (esfuerzo > mayor.esfuerzo) mayor = { personaId: persona.id, dia, esfuerzo };
      }
    }
    return mayor;
  }, [diagnostico, responsables]);
  const [seleccion, setSeleccion] = useState(pico);

  useEffect(() => {
    const existe = responsables.some((persona) => persona.id === seleccion?.personaId)
      && diagnostico.dias.includes(seleccion?.dia);
    if (!existe) setSeleccion(pico);
  }, [diagnostico, pico, responsables, seleccion]);

  if (!responsables.length) {
    return (
      <section className="capacity-roster-empty panel">
        <IconCronograma aria-hidden="true" />
        <h2>Sin integrantes activos</h2>
        <p>Registra o reactiva integrantes desde Equipo para ver la proyección.</p>
      </section>
    );
  }

  const persona = responsables.find((item) => item.id === seleccion.personaId);
  const celda = diagnostico.porResponsable.get(seleccion.personaId)?.get(seleccion.dia);
  const capacidadSel = capacidadDisponibleDias(data, seleccion.personaId, lunesDe(seleccion.dia)) / 5;

  return (
    <section className="capacity-diagnosis-workbench">
      <section className="capacity-diagnosis-main">
        <TrayectoriaSemanal responsables={responsables} semanas={semanas} matriz={matriz} datos={data} />
        <WorkloadHeatmap responsables={responsables} semanas={semanas} datos={data}
          diagnostico={diagnostico} seleccion={seleccion} onSelect={setSeleccion}
          ajustes={ajustes} onEditarNiveles={onGuardarAjustes ? () => setEditandoNiveles(true) : undefined} />
      </section>
      <DailyInspector persona={persona} dia={seleccion.dia} celda={celda} abrirProyecto={abrirProyecto}
        capacidad={capacidadSel} ajustes={ajustes} />
      {editandoNiveles && onGuardarAjustes && (
        <AjustesNivelesDialog
          ajustes={ajustes}
          semanas={semanas}
          capacidad={capacidadEfectivaPorSemana(data, responsables, semanas)}
          onChange={onGuardarAjustes}
          onClose={() => setEditandoNiveles(false)}
        />
      )}
    </section>
  );
}
