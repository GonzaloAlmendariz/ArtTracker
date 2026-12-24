// Rutinas del equipo en Tu espacio (versión 2, tanda 12): la pregunta semanal
// por proyecto y el reporte del día, con el mismo inicio de sesión de la app.
// Lo que la persona responde va por accionDelEquipo (POST
// /api/equipo/operaciones) y lo que ve lo arma el servidor (GET
// /api/equipo/mio), porque la vista del equipo no lleva reportes ni
// respuestas de nadie. Solo aparece en la vista del equipo.
//
// Lectura y edición separadas: cada tarjeta dice en una línea dónde está la
// rutina; responder o llenar el reporte es un botón explícito.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { useStoreOpcional } from '../../lib/store.jsx';
import { RESPUESTA_SEMANA_LABEL, RESPUESTAS_SEMANA, MAX_NOTA_SEMANA, textoSalida } from '../../lib/pregunta-semanal.js';
import { etiquetaAvance, faltaEnReporte, horaDeEnvio } from '../../lib/reporte-equipo.js';
import { addDays, fmtCorto } from '../../lib/domain.js';
import { borrarBorrador, guardarBorrador, leerBorrador } from '../../lib/borrador.js';
import { horaDicha } from '../../lib/notas-plan/horas.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { IconAgregar, IconAlerta, IconAyuda, IconCopiar, IconEditar, IconHecha } from '../../lib/icons.js';
import './rutinas.css';

const lista = (v) => (Array.isArray(v) ? v : []);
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
// Orden de progreso: sin avance → en avance → completada; la espera va al
// final porque es una excepción, no un paso (como en el formulario externo).
const OPCIONES = ['nada', 'avance', 'terminada', 'trabada'];
const OPCIONES_DIARIA = ['nada', 'terminada', 'trabada'];
// Lo de un solo día se hace, espera o pasa a otro: "En avance" no le toca.
const OPCIONES_EVENTO = ['nada', 'terminada', 'trabada', 'reprogramada'];
const opcionesDe = (tarea, elegida) => {
  if (tarea.evento) return elegida === 'avance' ? ['avance', ...OPCIONES_EVENTO] : OPCIONES_EVENTO;
  return tarea.tipo === 'fija' ? OPCIONES_DIARIA : OPCIONES;
};
const NOTA = {
  avance: { rotulo: 'Detalle del avance', ayuda: 'Por ejemplo: revisión de 40 encuestas del piloto' },
  terminada: { rotulo: 'Resultado (opcional)', ayuda: 'Por ejemplo: base depurada enviada a coordinación' },
  trabada: { rotulo: 'Respuesta esperada o apoyo necesario', ayuda: 'Por ejemplo: confirmación de la muestra por parte del cliente', obligatoria: true },
  nada: { rotulo: 'Motivo (opcional)', ayuda: 'Por ejemplo: prioridad en otro proyecto' },
  reprogramada: { rotulo: 'Motivo', ayuda: 'Por ejemplo: cambio del local', obligatoria: true },
};
const TIPO = { compromiso: 'Acordado en reunión' };

function estadoInicial(reporte) {
  const enviado = reporte?.enviado;
  return {
    tareas: Object.fromEntries(lista(enviado?.tareas).map((t) => [t.clave, { avance: t.avance, nota: t.nota ?? '', nuevaFecha: t.nuevaFecha ?? null }])),
    extras: lista(enviado?.extras).map((x, i) => ({ id: `x${i}`, proyectoId: x.proyectoId ?? '', nota: x.nota })),
    general: enviado?.general ?? '',
  };
}

