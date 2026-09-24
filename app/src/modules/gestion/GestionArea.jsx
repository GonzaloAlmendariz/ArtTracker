// Gestión del área — Contrato de Armonía v1.0.0: arquetipo Workbench en las
// tres subtabs (Decisiones, Cierres del año, Cobertura de datos). Banda de
// lectura ejecutiva en fila auto y región dominante con scroll interno.
import { useMemo } from 'react';
import { useStore } from '../../lib/store.jsx';
import { calcularIndicadores } from '../../lib/indicators.js';
import { fmtCorto, hoyISO } from '../../lib/domain.js';
import { leerCierreFormalizadoProyecto } from '../../lib/project-closure.js';
import {
  AppDataTable, EmptyState, IconButton, ModuleHeading, Progress, ViewGrid, ViewRegion,
} from '../../components/ui.jsx';
import { IconAbrir, IconCalendario, IconHistorial, IconIndicadores } from '../../lib/icons.js';
import { AnilloDistribucion, LeyendaDistribucion, PillApilada } from '../../components/graficos.jsx';
import { prepararComiteCartera } from '../../lib/committee-planning.js';
import Bitacora from '../bitacora/Bitacora.jsx';
import Reuniones from './Reuniones.jsx';
import CentroAtencion from '../puerto/CentroAtencion.jsx';
import './gestion-area.css';

const TITULOS = {
  decisiones: {
    eyebrow: 'Gestión del área · decisiones',
    title: 'Decisiones',
    description: 'Prepara, programa y conserva los puntos que requieren una decisión transversal.',
    Icon: IconCalendario,
  },
  'cierres-anio': {
    eyebrow: 'Gestión del área · memoria anual',
    title: 'Cierres del año',
    description: 'Lee el libro anual de actas sin mezclarlo con el cierre de un proyecto individual.',
    Icon: IconHistorial,
  },
  'cobertura-datos': {
    eyebrow: 'Gestión del área · calidad del dato',
    title: 'Cobertura de datos',
    description: 'Muestra qué métricas tienen evidencia, qué fuentes son parciales y qué falta instrumentar.',
    Icon: IconIndicadores,
  },
};

