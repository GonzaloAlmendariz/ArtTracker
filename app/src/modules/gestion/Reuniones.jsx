// Notas › Reuniones: la reunión de estatus recorre los proyectos en marcha con
// lo que cambió desde la anterior (dueño, 22 dic). A la izquierda, qué cambió en
// cada uno; tocar un proyecto o "Empezar reunión" abre el recorrido
// (ReunionConPlan.jsx). A la derecha, las reuniones agendadas y las anteriores.
//
// La reunión no es una entrada de bitácora: lo que queda en cada proyecto son
// sus notas, y aquí se lee la sesión completa.
import { useCallback, useMemo, useRef, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { fmtCorto, hoyISO } from '../../lib/domain.js';
import { actaComoTexto, sesionesDeReunion } from '../../lib/reuniones.js';
import * as mut from '../../lib/mutators.js';
import { alternarCompromiso } from '../../lib/bitacora-format.js';
import { compromisosDeEntrada } from '../../lib/compromisos.js';
import { useEfectoAlCumplir } from '../../components/useEfectoAlCumplir.jsx';
import { proyectoOperativo } from '../../lib/project-lifecycle.js';
import { Avatar, IconButton, PageHeader } from '../../components/ui.jsx';
import { FormularioEntrada } from '../bitacora/Bitacora.jsx';
import { useIrA } from '../../app/ir-a.jsx';
import BitacoraFormattedContent from '../../components/BitacoraFormattedContent.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import {
  IconAbrir, IconAgregar, IconCalendario, IconCopiar, IconDesplegar, IconEditar, IconNuevoEvento, IconSecReuniones, IconSecResumenOperativo, IconVideollamada,
} from '../../lib/icons.js';
import { etiquetaProgramacion, eventoEstatusSemanal } from '../../lib/reunion-estatus.js';
import { calendarioDe } from '../../lib/notas-plan/desde-datos.js';
import { aIso, conDia, crearCalendario, deIso } from '../../lib/notas-plan/dias.js';
import { cambiosDesdeReunion, reunionEnCurso } from '../../lib/notas-plan/reunion.js';
import { conSigno, ListaDeCambios, rotuloDeCambio } from '../bitacora/escribir/rotulos.jsx';
import ReunionConPlan from './ReunionConPlan.jsx';
import ProgramarEstatusSemanal from './ProgramarEstatusSemanal.jsx';
import ReunionParticular from './ReunionParticular.jsx';
import AgendarReunion from './AgendarReunion.jsx';
import { etiquetaDeVinculo, reunionesAgendadas } from '../../lib/reuniones-agendadas.js';
import { useAnotadorFlotante } from '../../components/AnotadorFlotante.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import './reuniones.css';

const CAMBIOS_A_LA_VISTA = 3;
const conColor = (proyecto) => ({ '--p-color': colorPintado(proyecto?.color ?? 'var(--primary)') });
// "jue 17 dic"; con el año si no es el de hoy.
const diaDe = (iso, hoy) => `${conDia(deIso(iso))}${iso.slice(0, 4) === hoy.slice(0, 4) ? '' : ` ${iso.slice(0, 4)}`}`;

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

