// Una actividad propia, abierta sin salir de donde se está (23 dic): qué se
// pide, sus pasos y lo que toca hacer con ella. Antes, tocarla llevaba al
// cronograma completo, que en el teléfono quedaba apretado.
//   - si con ella se entrega un producto, «Entregar» abre ese envío;
//   - si no, «Avisar que terminé» se lo dice a coordinación, que la cierra;
//   - «Pedir apoyo» escribe a coordinación por el chat directo.
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Dialog } from './DialogoFormulario.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import PasosDelEquipo from './PasosDelEquipo.jsx';
import ProyectoIdentidad from './ProyectoIdentidad.jsx';
import { InstruccionesActividad } from './PasosYAprobacion.jsx';
import { MarcaEstado } from './Estado.jsx';
import { useChat } from '../modules/chat/chat-contexto.jsx';
import { useStore } from '../lib/store.jsx';
import { hoyISO } from '../lib/domain.js';
import { estadoDeTarea, rutaProducto, tareaDelEquipo } from '../lib/que-te-toca.js';
import { rangoLegible } from '../lib/selector-fecha.js';
import { textoDeApoyo } from '../lib/pedir-apoyo.js';
import { IconActual, IconCalendario, IconChat, IconSubirArchivo } from '../lib/icons.js';
import './acciones-del-equipo.css';
import './tarea-del-equipo.css';

const conMayuscula = (texto) => String(texto ?? '').replace(/^./, (c) => c.toUpperCase());

function PedirApoyo({ tarea, coordinacion, chat, onListo, onCancelar }) {
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const enviar = async () => {
    if (!texto.trim()) { setError('Escribe qué hace falta.'); return; }
    setOcupado(true);
    setError('');
    const r = await chat.enviar(coordinacion.canal, textoDeApoyo({ coordinacion, tarea, texto }), {});
    setOcupado(false);
    if (!r?.ok) { setError(r?.error || 'No se pudo enviar. Vuelve a intentarlo.'); return; }
    onListo();
  };
  return (
    <div className="tarea-equipo-apoyo">
      <TextArea label="Qué hace falta para seguir" value={texto} rows={3} maxLength={1000} onChange={setTexto} />
      {error && <p className="acciones-equipo-aviso" role="alert">{error}</p>}
      <div className="acciones-equipo-botones">
        <Button label={`Enviar a ${coordinacion.nombre.split(' ')[0]}`} variant="primary" size="sm" isLoading={ocupado} isDisabled={ocupado} onClick={enviar} />
        <Button label="Cancelar" variant="ghost" size="sm" isDisabled={ocupado} onClick={onCancelar} />
      </div>
    </div>
  );
}

export default function TareaDelEquipo({ clave, personaId, navegar, onCerrar }) {
  const { data, accionDelEquipo } = useStore();
  const ctx = useChat();
  const hoy = hoyISO();
  const tarea = useMemo(() => tareaDelEquipo(data, personaId, clave), [data, personaId, clave]);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [apoyo, setApoyo] = useState(null); // 'escribir' | 'enviado' | null
  if (!tarea) return null;

  const { kind, id, actividad, proyecto, macro, producto } = tarea;
  const coordinacion = ctx?.estado?.personas?.find((p) => p.id === ctx.estado.duenoPersonaId && p.canal) ?? null;
  const estado = estadoDeTarea(tarea, hoy);
  const correr = async (op) => {
    setOcupado(true);
    setError('');
    const r = await accionDelEquipo([{ op, args: { tipo: kind, id } }], { personaId });
    setOcupado(false);
    if (!r?.ok) setError(r?.error || 'No se pudo guardar. Vuelve a intentarlo.');
  };
  const irA = (ruta) => { onCerrar(); navegar?.(ruta); };

  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose={apoyo === 'escribir' ? 'form' : 'info'}
      width="var(--dialog-width-form)" maxHeight="calc(100dvh - var(--space-8))" aria-label={actividad.nombre}>
      <AppDialogHeader title={actividad.nombre} onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo tarea-equipo">
        <div className="tarea-equipo-datos">
          <ProyectoIdentidad proyecto={proyecto} mostrarCodigo={false} />
          {macro && <span className="tarea-equipo-macro">{macro.nombre}</span>}
          <span className="tarea-equipo-cuando">
            {tarea.inicio && tarea.fin && <span className="tarea-equipo-fecha tnum"><IconCalendario aria-hidden="true" />{rangoLegible(tarea.inicio, tarea.fin, hoy)}</span>}
            <MarcaEstado tono={estado.tono}>{conMayuscula(estado.texto)}</MarcaEstado>
          </span>
        </div>
        <InstruccionesActividad actividad={actividad} kind={kind} readOnly />
        <PasosDelEquipo actividad={actividad} kind={kind} personaId={personaId} />
        {apoyo === 'escribir' && coordinacion && (
          <PedirApoyo tarea={tarea} coordinacion={coordinacion} chat={ctx.chat} onListo={() => setApoyo('enviado')} onCancelar={() => setApoyo(null)} />
        )}
        {apoyo === 'enviado' && coordinacion && (
          <p className="acciones-equipo-hecho" role="status">Enviado a {coordinacion.nombre}. La respuesta llega al chat.</p>
        )}
        {error && <p className="acciones-equipo-aviso" role="alert">{error}</p>}
        {tarea.motivo && <p className="acciones-equipo-ayuda">{tarea.motivo}</p>}
        {apoyo !== 'escribir' && (
          <div className="tarea-equipo-pie">
            <button type="button" className="btn-quiet" onClick={() => irA(`/proyectos/${encodeURIComponent(proyecto.id)}/cronograma`)}>Ver el cronograma</button>
            <span className="tarea-equipo-acciones">
              {coordinacion && !tarea.hecha && !tarea.avisada && (
                <Button label="Pedir apoyo" variant="secondary" icon={<IconChat aria-hidden="true" />} isDisabled={ocupado} onClick={() => setApoyo('escribir')} />
              )}
              {producto && (
                <Button label="Entregar" variant="primary" icon={<IconSubirArchivo aria-hidden="true" />} isDisabled={ocupado}
                  onClick={() => irA(`${rutaProducto(proyecto.id, producto.id)}&enviar=1`)} />
              )}
              {tarea.puedeAvisar && (
                <Button label="Avisar que terminé" variant="primary" icon={<IconActual aria-hidden="true" />} isLoading={ocupado} isDisabled={ocupado}
                  onClick={() => correr('equipo.avisar_terminada')} />
              )}
              {tarea.puedeRetirar && (
                <Button label="Retirar el aviso" variant="secondary" isLoading={ocupado} isDisabled={ocupado} onClick={() => correr('equipo.retirar_aviso')} />
              )}
            </span>
          </div>
        )}
      </div>
    </Dialog>
  );
}
