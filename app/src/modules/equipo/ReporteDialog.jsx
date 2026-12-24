// El reporte del día de cada persona (dueño, 24 dic): se abre con lo registrado
// hoy ya puesto y se completa con una frase, que reparte lo dicho entre sus
// tareas. Cada fila se corrige con su lápiz. Si la frase puede ser de dos
// tareas, se pregunta una vez. La lectura está en lib/reporte-en-frase.js y las
// filas en lib/filas-del-reporte.js.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Selector } from '@astryxdesign/core/Selector';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import CampoConMarcas from '../../components/CampoConMarcas.jsx';
import PedirPorChat, { textoDelPedido, useCanalDe } from '../../components/PedirPorChat.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { IconButton } from '../../components/ui.jsx';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { useStoreOpcional } from '../../lib/store.jsx';
import { etiquetaAvance, faltaEnReporte } from '../../lib/reporte-equipo.js';
import { envioDelReporte, formVacio, gruposDelReporte, otrasActividades, partesDelExtra, sinPedazo } from '../../lib/filas-del-reporte.js';
import { leerReporteEnFrase, partesDeEspera, SOLO_NOTA } from '../../lib/reporte-en-frase.js';
import { borrarBorrador, guardarBorrador, leerBorrador } from '../../lib/borrador.js';
import { addDays, fmtCorto } from '../../lib/domain.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import { IconActual, IconAgregar, IconAyuda, IconCopiar, IconEditar, IconEstadoEspera } from '../../lib/icons.js';
import { ICONO_DEL_AVANCE } from '../../components/iconos-del-reporte.js';
import './reporte-en-frase.css';

const lista = (v) => (Array.isArray(v) ? v : []);

// Orden de progreso: sin avance, en avance, completada; la espera va al final
// porque es una excepción, no un paso (como en el formulario externo).
const OPCIONES = ['nada', 'avance', 'terminada', 'trabada'];
const OPCIONES_DIARIA = ['nada', 'terminada', 'trabada'];
// Lo de un solo día se hace, espera o pasa a otro: "En avance" no le toca.
const OPCIONES_EVENTO = ['nada', 'terminada', 'trabada', 'reprogramada'];
const opcionesDe = (tarea, elegida) => {
  if (tarea.evento) return elegida === 'avance' ? ['avance', ...OPCIONES_EVENTO] : OPCIONES_EVENTO;
  return tarea.tipo === 'fija' ? OPCIONES_DIARIA : OPCIONES;
};
const NOTA = {
  avance: { rotulo: 'Detalle del avance (opcional)', ayuda: 'Por ejemplo: revisión de 40 encuestas del piloto' },
  terminada: { rotulo: 'Resultado (opcional)', ayuda: 'Por ejemplo: base depurada enviada a coordinación' },
  trabada: { rotulo: 'Respuesta esperada o apoyo necesario', ayuda: 'Por ejemplo: confirmación de la muestra por parte del cliente', obligatoria: true },
  nada: { rotulo: 'Motivo (opcional)', ayuda: 'Por ejemplo: prioridad en otro proyecto' },
  reprogramada: { rotulo: 'Motivo', ayuda: 'Por ejemplo: cambio del local', obligatoria: true },
};

// Lo escrito queda en el equipo hasta enviarlo, cada día y cada persona aparte.
export const claveReporte = (personaId, fecha) => `arttracker:borrador-reporte-equipo:${personaId}:${fecha}`;

// Una opción tocada y vuelta a tocar no es un cambio.
const loEscrito = (form) => JSON.stringify([
  form.frase.trim(), Object.entries(form.tareas).filter(([, t]) => t.avance).map(([clave, t]) => [clave, t.avance, t.nota ?? '', t.avance === 'reprogramada' ? t.nuevaFecha ?? null : null]).sort(),
  form.extras.filter((x) => x.nota.trim()).map((x) => [x.proyectoId, x.nota]), form.general,
]);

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