// Los proyectos en marcha con lo que cambió desde la última reunión.
function DesdeLaUltima({ data, hoy, ultima, alAbrir, serie, navegar }) {
  const filas = useMemo(() => {
    const { dif } = crearCalendario(calendarioDe(data));
    const { enMarcha } = reunionEnCurso(data, { hoy });
    return enMarcha.map((id) => ({
      proyecto: data.proyectos.find((p) => p.id === id),
      ...cambiosDesdeReunion(data, id, ultima, { aIso, dif }),
    }));
  }, [data, hoy, ultima]);
  return (
    <section className="panel reu-panel" aria-labelledby="reu-desde">
      <header className="reu-panel-cabeza">
        <h2 id="reu-desde">{ultima ? `Desde la reunión del ${diaDe(ultima.fecha, hoy)}` : 'Proyectos en marcha'}</h2>
        {/* La serie semanal se programa una vez; se ajusta en el Calendario. */}
        {serie && (
          <button type="button" className="btn-quiet" title="Abrir en el calendario" onClick={() => navegar?.(`/calendario/calendario?evento=${encodeURIComponent(serie.id)}`)}>
            <IconCalendario aria-hidden="true" />{etiquetaProgramacion(serie)}
          </button>
        )}
      </header>
      {filas.length === 0 && <p className="reu-vacio">No hay proyectos en marcha</p>}
      <ul className="reu-proyectos">
        {filas.map(({ proyecto, cambios, notas, fin, corrida }) => {
          const rotulos = cambios.map((c, i) => ({ ...rotuloDeCambio(c), clave: i })).filter((r) => r.Icono);
          const resto = rotulos.length - CAMBIOS_A_LA_VISTA;
          return (
            <li key={proyecto.id} style={conColor(proyecto)}>
              <button type="button" className="reu-proyecto" onClick={() => alAbrir(proyecto.id)} aria-label={`Abrir ${proyecto.nombre} en la reunión`}>
                <IconoProyecto proyecto={proyecto} size="estandar" />
                <span className="reu-proyecto-nombre">{proyecto.nombre}</span>
                {fin != null && (
                  <span className="reu-proyecto-fin" data-cambio={corrida ? (corrida > 0 ? 'tarde' : 'antes') : undefined}>
                    {corrida !== 0 && <b className="tnum">{conSigno(corrida)}</b>}<small>Termina</small><span className="tnum">{conDia(fin)}</span>
                  </span>
                )}
                {ultima && (
                  <span className="reu-proyecto-cambios">
                    {rotulos.length === 0 ? <small>{notas === 0 ? 'Sin cambios' : notas === 1 ? '1 nota' : `${notas} notas`}</small> : <ListaDeCambios rotulos={rotulos.slice(0, CAMBIOS_A_LA_VISTA)} />}
                    {resto > 0 && <small>{resto} más</small>}
                  </span>
                )}
                <IconAbrir className="reu-proyecto-abrir" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Sesion({ sesion, abierta, alAbrir, hoy, proyecto, persona, alCopiar, alSeguir, alEditar, alAlternar }) {
  const particular = sesion.tipo === 'particular';
  return (
    <article className="reu-sesion" data-abierta={abierta || undefined}>
      <button type="button" className="reu-sesion-cabeza" aria-expanded={abierta} onClick={alAbrir}>
        <span className="reu-sesion-que">
          <strong className="tnum">{diaDe(sesion.fecha, hoy)}</strong>
          {particular && <span>{sesion.titulo}</span>}
        </span>
        <span className="reu-sesion-proyectos">
          {sesion.proyectoIds.map((id) => proyecto(id)).filter(Boolean).map((p) => (
            <span key={p.id} role="img" aria-label={p.nombre} title={p.nombre}><IconoProyecto proyecto={p} size="compacto" /></span>
          ))}
        </span>
        <IconDesplegar className="reu-sesion-flecha" aria-hidden="true" />
      </button>
      {abierta && (
        <div className="reu-sesion-cuerpo">
          {sesion.notas.map((nota) => {
            const p = proyecto(nota.proyectoId);
            // Una nota de otro flujo, o de un proyecto ya cerrado, se lee pero no se toca.
            const editable = mut.entradaBitacoraEditable(nota) && proyectoOperativo(p);
            const autor = persona(nota.autorId);
            return (
              <section key={nota.id} className="reu-nota" style={conColor(p)} aria-label={`Nota de ${p?.nombre ?? 'proyecto'}`}>
                <header>
                  {p && <IconoProyecto proyecto={p} size="compacto" />}
                  <h3>{p?.nombre ?? 'Proyecto no disponible'}</h3>
                  {editable && <IconButton label={`Editar nota de ${p?.nombre ?? 'este proyecto'}`} tooltip="Editar" Icon={IconEditar} onClick={(e) => alEditar(nota, e.currentTarget)} />}
                  {autor && <Avatar resp={autor} title={autor.nombre} />}
                </header>
                <BitacoraFormattedContent texto={nota.texto} onToggleTarea={editable ? (indice) => alAlternar(nota, indice) : null} />
                <ListaDeCambios rotulos={(nota.plan ?? []).filter((c) => !c.arrastre).map((c, i) => ({ ...rotuloDeCambio(c), clave: i })).filter((r) => r.Icono)} />
              </section>
            );
          })}
          {/* La fuente se guarda para poder volver a lo que se dijo. */}
          {sesion.fuente && <details className="reu-fuente"><summary>Texto original pegado</summary><pre>{sesion.fuente}</pre></details>}
          <footer>
            {!particular && <button type="button" className="btn-quiet" onClick={alSeguir}><IconAgregar aria-hidden="true" />Agregar notas</button>}
            <button type="button" className="btn-quiet" onClick={alCopiar}><IconCopiar aria-hidden="true" />Copiar acta</button>
          </footer>
        </div>
      )}
    </article>
  );
}

// `reunion`: 'nueva' o la reunión que se retoma (?reunion=); abre el recorrido.
export default function Reuniones({ navegar, reunion = null, proyectoId = null, cambiarParametro }) {
  const irA = useIrA();
  const { data, mutate } = useStore();
  const toast = useToast();
  // Una reunión abierta en el panel aparte se vuelve a mostrar, no se abre otra.
  const { flotante, desplegar, enVentana, abrirEnVentana } = useAnotadorFlotante();
  const [abierta, setAbierta] = useState(null);
  // Editar una nota ya registrada (dueño, 29 sep: «por si se me olvidó algo»).
  const [editandoNota, setEditandoNota] = useState(null);
  const lapizRef = useRef(null);
  const empezarRef = useRef(null);
  // Las otras reuniones salen de un menú: sus diálogos devuelven el foco ahí.
  const otrasRef = useRef(null);
  const [programando, setProgramando] = useState(false);
  // Reunión particular (F4c): un tema concreto, desde una transcripción.
  const [particular, setParticular] = useState(false);
  // Reuniones agendadas: `true` agenda una nueva; un evento la edita.
  const [agendando, setAgendando] = useState(null);
  const [enCurso, setEnCurso] = useState(null);
  const hoy = hoyISO();
  const agendadas = useMemo(() => reunionesAgendadas(data), [data]);
  const serie = useMemo(() => eventoEstatusSemanal(data), [data]);
  const sesiones = useMemo(() => sesionesDeReunion(data), [data]);
  const estatus = sesiones.filter((s) => s.tipo === 'estatus');
  // La reunión de hoy se sigue; lo que cambió se cuenta desde la anterior.
  const deHoy = estatus.find((s) => s.fecha === hoy) ?? null;
  const ultima = estatus.find((s) => s !== deHoy) ?? null;

  // Cerrar un compromiso desde el acta: se lee la sesión y se marca lo cumplido.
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

  const abrirReunion = (id, pid = null) => navegar(`/gestion-area/reuniones?reunion=${encodeURIComponent(id)}${pid ? `&proyecto=${encodeURIComponent(pid)}` : ''}`);
  // Con la primera nota la reunión ya existe: al recargar se sigue en ella.
  const alGuardar = useCallback((id) => cambiarParametro?.('reunion', id), [cambiarParametro]);
  const alTerminar = useCallback((id) => { setAbierta(id); navegar('/gestion-area/reuniones'); }, [navegar]);
  if (reunion) {
    return <ReunionConPlan data={data} mutate={mutate} sesionId={reunion} proyectoInicial={proyectoId} alGuardar={alGuardar} alTerminar={alTerminar} />;
  }

  return (
    <div className="page-frame gestion-frame reuniones-frame">
      <PageHeader
        eyebrow="Notas"
        title="Reuniones"
        action={(
          <>
            <span ref={otrasRef}>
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
            <button ref={empezarRef} type="button" className="btn-cta" onClick={() => abrirReunion(deHoy?.id ?? 'nueva')}>
              <IconSecReuniones aria-hidden="true" />{deHoy ? 'Seguir la reunión' : 'Empezar reunión'}
            </button>
          </>
        )}
      />

      <div className="page-frame-body es-workbench reu-cuerpo">
        <DesdeLaUltima data={data} hoy={hoy} ultima={ultima} serie={serie} navegar={navegar} alAbrir={(pid) => abrirReunion(deHoy?.id ?? 'nueva', pid)} />
        <div className="reu-lado">
          {agendadas.length > 0 && (
            <section className="panel reu-panel" aria-labelledby="reu-agendadas">
              <header className="reu-panel-cabeza"><h2 id="reu-agendadas">Agendadas</h2></header>
              <ul className="reu-agendadas">
                {agendadas.map((evento) => {
                  const p = proyecto(evento.proyectoId);
                  const { contraparte, vinculo: clase, agenda } = evento.reunionParticular;
                  const vinculo = etiquetaDeVinculo(data, evento);
                  const equipo = (evento.responsableIds ?? []).map(persona).filter(Boolean);
                  return (
                    <li key={evento.id} style={conColor(p)}>
                      <span className="reu-agendada-que">
                        <span className="reu-agendada-cuando tnum" data-paso={evento.fecha < hoy || undefined}>
                          {evento.fecha < hoy ? 'Falta registrarla, ' : `${diaRelativo(evento.fecha)} `}{fmtCorto(evento.fecha)}{evento.horaInicio ? `, ${evento.horaInicio} a ${evento.horaFin}` : ''}
                        </span>
                        <strong>{evento.titulo}</strong>
                        <small>
                          {p && <span><IconoProyecto proyecto={p} size="micro" />{p.nombre}</span>}
                          {contraparte && <span>Con {contraparte}</span>}
                          {vinculo && <span>{clase?.clase === 'entregable' ? 'Entregable' : 'Compromiso'}: {vinculo}</span>}
                          {agenda.length > 0 && <span>{agenda.length} {agenda.length === 1 ? 'tema' : 'temas'}</span>}
                        </small>
                      </span>
                      <span className="reu-agendada-acciones">
                        {equipo.map((item) => <Avatar key={item.id} resp={item} title={item.nombre} />)}
                        <IconButton label={`Editar la agenda de ${evento.titulo}`} tooltip="Editar" Icon={IconEditar} onClick={() => setAgendando(evento)} />
                        <button type="button" className="btn-ghost" onClick={() => setEnCurso(evento)}><IconVideollamada aria-hidden="true" />Abrir</button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <section className="panel reu-panel" aria-labelledby="reu-anteriores">
            <header className="reu-panel-cabeza"><h2 id="reu-anteriores">Reuniones anteriores</h2></header>
            {sesiones.length === 0 && <p className="reu-vacio">Todavía no hay reuniones</p>}
            {sesiones.map((sesion) => (
              <Sesion key={sesion.id} sesion={sesion} hoy={hoy} abierta={abierta === sesion.id} alAbrir={() => setAbierta(abierta === sesion.id ? null : sesion.id)}
                proyecto={proyecto} persona={persona} alCopiar={() => copiarActa(sesion)} alSeguir={() => abrirReunion(sesion.id)}
                alEditar={(nota, boton) => { lapizRef.current = boton; setEditandoNota(nota); }} alAlternar={alternarTarea} />
            ))}
          </section>
        </div>
      </div>

      {programando && (
        <ProgramarEstatusSemanal
          data={data}
          mutate={mutate}
          restoreFocusRef={empezarRef}
          onCerrar={() => setProgramando(false)}
        />
      )}
      {efectoAlCumplir.dialogo}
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
    </div>
  );
}
