// Notas › Reuniones: arriba, el insumo de la reunión semanal (Insumo.jsx): qué
// contar de cada proyecto y qué le toca a cada persona. Tocar un proyecto o
// "Empezar reunión" abre el recorrido (ReunionConPlan.jsx), donde se apunta lo
// que se decide. Abajo, las reuniones agendadas y las anteriores.
//
// La reunión no es una entrada de bitácora: lo que queda en cada proyecto son
// sus notas, y aquí se lee la sesión completa.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../../lib/store.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { addDays, fmtCorto, hoyISO, uid } from '../../lib/domain.js';
import { actaComoTexto, sesionesDeReunion } from '../../lib/reuniones.js';
import * as mut from '../../lib/mutators.js';
import { alternarCompromiso, textoPlano } from '../../lib/bitacora-format.js';
import { compromisosDeEntrada } from '../../lib/compromisos.js';
import { useEfectoAlCumplir } from '../../components/useEfectoAlCumplir.jsx';
import { proyectoOperativo } from '../../lib/project-lifecycle.js';
import { Avatar, IconButton, PageHeader } from '../../components/ui.jsx';
import { FormularioEntrada } from '../bitacora/FormularioEntrada.jsx';
import BitacoraFormattedContent from '../../components/BitacoraFormattedContent.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import {
  IconAgregar, IconCalendario, IconCopiar, IconDesplegar, IconEditar, IconEntidad, IconNuevoEvento, IconSecReuniones, IconVideollamada,
} from '../../lib/icons.js';
import AvisoDiaDeReunion from '../../components/AvisoDiaDeReunion.jsx';
import { eventoEstatusSemanal } from '../../lib/reunion-estatus.js';
import { acuerdosDeSesion, cambioEnTexto, cifrasDeSesion, insumoDeReunion } from '../../lib/insumo-reunion.js';
import { cambiarReunion, reunionSinNotas } from '../../lib/reunion-semanal.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { GrupoDeLineas, LineaDeCambio, seDice } from '../../components/LineasDeProyecto.jsx';
import Plegable from '../../components/Plegable.jsx';
import { actaDelCliente, proyectosDelActa } from '../../lib/acta-del-cliente.js';
import ActaDelCliente from './ActaDelCliente.jsx';
import Insumo from './Insumo.jsx';
import ResumenDeReunion from './ResumenDeReunion.jsx';
import ReunionConPlan from './ReunionConPlan.jsx';
import ProgramarEstatusSemanal from './ProgramarEstatusSemanal.jsx';
import { rutaRevisarReunion } from '../../lib/modos-bitacora.js';
import ReunionParticular from './ReunionParticular.jsx';
import EmpezarParticular from './EmpezarParticular.jsx';
import { reunionDicha } from '../../lib/frases-del-buscador.js';
import { crearTaller } from '../../lib/notas-plan/nota.js';
import AgendarReunion from './AgendarReunion.jsx';
import { etiquetaDeVinculo, eventoDeSesion, idDeSesion, proyectosDeAgendada, reunionesAgendadas } from '../../lib/reuniones-agendadas.js';
import { useAnotadorFlotante } from '../../components/AnotadorFlotante.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import './reuniones.css';

const conColor = (proyecto) => ({ '--p-color': colorPintado(proyecto?.color ?? 'var(--primary)') });
// "jue 17 dic"; con el año si no es el de hoy.
const diaDe = (iso, hoy) => `${conDia(deIso(iso))}${iso.slice(0, 4) === hoy.slice(0, 4) ? '' : ` ${iso.slice(0, 4)}`}`;

// Cuándo cae una reunión agendada, dicho como se diría: hoy, mañana o el día.
const DESDE_CUANTAS_SE_BUSCA = 10;
const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
function diaRelativo(fecha) {
  const hoy = hoyISO();
  const manana = new Date(`${hoy}T12:00:00`);
  manana.setDate(manana.getDate() + 1);
  if (fecha === hoy) return 'Hoy';
  if (fecha === manana.toISOString().slice(0, 10)) return 'Mañana';
  return DIAS_SEMANA[new Date(`${fecha}T12:00:00`).getDay()];
}

