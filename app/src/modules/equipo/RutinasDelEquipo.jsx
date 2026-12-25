// Rutinas del equipo en Tu espacio (versión 2, tanda 12): la pregunta semanal
// por proyecto y el reporte del día, con el mismo inicio de sesión de la app.
// Lo que la persona responde va por accionDelEquipo (POST
// /api/equipo/operaciones) y lo que ve lo arma el servidor (GET
// /api/equipo/mio), porque la vista del equipo no lleva reportes ni
// respuestas de nadie. Solo aparece en la vista del equipo.
//
// Lectura y edición separadas: cada tarjeta dice en una línea dónde está la
// rutina; responder o llenar el reporte es un botón explícito.
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { useStoreOpcional } from '../../lib/store.jsx';
import { RESPUESTA_SEMANA_LABEL, RESPUESTAS_SEMANA, MAX_NOTA_SEMANA, textoSalida } from '../../lib/pregunta-semanal.js';
import { horaDeEnvio } from '../../lib/reporte-equipo.js';
import { horaDicha } from '../../lib/notas-plan/horas.js';
import { leerBorrador } from '../../lib/borrador.js';
import { IconAgregar, IconAlerta, IconAyuda, IconEditar, IconHecha } from '../../lib/icons.js';
import ReporteDialog, { claveReporte } from './ReporteDialog.jsx';
import './rutinas.css';

const REFRESCO_MS = 5 * 60 * 1000;

// Lee las rutinas de la persona y las vuelve a leer tras cada respuesta.
export function useRutinas(personaId) {
  const store = useStoreOpcional();
  const leer = store?.leerRutinas ?? null;
  const [rutinas, setRutinas] = useState(null);
  const recargar = useCallback(async () => {
    if (!leer || !personaId) { setRutinas(null); return; }
    const r = await leer(personaId);
    setRutinas(r?.ok ? r : null);
  }, [leer, personaId]);
  // Se vuelven a leer al volver a la pestaña y cada pocos minutos: la
  // pregunta abre y el reporte cambia de día aunque la página siga abierta.
  useEffect(() => {
    recargar();
    const alVolver = () => { if (document.visibilityState === 'visible') recargar(); };
    const reloj = setInterval(alVolver, REFRESCO_MS);
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    return () => {
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
    };
  }, [recargar]);
  return [rutinas, recargar];
}

// ── Pregunta semanal ──────────────────────────────────────────────────────
function IconoRespuesta({ estado }) {
  if (estado === 'bien') return <IconHecha aria-hidden="true" />;
  if (estado === 'dudas') return <IconAyuda aria-hidden="true" />;
  return <IconAlerta aria-hidden="true" />;
}