// A qué día pasa lo reprogramado: los que siguen de un toque, u otro.
function NuevaFecha({ titulo, valor, fecha, proximos, onCambio }) {
  const otro = valor && !proximos.includes(valor);
  return (
    <div className="rutina-fecha" role="group" aria-label={`Nueva fecha de ${titulo}`}>
      <span className="rutina-rotulo">Nueva fecha</span>
      <div className="rutina-opciones">
        {proximos.map((d) => (
          <button key={d} type="button" className="rutina-opcion" aria-pressed={valor === d} onClick={() => onCambio(valor === d ? null : d)}>{conDia(deIso(d))}</button>
        ))}
        <SelectorFecha className="rutina-otro-dia" valor={otro ? valor : null} onCambio={onCambio} min={addDays(fecha, 1)} etiqueta="Nueva fecha" texto={otro ? conDia(deIso(valor)) : 'Otro día'} />
      </div>
    </div>
  );
}

// Lo escrito queda en el equipo hasta enviarlo, cada día y cada persona aparte.
const claveReporte = (personaId, fecha) => `arttracker:borrador-reporte-equipo:${personaId}:${fecha}`;

// Una opción tocada y vuelta a tocar no es un cambio.
const loEscrito = (form) => JSON.stringify([
  Object.entries(form.tareas).filter(([, t]) => t.avance).map(([clave, t]) => [clave, t.avance, t.nota ?? '', t.avance === 'reprogramada' ? t.nuevaFecha ?? null : null]).sort(),
  form.extras.filter((x) => x.nota.trim()).map((x) => [x.proyectoId, x.nota]), form.general,
]);