// Una reunión agendada: cuándo, de qué trata, quiénes van y "Abrir".
function Agendada({ evento, data, hoy, alEditar, alAbrir }) {
  const suyos = proyectosDeAgendada(evento).map((id) => data.proyectos.find((x) => x.id === id)).filter(Boolean);
  const [p] = suyos;
  const { contraparte, vinculo: clase, agenda } = evento.reunionParticular;
  const vinculo = etiquetaDeVinculo(data, evento);
  const equipo = (evento.responsableIds ?? []).map((id) => data.responsables.find((r) => r.id === id)).filter(Boolean);
  const paso = evento.fecha < hoy;
  return (
    <li style={conColor(p)}>
      <span className="reu-agendada-que">
        <span className="reu-agendada-cuando tnum">
          {paso ? <b>Sin notas</b> : `${diaRelativo(evento.fecha)} `}{fmtCorto(evento.fecha)}{evento.horaInicio ? `, ${evento.horaInicio} a ${evento.horaFin}` : ''}
        </span>
        <strong>{evento.titulo}</strong>
        <small>
          {suyos.map((x) => <span key={x.id}><IconoProyecto proyecto={x} size="micro" />{x.nombre}</span>)}
          {contraparte && <span>Con {contraparte}</span>}
          {vinculo && <span>{clase?.clase === 'entregable' ? 'Entregable' : 'Compromiso'}: {vinculo}</span>}
          {agenda.length > 0 && <span>{agenda.length} {agenda.length === 1 ? 'tema' : 'temas'}</span>}
        </small>
      </span>
      <span className="reu-agendada-acciones">
        {equipo.map((item) => <Avatar key={item.id} resp={item} title={item.nombre} />)}
        <IconButton label={`Editar la agenda de ${evento.titulo}`} tooltip="Editar" Icon={IconEditar} onClick={() => alEditar(evento)} />
        <button type="button" className="btn-ghost" onClick={() => alAbrir(evento)}><IconVideollamada aria-hidden="true" />Abrir</button>
      </span>
    </li>
  );
}

// Un aviso de la reunión semanal, con lo que se puede hacer.
const Aviso = ({ Icono, children, acciones }) => (
  <li className="reu-aviso">
    <span className="reu-aviso-que"><Icono aria-hidden="true" /><span>{children}</span></span>
    <span className="reu-aviso-acciones">
      {acciones.filter(Boolean).map((a) => <button key={a.texto} type="button" className="btn-ghost" onClick={a.alTocar}>{a.texto}</button>)}
    </span>
  </li>
);

// Con acuerdos arriba, lo que se escribió se abre aparte: diría lo mismo dos veces.
function TextoDeLaNota({ plegado, children }) {
  const [abierto, setAbierto] = useState(false);
  if (!plegado) return children;
  return (
    <div className="reu-nota-escrita">
      <button type="button" className="lin-accion" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>Texto de la nota<IconDesplegar aria-hidden="true" /></button>
      <Plegable abierto={abierto}>{children}</Plegable>
    </div>
  );
}

