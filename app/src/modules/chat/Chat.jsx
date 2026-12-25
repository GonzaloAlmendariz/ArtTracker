// Chat del equipo (versión 2): canal «General», uno por proyecto y mensajes
// directos. Esta es la vista grande (Chat en el menú). En la pantalla ancha,
// la lista a la izquierda y la conversación a la derecha. Se chatea solo aquí:
// no hay ventana en las demás pantallas (Gonzalo, 22 dic 2026). En el celular
// es como un chat de teléfono: la lista ocupa la pantalla y la
// conversación se abre encima, a pantalla completa, con «atrás» arriba.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useIrA } from '../../app/ir-a.jsx';
import { EmptyState, IconButton, PageHeader, ViewRegion } from '../../components/ui.jsx';
import { IconChat, IconCronograma, IconEnlaceExterno, IconVolver } from '../../lib/icons.js';
import { aCargoDe } from '../../lib/chat-estado.js';
import { entregasDelPanel, filasNombradas, pendientesDelPanel } from '../../lib/chat-panel.js';
import { hoyISO, ROL_LABEL } from '../../lib/domain.js';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { useStore } from '../../lib/store.jsx';
import { useChat } from './chat-contexto.jsx';
import Conversacion from './Conversacion.jsx';
import Avatar, { AvatarCanal, claveDeCanal } from './Avatar.jsx';
import AvisosTelefono from './AvisosTelefono.jsx';
import EditorAvatar from './EditorAvatar.jsx';
import ListaCanales, { datosDeCanal } from './ListaCanales.jsx';
import PanelPlan from './PanelPlan.jsx';
import './chat.css';
import './emoji-letra.css';
import './chat-lineas.css';

// En el iPhone el teclado tapa la parte de abajo de una capa fija: la
// conversación se ajusta a lo que queda visible (visualViewport), así el
// cuadro para escribir y el botón de enviar quedan siempre a la vista.
function useAltoVisible(ref, activo) {
  useEffect(() => {
    const vista = globalThis.visualViewport;
    const el = ref.current;
    if (!activo || !vista || !el) return undefined;
    const ajustar = () => {
      el.style.setProperty('--alto-visible', `${Math.round(vista.height)}px`);
      el.style.setProperty('--arriba-visible', `${Math.round(vista.offsetTop)}px`);
      // Con el teclado abierto no hace falta el margen de la barra de inicio
      // del iPhone: sin esto queda un hueco entre el cuadro y el teclado.
      const teclado = (globalThis.innerHeight || 0) - vista.height > 120;
      if (teclado) el.dataset.teclado = 'si'; else delete el.dataset.teclado;
    };
    ajustar();
    vista.addEventListener('resize', ajustar);
    vista.addEventListener('scroll', ajustar);
    return () => {
      vista.removeEventListener('resize', ajustar);
      vista.removeEventListener('scroll', ajustar);
      delete el.dataset.teclado;
    };
  }, [ref, activo]);
}

// Las entregas al lado de la conversación: en una pantalla ancha quedan
// abiertas (y se recuerda si se cerraron); en iPad y iPhone se abren encima.
const CLAVE_PLAN = 'arttracker:chat-entregas';
const cabeAlLado = () => Boolean(globalThis.matchMedia?.('(min-width: 1200px)').matches);
function usePlan() {
  const [alLado, setAlLado] = useState(cabeAlLado);
  const [guardado, setGuardado] = useState(() => { try { return localStorage.getItem(CLAVE_PLAN) !== 'no'; } catch { return true; } });
  const [encima, setEncima] = useState(false);
  useEffect(() => {
    const mq = globalThis.matchMedia?.('(min-width: 1200px)');
    const alCambiar = () => { setAlLado(mq.matches); setEncima(false); };
    mq?.addEventListener?.('change', alCambiar);
    return () => mq?.removeEventListener?.('change', alCambiar);
  }, []);
  const poner = (abierto) => {
    if (!alLado) { setEncima(abierto); return; }
    setGuardado(abierto);
    try { localStorage.setItem(CLAVE_PLAN, abierto ? 'si' : 'no'); } catch { /* sin almacenamiento */ }
  };
  return { alLado, abierto: alLado ? guardado : encima, poner };
}

