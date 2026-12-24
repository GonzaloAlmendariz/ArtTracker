// Una actividad propia, abierta sin salir de donde se está (23 dic): qué se
// pide, sus pasos y lo que toca hacer con ella. Antes, tocarla llevaba al
// cronograma completo, que en el teléfono quedaba apretado.
//   - si con ella se entrega un producto, «Entregar» abre ese envío;
//   - si no, «Avisar que terminé» se lo dice a coordinación, que la cierra;
//   - «Pedir más plazo» propone otra fecha, que coordinación acepta o no;
//   - «Ando en ello» dice que ya empezó, sin pedir más datos;
//   - «Pedir apoyo» escribe a coordinación por el chat directo, y la tarea
//     dice a quién se pidió y cuándo.
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Dialog } from './DialogoFormulario.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import PasosDelEquipo from './PasosDelEquipo.jsx';
import ProyectoIdentidad from './ProyectoIdentidad.jsx';
import { InstruccionesActividad } from './PasosYAprobacion.jsx';
import { MarcaEstado } from './Estado.jsx';
import { PedirPlazo } from './PedirPlazo.jsx';
import RespuestaDeTarea from './RespuestaDeTarea.jsx';
import CadenaDeTarea from './CadenaDeTarea.jsx';
import { useChat } from '../modules/chat/chat-contexto.jsx';
import { useStore } from '../lib/store.jsx';
import { hoyISO, responsablesDeActividad } from '../lib/domain.js';
import { cadenaDeTarea } from '../lib/cadena-del-equipo.js';
import { cuandoConHora } from '../lib/revision.js';
import { estadoDeTarea, rutaProducto, tareaDelEquipo } from '../lib/que-te-toca.js';
import { rangoLegible } from '../lib/selector-fecha.js';
import { textoDeApoyo } from '../lib/pedir-apoyo.js';
import { IconActual, IconCalendario, IconChat, IconReanudar, IconMoverFecha, IconSubirArchivo } from '../lib/icons.js';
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
      <TextArea label="Apoyo necesario" value={texto} rows={3} maxLength={1000} onChange={setTexto} />
      {error && <p className="acciones-equipo-aviso" role="alert">{error}</p>}
      <div className="acciones-equipo-botones">
        <Button label={`Enviar a ${coordinacion.nombre.split(' ')[0]}`} variant="primary" size="sm" isLoading={ocupado} isDisabled={ocupado} onClick={enviar} />
        <Button label="Cancelar" variant="ghost" size="sm" isDisabled={ocupado} onClick={onCancelar} />
      </div>
    </div>
  );
}

