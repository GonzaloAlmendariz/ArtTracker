// Gestión del área — Contrato de Armonía v1.0.0: arquetipo Workbench en las
// subtabs (Decisiones, Cierres del año, Cobertura de datos). Banda
// de resumen en fila auto y región principal con scroll interno.
import { useMemo, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { calcularIndicadores } from '../../lib/indicators.js';
import { fmtCorto, hoyISO } from '../../lib/domain.js';
import { leerCierreFormalizadoProyecto } from '../../lib/project-closure.js';
import { coordinadoresDeProyecto } from '../../lib/fechas-clave.js';
import ColumnaOrdenable, { useOrdenTabla } from '../../components/ColumnaOrdenable.jsx';

// Orden por columna (U24) de Cobertura de datos.
const ORDEN_COBERTURA = {
  id: (i) => i.id,
  nombre: (i) => i.nombre,
  completitud: (i) => i.completitud,
  estado: (i) => ({ medido: 0, parcial: 1 }[i.estado] ?? 2),
};
import {
  AppDataTable, EmptyState, IconButton, PageHeader, PeopleGroup, Progress, ViewGrid, ViewRegion,
} from '../../components/ui.jsx';
import { IconAbrir, IconHistorial } from '../../lib/icons.js';
import { AnilloDistribucion, LeyendaDistribucion, PillApilada } from '../../components/graficos.jsx';
import Bitacora from '../bitacora/Bitacora.jsx';
import Reuniones from './Reuniones.jsx';
import ReunionParticular from './ReunionParticular.jsx';
import { Button } from '@astryxdesign/core/Button';
import { useAnotadorFlotante } from '../../components/AnotadorFlotante.jsx';
import RegistroDecisiones from './RegistroDecisiones.jsx';
import './gestion-area.css';

const TITULOS = {
  decisiones: {
    title: 'Decisiones',
  },
  'cierres-anio': {
    title: 'Actas de cierre del año',
  },
  'cobertura-datos': {
    title: 'Datos de indicadores',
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
    titulo: `Trimestre ${trimestre}`,
    valor: proyectos.filter((proyecto) => {
      const mes = Number(String(proyecto.deadline ?? '').slice(5, 7));
      return mes > 0 && Math.ceil(mes / 3) === trimestre;
    }).length,
    color: `var(--seq-${trimestre})`,
  }));

  return (
    // Sin proyectos del año, el anillo, el 0 % y los cuatro trimestres en 0 no
    // dicen nada: queda solo el vacío, que explica de dónde salen las actas.
    <ViewGrid template={proyectos.length ? 'rows-band-main' : 'rows-main-foot'} className="gestion-grid" as="section">
      {proyectos.length > 0 && <section className="gestion-band" aria-label={`Actas del año registradas: ${preparacion}%`}>
        <section className="panel gestion-readout" aria-label="Resumen del año">
          <div className="gestion-readout-ring">
            <AnilloDistribucion
              titulo="Actas registradas y pendientes"
              centro={conActa}
              centroEtiqueta={conActa === 1 ? 'acta' : 'actas'}
              partes={[
                { nombre: 'Con acta', valor: conActa, color: 'var(--success)' },
                { nombre: 'Pendientes', valor: pendientes, color: 'var(--dato-resto)' },
              ]}
            />
            <LeyendaDistribucion
              label="Actas registradas y pendientes"
              items={[
                { nombre: 'Con acta', valor: conActa, color: 'var(--success)' },
                { nombre: 'Pendientes', valor: pendientes, color: 'var(--dato-resto)' },
              ]}
            />
          </div>
          <div className="gestion-readout-primary">
            <span><span className="micro-label">Actas del año</span><strong>Actas registradas</strong></span>
            <b className="tnum">{preparacion}%</b>
            <span className="gestion-readout-bar" role="progressbar" aria-valuenow={preparacion} aria-valuemin="0" aria-valuemax="100"><i style={{ '--gestion-progress': preparacion / 100 }} /></span>
            <small>{conActa} de {proyectos.length} proyectos con acta de cierre</small>
          </div>
          <div className="gestion-readout-distribution">
            <span><span className="micro-label">Fechas finales</span><strong>Proyectos por trimestre</strong></span>
            <PillApilada partes={trimestres} size="prominent" titulo={`Proyectos de ${anio} por trimestre`} />
            <LeyendaDistribucion
              label={`Proyectos de ${anio} por trimestre`}
              items={trimestres.map((trimestre) => ({ id: trimestre.nombre, nombre: <span title={trimestre.titulo}>{trimestre.nombre}</span>, valor: trimestre.valor, color: trimestre.color }))}
            />
          </div>
        </section>
        {/* Sin franja de totales: repetía, número por número, el anillo y la
            barra de arriba (R2 del loop de movimiento). */}
      </section>}
      <ViewRegion
        eyebrow="Actas de cierre"
        title={anio}
        meta={`${proyectos.length} ${proyectos.length === 1 ? 'proyecto' : 'proyectos'}`}
        label={`Actas de cierre ${anio}`}
        className="gestion-region"
        flush={proyectos.length > 0}
        center={proyectos.length === 0}
      >
        {proyectos.length === 0 ? (
          <EmptyState
            Icon={IconHistorial}
            title={`Sin cierres registrados en ${anio}`}
            description="Aquí aparecen las actas que se registran en el cierre de cada proyecto."
          />
        ) : (
          <AppDataTable density="standard" caption={`Actas de cierre ${anio} por proyecto`} className="gestion-tabla">
            <thead>
              <tr>
                <th scope="col">Proyecto</th>
                <th scope="col">Coordina</th>
                <th scope="col">Fecha final</th>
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
                        <small>{proyecto.codigo}, {proyecto.cliente || 'sin cliente'}</small>
                      </span>
                    </td>
                    <td>
                      {/* Quién coordina el cierre (U19). */}
                      <PeopleGroup
                        people={coordinadoresDeProyecto(proyecto).map((id) => data.responsables.find((persona) => persona.id === id)).filter(Boolean)}
                        limit={2}
                        empty="Sin coordinador"
                      />
                    </td>
                    <td className="tnum">{fmtCorto(proyecto.deadline)}</td>
                    <td>
                      <span className="gestion-table-status" data-status={cierre ? 'complete' : 'pending'}>
                        <i aria-hidden="true" />{cierre ? 'Acta registrada' : 'Pendiente'}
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
  const ordenCobertura = useOrdenTabla(indicadores, ORDEN_COBERTURA);
  const medidos = indicadores.filter((item) => item.estado === 'medido').length;
  const parciales = indicadores.filter((item) => item.estado === 'parcial').length;
  const preparacion = indicadores.length
    ? Math.round(indicadores.reduce((total, item) => total + item.completitud, 0) / indicadores.length)
    : 0;
  const porInstrumentar = indicadores.length - medidos - parciales;

  return (
    <ViewGrid template="rows-band-main" className="gestion-grid" as="section">
      <section className="gestion-band" aria-label={`Datos completos: ${preparacion}%`}>
        <section className="panel gestion-readout" aria-label="Resumen de indicadores">
          <div className="gestion-readout-ring">
            <AnilloDistribucion
              titulo="Indicadores según sus datos"
              centro={indicadores.length}
              centroEtiqueta="indicadores"
              partes={[
                { nombre: 'Con datos', valor: medidos, color: 'var(--success)' },
                { nombre: 'Datos parciales', valor: parciales, color: 'var(--warn)' },
                { nombre: 'Sin datos', valor: porInstrumentar, color: 'var(--dato-resto)' },
              ]}
            />
            <LeyendaDistribucion
              label="Indicadores según sus datos"
              items={[
                { nombre: 'Con datos', valor: medidos, color: 'var(--success)' },
                { nombre: 'Datos parciales', valor: parciales, color: 'var(--warn)' },
                { nombre: 'Sin datos', valor: porInstrumentar, color: 'var(--dato-resto)' },
              ]}
            />
          </div>
          <div className="gestion-readout-primary">
            <span><span className="micro-label">Datos de los indicadores</span><strong>Datos completos</strong></span>
            <b className="tnum">{preparacion}%</b>
            <span className="gestion-readout-bar" role="progressbar" aria-valuenow={preparacion} aria-valuemin="0" aria-valuemax="100"><i style={{ '--gestion-progress': preparacion / 100 }} /></span>
            <small>Promedio de datos completos en {indicadores.length} indicadores</small>
          </div>
          <div className="gestion-readout-distribution">
            <span><span className="micro-label">Por indicador</span><strong>Datos disponibles</strong></span>
            <PillApilada
              size="prominent"
              titulo="Indicadores según sus datos"
              partes={[
                { nombre: 'Con datos', valor: medidos, color: 'var(--success)' },
                { nombre: 'Datos parciales', valor: parciales, color: 'var(--warn)' },
                { nombre: 'Sin datos', valor: porInstrumentar, color: 'var(--dato-resto)' },
              ]}
            />
            <LeyendaDistribucion
              label="Indicadores con datos, parciales y sin datos"
              items={[
                { nombre: 'Con datos', valor: medidos, color: 'var(--success)' },
                { nombre: 'Datos parciales', valor: parciales, color: 'var(--warn)' },
                { nombre: 'Sin datos', valor: porInstrumentar, color: 'var(--dato-resto)' },
              ]}
            />
          </div>
        </section>
        {/* Sin franja de totales: repetía, número por número, el anillo y la
            barra de arriba (R2 del loop de movimiento). */}
      </section>
      <ViewRegion
        eyebrow="Fuente y % completo"
        title="Fuente de datos"
        meta={`${indicadores.length} indicadores`}
        label="Fuente de datos de cada indicador"
        className="gestion-region"
        flush
      >
        <AppDataTable density="standard" caption="Indicadores con su fuente y % completo" className="gestion-tabla gestion-tabla-cobertura">
          <thead>
            <tr>
              <ColumnaOrdenable clave="id" orden={ordenCobertura.orden} onOrdenar={ordenCobertura.alternar} className="gestion-col-id">N.º</ColumnaOrdenable>
              <ColumnaOrdenable clave="nombre" orden={ordenCobertura.orden} onOrdenar={ordenCobertura.alternar}>Indicador</ColumnaOrdenable>
              <ColumnaOrdenable clave="completitud" orden={ordenCobertura.orden} onOrdenar={ordenCobertura.alternar}>% completo</ColumnaOrdenable>
              <ColumnaOrdenable clave="estado" orden={ordenCobertura.orden} onOrdenar={ordenCobertura.alternar}>Estado</ColumnaOrdenable>
            </tr>
          </thead>
          <tbody>
            {ordenCobertura.ordenadas.map((indicador) => (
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
                    <i aria-hidden="true" />{indicador.estado === 'medido' ? 'Con datos' : indicador.estado === 'parcial' ? 'Datos parciales' : 'Sin datos'}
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

// Reporte del día (loop de ingreso, U19): la organización propia del dueño,
// en su subpestaña. Al registrar o descartar, queda listo para otro.
function ReporteDelDia() {
  const { data, mutate } = useStore();
  const [vuelta, setVuelta] = useState(0);
  const { flotante, cerrar, desplegar, enVentana, abrirEnVentana } = useAnotadorFlotante();
  // Abierto en el panel o en su ventana aparte: aquí no se abre otro sobre el
  // mismo borrador.
  const enOtraVentana = enVentana.has('reporte');
  const enPanel = flotante?.tipo === 'reporte' || enOtraVentana;
  return (
    <div className="page-frame gestion-frame">
      <PageHeader eyebrow="Notas" title="Reporte del día" />
      {enPanel ? (
        <EmptyState
          title={enOtraVentana ? 'El reporte está abierto en su propia ventana' : 'El reporte está abierto en el panel aparte'}
          description="Puedes seguir escribiendo ahí mientras usas la app"
          actions={enOtraVentana
            ? <Button label="Mostrar la ventana" variant="primary" onClick={() => abrirEnVentana({ tipo: 'reporte' })} />
            : (<>
              <Button label="Mostrar el panel" variant="secondary" onClick={desplegar} />
              <Button label="Traer aquí" variant="primary" onClick={cerrar} />
            </>)}
        />
      ) : (
        <ReunionParticular key={vuelta} data={data} mutate={mutate} reporte enPagina onCerrar={() => setVuelta((n) => n + 1)} />
      )}
    </div>
  );
}

export default function GestionArea({
  seccion = 'bitacora', modo, proyectoId, entradaId, eventoId = null, registrarSolicitado = null,
  abrirProyecto, navegar, cambiarParametro,
}) {
  const { data } = useStore();

  if (seccion === 'bitacora') {
    return (
      <Bitacora
        bitacoraSeccion={modo === 'pendientes' ? 'seguimiento' : modo === 'lecciones' ? 'lecciones' : 'registro'}
        onCambiarSeccion={cambiarParametro
          ? (valor) => (valor === 'decisiones'
            ? navegar?.('/gestion-area/decisiones')
            : cambiarParametro('modo', valor === 'seguimiento' ? 'pendientes' : valor === 'lecciones' ? 'lecciones' : 'diario'))
          : undefined}
        bitacoraProyectoId={proyectoId}
        bitacoraEntradaId={entradaId}
        abrirProyecto={abrirProyecto}
      />
    );
  }

  if (seccion === 'reporte') return <ReporteDelDia />;

  if (seccion === 'reuniones') {
    return (
      <Reuniones abrirProyecto={abrirProyecto} navegar={navegar}
        registrarSolicitado={registrarSolicitado === 'estatus'}
        onRegistrarAtendido={() => cambiarParametro?.('registrar', null)} />
    );
  }

  const destino = TITULOS[seccion] ? seccion : 'decisiones';
  // La reunión de estatus ya no se programa aquí: Decisiones es el registro de
  // lo decidido en todos los proyectos (la lógica del comité sigue en su
  // componente hasta que se retire en otra unidad).
  if (destino === 'decisiones') {
    return (
      <RegistroDecisiones
        data={data}
        eventoId={eventoId}
        quitarEvento={() => cambiarParametro?.('evento', null)}
        abrirNota={(item) => navegar?.(`/gestion-area/bitacora?modo=diario&proyecto=${encodeURIComponent(item.proyectoId)}&entrada=${encodeURIComponent(item.entradaId)}`)}
        irABitacora={(valor) => navegar?.(`/gestion-area/bitacora?modo=${valor === 'seguimiento' ? 'pendientes' : valor === 'lecciones' ? 'lecciones' : 'diario'}`)}
      />
    );
  }
  const titulo = TITULOS[destino];
  return (
    <div className="page-frame gestion-frame">
      <PageHeader eyebrow="Notas" title={titulo.title} />
      <section className="page-frame-body es-workbench gestion-body">
        {destino === 'cierres-anio' && <CierresAnio data={data} abrirProyecto={abrirProyecto} />}
        {destino === 'cobertura-datos' && <CoberturaDatos data={data} />}
      </section>
    </div>
  );
}