// Bajo el nombre: quién lleva el proyecto, el cargo de la persona o el equipo.
function Subtitulo({ canal, estado, data }) {
  const personas = data?.responsables ?? [];
  if (canal.tipo === 'directo') {
    const rol = personas.find((r) => r.id === claveDeCanal(canal, estado))?.rol;
    const cargo = rol && rol !== 'sin_definir' ? ROL_LABEL[rol] : null;
    return cargo ? <span>{cargo}</span> : null;
  }
  const ids = canal.tipo === 'general'
    ? estado.personas.map((p) => p.id)
    : aCargoDe((data?.proyectos ?? []).find((p) => p.id === (canal.proyectoId ?? canal.id.slice(2))));
  const quienes = ids.map((id) => personas.find((r) => r.id === id) ?? estado.personas.find((p) => p.id === id)).filter(Boolean);
  if (!quienes.length) return null;
  return (
    <span className="chat-pagina-quienes">
      <span className="chat-caras">{quienes.slice(0, 6).map((p) => <Avatar key={p.id} nombre={p.nombre} clave={p.id} tamano="mini" />)}</span>
      <span>{canal.tipo === 'general' ? 'Todo el equipo' : quienes.map((p) => p.nombre.split(/\s+/)[0]).join(', ')}</span>
    </span>
  );
}

const esAncha = () => Boolean(globalThis.matchMedia?.('(min-width: 768px)').matches);