// Lo que se puede hacer con una actividad propia, con lo que respondió
// coordinación. Va en esta ventana y en el detalle del Cronograma (G32).
export function AccionesDeTarea({ tarea, personaId, navegar, antesDeIr = null, onEscribiendo = null, alPie = null, children = null }) {
  const { data, accionDelEquipo } = useStore();
  const ctx = useChat();
  const hoy = hoyISO();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [apoyo, setApoyoCrudo] = useState(false);
  const [plazo, setPlazoCrudo] = useState(false);
  const setApoyo = (valor) => { setApoyoCrudo(valor); onEscribiendo?.(valor); };
  const setPlazo = (valor) => { setPlazoCrudo(valor); onEscribiendo?.(valor); };

  const { kind, id, proyecto, producto } = tarea;
  const coordinacion = ctx?.estado?.personas?.find((p) => p.id === ctx.estado.duenoPersonaId && p.canal) ?? null;
  const correr = async (op, args = { tipo: kind, id }) => {
    setOcupado(true);
    setError('');
    const r = await accionDelEquipo([{ op, args }], { personaId });
    setOcupado(false);
    if (!r?.ok) setError(r?.error || 'No se pudo guardar. Vuelve a intentarlo.');
    return Boolean(r?.ok);
  };
  const escribiendo = apoyo || plazo;
  // De dónde sale: «Pedir apoyo», aquí mismo, que escribe por el chat.
  const pedidoDeApoyo = !tarea.hecha && tarea.actividad.apoyo?.por === personaId ? tarea.actividad.apoyo : null;
  const irA = (ruta) => { antesDeIr?.(); navegar?.(ruta); };

  return (
    <>
      {tarea.devuelta && <RespuestaDeTarea data={data} devuelta={tarea.devuelta} hoy={hoy} />}
      {tarea.pedido && <RespuestaDeTarea data={data} pedido={tarea.pedido} fecha={tarea.fin} hoy={hoy} />}
      {children}
      {pedidoDeApoyo && !apoyo && (
        <div className="tarea-equipo-pedido">
          <span><IconChat aria-hidden="true" /><span>Apoyo pedido{coordinacion ? ` a ${coordinacion.nombre}` : ''}, {cuandoConHora(pedidoDeApoyo.en, hoy)}</span></span>
          {coordinacion && <Button label="Ver conversación" variant="secondary" size="sm" onClick={() => irA(`/equipo/chat?canal=${encodeURIComponent(coordinacion.canal)}`)} />}
        </div>
      )}
      {apoyo && coordinacion && (
        <PedirApoyo tarea={tarea} coordinacion={coordinacion} chat={ctx.chat} onListo={() => { setApoyo(false); correr('equipo.anotar_apoyo'); }} onCancelar={() => setApoyo(false)} />
      )}
      {plazo && (
        <PedirPlazo data={data} personaId={personaId} hoy={hoy} ocupado={ocupado} pieza={{ tipo: kind, id, fecha: tarea.fin }}
          salvo={producto ? [`entregable:${producto.id}`] : undefined}
          onEnviar={({ fecha, motivo }) => correr('equipo.pedir_plazo', { tipo: kind, id, fecha, ...(motivo ? { motivo } : {}) }).then((ok) => { if (ok) setPlazo(false); })}
          onCancelar={() => setPlazo(false)} />
      )}
      {error && <p className="acciones-equipo-aviso" role="alert">{error}</p>}
      {tarea.motivo && <p className="acciones-equipo-ayuda">{tarea.motivo}</p>}
      {!escribiendo && (
        <div className="tarea-equipo-pie">
          {alPie?.(irA)}
          <span className="tarea-equipo-acciones">
            {coordinacion && !tarea.hecha && !tarea.avisada && (
              <Button label="Pedir apoyo" variant="secondary" icon={<IconChat aria-hidden="true" />} isDisabled={ocupado} onClick={() => setApoyo(true)} />
            )}
            {tarea.puedePedirPlazo && (
              <Button label="Pedir más plazo" variant="secondary" icon={<IconMoverFecha aria-hidden="true" />} isDisabled={ocupado} onClick={() => setPlazo(true)} />
            )}
            {tarea.pedido?.estado === 'pendiente' && (
              <Button label="Retirar pedido" variant="secondary" isDisabled={ocupado} onClick={() => correr('equipo.retirar_pedido', { pedidoId: tarea.pedido.pedidoId })} />
            )}
            {tarea.puedeEmpezar && (
              <Button label="Ando en ello" variant="secondary" icon={<IconReanudar aria-hidden="true" />} isDisabled={ocupado}
                onClick={() => correr('equipo.en_ello')} />
            )}
            {producto && (
              <Button label="Entregar" variant="primary" icon={<IconSubirArchivo aria-hidden="true" />} isDisabled={ocupado}
                onClick={() => irA(`${rutaProducto(proyecto.id, producto.id)}&enviar=1`)} />
            )}
            {tarea.puedeAvisar && (
              <Button label="Avisar que terminé" variant={tarea.inicio > hoy ? 'secondary' : 'primary'} icon={<IconActual aria-hidden="true" />} isLoading={ocupado} isDisabled={ocupado}
                onClick={() => correr('equipo.avisar_terminada')} />
            )}
            {tarea.puedeRetirar && (
              <Button label="Retirar el aviso" variant="secondary" isLoading={ocupado} isDisabled={ocupado} onClick={() => correr('equipo.retirar_aviso')} />
            )}
          </span>
        </div>
      )}
    </>
  );
}

export default function TareaDelEquipo({ clave, personaId, navegar, onCerrar }) {
  const { data } = useStore();
  const hoy = hoyISO();
  const tarea = useMemo(() => tareaDelEquipo(data, personaId, clave, hoy), [data, personaId, clave, hoy]);
  const cadena = useMemo(() => cadenaDeTarea(data, clave), [data, clave]);
  const [escribiendo, setEscribiendo] = useState(false);
  if (!tarea) return null;

  const { kind, actividad, proyecto, macro } = tarea;
  const estado = estadoDeTarea(tarea, hoy);
  const conCadena = Boolean(cadena.antes || cadena.sigue);

  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose={escribiendo ? 'form' : 'info'}
      width="var(--dialog-width-form)" maxHeight="calc(100dvh - var(--space-8))" aria-label={actividad.nombre}>
      <AppDialogHeader title={actividad.nombre} onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo tarea-equipo">
        <div className="tarea-equipo-datos">
          <ProyectoIdentidad proyecto={proyecto} mostrarCodigo={false} />
          {macro && <span className="tarea-equipo-macro">{macro.nombre}</span>}
          <span className="tarea-equipo-cuando">
            {tarea.inicio && tarea.fin && <span className="tarea-equipo-fecha tnum"><IconCalendario aria-hidden="true" />{rangoLegible(tarea.inicio, tarea.fin, hoy)}</span>}
            {!conCadena && <MarcaEstado tono={estado.tono}>{conMayuscula(estado.texto)}</MarcaEstado>}
          </span>
        </div>
        {conCadena && <CadenaDeTarea data={data} cadena={cadena} actividad={actividad} personas={responsablesDeActividad(actividad)} estado={estado} hoy={hoy} />}
        <AccionesDeTarea tarea={tarea} personaId={personaId} navegar={navegar} antesDeIr={onCerrar} onEscribiendo={setEscribiendo}
          alPie={(irA) => <button type="button" className="btn-quiet" onClick={() => irA(`/proyectos/${encodeURIComponent(proyecto.id)}/cronograma`)}>Ver el cronograma</button>}>
          <InstruccionesActividad actividad={actividad} kind={kind} readOnly />
          <PasosDelEquipo actividad={actividad} kind={kind} personaId={personaId} />
        </AccionesDeTarea>
      </div>
    </Dialog>
  );
}
