// Reuniones — Contrato de Armonía v1.0.0 (arquetipo Workbench). Subtab propia
// de las reuniones del área. Hoy: la reunión de estatus de proyectos (semanal,
// los lunes), con una banda de resumen sobre los proyectos aprobados revisados
// en la última y el historial como región principal.
//
// La reunión no es una entrada de bitácora. Aquí se registra y se lee completa;
// lo que queda en la bitácora de cada proyecto son sus notas.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { contar, fmtCorto, fmtLargo, hoyISO, ROL_LABEL } from '../../lib/domain.js';
import {
  actaComoTexto, haySesionEnLaSemana, nombreDeSesion, proyectosSinCubrir, resumenReuniones,
} from '../../lib/reuniones.js';
import * as mut from '../../lib/mutators.js';
import { alternarCompromiso } from '../../lib/bitacora-format.js';
import { compromisosDelArea, compromisosDeEntrada } from '../../lib/compromisos.js';
import { useEfectoAlCumplir } from '../../components/useEfectoAlCumplir.jsx';
import { proyectoOperativo } from '../../lib/project-lifecycle.js';
import { Avatar, Cifras, IconButton, PageHeader, ViewGrid, ViewRegion } from '../../components/ui.jsx';
import { FormularioEntrada } from '../bitacora/Bitacora.jsx';
import { useIrA } from '../../app/ir-a.jsx';
import { AnilloDistribucion, LeyendaDistribucion } from '../../components/graficos.jsx';
import BitacoraFormattedContent from '../../components/BitacoraFormattedContent.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { IconAgregar, IconCalendario, IconEditar, IconDesplegar, IconExportar, IconNuevoEvento, IconParticipantes, IconVideollamada, IconSecResumenOperativo } from '../../lib/icons.js';
import { etiquetaProgramacion, eventoEstatusSemanal, proyectosDelRecorrido } from '../../lib/reunion-estatus.js';
import ReunionSemanal from './ReunionSemanal.jsx';
import ProgramarEstatusSemanal from './ProgramarEstatusSemanal.jsx';
import ReunionParticular from './ReunionParticular.jsx';
import AgendarReunion from './AgendarReunion.jsx';
import { etiquetaDeVinculo, reunionesAgendadas } from '../../lib/reuniones-agendadas.js';
import RevisarReunionRegistrada, { lineasDeSesion } from './RevisarReunionRegistrada.jsx';
import { useAnotadorFlotante } from '../../components/AnotadorFlotante.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';

// Cuándo cae una reunión agendada, dicho como se diría: hoy, mañana o el día.
const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
function diaRelativo(fecha) {
  const hoy = hoyISO();
  const manana = new Date(`${hoy}T12:00:00`);
  manana.setDate(manana.getDate() + 1);
  if (fecha === hoy) return 'Hoy';
  if (fecha === manana.toISOString().slice(0, 10)) return 'Mañana';
  return DIAS_SEMANA[new Date(`${fecha}T12:00:00`).getDay()];
}