function Fila({ tarea, fecha, proximos, respuesta, proyecto, personas, tocada, editando, pedida, onEditar, onCambio, onPedida }) {
  const [pidiendo, setPidiendo] = useState(false);
  const { avance, nota, nuevaFecha = null, origen } = respuesta;
  const abierta = editando || !avance;
  const espera = avance === 'trabada' ? partesDeEspera(nota, personas) : null;
  const conversacion = useCanalDe(espera?.persona?.id);
  const Icono = ICONO_DEL_AVANCE[avance];
  const campo = NOTA[avance];
  // Con el mismo estado del reporte anterior, su motivo se repite de un toque.
  const anterior = tarea.anterior?.nota && tarea.anterior.avance === avance && !nota.trim() ? tarea.anterior : null;
  const detalle = [
    avance === 'reprogramada' && nuevaFecha && `Pasa al ${conDia(deIso(nuevaFecha))}`,
    espera ? espera.avance : nota,
    respuesta.antes && `Antes, ${respuesta.antes.charAt(0).toLowerCase()}${respuesta.antes.slice(1)}`,
    respuesta.porque,
  ].filter(Boolean);
  return (
    <li className="reporte-fila" data-tocada={tocada || undefined} data-abierta={abierta || undefined}>
      <div className="reporte-fila-texto">
        <strong>{tarea.titulo}</strong>
        {tarea.tipo === 'compromiso' && <span>Acordado en reunión</span>}
        {!abierta && detalle.map((d) => <span key={d}>{d}</span>)}
        {!abierta && espera?.falta && <span className="reporte-falta"><IconEstadoEspera aria-hidden="true" /><span>{espera.falta}</span></span>}
      </div>
      {!abierta && (
        <span className="reporte-estado" data-valor={avance} data-propuesta={['frase', 'propuesta'].includes(origen) || undefined}>
          <Icono aria-hidden="true" />{etiquetaAvance(tarea, avance)}
        </span>
      )}
      {avance && (
        <span className="reporte-lapiz"><IconButton label={abierta ? `Cerrar la edición de ${tarea.titulo}` : `Editar ${tarea.titulo}`} tooltip={abierta ? 'Listo' : 'Editar'}
          Icon={abierta ? IconActual : IconEditar} onClick={() => onEditar(!abierta)} /></span>
      )}
      {abierta && (
        <div className="reporte-fila-editar">
          <div className="reporte-opciones" role="group" aria-label={`Estado de ${tarea.titulo}`}>
            {opcionesDe(tarea, avance).map((valor) => (
              <button key={valor} type="button" className="rutina-opcion" data-valor={valor} aria-pressed={avance === valor}
                onClick={() => { onCambio({ avance: avance === valor ? null : valor, nota, nuevaFecha }); onEditar(avance !== valor); }}>
                {etiquetaAvance(tarea, valor)}
              </button>
            ))}
          </div>
          {avance === 'reprogramada' && <NuevaFecha titulo={tarea.titulo} valor={nuevaFecha} fecha={fecha} proximos={proximos} onCambio={(v) => onCambio({ avance, nota, nuevaFecha: v })} />}
          {campo && <TextArea label={campo.rotulo} placeholder={campo.ayuda} value={nota} maxLength={1000} rows={1} onChange={(v) => onCambio({ avance, nota: v, nuevaFecha })} />}
          {anterior && (
            <button type="button" className="rutina-igual" onClick={() => onCambio({ avance, nota: anterior.nota, nuevaFecha })}>
              <IconCopiar aria-hidden="true" />
              <span><b>{anterior.fecha === addDays(fecha, -1) ? 'Mismo motivo de ayer' : `Mismo motivo del ${fmtCorto(anterior.fecha)}`}</b><span>{anterior.nota}</span></span>
            </button>
          )}
        </div>
      )}
      {!abierta && espera?.falta && conversacion && !pidiendo && (
        <div className="reporte-acciones reporte-fila-ancha">
          {pedida
            ? <span className="reporte-pedida"><IconActual aria-hidden="true" />Pedido por el chat</span>
            : <Button label="Pedírselo por el chat" variant="secondary" size="sm" onClick={() => setPidiendo(true)} />}
        </div>
      )}
      {pidiendo && conversacion && espera?.persona && (
        <PedirPorChat persona={espera.persona} conversacion={conversacion}
          inicial={textoDelPedido({ falta: espera.que, tarea: tarea.titulo, proyecto })}
          onListo={() => { setPidiendo(false); onPedida(); }} onCancelar={() => setPidiendo(false)} />
      )}
    </li>
  );
}