function Sesion({ sesion, data, abierta, alAbrir, hoy, proyecto, persona, alCopiar, alActa, alSeguir, alEditar, alAlternar }) {
  const particular = sesion.tipo === 'particular';
  const contraparte = particular ? eventoDeSesion(data, sesion.id)?.reunionParticular.contraparte : null;
  const cifras = cifrasDeSesion(data, sesion);
  const porId = (id) => (id ? persona(id) : null) ?? null;
  const conActa = abierta && proyectosDelActa(data, sesion).some((p) => actaDelCliente(data, sesion, p.id, { hoy }).length);
  return (
    <article className="reu-sesion" data-abierta={abierta || undefined}>
      <button type="button" className="reu-sesion-cabeza" aria-expanded={abierta} onClick={alAbrir}>
        <span className="reu-sesion-que">
          <strong className="tnum">{diaDe(sesion.fecha, hoy)}</strong>
          {particular && <span>{sesion.titulo}{contraparte ? `, con ${contraparte}` : ''}</span>}
        </span>
        <span className="reu-cifras tnum">
          {cifras.acuerdos > 0 && <span>Acuerdos <b>{cifras.acuerdos}</b></span>}
          {cifras.abiertos > 0 && <span data-tono="warn">Abiertos <b>{cifras.abiertos}</b></span>}
        </span>
        <span className="reu-sesion-proyectos">
          {sesion.proyectoIds.map((id) => proyecto(id)).filter(Boolean).map((p) => (
            <span key={p.id} role="img" aria-label={p.nombre} title={p.nombre}><IconoProyecto proyecto={p} size="compacto" /></span>
          ))}
        </span>
        <IconDesplegar className="reu-sesion-flecha" aria-hidden="true" />
      </button>
      <Plegable abierto={abierta}>
        <div className="reu-sesion-cuerpo">
          {sesion.proyectoIds.map((pid) => {
            const p = proyecto(pid);
            const acuerdos = acuerdosDeSesion(data, sesion, pid).filter((c) => c.que !== 'nota' && seDice(c));
            return (
              <section key={pid} className="reu-nota" style={conColor(p)} aria-label={`Notas de ${p?.nombre ?? 'proyecto'}`}>
                <h3>{p && <IconoProyecto proyecto={p} size="compacto" />}<span>{p?.nombre ?? 'Proyecto no disponible'}</span></h3>
                {acuerdos.length > 0 && <GrupoDeLineas items={acuerdos} aLaVista={8} dibujar={(c, i) => <LineaDeCambio key={i} c={c} porId={porId} />} />}
                <TextoDeLaNota plegado={acuerdos.length > 0}>
                {sesion.notas.filter((n) => n.proyectoId === pid).map((nota) => {
                  // Una nota de otro flujo, o de un proyecto ya cerrado, se lee pero no se toca.
                  const editable = mut.entradaBitacoraEditable(nota) && proyectoOperativo(p);
                  const autor = porId(nota.autorId);
                  return (
                    <div key={nota.id} className="reu-nota-texto">
                      <BitacoraFormattedContent texto={nota.texto} onToggleTarea={editable ? (indice) => alAlternar(nota, indice) : null} />
                      {autor && <Avatar resp={autor} title={autor.nombre} />}
                      {editable && <IconButton label={`Editar nota de ${p?.nombre ?? 'este proyecto'}`} tooltip="Editar" Icon={IconEditar} onClick={(e) => alEditar(nota, e.currentTarget)} />}
                    </div>
                  );
                })}
                </TextoDeLaNota>
              </section>
            );
          })}
          {/* La fuente se guarda para poder volver a lo que se dijo. */}
          {sesion.fuente && <details className="reu-fuente"><summary>Texto original pegado</summary><pre>{sesion.fuente}</pre></details>}
          <footer>
            <button type="button" className="btn-quiet" onClick={alSeguir}><IconAgregar aria-hidden="true" />Agregar notas</button>
            <button type="button" className="btn-quiet" onClick={alCopiar}><IconCopiar aria-hidden="true" />Copiar acta</button>
            {conActa && <button type="button" className="btn-quiet" onClick={(e) => alActa(e.currentTarget)}><IconEntidad aria-hidden="true" />Acta para el cliente</button>}
          </footer>
        </div>
      </Plegable>
    </article>
  );
}