export default function Reuniones({ abrirProyecto, navegar, registrarSolicitado = false, onRegistrarAtendido }) {
  const irA = useIrA();
  const { data, mutate } = useStore();
  const toast = useToast();
  // Una reunión abierta en el panel aparte se vuelve a mostrar, no se abre otra.
  const { flotante, desplegar, enVentana, abrirEnVentana } = useAnotadorFlotante();
  const [registrando, setRegistrando] = useState(false);
  // ?registrar=estatus (paleta ⌘K, U1) abre el registro de la reunión de estatus.
  useEffect(() => {
    if (!registrarSolicitado) return;
    setRegistrando(true);
    onRegistrarAtendido?.();
  }, [registrarSolicitado, onRegistrarAtendido]);
  // Guarda la sesión que se está completando; null significa sesión nueva.
  const [completando, setCompletando] = useState(null);
  const [abierta, setAbierta] = useState(null);
  // Editar una nota ya registrada (dueño, 29 sep: «por si se me olvidó algo»).
  const [editandoNota, setEditandoNota] = useState(null);
  // Revisar lo acordado de una reunión ya registrada (U3).
  const [revisandoSesion, setRevisandoSesion] = useState(null);
  const lapizRef = useRef(null);
  const registrarRef = useRef(null);
  // Las otras reuniones salen de un menú: sus diálogos devuelven el foco ahí.
  const otrasRef = useRef(null);
  const [programando, setProgramando] = useState(false);
  // Reunión particular (F4c): un tema concreto, desde una transcripción.
  const [particular, setParticular] = useState(false);
  // Reuniones agendadas: `true` agenda una nueva; un evento la edita.
  const [agendando, setAgendando] = useState(null);
  const [enCurso, setEnCurso] = useState(null);
  const agendadas = useMemo(() => reunionesAgendadas(data), [data]);
  const hoy = hoyISO();
  const pasadas = agendadas.filter((evento) => evento.fecha < hoy).length;
  const serie = useMemo(() => eventoEstatusSemanal(data), [data]);
  const sinAprobar = useMemo(() => proyectosDelRecorrido(data).sinAprobar.length, [data]);

  const resumen = useMemo(() => resumenReuniones(data), [data]);
  const pendientes = useMemo(() => proyectosSinCubrir(data), [data]);
  const semanaCubierta = useMemo(() => haySesionEnLaSemana(data, hoyISO()), [data]);
  // Un solo criterio para el total y los vencidos: lo abierto en toda la
  // bitácora de los proyectos en curso. Los vencidos son parte del total y van
  // aparte porque son la cifra que justifica interrumpir a alguien.
  const { abiertos, vencidos } = useMemo(() => compromisosDelArea(data, hoyISO()), [data]);
  const totalCompromisos = abiertos.length;

  // Cerrar un compromiso desde el acta es el cierre natural del ciclo: se lee la
  // sesión y se marca lo que ya se cumplió, sin pasar por la bitácora.
  const efectoAlCumplir = useEfectoAlCumplir();
  const alternarTarea = (nota, indice) => {
    const compromiso = compromisosDeEntrada(nota).find((c) => c.indice === indice);
    mutate(mut.updEntrada(nota.id, { texto: alternarCompromiso(nota.texto, indice) }));
    // Solo al cumplir (no al reabrir) se ofrece el paso siguiente del verbo.
    if (compromiso && !compromiso.completada) efectoAlCumplir.ofrecer(compromiso);
  };

  const copiarActa = async (sesion) => {
    try {
      await navigator.clipboard.writeText(actaComoTexto(sesion, data));
      toast({ body: 'Acta copiada al portapapeles', uniqueID: 'acta-copiada' });
    } catch {
      toast({ body: 'No se pudo copiar el acta. Selecciona el texto y cópialo a mano.', uniqueID: 'acta-copiada' });
    }
  };
  const proyecto = (id) => data.proyectos.find((item) => item.id === id);
  const persona = (id) => data.responsables.find((item) => item.id === id);

  const cubiertos = resumen.cubiertosUltima;
  const sinCubrir = resumen.ultima ? Math.max(resumen.proyectosAprobados - cubiertos, 0) : resumen.proyectosAprobados;
  const reparto = [
    { nombre: 'Revisados', valor: cubiertos, color: 'var(--success)' },
    { nombre: 'No revisados', valor: sinCubrir, color: 'var(--dato-resto)' },
  ];

  return (
    <div className="page-frame gestion-frame reuniones-frame">
      <PageHeader
        eyebrow="Notas"
        title="Reuniones"
        action={(
          <>
            {/* La serie semanal se programa una vez; después se lee aquí y se
                ajusta en el Calendario, nunca se duplica. */}
            {serie && (
              <span className="reuniones-serie" role="status">
                <IconCalendario aria-hidden="true" />
                <span>{etiquetaProgramacion(serie)}</span>
                <button
                  type="button"
                  className="reuniones-serie-abrir"
                  onClick={() => navegar?.(`/calendario/calendario?evento=${encodeURIComponent(serie.id)}`)}
                >
                  Abrir en el calendario
                </button>
              </span>
            )}
            {/* Una sola puerta para las demás reuniones (núcleo simple): antes
                eran cinco botones en la cabecera. */}
            <span ref={otrasRef} className="reuniones-otras">
              <DropdownMenu
                className="app-dropdown-menu"
                button={{ label: 'Otra reunión', variant: 'ghost', size: 'sm', icon: <IconNuevoEvento aria-hidden="true" /> }}
                menuWidth="var(--popover-menu-width)"
                items={[
                  { label: 'Registrar reunión particular', icon: <IconVideollamada aria-hidden="true" />, onClick: () => (enVentana.has('particular') ? abrirEnVentana({ tipo: 'particular' }) : flotante?.tipo === 'particular' && !flotante.props?.agendada ? desplegar() : setParticular(true)) },
                  { label: 'Agendar reunión', icon: <IconNuevoEvento aria-hidden="true" />, onClick: () => setAgendando(true) },
                  ...(serie ? [] : [{ label: 'Programar reunión de estatus semanal', icon: <IconCalendario aria-hidden="true" />, onClick: () => setProgramando(true) }]),
                  { label: 'Preparar la reunión con el Cómo van', icon: <IconSecResumenOperativo aria-hidden="true" />, onClick: () => irA('/panorama/resumen-operativo') },
                ]}
              />
            </span>
            <button ref={registrarRef} className="btn-cta" onClick={() => (enVentana.has('semanal') ? abrirEnVentana({ tipo: 'semanal' }) : flotante?.tipo === 'semanal' ? desplegar() : setRegistrando(true))}>
              <IconAgregar aria-hidden="true" /> Registrar reunión<span className="texto-ancho"> de estatus</span>
            </button>
          </>
        )}
      />

      <section className="page-frame-body es-workbench gestion-body">
        <ViewGrid template="rows-band-main" className="gestion-grid" as="section">
          <section
            className="gestion-band"
            aria-label={resumen.ultima
              ? `Proyectos aprobados revisados en la última reunión de estatus: ${resumen.coberturaUltima ?? 0}%`
              : 'Todavía no hay reuniones registradas'}
          >
            <section className={`panel gestion-readout${resumen.ultima ? '' : ' gestion-readout--sin-anillo'}`} aria-label="Resumen de la reunión de estatus">
              {/* Sin reuniones no hay revisión que medir: ni anillo en cero ni
                  «Revisados 0 / No revisados 0» (17 dic). */}
              {resumen.ultima && (
              <div className="gestion-readout-ring">
                <AnilloDistribucion
                  titulo="Proyectos aprobados revisados en la última reunión"
                  centro={cubiertos}
                  // «0 proyectos» con 4 sin revisar se leía como que no había
                  // proyectos (17 dic): el centro dice cuántos se revisaron.
                  centroEtiqueta={cubiertos === 1 ? 'revisado' : 'revisados'}
                  partes={reparto}
                />
                <LeyendaDistribucion label="Proyectos aprobados revisados en la última reunión" items={reparto} />
              </div>
              )}
              <div className="gestion-readout-primary">
                <span>
                  <span className="micro-label">Última reunión de estatus</span>
                  <strong>{resumen.ultima ? fmtLargo(resumen.ultima.fecha) : 'Sin registrar'}</strong>
                </span>
                {/* Sin sesiones todavía no hay medición: ni cifra ni barra
                    (un «—» suelto y una barra vacía parecían un error). */}
                {resumen.ultima && resumen.coberturaUltima !== null && (
                  <>
                    <b className="tnum">{`${resumen.coberturaUltima}%`}</b>
                    <span
                      className="gestion-readout-bar"
                      role="progressbar"
                      aria-valuenow={resumen.coberturaUltima}
                      aria-valuemin="0"
                      aria-valuemax="100"
                    >
                      <i style={{ '--gestion-progress': resumen.coberturaUltima / 100 }} />
                    </span>
                  </>
                )}
                <small>
                  {resumen.ultima
                    ? `${cubiertos} de ${contar(resumen.proyectosAprobados, 'proyecto aprobado', 'proyectos aprobados')} ${cubiertos === 1 ? 'recibió' : 'recibieron'} nota`
                    : 'Registra la primera reunión de estatus para empezar el seguimiento'}
                  {sinAprobar > 0 && `. ${sinAprobar === 1 ? 'No se cuenta 1 proyecto sin aprobar' : `No se cuentan ${sinAprobar} proyectos sin aprobar`}`}
                </small>
              </div>
              {/* «Cartera completa» antes de la primera reunión era falso (17 dic). */}
              {(resumen.ultima || pendientes.length > 0) && (
              <div className="gestion-readout-distribution reuniones-pendientes">
                <span>
                  {/* Antes de la primera reunión no hay «última» (18 dic). */}
                  <span className="micro-label">{resumen.ultima ? 'Sin nota en la última reunión' : 'Para la primera reunión'}</span>
                  <strong>{pendientes.length === 0 ? 'Cartera completa' : `${pendientes.length} por conversar`}</strong>
                </span>
                {pendientes.length === 0 ? (
                  <p className="reuniones-pendientes-vacio">
                    Se revisaron todos los proyectos aprobados.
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
                            style={item.color ? { '--p-color': colorPintado(item.color) } : undefined}
                          >
                            <IconoProyecto proyecto={item} size="micro" />
                            {item.codigo}
                          </button>
                          <span>{item.nombre}</span>
                        </li>
                      ))}
                    </ul>
                    {/* El pendiente deja de ser un dato y pasa a ser una acción:
                        lo que faltó se suma a la misma reunión, no a otra nueva. */}
                    {resumen.ultima && (
                      <button
                        type="button"
                        className="reuniones-completar"
                        onClick={() => setCompletando(resumen.ultima)}
                      >
                        <IconAgregar aria-hidden="true" />
                        Completar la reunión del {fmtCorto(resumen.ultima.fecha)}
                      </button>
                    )}
                  </>
                )}
              </div>
              )}
            </section>
            {(resumen.total > 0 || resumen.notasTotales > 0 || totalCompromisos > 0 || vencidos.length > 0) && (
            <dl className="gestion-kpi-band cifras-en-linea" aria-label="Totales de la reunión de estatus">
              {/* Sin reuniones todavía (17 dic), «0 reuniones · 0 notas» no dice
                  nada: la banda deja solo lo que pide acción. */}
              {resumen.total > 0 && <div><dt>{resumen.total === 1 ? 'reunión de estatus' : 'reuniones de estatus'}</dt><dd className="tnum">{resumen.total}</dd></div>}
              {resumen.notasTotales > 0 && <div><dt>{resumen.notasTotales === 1 ? 'nota registrada' : 'notas registradas'}</dt><dd className="tnum">{resumen.notasTotales}</dd></div>}
              {/* Lo que el área se comprometió a hacer y sigue abierto: es la
                  agenda de la próxima reunión, no una estadística. */}
              {totalCompromisos > 0 && (
              <div data-attention="">
                <dt>{totalCompromisos === 1 ? 'compromiso abierto' : 'compromisos abiertos'}</dt><dd className="tnum">{totalCompromisos}</dd>
              </div>
              )}
              {vencidos.length > 0 && (
                <div data-attention="" title={vencidos.map((item) => item.etiqueta).join('\n')}>
                  <dt>{vencidos.length === 1 ? 'vencido' : 'vencidos'}</dt><dd className="tnum">{vencidos.length}</dd>
                </div>
              )}
              {/* «N por conversar» ya es el título de la tarjeta de arriba, con
                  la lista de proyectos: aquí lo repetía (18 dic). */}
            </dl>
            )}
            {agendadas.length > 0 && (
              <section className="panel reuniones-agendadas" aria-label="Reuniones agendadas">
                <header>
                  <span>
                    <span className="micro-label">Próximas</span>
                    <h3 className="section-title">Reuniones agendadas</h3>
                  </span>
                  <Cifras items={[
                    { valor: agendadas.length, etiqueta: 'por registrar' },
                    pasadas > 0 && { valor: pasadas, etiqueta: pasadas === 1 ? 'ya pasó' : 'ya pasaron' },
                  ]} />
                </header>
                <ul>
                  {agendadas.map((evento) => {
                    const p = proyecto(evento.proyectoId);
                    const reunion = evento.reunionParticular;
                    const vinculo = etiquetaDeVinculo(data, evento);
                    const paso = evento.fecha < hoy;
                    const equipo = (evento.responsableIds ?? []).map(persona).filter(Boolean);
                    return (
                      <li key={evento.id} data-paso={paso ? '' : undefined} data-hoy={evento.fecha === hoy ? '' : undefined}>
                        <span className="reuniones-agendada-cuando tnum">
                          <small>{diaRelativo(evento.fecha)}</small>
                          <strong>{fmtCorto(evento.fecha)}</strong>
                          {evento.horaInicio && <small>{evento.horaInicio}–{evento.horaFin}</small>}
                        </span>
                        <span className="reuniones-agendada-que">
                          <strong>{evento.titulo}</strong>
                          <small>
                            {p && (
                              <span className="chip reuniones-chip-proyecto" style={p.color ? { '--p-color': colorPintado(p.color) } : undefined}>
                                <IconoProyecto proyecto={p} size="micro" />
                                {p.codigo}
                              </span>
                            )}
                            {reunion.contraparte && <span>Con {reunion.contraparte}</span>}
                            {vinculo && <span>{reunion.vinculo?.clase === 'entregable' ? 'Entregable' : 'Compromiso'}: {vinculo}</span>}
                            <span className="tnum">{reunion.agenda.length} {reunion.agenda.length === 1 ? 'punto' : 'puntos'} de agenda</span>
                            {paso && <span className="reuniones-agendada-aviso">Ya pasó y falta registrarla</span>}
                          </small>
                        </span>
                        <span className="reuniones-agendada-acciones">
                          {equipo.length > 0 && (
                            <span className="reuniones-agendada-equipo" aria-label={`Del equipo: ${equipo.map((item) => item.nombre).join(', ')}`}>
                              {equipo.map((item) => <Avatar key={item.id} resp={item} />)}
                            </span>
                          )}
                          <IconButton
                            label={`Editar la agenda de ${evento.titulo}`}
                            Icon={IconEditar}
                            onClick={() => setAgendando(evento)}
                          />
                          <button type="button" className="btn-cta" onClick={() => setEnCurso(evento)}>
                            <IconVideollamada aria-hidden="true" /> Abrir la reunión
                          </button>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </section>

          <ViewRegion
            eyebrow="Historial del área"
            // Mientras no haya reuniones particulares, el historial se lee igual
            // que siempre; con ellas, junta ambas clases y lo dice.
            title={resumen.particulares ? 'Reuniones registradas' : 'Reuniones de estatus registradas'}
            meta={<Cifras items={[
              resumen.total > 0 && { valor: resumen.total, etiqueta: `${resumen.total === 1 ? 'reunión' : 'reuniones'}${resumen.particulares ? ' de estatus' : ''}` },
              resumen.particulares && { valor: resumen.particulares, etiqueta: resumen.particulares === 1 ? 'particular' : 'particulares' },
              { etiqueta: semanaCubierta ? 'Esta semana registrada' : 'Falta la de esta semana' },
            ]} />}
            label="Historial de reuniones de estatus"
            className="gestion-region"
            center={resumen.historial.length === 0}
            bodyClassName="reuniones-historial"
          >
            {resumen.historial.length === 0 ? (
              // El estado vacío enseña la reunión en vez de solo constatar que
              // no hay datos: es la primera vez que alguien ve esta sección.
              <div className="reuniones-onboarding">
                <IconParticipantes aria-hidden="true" />
                <h3>Así funciona la reunión de estatus</h3>
                <ol className="reuniones-pasos">
                  <li>
                    <span className="reuniones-paso-n tnum" aria-hidden="true">1</span>
                    <span>
                      <strong>Recorre los proyectos aprobados</strong>
                      <span>Cada lunes, marca los que se conversaron. Los que no tuvieron novedades quedan sin
                      marcar y no generan registro; los que aún no se aprueban esperan en un grupo aparte.</span>
                    </span>
                  </li>
                  <li>
                    <span className="reuniones-paso-n tnum" aria-hidden="true">2</span>
                    <span>
                      <strong>Escribe estado, acuerdos y próximos pasos</strong>
                      <span>Junto a cada nota ves sus fechas clave y sus alertas; «Añadir a la nota» las trae como tema.</span>
                      {/* D5: los atajos, como leyenda y no dentro de una frase de 224 letras. */}
                      <span className="reuniones-atajos" aria-label="Atajos al escribir">
                        <span><kbd>@</kbd>persona</span>
                        <span><kbd>$</kbd>fecha</span>
                        <span><kbd>/</kbd>sección</span>
                        <span><kbd>#</kbd>algo del plan</span>
                      </span>
                    </span>
                  </li>
                  <li>
                    <span className="reuniones-paso-n tnum" aria-hidden="true">3</span>
                    <span>
                      <strong>La semana siguiente los revisas</strong>
                      <span>Al registrar la próxima reunión de estatus verás lo acordado hoy y podrás pasar a
                      la nota nueva lo que siga abierto.</span>
                    </span>
                  </li>
                </ol>
                <p className="reuniones-onboarding-pie">
                  <span>Cada nota se guarda en la bitácora de su proyecto.</span>
                  <span>Aquí ves la reunión completa.</span>
                </p>
              </div>
            ) : resumen.historial.map((sesion) => {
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
                        <small>{autor ? `Registró ${autor.nombre} (${(ROL_LABEL[autor.rol] ?? 'equipo').toLocaleLowerCase('es')})` : 'Autor no registrado'}</small>
                      </span>
                      <span className="reuniones-sesion-clase" data-clase={sesion.tipo} title={nombreDeSesion(sesion)}>
                        {nombreDeSesion(sesion)}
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
                      {(() => {
                        // Las líneas en prosa que todavía no se marcaron.
                        const porSeguir = sesion.notas.every((nota) => mut.entradaBitacoraEditable(nota) && proyectoOperativo(proyecto(nota.proyectoId)))
                          ? lineasDeSesion(data, sesion).length : 0;
                        return porSeguir > 0 && (
                          <div className="reuniones-por-seguir" role="note">
                            <span><strong className="tnum">{porSeguir}</strong> {porSeguir === 1 ? 'línea compromete a alguien y aún no se sigue' : 'líneas comprometen a alguien y aún no se siguen'}.</span>
                            <button type="button" className="chip" onClick={() => setRevisandoSesion(sesion)}>Revisar lo acordado</button>
                          </div>
                        );
                      })()}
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
                              {editable && (
                                <IconButton
                                  label={`Editar nota de ${p?.nombre ?? 'este proyecto'}`}
                                  Icon={IconEditar}
                                  className="reuniones-nota-editar"
                                  onClick={(evento) => { lapizRef.current = evento.currentTarget; setEditandoNota(nota); }}
                                />
                              )}
                            </header>
                            <BitacoraFormattedContent
                              texto={nota.texto}
                              onToggleTarea={editable ? (indice) => alternarTarea(nota, indice) : null}
                            />
                          </section>
                        );
                      })}
                      {/* La fuente se guarda para poder volver a lo que se dijo;
                          plegada, porque la nota es lo que vale. */}
                      {sesion.fuente && (
                        <details className="reuniones-fuente">
                          <summary>Texto original pegado</summary>
                          <pre>{sesion.fuente}</pre>
                        </details>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </ViewRegion>
        </ViewGrid>
      </section>

      {programando && (
        <ProgramarEstatusSemanal
          data={data}
          mutate={mutate}
          restoreFocusRef={registrarRef}
          onCerrar={() => setProgramando(false)}
        />
      )}
      {efectoAlCumplir.dialogo}
      {revisandoSesion && (
        <RevisarReunionRegistrada data={data} mutate={mutate} sesion={revisandoSesion} onCerrar={() => setRevisandoSesion(null)} />
      )}
      {editandoNota && (
        <FormularioEntrada
          data={data}
          mutate={mutate}
          entrada={editandoNota}
          proyectoInicial={editandoNota.proyectoId}
          onCerrar={() => setEditandoNota(null)}
          restoreFocusRef={lapizRef}
        />
      )}
      {agendando && (
        <AgendarReunion
          data={data}
          mutate={mutate}
          evento={agendando === true ? null : agendando}
          restoreFocusRef={otrasRef}
          onCerrar={() => setAgendando(null)}
        />
      )}
      {enCurso && (
        <ReunionParticular
          data={data}
          mutate={mutate}
          agendada={enCurso}
          onCerrar={() => setEnCurso(null)}
        />
      )}
      {particular && (
        <ReunionParticular
          data={data}
          mutate={mutate}
          restoreFocusRef={otrasRef}
          onCerrar={() => setParticular(false)}
        />
      )}

      {(registrando || completando) && (
        <ReunionSemanal
          data={data}
          mutate={mutate}
          sesion={completando}
          restoreFocusRef={registrarRef}
          onCerrar={() => { setRegistrando(false); setCompletando(null); }}
        />
      )}
    </div>
  );
}