function ReporteDialog({ reporte, enviar, clave, onClose }) {
  const inicial = useMemo(() => estadoInicial(reporte), [reporte]);
  const [form, setForm] = useState(() => leerBorrador(clave)?.form ?? inicial);
  const cambiado = loEscrito(form) !== loEscrito(inicial);
  const enviadoYa = useRef(false);
  useEffect(() => {
    if (enviadoYa.current) return;
    if (cambiado) guardarBorrador(clave, { form }); else borrarBorrador(clave);
  }, [clave, form, cambiado]);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const proyectos = reporte.proyectos;
  // Con el icono del proyecto, como en las demás pantallas.
  const enLaApp = useStoreOpcional()?.data?.proyectos;
  const nombreProyecto = (id) => lista(enLaApp).find((p) => p.id === id) ?? proyectos.find((p) => p.id === id) ?? null;
  // Las tareas por proyecto, en el orden de la hoja; lo sin proyecto al final.
  const grupos = useMemo(() => {
    const mapa = new Map();
    for (const t of reporte.tareas.filter((x) => !x.igualA)) {
      const clave = t.proyectoId ?? '';
      if (!mapa.has(clave)) mapa.set(clave, []);
      mapa.get(clave).push(t);
    }
    return [...mapa.entries()].sort(([a], [b]) => Number(a === '') - Number(b === ''));
  }, [reporte.tareas]);

  const ponerTarea = (clave, cambio) => setForm((f) => ({ ...f, tareas: { ...f.tareas, [clave]: { ...(f.tareas[clave] ?? { nota: '' }), ...cambio } } }));
  // Lo que la app propone por lo registrado hoy: se ve punteado y cuenta solo
  // cuando la persona lo toca. Lo que no se confirma no se envía.
  const propuestaDe = (t) => (form.tareas[t.clave] || !t.propuesta || !opcionesDe(t).includes(t.propuesta.avance) ? null : t.propuesta);
  const porConfirmar = reporte.tareas.filter((t) => !t.igualA && propuestaDe(t));
  const elegir = (t, valor) => {
    const actual = form.tareas[t.clave];
    const propuesta = propuestaDe(t);
    ponerTarea(t.clave, {
      avance: actual?.avance === valor ? null : valor,
      ...(propuesta?.avance === valor && propuesta.nota ? { nota: propuesta.nota } : {}),
    });
  };
  const ponerExtra = (id, cambio) => setForm((f) => ({ ...f, extras: f.extras.map((x) => (x.id === id ? { ...x, ...cambio } : x)) }));

  const mandar = async () => {
    const tareas = Object.entries(form.tareas)
      // Una tarea que ya salió de la lista no se envía ni pide su motivo.
      .filter(([clave, v]) => v?.avance && reporte.tareas.some((t) => t.clave === clave)).map(([clave, v]) => ({ clave, avance: v.avance, nota: (v.nota ?? '').trim(), ...(v.avance === 'reprogramada' && v.nuevaFecha ? { nuevaFecha: v.nuevaFecha } : {}) }));
    const tituloDe = (t) => reporte.tareas.find((x) => x.clave === t.clave)?.titulo ?? 'una tarea';
    const sinFecha = tareas.find((t) => t.avance === 'reprogramada' && !t.nuevaFecha);
    if (sinFecha) { setError(`Falta la nueva fecha de "${tituloDe(sinFecha)}".`); return; }
    const sinMotivo = tareas.find((t) => NOTA[t.avance]?.obligatoria && !t.nota);
    if (sinMotivo) { setError(faltaEnReporte({ ...sinMotivo, titulo: tituloDe(sinMotivo) })); return; }
    const extras = form.extras.map((x) => ({ proyectoId: x.proyectoId || null, nota: x.nota.trim() })).filter((x) => x.nota);
    setOcupado(true);
    setError('');
    const r = await enviar({ tareas, extras, general: form.general.trim() });
    setOcupado(false);
    if (!r?.ok) { setError(r?.error || 'No se pudo enviar. Vuelve a intentarlo.'); return; }
    enviadoYa.current = true;
    borrarBorrador(clave);
    onClose();
  };

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" conserva width="var(--dialog-width-form)" maxHeight="calc(100vh - var(--space-8))">
      <AppDialogHeader title={`Tu reporte del ${fmtCorto(reporte.fecha)}`} onClose={onClose} />
      <form className="astryx-dialog-cuerpo form-stack rutina-reporte" onSubmit={(e) => { e.preventDefault(); mandar(); }}>
        {grupos.length === 0 && <p className="rutina-ayuda">Hoy no tienes tareas en la lista. Cuenta lo que hiciste abajo.</p>}
        {porConfirmar.length > 1 && (
          <div className="rutina-confirmar">
            <p>{porConfirmar.length} respuestas propuestas por lo registrado hoy</p>
            <Button label="Confirmar todas" variant="secondary" size="sm" onClick={() => porConfirmar.forEach((t) => elegir(t, t.propuesta.avance))} />
          </div>
        )}
        {grupos.map(([proyectoId, tareas]) => (
          <fieldset key={proyectoId || 'sin'} className="rutina-grupo">
            <legend>{proyectoId ? <ProyectoIdentidad proyecto={nombreProyecto(proyectoId) ?? { nombre: 'Proyecto' }} mostrarCodigo={false} /> : 'Sin proyecto'}</legend>
            <ul className="rutina-tareas">
              {tareas.map((t) => {
                const elegida = form.tareas[t.clave]?.avance ?? null;
                const nota = NOTA[elegida];
                const propuesta = propuestaDe(t);
                return (
                  <li key={t.clave} className="rutina-tarea">
                    <span className="rutina-tarea-titulo">
                      <strong>{t.titulo}</strong>
                      <small>
                        {[TIPO[t.tipo], t.macro?.nombre ?? t.fase?.nombre, t.plazo && `${t.plazo.charAt(0).toLowerCase()}${t.plazo.slice(1)}`].filter(Boolean).join(', ')}
                        {t.anterior && <>, antes: {etiquetaAvance(t, t.anterior.avance)}</>}
                      </small>
                    </span>
                    <div className="rutina-opciones" role="group" aria-label={`Estado de ${t.titulo}`}>
                      {opcionesDe(t, elegida).map((valor) => (
                        <button key={valor} type="button" className="rutina-opcion" data-valor={valor} aria-pressed={elegida === valor}
                          data-propuesta={propuesta?.avance === valor || undefined}
                          aria-label={propuesta?.avance === valor ? `${etiquetaAvance(t, valor)}, propuesta. ${propuesta.porque}` : undefined}
                          onClick={() => elegir(t, valor)}>
                          {etiquetaAvance(t, valor)}
                        </button>
                      ))}
                    </div>
                    {propuesta && <p className="rutina-porque">Propuesta: {propuesta.porque}</p>}
                    {elegida === 'reprogramada' && (
                      <NuevaFecha titulo={t.titulo} valor={form.tareas[t.clave]?.nuevaFecha ?? null} fecha={reporte.fecha} proximos={lista(reporte.proximosDias)}
                        onCambio={(v) => ponerTarea(t.clave, { nuevaFecha: v })} />
                    )}
                    {nota && (
                      // Un cuadro que crece con lo escrito: en una línea, la nota larga se cortaba al borde.
                      <TextArea label={nota.rotulo} placeholder={nota.ayuda} value={form.tareas[t.clave]?.nota ?? ''} maxLength={1000} rows={1}
                        onChange={(v) => ponerTarea(t.clave, { nota: v })} />
                    )}
                    {t.anterior?.nota && t.anterior.avance === elegida && !form.tareas[t.clave]?.nota?.trim() && (
                      <button type="button" className="rutina-igual" onClick={() => ponerTarea(t.clave, { nota: t.anterior.nota })}>
                        <IconCopiar aria-hidden="true" />
                        <span><b>{t.anterior.fecha === addDays(reporte.fecha, -1) ? 'Mismo motivo de ayer' : `Mismo motivo del ${fmtCorto(t.anterior.fecha)}`}</b><span>{t.anterior.nota}</span></span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ))}

        <fieldset className="rutina-grupo">
          <legend>Otro trabajo del día</legend>
          {form.extras.map((x) => (
            <div key={x.id} className="rutina-extra">
              <Selector label="Proyecto" placeholder="Sin proyecto" hasClear value={x.proyectoId || null}
                options={proyectos.map((p) => ({ value: p.id, label: p.nombre }))}
                onChange={(v) => ponerExtra(x.id, { proyectoId: v ?? '' })} />
              <TextArea label="Actividad realizada" rows={2} value={x.nota} onChange={(v) => ponerExtra(x.id, { nota: v })} />
              <Button label="Quitar" variant="ghost" size="sm" onClick={() => setForm((f) => ({ ...f, extras: f.extras.filter((y) => y.id !== x.id) }))} />
            </div>
          ))}
          <Button label="Agregar otro trabajo" variant="ghost" size="sm" className="rutina-agregar" icon={<IconAgregar aria-hidden="true" />}
            onClick={() => setForm((f) => ({ ...f, extras: [...f.extras, { id: `x${Date.now()}`, proyectoId: '', nota: '' }] }))} />
        </fieldset>

        <TextArea label="Nota general (opcional)" rows={2} value={form.general} onChange={(v) => setForm((f) => ({ ...f, general: v }))} />

        {error && <p className="rutina-aviso" role="alert">{error}</p>}
        <div className="dialog-actions">
          {cambiado && !ocupado && <span className="rutina-frase rutina-guardado">Borrador guardado</span>}
          <span className="rutina-sin-confirmar">{porConfirmar.length > 0 && `${porConfirmar.length} sin confirmar`}</span>
          {cambiado && <Button label="Descartar" variant="ghost" isDisabled={ocupado} onClick={() => { setForm(inicial); setError(''); }} />}
          <Button label="Cerrar" variant="ghost" onClick={onClose} />
          <Button label={reporte.enviado ? 'Enviar de nuevo' : 'Enviar reporte'} variant="primary" isLoading={ocupado} isDisabled={ocupado} onClick={mandar} />
        </div>
      </form>
    </Dialog>
  );
}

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