export default function Chat({ canal: canalUrl = null, mensaje = null, onCanal }) {
  const ctx = useChat();
  const { data } = useStore();
  const irA = useIrA();
  const convRef = useRef(null);
  const ponerRef = useRef(null);
  const plan = usePlan();
  const [nombrado, setNombrado] = useState(null);
  // El mensaje que se eligió al buscar: la conversación se abre en él.
  const [hallado, setHallado] = useState(null);
  // Desde Novedades se llega a un mensaje: al abrirlo sale de la dirección, para
  // que recargar no vuelva a saltar a él.
  useEffect(() => {
    if (!mensaje || !canalUrl) return;
    setHallado({ canal: canalUrl, id: mensaje });
    onCanal?.(canalUrl);
  }, [mensaje, canalUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  useAltoVisible(convRef, Boolean(canalUrl) && !esAncha());

  const hoy = hoyISO();
  // En la pantalla ancha siempre hay una conversación abierta; en el celular,
  // solo la que se eligió.
  const canalId = canalUrl ?? (esAncha() ? ctx?.estado?.canales?.[0]?.id ?? null : null);
  const actual = ctx?.estado ? datosDeCanal(ctx.estado, canalId) : null;
  const proyectoId = actual?.proyectoId ?? (actual?.id?.startsWith('p:') ? actual.id.slice(2) : null);
  const personaId = actual?.tipo === 'directo' ? claveDeCanal(actual, ctx.estado) : null;
  const conPlan = Boolean(actual) && (actual.tipo !== 'directo' || Boolean(personaId));
  const grupos = useMemo(() => (conPlan ? entregasDelPanel(data, { proyectoId, personaId, hoy }) : []), [conPlan, data, proyectoId, personaId, hoy]);
  const pendientes = useMemo(() => (conPlan ? pendientesDelPanel(data, { proyectoId, personaId }) : []), [conPlan, data, proyectoId, personaId]);
  // El panel sale por donde entró. Al llegar a Chat con él abierto, ya está ahí.
  const abierto = conPlan && plan.abierto;
  const planMontado = useMontadoAlSalir(abierto, 280);
  const [planQuieto, setPlanQuieto] = useState(true);
  if (planQuieto && !abierto && actual) setPlanQuieto(false);
  const nombradas = useMemo(() => filasNombradas(grupos, nombrado ?? {}), [grupos, nombrado]);

  if (!ctx?.chat) {
    return (
      <div className="page-frame chat-frame">
        <PageHeader eyebrow="Chat" title="Chat del equipo" />
        {/* El aviso quedaba suelto sobre el fondo; va en su caja con icono,
            como los demás estados vacíos. */}
        <ViewRegion center flat label="Chat sin servidor">
          <EmptyState Icon={IconChat} title="El chat necesita el servidor" description="Funciona en la web y en la app conectada al servidor, en Ajustes › Servidor." />
        </ViewRegion>
      </div>
    );
  }
  const { estado } = ctx;
  if (estado.codigo && !estado.canales.length) {
    return (
      <div className="page-frame chat-frame">
        <PageHeader eyebrow="Chat" title="Chat del equipo" />
        <ViewRegion center flat label="Chat no disponible">
          <EmptyState Icon={IconChat} title="El chat no está disponible" description={estado.error} />
        </ViewRegion>
      </div>
    );
  }

  const conAtraso = grupos.find((g) => g.id === 'atraso')?.filas.length ?? 0;
  const nombrar = (opcion) => {
    if (!plan.alLado) plan.poner(false);
    ponerRef.current?.(opcion);
  };

  return (
    <div className="page-frame chat-frame">
      <PageHeader eyebrow="Chat" title="Chat del equipo" action={<span className="chat-tus-botones"><AvisosTelefono /><EditorAvatar /></span>} />
      <div className="chat-pagina" data-con-canal={canalUrl ? '' : undefined}>
        <ListaCanales actual={canalId} onAbrir={(id, mensajeId) => { setHallado(mensajeId ? { canal: id, id: mensajeId } : null); onCanal?.(id); }} />
        {actual && (
          <section ref={convRef} className="chat-pagina-conv" aria-label={actual.nombre}>
            <header className="chat-pagina-cabeza">
              <button type="button" className="chat-atras" aria-label="Volver a las conversaciones" onClick={() => onCanal?.(null)}><IconVolver aria-hidden="true" /></button>
              <AvatarCanal canal={actual} estado={estado} />
              <span className="chat-pagina-titulo">
                <strong>{actual.nombre}</strong>
                <Subtitulo canal={actual} estado={estado} data={data} />
              </span>
              <span className="chat-pagina-acciones">
                {proyectoId && <IconButton label="Abrir el proyecto" Icon={IconEnlaceExterno} onClick={() => irA(`/proyectos/${encodeURIComponent(proyectoId)}/ficha`)} />}
                {conPlan && (
                  <button type="button" className="chat-plan-boton" aria-expanded={abierto} aria-label={conAtraso ? `Entregas, ${conAtraso} con atraso` : 'Entregas'} onClick={() => plan.poner(!plan.abierto)}>
                    <IconCronograma size={16} aria-hidden="true" /><span>Entregas</span>
                    {conAtraso > 0 && <b className="tnum" aria-hidden="true">{conAtraso}</b>}
                  </button>
                )}
              </span>
            </header>
            <div className="chat-pagina-cuerpo" data-con-plan={abierto ? '' : undefined}>
              <Conversacion key={actual.id} canal={actual.id} tipo={actual.tipo} nombre={actual.nombre} cara={claveDeCanal(actual, estado)} alNombrar={setNombrado} ponerRef={ponerRef} hallado={hallado?.canal === actual.id ? hallado : null} />
              {conPlan && planMontado && (
                <PanelPlan clave={actual.id} sale={!abierto} quieto={planQuieto} grupos={grupos} pendientes={pendientes} nombradas={nombradas} hoy={hoy} conProyecto={!proyectoId} conCara={!personaId} onNombrar={nombrar} onCerrar={() => plan.poner(false)} />
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