function RespuestaProyecto({ proyecto, enviar }) {
  const guardada = proyecto.respuesta;
  const [editando, setEditando] = useState(!guardada);
  const [estado, setEstado] = useState(guardada?.estado ?? null);
  const [nota, setNota] = useState(guardada?.nota ?? '');
  // Propuesta por algo en espera: punteada hasta que la persona la toca.
  const propuesta = !guardada && !estado ? proyecto.propuesta ?? null : null;
  const elegir = (valor) => {
    if (propuesta?.estado === valor && !nota) setNota(propuesta.nota);
    setEstado(valor);
    setError('');
  };
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const pideNota = estado === 'trabada';
  // Lo que la app ya sabe se elige; al elegirlo queda en el campo, que se corrige.
  const motivos = estado && estado !== 'bien' ? (proyecto.motivos ?? []).filter((m) => m !== nota) : [];

  const guardar = async () => {
    if (!estado) { setError('Elige cómo va.'); return; }
    if (pideNota && !nota.trim()) { setError('Anota el motivo en una línea.'); return; }
    setOcupado(true);
    setError('');
    const r = await enviar({ proyectoId: proyecto.id, estado, nota: nota.trim() });
    setOcupado(false);
    if (!r?.ok) { setError(r?.error || 'No se pudo guardar. Vuelve a intentarlo.'); return; }
    setEditando(false);
  };

  return (
    <li className="rutina-proyecto">
      <span className="rutina-proyecto-nombre">
        <ProyectoIdentidad proyecto={proyecto} mostrarCodigo={false} />
        {editando && proyecto.actividades?.length > 0 && <small>{enumerar(proyecto.actividades)}</small>}
      </span>
      {!editando && guardada ? (
        <div className="rutina-respondida">
          {/* Marca y nota juntas a la izquierda; «Cambiar» al borde, no suelto bajo la nota. */}
          <div className="rutina-respondida-texto">
            <span className="rutina-marca" data-estado={guardada.estado}>
              <IconoRespuesta estado={guardada.estado} />{RESPUESTA_SEMANA_LABEL[guardada.estado]}
            </span>
            {guardada.nota && <span className="rutina-nota">{guardada.nota}</span>}
          </div>
          <Button label="Cambiar" variant="ghost" size="sm" className="con-cuerpo" onClick={() => { setEditando(true); setEstado(guardada.estado); setNota(guardada.nota ?? ''); }} />
        </div>
      ) : (
        <div className="rutina-responder">
          <div className="rutina-opciones" role="group" aria-label={`Respuesta sobre ${proyecto.nombre}`}>
            {RESPUESTAS_SEMANA.map((valor) => (
              <button key={valor} type="button" className="rutina-opcion" data-valor={valor} aria-pressed={estado === valor}
                data-propuesta={propuesta?.estado === valor || undefined} onClick={() => elegir(valor)}>
                {/* El mismo icono que lleva la respuesta ya enviada (17 dic). */}
                <IconoRespuesta estado={valor} />
                {RESPUESTA_SEMANA_LABEL[valor]}
              </button>
            ))}
          </div>
          {propuesta && <p className="rutina-porque">Propuesta: {propuesta.porque}</p>}
          {motivos.length > 0 && (
            <ul className="rutina-motivos" aria-label="Motivos">
              {motivos.map((m) => <li key={m}><button type="button" onClick={() => { setNota(m); setError(''); }}><IconAgregar aria-hidden="true" /><span>{m}</span></button></li>)}
            </ul>
          )}
          {/* La línea y «Enviar» en una sola fila, como al responder en el
              chat; Intro envía (17 dic). */}
          {(estado || guardada) && (
            <form className="rutina-enviar" onSubmit={(evento) => { evento.preventDefault(); guardar(); }}>
              {estado && (
                <TextInput
                  label={pideNota ? 'Motivo' : 'Comentario (opcional)'}
                  isLabelHidden
                  placeholder={pideNota ? 'Por ejemplo: falta la base del cliente' : 'Comentario (opcional)'}
                  value={nota}
                  maxLength={MAX_NOTA_SEMANA}
                  onChange={setNota}
                />
              )}
              <div className="rutina-botones">
                {guardada && <Button label="Cancelar" variant="ghost" size="sm" isDisabled={ocupado} onClick={() => { setEditando(false); setError(''); }} />}
                <Button label="Enviar" variant="primary" size="sm" type="submit" isLoading={ocupado} isDisabled={ocupado || !estado} />
              </div>
            </form>
          )}
          {error && <p className="rutina-aviso" role="alert">{error}</p>}
        </div>
      )}
    </li>
  );
}

// «A, B y 2 más»: con qué actividades suyas de esta semana tiene que ver.
const enumerar = (nombres) => (nombres.length <= 2 ? nombres.join(' y ') : `${nombres.slice(0, 2).join(', ')} y ${nombres.length - 2} más`);

