// Reuniones — Contrato de Armonía v1.0.0 (arquetipo Workbench). Subtab propia
// del ritual semanal del área: banda de lectura ejecutiva sobre la cobertura de
// la última sesión y el historial de sesiones como región dominante.
//
// La reunión no es una entrada de bitácora. Aquí se registra y se lee como
// sesión; lo que queda en la memoria de cada proyecto son sus notas.
import { useMemo, useRef, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { fmtCorto, fmtLargo, hoyISO, ROL_LABEL } from '../../lib/domain.js';
import {
  actaComoTexto, compromisosAbiertos, haySesionEnLaSemana, proyectosSinCubrir, resumenReuniones,
} from '../../lib/reuniones.js';
import * as mut from '../../lib/mutators.js';
import { alternarCompromiso } from '../../lib/bitacora-format.js';
import { compromisosVencidos } from '../../lib/compromisos.js';
import { proyectoOperativo } from '../../lib/project-lifecycle.js';
import { ModuleHeading, ViewGrid, ViewRegion } from '../../components/ui.jsx';
import { AnilloDistribucion, LeyendaDistribucion } from '../../components/graficos.jsx';
import BitacoraFormattedContent from '../../components/BitacoraFormattedContent.jsx';
import { IconAgregar, IconDesplegar, IconExportar, IconParticipantes } from '../../lib/icons.js';
import ReunionSemanal from './ReunionSemanal.jsx';

export default function Reuniones({ abrirProyecto }) {
  const { data, mutate } = useStore();
  const toast = useToast();
  const [registrando, setRegistrando] = useState(false);
  // Guarda la sesión que se está completando; null significa sesión nueva.
  const [completando, setCompletando] = useState(null);
  const [abierta, setAbierta] = useState(null);
  const registrarRef = useRef(null);

  const resumen = useMemo(() => resumenReuniones(data), [data]);
  const pendientes = useMemo(() => proyectosSinCubrir(data), [data]);
  const semanaCubierta = useMemo(() => haySesionEnLaSemana(data, hoyISO()), [data]);
  const compromisos = useMemo(() => compromisosAbiertos(data), [data]);
  // Vencidos: con fecha pasada y todavía sin marcar. Es la única cifra de esta
  // banda que justifica interrumpir a alguien, así que va aparte del total.
  const vencidos = useMemo(() => compromisosVencidos(data, hoyISO()), [data]);
  const totalCompromisos = compromisos.reduce((suma, item) => suma + item.items.length, 0);

  // Cerrar un compromiso desde el acta es el cierre natural del ciclo: se lee la
  // sesión y se marca lo que ya se cumplió, sin pasar por la bitácora.
  const alternarTarea = (nota, indice) => {
    mutate(mut.updEntrada(nota.id, { texto: alternarCompromiso(nota.texto, indice) }));
  };

  const copiarActa = async (sesion) => {
    try {
      await navigator.clipboard.writeText(actaComoTexto(sesion, data));
      toast({ body: 'Acta copiada al portapapeles', uniqueID: 'acta-copiada' });
    } catch {
      toast({ body: 'No se pudo copiar el acta', uniqueID: 'acta-copiada' });
    }
  };
  const proyecto = (id) => data.proyectos.find((item) => item.id === id);
  const persona = (id) => data.responsables.find((item) => item.id === id);

  const cubiertos = resumen.cubiertosUltima;
  const sinCubrir = resumen.ultima ? Math.max(resumen.proyectosActivos - cubiertos, 0) : resumen.proyectosActivos;
  const reparto = [
    { nombre: 'Cubiertos', valor: cubiertos, color: 'var(--success)' },
    { nombre: 'Sin cubrir', valor: sinCubrir, color: 'var(--border-strong)' },
  ];

  return (
    <main className="page-frame gestion-frame reuniones-frame">
      <header className="page-frame-header gestion-header reuniones-header">
        <ModuleHeading
          eyebrow="Gestión del área · ritual semanal"
          title="Reuniones"
          description="Registra la sesión del área proyecto por proyecto y conserva cada acuerdo donde corresponde."
          Icon={IconParticipantes}
        />
        <button ref={registrarRef} className="btn-cta" onClick={() => setRegistrando(true)}>
          <IconAgregar aria-hidden="true" /> Registrar reunión
        </button>
      </header>

      <section className="page-frame-body es-workbench gestion-body">
        <ViewGrid template="rows-band-main" className="gestion-grid" as="section">
          <section
            className="gestion-band"
            aria-label={resumen.ultima
              ? `Cobertura de la última reunión ${resumen.coberturaUltima ?? 0}%`
              : 'Todavía no hay reuniones registradas'}
          >
            <section className="panel gestion-readout" aria-label="Lectura ejecutiva del ritual semanal">
              <div className="gestion-readout-ring">
                <AnilloDistribucion
                  titulo="Cartera activa cubierta por la última reunión"
                  centro={cubiertos}
                  centroEtiqueta={cubiertos === 1 ? 'proyecto' : 'proyectos'}
                  partes={reparto}
                />
                <LeyendaDistribucion label="Cartera activa cubierta por la última reunión" items={reparto} />
              </div>
              <div className="gestion-readout-primary">
                <span>
                  <span className="micro-label">Última sesión</span>
                  <strong>{resumen.ultima ? fmtLargo(resumen.ultima.fecha) : 'Sin registrar'}</strong>
                </span>
                {/* Sin sesiones todavía no hay medición: 0 % afirmaría que se
                    midió y salió cero. */}
                <b className="tnum">
                  {!resumen.ultima || resumen.coberturaUltima === null ? '—' : `${resumen.coberturaUltima}%`}
                </b>
                <span
                  className="gestion-readout-bar"
                  role="progressbar"
                  aria-valuenow={resumen.coberturaUltima ?? 0}
                  aria-valuemin="0"
                  aria-valuemax="100"
                >
                  <i style={{ '--gestion-progress': (resumen.coberturaUltima ?? 0) / 100 }} />
                </span>
                <small>
                  {resumen.ultima
                    ? `${cubiertos} de ${resumen.proyectosActivos} proyectos activos recibieron nota.`
                    : 'La primera reunión fijará la línea base de cobertura.'}
                </small>
              </div>
              <div className="gestion-readout-distribution reuniones-pendientes">
                <span>
                  <span className="micro-label">Sin nota en la última sesión</span>
                  <strong>{pendientes.length === 0 ? 'Cartera completa' : `${pendientes.length} por conversar`}</strong>
                </span>
                {pendientes.length === 0 ? (
                  <p className="reuniones-pendientes-vacio">
                    Todos los proyectos activos quedaron cubiertos.
                  </p>
                ) : (
                  <>
                    <ul className="reuniones-pendientes-lista">
                      {pendientes.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            className="chip reuniones-chip-proyecto"
                            onClick={() => abrirProyecto(item.id)}
                            title={`Abrir ${item.nombre}`}
                          >
                            {item.codigo}
                          </button>
                          <span>{item.nombre}</span>
                        </li>
                      ))}
                    </ul>
                    {/* El pendiente deja de ser un dato y pasa a ser una acción:
                        lo que faltó se suma a la misma sesión, no a otra nueva. */}
                    {resumen.ultima && (
                      <button
                        type="button"
                        className="reuniones-completar"
                        onClick={() => setCompletando(resumen.ultima)}
                      >
                        <IconAgregar aria-hidden="true" />
                        Completar la sesión del {fmtCorto(resumen.ultima.fecha)}
                      </button>
                    )}
                  </>
                )}
              </div>
            </section>
            <dl className="gestion-kpi-band" aria-label="Resumen del ritual semanal">
              <span><dt>Sesiones</dt><dd className="tnum">{resumen.total}</dd></span>
              <span><dt>Notas registradas</dt><dd className="tnum">{resumen.notasTotales}</dd></span>
              {/* Lo que el área se comprometió a hacer y sigue abierto: es la
                  agenda de la próxima sesión, no una estadística. */}
              <span data-attention={totalCompromisos > 0 ? '' : undefined}>
                <dt>Compromisos abiertos</dt><dd className="tnum">{totalCompromisos}</dd>
              </span>
              {vencidos.length > 0 && (
                <span data-attention="" title={vencidos.map((item) => item.etiqueta).join('\n')}>
                  <dt>Vencidos</dt><dd className="tnum">{vencidos.length}</dd>
                </span>
              )}
              <span data-attention={pendientes.length > 0 ? '' : undefined}>
                <dt>Por conversar</dt><dd className="tnum">{pendientes.length}</dd>
              </span>
            </dl>
          </section>

          <ViewRegion
            eyebrow="Historial del área"
            title="Sesiones registradas"
            meta={`${resumen.total} ${resumen.total === 1 ? 'sesión' : 'sesiones'} · ${semanaCubierta ? 'esta semana registrada' : 'esta semana pendiente'}`}
            label="Historial de reuniones del área"
            className="gestion-region"
            center={resumen.total === 0}
            bodyClassName="reuniones-historial"
          >
            {resumen.total === 0 ? (
              // El estado vacío enseña el ritual en vez de solo constatar que
              // no hay datos: es la primera vez que alguien ve esta sección.
              <div className="reuniones-onboarding">
                <IconParticipantes aria-hidden="true" />
                <h3>Así funciona la reunión del área</h3>
                <ol className="reuniones-pasos">
                  <li>
                    <span className="reuniones-paso-n tnum" aria-hidden="true">1</span>
                    <span>
                      <strong>Recorre los proyectos activos</strong>
                      Marca los que se conversaron. Los que no tuvieron novedades quedan sin marcar
                      y no generan registro.
                    </span>
                  </li>
                  <li>
                    <span className="reuniones-paso-n tnum" aria-hidden="true">2</span>
                    <span>
                      <strong>Escribe estado, acuerdos y próximos pasos</strong>
                      El botón de casillas convierte una línea en compromiso. Escribe{' '}
                      <strong>@</strong> para asignarlo a alguien del equipo o ponerle fecha.
                    </span>
                  </li>
                  <li>
                    <span className="reuniones-paso-n tnum" aria-hidden="true">3</span>
                    <span>
                      <strong>La semana siguiente los revisas</strong>
                      Al registrar la próxima sesión verás lo acordado hoy y podrás arrastrar lo que
                      siga abierto.
                    </span>
                  </li>
                </ol>
                <p className="reuniones-onboarding-pie">
                  Cada nota se guarda en la bitácora de su proyecto: la sesión se lee aquí, la
                  memoria vive donde corresponde.
                </p>
              </div>
            ) : resumen.sesiones.map((sesion) => {
              const expandida = abierta === sesion.id;
              const autor = persona(sesion.autorId);
              return (
                <article key={sesion.id} className={`reuniones-sesion ${expandida ? 'is-abierta' : ''}`.trim()}>
                  <div className="reuniones-sesion-barra">
                    <button
                      type="button"
                      className="reuniones-sesion-head"
                      aria-expanded={expandida}
                      onClick={() => setAbierta(expandida ? null : sesion.id)}
                    >
                      <IconDesplegar aria-hidden="true" className="reuniones-sesion-caret" />
                      <span className="reuniones-sesion-fecha">
                        <strong>{fmtLargo(sesion.fecha)}</strong>
                        <small>{autor ? `${autor.nombre} — ${ROL_LABEL[autor.rol] ?? 'equipo'}` : 'Autor no registrado'}</small>
                      </span>
                      <span className="reuniones-sesion-proyectos" aria-hidden="true">
                        {sesion.proyectoIds.map((id) => {
                          const p = proyecto(id);
                          return p ? <span key={id} className="chip reuniones-chip-proyecto">{p.codigo}</span> : null;
                        })}
                      </span>
                      <span className="tnum reuniones-sesion-n">
                        {sesion.notas.length} {sesion.notas.length === 1 ? 'nota' : 'notas'}
                      </span>
                    </button>
                    {/* Fuera del botón de despliegue: un control dentro de otro
                        control no es accesible ni predecible al hacer clic. */}
                    <button
                      type="button"
                      className="reuniones-copiar"
                      onClick={() => copiarActa(sesion)}
                      title={`Copiar el acta del ${fmtCorto(sesion.fecha)}`}
                    >
                      <IconExportar aria-hidden="true" />
                      Copiar acta
                    </button>
                  </div>
                  {expandida && (
                    <div className="reuniones-sesion-cuerpo">
                      {sesion.notas.map((nota) => {
                        const p = proyecto(nota.proyectoId);
                        // Una nota generada por otro flujo, o de un proyecto ya
                        // cerrado, se lee pero no se toca.
                        const editable = mut.entradaBitacoraEditable(nota) && proyectoOperativo(p);
                        return (
                          <section key={nota.id} className="reuniones-nota" aria-label={`Nota de ${p?.nombre ?? 'proyecto'}`}>
                            <header className="reuniones-nota-head">
                              <strong>{p?.nombre ?? 'Proyecto no disponible'}</strong>
                              {p && (
                                <button
                                  type="button"
                                  className="chip reuniones-abrir"
                                  onClick={() => abrirProyecto(p.id)}
                                  title={`Abrir ${p.nombre}`}
                                >
                                  Ver proyecto
                                </button>
                              )}
                              {nota.fecha !== sesion.fecha && (
                                <span className="reuniones-nota-fecha tnum">Editada al {fmtCorto(nota.fecha)}</span>
                              )}
                            </header>
                            <BitacoraFormattedContent
                              texto={nota.texto}
                              onToggleTarea={editable ? (indice) => alternarTarea(nota, indice) : null}
                            />
                          </section>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </ViewRegion>
        </ViewGrid>
      </section>

      {(registrando || completando) && (
        <ReunionSemanal
          data={data}
          mutate={mutate}
          sesion={completando}
          restoreFocusRef={registrarRef}
          onCerrar={() => { setRegistrando(false); setCompletando(null); }}
        />
      )}
    </main>
  );
}