// `agendar`: la reunión como se escribió en el buscador (?agendar=).
// `reunion`: 'nueva' o la reunión que se retoma (?reunion=); abre el recorrido.
export default function Reuniones({ navegar, reunion = null, proyectoId = null, fecha = null, titulo = null, proyectos = null, agendar = null, cambiarParametro }) {
  const { data, mutate, guardarAhora, novedades } = useStore();
  const toast = useToast();
  // Una reunión abierta en el panel aparte se vuelve a mostrar, no se abre otra.
  const { flotante, desplegar, enVentana, abrirEnVentana } = useAnotadorFlotante();
  const [abierta, setAbierta] = useState(null);
  const [terminada] = useSearchParams()[0].getAll('terminada');
  // Editar una nota ya registrada (dueño, 29 sep: «por si se me olvidó algo»).
  const [editandoNota, setEditandoNota] = useState(null);
  const [actaDe, setActaDe] = useState(null); // la reunión cuya acta se prepara para el cliente
  const actaRef = useRef(null);
  const lapizRef = useRef(null);
  const empezarRef = useRef(null);
  // Las otras reuniones salen de un menú: sus diálogos devuelven el foco ahí.
  const otrasRef = useRef(null);
  const [programando, setProgramando] = useState(false);
  // Reunión particular (F4c): un tema concreto, desde una transcripción.
  const [particular, setParticular] = useState(false);
  // Reuniones agendadas: `true` agenda una nueva; un evento la edita.
  const [agendando, setAgendando] = useState(null);
  // Con lo que se escribió en el buscador, la reunión llega con sus datos.
  const [dicha, setDicha] = useState(null);
  useEffect(() => {
    if (!agendar) return;
    setDicha(reunionDicha(agendar, { data, taller: crearTaller(data, { hoy: deIso(hoyISO()) }) }));
    setAgendando(true);
    cambiarParametro?.('agendar', null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agendar]);
  const [pegando, setPegando] = useState(false);
  const proyectosEnRuta = useMemo(() => (proyectos ? proyectos.split(',').filter(Boolean) : []), [proyectos]);
  const hoy = hoyISO();
  const agendadas = useMemo(() => reunionesAgendadas(data), [data]);
  const serie = useMemo(() => eventoEstatusSemanal(data), [data]);
  const sesiones = useMemo(() => sesionesDeReunion(data), [data]);
  const insumo = useMemo(() => insumoDeReunion(data, { hoy }), [data, hoy]);
  // La reunión de hoy se sigue.
  const { deHoy } = insumo;
  // Las de hoy y mañana van arriba; las demás, después del insumo.
  const manana = addDays(hoy, 1);
  const cerca = agendadas.filter((e) => e.fecha === hoy || e.fecha === manana);
  const despues = agendadas.filter((e) => !cerca.includes(e));
  const sinNotas = useMemo(() => (insumo.proyectos.length > 0 ? reunionSinNotas(data, hoy) : null), [data, hoy, insumo]);
  const cambiar = ({ original }, fecha, mensaje) => aplicarConDeshacer({ toast, mutate, mensaje, uniqueID: 'reunion-semanal', colecciones: ['eventos', 'ajustes'], cambio: cambiarReunion({ original, fecha }) });
  // Desde diez reuniones se pueden buscar por lo que se dijo o el proyecto.
  const [buscado, setBuscado] = useState('');
  const encontradas = useMemo(() => {
    const plano = (t) => String(t ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
    const q = plano(buscado).trim();
    if (!q) return sesiones;
    const nombreDe = (id) => data.proyectos.find((p) => p.id === id)?.nombre;
    return sesiones.filter((s) => plano([s.titulo, conDia(deIso(s.fecha)), ...s.proyectoIds.map(nombreDe), ...s.notas.map((n) => textoPlano(n.texto))].join(' ')).includes(q));
  }, [buscado, sesiones, data.proyectos]);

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
      await navigator.clipboard.writeText(actaComoTexto(sesion, data, {
        acuerdosDe: (pid) => acuerdosDeSesion(data, sesion, pid).filter((c) => c.que !== 'nota').map((c) => cambioEnTexto(c, { persona })),
      }));
      toast({ body: 'Acta copiada al portapapeles', uniqueID: 'acta-copiada' });
    } catch {
      toast({ body: 'No se pudo copiar el acta. Selecciona el texto y cópialo a mano.', uniqueID: 'acta-copiada' });
    }
  };
  const proyecto = (id) => data.proyectos.find((item) => item.id === id);
  const persona = (id) => data.responsables.find((item) => item.id === id);

  const abrirReunion = (id, pid = null, fecha = null) => navegar(`/gestion-area/reuniones?reunion=${encodeURIComponent(id)}${pid ? `&proyecto=${encodeURIComponent(pid)}` : ''}${fecha ? `&fecha=${fecha}` : ''}`);
  // Con la primera nota la reunión ya existe: al recargar se sigue en ella.
  const alGuardar = useCallback((id) => cambiarParametro?.('reunion', id), [cambiarParametro]);
  const alTerminar = useCallback((id) => {
    setAbierta(id);
    // La agendada queda realizada si dejó alguna nota.
    const evento = eventoDeSesion(data, id);
    if (evento && evento.estado !== 'completada' && data.bitacora.some((n) => n.reunionId === id)) {
      mutate(mut.updEvento(evento.id, { estado: 'completada', reunionParticular: { ...evento.reunionParticular, reunionId: id } }));
    }
    // Con el resumen de lo que se lleva cada persona; sigue ahí al recargar.
    navegar(`/gestion-area/reuniones?terminada=${encodeURIComponent(id)}`);
    // Ya guardado todo, el equipo recibe lo que cambió, en un solo aviso.
    Promise.resolve(guardarAhora?.()).then(() => novedades?.reunionTerminada?.(id)).catch(() => {});
  }, [navegar, guardarAhora, novedades, data, mutate]);
  if (reunion) {
    const evento = eventoDeSesion(data, reunion);
    const yaEmpezada = sesiones.find((s) => s.id === reunion);
    const propuesta = evento ? null : yaEmpezada?.tipo === 'particular' ? { titulo: yaEmpezada.titulo, fecha: yaEmpezada.fecha, proyectoIds: proyectosEnRuta.length ? proyectosEnRuta : yaEmpezada.proyectoIds }
      : titulo ? { titulo, fecha: fecha ?? hoy, proyectoIds: proyectosEnRuta } : null;
    const particularEnCurso = evento ?? propuesta;
    return (
      <>
        <ReunionConPlan key={reunion} data={data} mutate={mutate} sesionId={reunion} fechaInicial={fecha} proyectoInicial={proyectoId} evento={evento} propuesta={propuesta}
          alGuardar={alGuardar} alTerminar={alTerminar} alPegar={particularEnCurso ? () => setPegando(true) : null} />
        {pegando && particularEnCurso && (
          <ReunionParticular data={data} mutate={mutate} alRevisar={(id) => navegar(rutaRevisarReunion(id))}
            agendada={evento ?? { id: reunion.replace(/^reu-/, ''), titulo: propuesta.titulo, fecha: propuesta.fecha, proyectoId: propuesta.proyectoIds[0], reunionParticular: { agenda: [], proyectoIds: propuesta.proyectoIds } }}
            onCerrar={() => setPegando(false)} alRegistrar={() => { setPegando(false); navegar('/gestion-area/reuniones'); }} />
        )}
      </>
    );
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
                  { label: 'Registrar reunión particular', icon: <IconVideollamada aria-hidden="true" />, onClick: () => (enVentana.has('particular') ? abrirEnVentana({ tipo: 'particular' }) : flotante?.tipo === 'particular' && !flotante.props?.agendada ? desplegar() : setParticular('empezar')) },
                  { label: 'Agendar reunión', icon: <IconNuevoEvento aria-hidden="true" />, onClick: () => setAgendando(true) },
                  ...(serie ? [] : [{ label: 'Programar reunión de estatus semanal', icon: <IconCalendario aria-hidden="true" />, onClick: () => setProgramando(true) }]),
                ]}
              />
            </span>
            {insumo.proyectos.length > 0 && (
              <button ref={empezarRef} type="button" className="btn-cta" onClick={() => abrirReunion(deHoy?.id ?? 'nueva')}>
                <IconSecReuniones aria-hidden="true" />{deHoy ? 'Seguir la reunión' : 'Empezar reunión'}
              </button>
            )}
          </>
        )}
      />

      <div className="page-frame-body es-workbench reu-cuerpo">
        {terminada && <ResumenDeReunion data={data} mutate={mutate} sesion={sesiones.find((s) => s.id === terminada)} alCerrar={() => cambiarParametro?.('terminada', null)} />}
        <AvisoDiaDeReunion reunion={deHoy ? null : insumo.toca} />
        {(cerca.length > 0 || sinNotas) && (
          <section className="panel reu-panel reu-avisos" aria-label="Reuniones de hoy y mañana">
            <ul className="reu-agendadas">
              {sinNotas && (
                <Aviso Icono={IconSecReuniones} acciones={[
                  { texto: 'Anotarla', alTocar: () => abrirReunion('nueva', null, sinNotas.fecha) },
                  { texto: 'No hubo', alTocar: () => cambiar(sinNotas, null, `Sin reunión el ${conDia(deIso(sinNotas.fecha))}`) },
                ]}>
                  Reunión del {conDia(deIso(sinNotas.fecha))}, sin notas
                </Aviso>
              )}
              {cerca.map((evento) => <Agendada key={evento.id} evento={evento} data={data} hoy={hoy} alEditar={setAgendando} alAbrir={(e) => abrirReunion(idDeSesion(e))} />)}
            </ul>
          </section>
        )}
        <Insumo data={data} mutate={mutate} insumo={insumo} hoy={hoy} serie={serie} navegar={navegar} alAbrir={(pid) => abrirReunion(deHoy?.id ?? 'nueva', pid)} />
        <div className="reu-otras">
          {despues.length > 0 && (
            <section className="panel reu-panel" aria-labelledby="reu-agendadas">
              <header className="reu-panel-cabeza"><h2 id="reu-agendadas">Agendadas</h2></header>
              <ul className="reu-agendadas">
                {despues.map((evento) => <Agendada key={evento.id} evento={evento} data={data} hoy={hoy} alEditar={setAgendando} alAbrir={(e) => abrirReunion(idDeSesion(e))} />)}
              </ul>
            </section>
          )}
          <section className="panel reu-panel" aria-labelledby="reu-anteriores">
            <header className="reu-panel-cabeza"><h2 id="reu-anteriores">Reuniones anteriores</h2>
              {sesiones.length >= DESDE_CUANTAS_SE_BUSCA && <input type="search" className="input reu-buscar" value={buscado} aria-label="Buscar en las reuniones anteriores" placeholder="Buscar" onChange={(e) => setBuscado(e.target.value)} />}
            </header>
            {sesiones.length === 0 && <p className="reu-vacio">Todavía no hay reuniones</p>}
            {buscado.trim() && encontradas.length === 0 && <p className="reu-vacio">Sin resultados</p>}
            {encontradas.map((sesion) => (
              <Sesion key={sesion.id} data={data} sesion={sesion} hoy={hoy} abierta={abierta === sesion.id} alAbrir={() => setAbierta(abierta === sesion.id ? null : sesion.id)}
                proyecto={proyecto} persona={persona} alCopiar={() => copiarActa(sesion)} alActa={(boton) => { actaRef.current = boton; setActaDe(sesion); }} alSeguir={() => abrirReunion(sesion.id)}
                alEditar={(nota, boton) => { lapizRef.current = boton; setEditandoNota(nota); }} alAlternar={alternarTarea} />
            ))}
          </section>
        </div>
      </div>

      {actaDe && <ActaDelCliente data={data} sesion={actaDe} hoy={hoy} restoreFocusRef={actaRef} alCerrar={() => setActaDe(null)} />}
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
          propuesta={agendando === true ? dicha : null}
          restoreFocusRef={otrasRef}
          onCerrar={() => { setAgendando(null); setDicha(null); }}
        />
      )}
      {particular === 'empezar' && (
        <EmpezarParticular data={data} restoreFocusRef={otrasRef} onCerrar={() => setParticular(false)} alPegar={() => setParticular('pegar')}
          alEmpezar={({ titulo: t, fecha: f, proyectoIds }) => navegar(`/gestion-area/reuniones?${new URLSearchParams({ reunion: uid('reu'), titulo: t, fecha: f, proyectos: proyectoIds.join(',') })}`)} />
      )}
      {particular === 'pegar' && (
        <ReunionParticular
          data={data}
          mutate={mutate}
          alRevisar={(id) => navegar(rutaRevisarReunion(id))}
          restoreFocusRef={otrasRef}
          onCerrar={() => setParticular(false)}
        />
      )}
    </div>
  );
}