export function PreguntaSemanal({ pregunta, accion, personaId, alResponder }) {
  if (!pregunta?.abierta || !pregunta.proyectos?.length) return null;
  const conTrabajo = pregunta.proyectos.filter((p) => p.actividades?.length || p.respuesta);
  const sinTrabajo = pregunta.proyectos.filter((p) => !conTrabajo.includes(p));
  // Solo hay que responder donde hubo trabajo; el resto queda a la mano.
  const faltan = conTrabajo.filter((p) => !p.respuesta).length;
  const enviar = async (args) => {
    const r = await accion([{ op: 'equipo.responder_semana', args }], { personaId });
    if (r?.ok) await alResponder?.();
    return r;
  };
  return (
    <section className="panel hoy-principal rutina" aria-labelledby="rutina-pregunta">
      <div className="rutina-cabeza">
        <h2 id="rutina-pregunta" className="hoy-grupo-titulo">Pregunta de la semana</h2>
        <p className="rutina-frase">
          {faltan ? '¿Cómo va tu trabajo en cada proyecto?' : conTrabajo.length ? 'Respondiste todo. Puedes cambiar una respuesta hasta la reunión.' : 'Sin actividades esta semana.'}
          {faltan > 0 && <span> Antes de la reunión de estatus, {textoSalida(pregunta.cierra)}.</span>}
        </p>
      </div>
      {conTrabajo.length > 0 && <ul className="rutina-lista">{conTrabajo.map((p) => <RespuestaProyecto key={`${pregunta.semana}:${p.id}`} proyecto={p} enviar={enviar} />)}</ul>}
      {sinTrabajo.length > 0 && (
        <details className="rutina-sin-trabajo">
          <summary>Sin actividades esta semana <span className="tnum">{sinTrabajo.length} {sinTrabajo.length === 1 ? 'proyecto' : 'proyectos'}</span></summary>
          <ul className="rutina-lista">{sinTrabajo.map((p) => <RespuestaProyecto key={`${pregunta.semana}:${p.id}`} proyecto={p} enviar={enviar} />)}</ul>
        </details>
      )}
    </section>
  );
}

// ── Reporte del día ───────────────────────────────────────────────────────
export function ReporteDelDia({ reporte, accion, personaId, alEnviar }) {
  const [abierto, setAbierto] = useState(false);
  if (!reporte?.toca) return null;
  const tareas = reporte.tareas.filter((t) => !t.igualA).length;
  const enviar = async (args) => {
    const r = await accion([{ op: 'equipo.enviar_reporte', args }], { personaId });
    if (r?.ok) await alEnviar?.();
    return r;
  };
  const enviado = reporte.enviado;
  const clave = claveReporte(personaId, reporte.fecha);
  const aMedias = !abierto && Boolean(leerBorrador(clave));
  return (
    <section className="panel hoy-principal rutina" aria-labelledby="rutina-reporte">
      <div className="rutina-cabeza rutina-cabeza-fila">
        <span>
          <h2 id="rutina-reporte" className="hoy-grupo-titulo">Tu reporte de hoy</h2>
          <p className="rutina-frase">
            {enviado
              ? <><span className="rutina-marca" data-estado="bien"><IconHecha aria-hidden="true" />Enviado a las {horaDeEnvio(enviado.enviadoEn)}</span></>
              : aMedias ? <><span className="rutina-marca" data-estado="dudas"><IconEditar aria-hidden="true" />Sin enviar</span><span> Envíalo antes de las {horaDicha(reporte.horaLimite)}</span></>
              : `${tareas ? `${tareas} ${tareas === 1 ? 'tarea' : 'tareas'} en tu lista. ` : ''}Envíalo antes de las ${horaDicha(reporte.horaLimite)}`}
          </p>
        </span>
        {/* Mismo cuerpo que «Escribir el reporte del día» en Hoy (17 dic): el
            secundario de Astryx salía como píldora gris rellena. */}
        <button type="button" className={enviado ? 'btn-ghost' : 'btn-cta'} onClick={() => setAbierto(true)}>
          {aMedias ? 'Seguir con el reporte' : enviado ? 'Editar reporte' : 'Llenar reporte'}
        </button>
      </div>
      {abierto && <ReporteDialog key={clave} reporte={reporte} clave={clave} enviar={enviar} onClose={() => setAbierto(false)} />}
    </section>
  );
}
