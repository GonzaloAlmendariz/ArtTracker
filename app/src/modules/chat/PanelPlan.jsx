// El plan al lado de la conversación: lo que viene del proyecto o de la persona
// con quien se habla. Tocar una entrega la nombra en el mensaje; mientras se
// escribe, la fila nombrada se tiñe con el color de su proyecto.
import { useEffect, useRef } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { useIrA } from '../../app/ir-a.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { IconButton } from '../../components/ui.jsx';
import { alternarCompromiso } from '../../lib/bitacora-format.js';
import { cuandoCorto } from '../../lib/chat-panel.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { IconActual, IconAbrir, IconCerrar } from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';
import { rutaProducto } from '../../lib/que-te-toca.js';
import { useStore } from '../../lib/store.jsx';
import Avatar from './Avatar.jsx';
import { useChat } from './chat-contexto.jsx';

const contar = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;

function Caras({ ids }) {
  const { estado } = useChat();
  const { data } = useStore();
  const quienes = ids.slice(0, 3).map((id) => ({ id, nombre: (data?.responsables ?? []).find((r) => r.id === id)?.nombre ?? estado.personas.find((p) => p.id === id)?.nombre })).filter((p) => p.nombre);
  if (!quienes.length) return null;
  return (
    <span className="chat-caras" title={quienes.map((p) => p.nombre).join(', ')}>
      {quienes.map((p) => <Avatar key={p.id} nombre={p.nombre} clave={p.id} tamano="mini" />)}
      <span className="sr-only">{quienes.map((p) => p.nombre).join(', ')}</span>
    </span>
  );
}

function Entrega({ fila, hoy, nombrada, conProyecto, conCara, onNombrar }) {
  const irA = useIrA();
  const [proyectoId, entregableId] = fila.valor.split('/');
  const atraso = fila.dias != null && fila.dias < 0;
  return (
    <li className="chat-plan-fila fila-tinte" data-elegida={nombrada ? '' : undefined} data-valor={fila.valor} style={{ '--p-color': colorPintado(fila.proyecto.color) }}>
      <button
        type="button"
        className="chat-plan-nombrar"
        aria-label={`Nombrar ${fila.nombre} en el mensaje`}
        onClick={() => onNombrar({ clase: 'entregable', valor: fila.valor, etiqueta: fila.nombre })}
      >
        {conProyecto && <IconoProyecto proyecto={fila.proyecto} size="estandar" />}
        <span className="chat-plan-texto">
          <span className="chat-plan-nombre">{fila.nombre}</span>
          {fila.fecha && (
            <span className="chat-plan-cuando tnum" data-atraso={atraso ? '' : undefined}>
              {cuandoCorto(fila.fecha, hoy)}{atraso && <em>{contar(-fila.dias)} tarde</em>}
            </span>
          )}
        </span>
        {conCara && <Caras ids={fila.personas} />}
      </button>
      <IconButton className="chat-plan-abrir" label={`Abrir ${fila.nombre}`} Icon={IconAbrir} onClick={() => irA(rutaProducto(proyectoId, entregableId))} />
    </li>
  );
}

function Pendiente({ p, hoy, conCara }) {
  const { data, mutate, soloLectura } = useStore();
  const entrada = (data?.bitacora ?? []).find((e) => e.id === p.entradaId);
  const toast = useToast();
  // Hecho, sale del panel: sin "Deshacer" no se podía corregir desde aquí.
  const marcar = () => entrada && aplicarConDeshacer({
    toast, mutate, colecciones: ['bitacora'], uniqueID: 'chat-pendiente',
    cambio: mut.updEntrada(entrada.id, { texto: alternarCompromiso(entrada.texto, p.indice) }),
    mensaje: `"${p.titulo}" quedó hecho`,
  });
  return (
    <li className="chat-plan-pendiente">
      <button type="button" className="chat-hecho" aria-label={`Marcar como hecho: ${p.titulo}`} disabled={soloLectura || !entrada} onClick={marcar}><IconActual size={12} aria-hidden="true" /></button>
      <span className="chat-plan-texto">
        <span className="chat-plan-nombre">{p.titulo}</span>
        {p.fecha && <span className="chat-plan-cuando tnum" data-atraso={p.fecha < hoy ? '' : undefined}>{cuandoCorto(p.fecha, hoy)}</span>}
      </span>
      {conCara && <Caras ids={p.personas} />}
    </li>
  );
}

export default function PanelPlan({ grupos, pendientes, nombradas, hoy, conProyecto, conCara, onNombrar, onCerrar, sale = false, quieto = false, clave }) {
  const ref = useRef(null);
  // La fila que se acaba de nombrar queda a la vista dentro del panel.
  const primera = [...nombradas][0] ?? null;
  useEffect(() => {
    const caja = ref.current?.querySelector('.chat-plan-lista');
    const el = primera && caja?.querySelector(`[data-valor="${CSS.escape(primera)}"]`);
    if (!el) return;
    const c = caja.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (r.top < c.top || r.bottom > c.bottom) caja.scrollTo({ top: caja.scrollTop + r.top - c.top - c.height / 3, behavior: 'smooth' });
  }, [primera]);
  return (
    <aside ref={ref} className="chat-plan" aria-label="Entregas" data-sale={sale ? '' : undefined} data-quieto={quieto ? '' : undefined} inert={sale || undefined}>
      <header>
        <h2>Entregas</h2>
        <IconButton label="Cerrar entregas" Icon={IconCerrar} onClick={onCerrar} />
      </header>
      <div className="chat-plan-lista" key={clave}>
        {!grupos.length && !pendientes.length && <p className="chat-lista-nada">Nada abierto</p>}
        {grupos.map((g) => (
          <section key={g.id} data-grupo={g.id}>
            <h3>{g.titulo}<span className="tnum">{g.filas.length}</span></h3>
            <ul>{g.filas.map((f) => <Entrega key={f.valor} fila={f} hoy={hoy} nombrada={nombradas.has(f.valor)} conProyecto={conProyecto} conCara={conCara} onNombrar={onNombrar} />)}</ul>
          </section>
        ))}
        {pendientes.length > 0 && (
          <section>
            <h3>Pendientes<span className="tnum">{pendientes.length}</span></h3>
            <ul>{pendientes.map((p) => <Pendiente key={p.id} p={p} hoy={hoy} conCara={conCara} />)}</ul>
          </section>
        )}
      </div>
    </aside>
  );
}