function CierresAnio({ data, abrirProyecto }) {
  const anio = hoyISO().slice(0, 4);
  const proyectos = useMemo(() => [...data.proyectos]
    .filter((proyecto) => (proyecto.deadline ?? '').startsWith(anio) || leerCierreFormalizadoProyecto(proyecto))
    .sort((a, b) => (b.deadline ?? '').localeCompare(a.deadline ?? '')), [anio, data.proyectos]);
  const conActa = proyectos.filter((proyecto) => leerCierreFormalizadoProyecto(proyecto)).length;
  const pendientes = proyectos.length - conActa;
  // El 0 % es un dato real del año en curso y se muestra tal cual (QA §4).
  const preparacion = proyectos.length ? Math.round((conActa / proyectos.length) * 100) : 0;
  const trimestres = [1, 2, 3, 4].map((trimestre) => ({
    nombre: `T${trimestre}`,
    valor: proyectos.filter((proyecto) => {
      const mes = Number(String(proyecto.deadline ?? '').slice(5, 7));
      return mes > 0 && Math.ceil(mes / 3) === trimestre;
    }).length,
    color: `var(--seq-${trimestre})`,
  }));

  return (
    <ViewGrid template="rows-band-main" className="gestion-grid" as="section">
      <section className="gestion-band" aria-label={`Preparación del libro anual ${preparacion}%`}>
        <section className="panel gestion-readout" aria-label="Lectura ejecutiva del cierre anual">
          <div className="gestion-readout-ring">
            <AnilloDistribucion
              titulo="Actas formalizadas frente a pendientes"
              centro={conActa}
              centroEtiqueta={conActa === 1 ? 'acta' : 'actas'}
              partes={[
                { nombre: 'Con acta', valor: conActa, color: 'var(--success)' },
                { nombre: 'Pendientes', valor: pendientes, color: 'var(--border-strong)' },
              ]}
            />
            <LeyendaDistribucion
              label="Actas formalizadas frente a pendientes"
              items={[
                { nombre: 'Con acta', valor: conActa, color: 'var(--success)' },
                { nombre: 'Pendientes', valor: pendientes, color: 'var(--border-strong)' },
              ]}
            />
          </div>
          <div className="gestion-readout-primary">
            <span><span className="micro-label">Preparación del libro</span><strong>Actas formalizadas</strong></span>
            <b className="tnum">{preparacion}%</b>
            <span className="gestion-readout-bar" role="progressbar" aria-valuenow={preparacion} aria-valuemin="0" aria-valuemax="100"><i style={{ '--gestion-progress': preparacion / 100 }} /></span>
            <small>{conActa} de {proyectos.length} proyectos con memoria de cierre.</small>
          </div>
          <div className="gestion-readout-distribution">
            <span><span className="micro-label">Fechas objetivo</span><strong>Distribución por trimestre</strong></span>
            <PillApilada partes={trimestres} size="prominent" titulo={`Proyectos de ${anio} por trimestre`} />
            <LeyendaDistribucion
              label={`Proyectos de ${anio} por trimestre`}
              items={trimestres.map((trimestre) => ({ id: trimestre.nombre, nombre: trimestre.nombre, valor: trimestre.valor, color: trimestre.color }))}
            />
          </div>
        </section>
        <dl className="gestion-kpi-band" aria-label="Resumen del cierre anual">
          <span><dt>Proyectos</dt><dd className="tnum">{proyectos.length}</dd></span>
          <span><dt>Con acta</dt><dd className="tnum">{conActa}</dd></span>
          <span data-attention={pendientes > 0 ? '' : undefined}><dt>Por formalizar</dt><dd className="tnum">{pendientes}</dd></span>
        </dl>
      </section>
      <ViewRegion
        eyebrow="Libro anual"
        title={anio}
        meta={`${proyectos.length} ${proyectos.length === 1 ? 'proyecto' : 'proyectos'}`}
        label={`Libro de cierres ${anio}`}
        className="gestion-region"
        flush={proyectos.length > 0}
        center={proyectos.length === 0}
      >
        {proyectos.length === 0 ? (
          <EmptyState
            Icon={IconHistorial}
            title={`Sin cierres registrados en ${anio}`}
            description="El libro anual se llena con las actas formalizadas desde el cierre de cada proyecto."
          />
        ) : (
          <AppDataTable density="standard" caption={`Actas del libro anual ${anio}`} className="gestion-tabla">
            <thead>
              <tr>
                <th scope="col">Proyecto</th>
                <th scope="col">Fecha objetivo</th>
                <th scope="col">Estado del acta</th>
                <th scope="col"><span className="sr-only">Abrir cierre</span></th>
              </tr>
            </thead>
            <tbody>
              {proyectos.map((proyecto) => {
                const cierre = leerCierreFormalizadoProyecto(proyecto);
                return (
                  <tr key={proyecto.id}>
                    <td>
                      <span className="gestion-cell-main">
                        <strong>{proyecto.nombre}</strong>
                        <small>{proyecto.codigo} · {proyecto.cliente || 'Sin cliente'}</small>
                      </span>
                    </td>
                    <td className="tnum">{fmtCorto(proyecto.deadline)}</td>
                    <td>
                      <span className="gestion-table-status" data-status={cierre ? 'complete' : 'pending'}>
                        <i aria-hidden="true" />{cierre ? 'Acta formalizada' : 'Pendiente'}
                      </span>
                    </td>
                    <td className="gestion-cell-action">
                      <IconButton
                        label={`Abrir cierre de ${proyecto.nombre}`}
                        Icon={IconAbrir}
                        onClick={() => abrirProyecto(proyecto.id, 'cierre')}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </AppDataTable>
        )}
      </ViewRegion>
    </ViewGrid>
  );
}

function CoberturaDatos({ data }) {
  const indicadores = useMemo(() => calcularIndicadores(data), [data]);
  const medidos = indicadores.filter((item) => item.estado === 'medido').length;
  const parciales = indicadores.filter((item) => item.estado === 'parcial').length;
  const preparacion = indicadores.length
    ? Math.round(indicadores.reduce((total, item) => total + item.completitud, 0) / indicadores.length)
    : 0;
  const porInstrumentar = indicadores.length - medidos - parciales;

  return (
    <ViewGrid template="rows-band-main" className="gestion-grid" as="section">
      <section className="gestion-band" aria-label={`Preparación general del dato ${preparacion}%`}>
        <section className="panel gestion-readout" aria-label="Lectura ejecutiva de cobertura">
          <div className="gestion-readout-ring">
            <AnilloDistribucion
              titulo="Indicadores por estado de medición"
              centro={indicadores.length}
              centroEtiqueta="indicadores"
              partes={[
                { nombre: 'Medidos', valor: medidos, color: 'var(--success)' },
                { nombre: 'Parciales', valor: parciales, color: 'var(--warn)' },
                { nombre: 'Por instrumentar', valor: porInstrumentar, color: 'var(--border-strong)' },
              ]}
            />
            <LeyendaDistribucion
              label="Indicadores por estado de medición"
              items={[
                { nombre: 'Medidos', valor: medidos, color: 'var(--success)' },
                { nombre: 'Parciales', valor: parciales, color: 'var(--warn)' },
                { nombre: 'Por instrumentar', valor: porInstrumentar, color: 'var(--border-strong)' },
              ]}
            />
          </div>
          <div className="gestion-readout-primary">
            <span><span className="micro-label">Madurez de medición</span><strong>Preparación general</strong></span>
            <b className="tnum">{preparacion}%</b>
            <span className="gestion-readout-bar" role="progressbar" aria-valuenow={preparacion} aria-valuemin="0" aria-valuemax="100"><i style={{ '--gestion-progress': preparacion / 100 }} /></span>
            <small>Promedio de completitud sobre {indicadores.length} indicadores.</small>
          </div>
          <div className="gestion-readout-distribution">
            <span><span className="micro-label">Estado de instrumentación</span><strong>Evidencia disponible</strong></span>
            <PillApilada
              size="prominent"
              titulo="Indicadores por estado de medición"
              partes={[
                { nombre: 'Medidos', valor: medidos, color: 'var(--success)' },
                { nombre: 'Parciales', valor: parciales, color: 'var(--warn)' },
                { nombre: 'Por instrumentar', valor: porInstrumentar, color: 'var(--border-strong)' },
              ]}
            />
            <LeyendaDistribucion
              label="Evidencia disponible por estado"
              items={[
                { nombre: 'Medidos', valor: medidos, color: 'var(--success)' },
                { nombre: 'Parciales', valor: parciales, color: 'var(--warn)' },
                { nombre: 'Por instrumentar', valor: porInstrumentar, color: 'var(--border-strong)' },
              ]}
            />
          </div>
        </section>
        <dl className="gestion-kpi-band" aria-label="Resumen de cobertura">
          <span><dt>Preparación</dt><dd className="tnum">{preparacion}%</dd></span>
          <span><dt>Medidos</dt><dd className="tnum">{medidos}</dd></span>
          <span><dt>Parciales</dt><dd className="tnum">{parciales}</dd></span>
          <span data-attention={porInstrumentar > 0 ? '' : undefined}><dt>Por instrumentar</dt><dd className="tnum">{porInstrumentar}</dd></span>
        </dl>
      </section>
      <ViewRegion
        eyebrow="Fuente y completitud"
        title="Contrato de medición"
        meta={`${indicadores.length} indicadores`}
        label="Contrato de medición por indicador"
        className="gestion-region"
        flush
      >
        <AppDataTable density="standard" caption="Contrato de medición por indicador" className="gestion-tabla gestion-tabla-cobertura">
          <thead>
            <tr>
              <th scope="col" className="gestion-col-id">Nº</th>
              <th scope="col">Indicador</th>
              <th scope="col">Completitud</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            {indicadores.map((indicador) => (
              <tr key={indicador.id}>
                <td className="gestion-cell-id tnum">{String(indicador.id).padStart(2, '0')}</td>
                <td>
                  <span className="gestion-cell-main">
                    <strong>{indicador.nombre}</strong>
                    <small>{indicador.fuente}</small>
                  </span>
                </td>
                <td>
                  <span className="gestion-cell-progress">
                    <Progress pct={indicador.completitud} />
                    <small className="tnum">{indicador.completitud}%</small>
                  </span>
                </td>
                <td>
                  <span className="gestion-table-status" data-status={indicador.estado}>
                    <i aria-hidden="true" />{indicador.estado === 'medido' ? 'Medido' : indicador.estado === 'parcial' ? 'Parcial' : 'Por instrumentar'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </AppDataTable>
      </ViewRegion>
    </ViewGrid>
  );
}

// Estados del flujo de comité leídos de datos existentes (candidatos → agenda
// congelada → sesión → acta); presentación pura, sin mutar dominio.
function pasosFlujoComite(plan) {
  const programado = plan.programado ?? null;
  const comite = programado?.origenComite ?? null;
  const agendaCongelada = comite?.agenda?.length ?? 0;
  const participantes = (programado?.responsableIds ?? []).length;
  const confirmadas = (comite?.confirmaciones ?? [])
    .filter((confirmacion) => confirmacion?.estado === 'confirmada').length;
  const logistica = Boolean((programado?.ubicacion ?? '').trim() || (programado?.enlace ?? '').trim());
  const acta = plan.ultimoCerrado?.origenComite?.acta ?? null;
  const nuevas = plan.nuevas?.length ?? 0;
  return [
    {
      id: 'candidatos',
      nombre: 'Candidatos',
      estado: plan.agenda.length ? 'activo' : 'pendiente',
      valor: `${plan.agenda.length} ${plan.agenda.length === 1 ? 'punto' : 'puntos'}`,
      detalle: plan.agenda.length
        ? `${plan.criticas} ${plan.criticas === 1 ? 'crítica' : 'críticas'} · ${plan.altas} altas`
        : 'Sin señales que exijan una decisión',
    },
    {
      id: 'agenda',
      nombre: 'Agenda congelada',
      estado: programado ? (nuevas ? 'atencion' : 'listo') : 'pendiente',
      valor: programado
        ? `${agendaCongelada} ${agendaCongelada === 1 ? 'punto' : 'puntos'}`
        : 'Por congelar',
      detalle: programado
        ? (nuevas ? `${nuevas} ${nuevas === 1 ? 'señal nueva fuera' : 'señales nuevas fuera'} de la agenda` : 'Contenido protegido hasta la sesión')
        : 'Se congela al programar el comité',
    },
    {
      id: 'sesion',
      nombre: 'Sesión',
      estado: programado
        ? (participantes > 0 && confirmadas === participantes && logistica ? 'listo' : 'atencion')
        : 'pendiente',
      valor: programado ? fmtCorto(programado.fecha) : 'Sin fecha',
      detalle: programado
        ? `${confirmadas}/${participantes} confirmaciones · logística ${logistica ? 'definida' : 'pendiente'}`
        : 'Programa la convocatoria desde la agenda',
    },
    {
      id: 'acta',
      nombre: 'Acta',
      estado: acta ? 'listo' : 'pendiente',
      valor: acta ? fmtCorto(acta.cerradaEn) : 'Sin acta',
      detalle: acta
        ? `${(acta.resoluciones ?? []).length} resoluciones de la última sesión`
        : 'Se cierra al terminar la sesión',
    },
  ];
}

export default function GestionArea({
  seccion = 'bitacora', modo, proyectoId, entradaId,
  abrirProyecto, abrirCalendario, navegar,
}) {
  const { data } = useStore();
  const destinoDecisiones = seccion !== 'bitacora' && seccion !== 'reuniones'
    && (TITULOS[seccion] ? seccion : 'decisiones') === 'decisiones';
  const planComite = useMemo(
    () => (destinoDecisiones ? prepararComiteCartera(data, hoyISO()) : null),
    [data, destinoDecisiones],
  );

  if (seccion === 'bitacora') {
    return (
      <Bitacora
        bitacoraSeccion={modo === 'pendientes' ? 'seguimiento' : 'registro'}
        bitacoraProyectoId={proyectoId}
        bitacoraEntradaId={entradaId}
        abrirProyecto={abrirProyecto}
      />
    );
  }

  if (seccion === 'reuniones') return <Reuniones abrirProyecto={abrirProyecto} />;

  const destino = TITULOS[seccion] ? seccion : 'decisiones';
  const titulo = TITULOS[destino];
  return (
    <main className="page-frame gestion-frame">
      <header className="page-frame-header gestion-header">
        <ModuleHeading {...titulo} />
      </header>
      <section className="page-frame-body es-workbench gestion-body">
        {destino === 'decisiones' && (
          <div className="gestion-decisiones-flow">
            {planComite && (
              <ol className="gestion-flujo" aria-label="Flujo de preparación de la sesión: candidatos, agenda congelada, sesión y acta">
                {pasosFlujoComite(planComite).map((paso, indice) => (
                  <li className="gestion-flujo-paso" data-estado={paso.estado} key={paso.id}>
                    <span className="gestion-flujo-indice tnum" aria-hidden="true">{indice + 1}</span>
                    <span className="gestion-flujo-copy">
                      <span className="micro-label">{paso.nombre}</span>
                      <strong>{paso.valor}</strong>
                      <small>{paso.detalle}</small>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <div className="gestion-decisiones">
              <CentroAtencion
                vista="comite"
                data={data}
                abrirProyecto={abrirProyecto}
                abrirCalendario={abrirCalendario}
                navegar={navegar}
              />
            </div>
          </div>
        )}
        {destino === 'cierres-anio' && <CierresAnio data={data} abrirProyecto={abrirProyecto} />}
        {destino === 'cobertura-datos' && <CoberturaDatos data={data} />}
      </section>
    </main>
  );
}