// Lo que se hizo fuera de la lista. Lo que viene de la frase, al editarlo, sale
// de ella y queda como una fila propia.
function OtroTrabajo({ extras, proyectos, editando, onEditar, onCambio, onQuitar }) {
  const nombreDe = (id) => proyectos.find((p) => p.id === id)?.nombre ?? null;
  return (
    <section className="reporte-grupo" aria-label="Otro trabajo">
      <h3><IconAgregar aria-hidden="true" />Otro trabajo</h3>
      <ul>
        {extras.map((x) => {
          const abierta = Boolean(x.id) && editando === x.id;
          const partes = partesDelExtra(x.nota);
          return (
            <li key={x.id ?? `f${x.ini}`} className="reporte-fila" data-tocada={!x.id || undefined} data-abierta={abierta || undefined}>
              <div className="reporte-fila-texto">
                <strong>{abierta ? 'Actividad' : partes.titulo}</strong>
                {!abierta && [partes.detalle, nombreDe(x.proyectoId)].filter(Boolean).map((d) => <span key={d}>{d}</span>)}
              </div>
              <span className="reporte-lapiz"><IconButton label={abierta ? 'Cerrar la edición' : `Editar ${partes.titulo}`} tooltip={abierta ? 'Listo' : 'Editar'}
                Icon={abierta ? IconActual : IconEditar} onClick={() => onEditar(abierta ? null : x)} /></span>
              {abierta && (
                <div className="reporte-fila-editar">
                  <TextArea label="Actividad realizada" rows={1} value={x.nota} maxLength={1500} onChange={(v) => onCambio(x.id, { nota: v })} />
                  <Selector label="Proyecto" placeholder="Sin proyecto" hasClear value={x.proyectoId || null}
                    options={proyectos.map((p) => ({ value: p.id, label: p.nombre }))} onChange={(v) => onCambio(x.id, { proyectoId: v ?? '' })} />
                  <Button label="Quitar" variant="ghost" size="sm" onClick={() => onQuitar(x.id)} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function ReporteDialog({ reporte, enviar, clave, onClose }) {
  const inicial = useMemo(() => formVacio(reporte.enviado), [reporte.enviado]);
  const [form, setForm] = useState(() => ({ ...inicial, ...leerBorrador(clave)?.form }));
  const cambiado = loEscrito(form) !== loEscrito(inicial);
  const enviadoYa = useRef(false);
  useEffect(() => {
    if (enviadoYa.current) return;
    if (cambiado) guardarBorrador(clave, { form }); else borrarBorrador(clave);
  }, [clave, form, cambiado]);
  const [editando, setEditando] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [insiste, setInsiste] = useState(false);
  const [error, setError] = useState('');
  const campoRef = useRef(null);

  const data = useStoreOpcional()?.data;
  const personas = useMemo(() => lista(data?.responsables).filter((p) => p.estado !== 'retirado'), [data?.responsables]);
  // Con el icono del proyecto, como en las demás pantallas.
  const proyectoDe = (id) => lista(data?.proyectos).find((p) => p.id === id) ?? reporte.proyectos.find((p) => p.id === id) ?? null;
  const contexto = useMemo(() => ({
    tareas: reporte.tareas.filter((t) => !t.igualA), proyectos: reporte.proyectos, personas, otras: otrasActividades(data, reporte),
  }), [reporte, personas, data]);
  const lectura = useMemo(() => leerReporteEnFrase(form.frase, { ...contexto, elegidos: form.elegidos }), [form.frase, form.elegidos, contexto]);
  const grupos = useMemo(() => gruposDelReporte(reporte, form, lectura), [reporte, form, lectura]);
  const extras = [...lectura.extras, ...form.extras];
  const notas = [...lectura.notas, form.general].filter(Boolean);

  const escribir = (frase) => { setError(''); setInsiste(false); setForm((f) => ({ ...f, frase, elegidos: frase.trim() ? f.elegidos : {} })); };
  const contestar = (duda, valor) => {
    setError(''); setInsiste(false);
    setForm((f) => ({ ...f, elegidos: { ...f.elegidos, [duda.texto]: valor } }));
    campoRef.current?.focus();
  };
  const ponerExtra = (id, cambio) => setForm((f) => ({ ...f, extras: f.extras.map((x) => (x.id === id ? { ...x, ...cambio } : x)) }));
  const editarExtra = (x) => {
    if (!x) { setEditando(null); return; }
    if (x.id) { setEditando(x.id); return; }
    const id = `x${Date.now()}`;
    setForm((f) => ({ ...f, frase: sinPedazo(f.frase, x), extras: [...f.extras, { id, proyectoId: x.proyectoId ?? '', nota: x.nota }] }));
    setEditando(id);
  };

  const mandar = async () => {
    if (lectura.dudas.length && !insiste) { setInsiste(true); return; }
    const envio = envioDelReporte(reporte, form, lectura);
    const incompleta = envio.tareas.find((t) => (t.avance === 'reprogramada' && !t.nuevaFecha) || (NOTA[t.avance]?.obligatoria && !t.nota));
    if (incompleta) {
      const titulo = reporte.tareas.find((t) => t.clave === incompleta.clave)?.titulo ?? 'una tarea';
      setEditando(incompleta.clave);
      setError(incompleta.avance === 'reprogramada' && !incompleta.nuevaFecha ? `Falta la nueva fecha de "${titulo}".` : faltaEnReporte({ ...incompleta, titulo }));
      return;
    }
    setOcupado(true);
    setError('');
    const r = await enviar(envio);
    setOcupado(false);
    if (!r?.ok) { setError(r?.error || 'No se pudo enviar. Inténtalo otra vez.'); return; }
    enviadoYa.current = true;
    borrarBorrador(clave);
    onClose();
  };

  const [duda] = lectura.dudas;
  const otroTrabajo = extras.length > 0 && (
    <OtroTrabajo key="otro" extras={extras} proyectos={reporte.proyectos} editando={editando} onEditar={editarExtra} onCambio={ponerExtra}
      onQuitar={(id) => { setEditando(null); setForm((f) => ({ ...f, extras: f.extras.filter((x) => x.id !== id) })); }} />
  );
  const deProyecto = (g) => (
    <section key={g.proyectoId || 'sin'} className="reporte-grupo" aria-label={proyectoDe(g.proyectoId)?.nombre ?? 'Sin proyecto'}>
      <h3>{g.proyectoId ? <ProyectoIdentidad proyecto={proyectoDe(g.proyectoId) ?? { nombre: 'Proyecto' }} mostrarCodigo={false} /> : 'Sin proyecto'}</h3>
      <ul>
        {g.filas.map(({ tarea, respuesta }) => (
          <Fila key={tarea.clave} tarea={tarea} fecha={reporte.fecha} proximos={lista(reporte.proximosDias)} respuesta={respuesta} proyecto={proyectoDe(g.proyectoId)?.nombre} personas={personas}
            tocada={lectura.respuestas.has(tarea.clave)} editando={editando === tarea.clave} pedida={Boolean(form.pedidos?.[tarea.clave])}
            onEditar={(abrir) => setEditando(abrir ? tarea.clave : null)}
            onPedida={() => setForm((f) => ({ ...f, pedidos: { ...f.pedidos, [tarea.clave]: true } }))}
            onCambio={(valor) => { setError(''); setForm((f) => ({ ...f, tareas: { ...f.tareas, [tarea.clave]: valor } })); }} />
        ))}
      </ul>
    </section>
  );

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" conserva width="var(--dialog-width-form)" maxHeight="calc(100dvh - var(--space-8))">
      <AppDialogHeader title={`Reporte del ${fmtCorto(reporte.fecha)}`} onClose={onClose} />
      <form className="astryx-dialog-cuerpo form-stack reporte-frase" onSubmit={(e) => { e.preventDefault(); mandar(); }}>
        <CampoConMarcas campoRef={campoRef} etiqueta="Avances del día" value={form.frase} marcas={lectura.marcas} maxLength={2000}
          placeholder="Terminé la limpieza, la base espera el diccionario" onChange={(e) => escribir(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey && duda) { e.preventDefault(); contestar(duda, duda.opciones[0].clave); } }} />
        {duda && (
          <div className="reporte-duda" role="group" aria-label={duda.pregunta} data-insiste={insiste || undefined}>
            <p aria-live="polite"><IconAyuda aria-hidden="true" /><span>{duda.pregunta}</span></p>
            <div>
              {duda.opciones.map((o, i) => (
                <button key={o.clave} type="button" onClick={() => contestar(duda, o.clave)}>
                  <span>{o.titulo}{duda.opciones.some((x) => x !== o && x.titulo === o.titulo) && <small>{proyectoDe(o.proyectoId)?.nombre}</small>}</span>
                  {i === 0 && <kbd>Tab</kbd>}
                </button>
              ))}
              <button type="button" onClick={() => contestar(duda, SOLO_NOTA)}>Solo como nota</button>
            </div>
          </div>
        )}
        {grupos.length === 0 && <p className="rutina-ayuda">Sin tareas en la lista de hoy.</p>}
        {grupos.filter((g) => g.tocado).map(deProyecto)}
        {lectura.extras.length > 0 && otroTrabajo}
        {grupos.filter((g) => !g.tocado).map(deProyecto)}
        {lectura.extras.length === 0 && otroTrabajo}
        {notas.length > 0 && (
          <section className="reporte-grupo" aria-label="Nota general">
            <h3>Nota general</h3>
            <ul>
              <li className="reporte-fila" data-tocada={lectura.notas.length > 0 || undefined} data-abierta={editando === 'general' || undefined}>
                <div className="reporte-fila-texto">{editando !== 'general' && notas.map((n, i) => <span key={`${i}${n}`} className="reporte-nota">{n}</span>)}</div>
                {(form.general || editando === 'general') && (
                  <span className="reporte-lapiz"><IconButton label={editando === 'general' ? 'Cerrar la edición' : 'Editar la nota general'} tooltip={editando === 'general' ? 'Listo' : 'Editar'}
                    Icon={editando === 'general' ? IconActual : IconEditar} onClick={() => setEditando(editando === 'general' ? null : 'general')} /></span>
                )}
                {editando === 'general' && (
                  <div className="reporte-fila-editar">
                    <TextArea label="Nota general" rows={1} value={form.general} maxLength={2000} onChange={(v) => setForm((f) => ({ ...f, general: v }))} />
                  </div>
                )}
              </li>
            </ul>
          </section>
        )}
        {error && <p className="rutina-aviso" role="alert">{error}</p>}
        <div className="dialog-actions">
          {cambiado && !ocupado && <span className="rutina-frase rutina-guardado">Borrador guardado</span>}
          {cambiado && <Button label="Descartar" variant="ghost" isDisabled={ocupado} onClick={() => { setForm(inicial); setEditando(null); setError(''); setInsiste(false); }} />}
          <Button label="Cerrar" variant="ghost" onClick={onClose} />
          <Button label={reporte.enviado ? 'Enviar de nuevo' : 'Enviar'} variant="primary" type="submit" isLoading={ocupado} isDisabled={ocupado} />
        </div>
      </form>
    </Dialog>
  );
}
