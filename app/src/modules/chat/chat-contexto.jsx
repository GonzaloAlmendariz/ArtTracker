// Estado compartido del chat: la lista de canales, una sola conexión en vivo
// para toda la app. La página del chat y el aviso del riel leen de aquí.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../lib/store.jsx';
import {
  conPendientes, mensajeProvisional, mezclarMensajes,
} from '../../lib/chat.js';
import { crearCola } from '../../lib/chat-cola.js';
import { ponerAlDiaAvisos, renovarAvisos } from '../../lib/avisos-telefono.js';
import { totalParaMi } from '../../lib/chat-para-mi.js';
import { esTarea } from '../../lib/chat-tareas.js';
import { esRecordar } from '../../lib/chat-recordar.js';
import { alternarReaccion } from '../../lib/chat-reacciones.js';

const CADA_MS = 5000;
const ChatContexto = createContext(null);

export function ChatProvider({ children }) {
  const { chat } = useStore();
  const [estado, setEstado] = useState({ cargando: true, error: null, codigo: null, yo: null, canales: [], personas: [], avatares: {} });
  const [vivo, setVivo] = useState(false);
  const oyentes = useRef(new Set());
  const chatActual = useRef(chat);
  chatActual.current = chat;
  // Lo escrito que el servidor no confirmó. Vive aquí para seguir saliendo
  // aunque se cambie de conversación o de pestaña.
  const [cola] = useState(() => crearCola({
    enviar: (m) => (chatActual.current
      ? chatActual.current.enviar(m.canal, m.texto, { respondeA: m.respondeA?.id ?? null, urgente: m.urgente === true, marca: m.marca ?? null, envio: m.id })
      : { ok: false, codigo: 'red' }),
  }));
  const porEnviar = useSyncExternalStore(cola.alCambiar, cola.mensajes);

  const cargarEstado = useCallback(async () => {
    if (!chat) return;
    const r = await chat.estado();
    setEstado((previo) => (r.ok
      ? { cargando: false, error: null, codigo: null, yo: r.yo, canales: r.canales, personas: r.personas, avatares: r.avatares ?? {}, miAvatar: r.miAvatar ?? null, duenoPersonaId: r.duenoPersonaId ?? null }
      : { ...previo, cargando: false, error: r.error, codigo: r.codigo }));
    if (r.ok) cola.reanudar();
  }, [chat, cola]);

  useEffect(() => { void cargarEstado(); }, [cargarEstado]);

  const { yo, canales } = estado;
  // Avisos con la app cerrada: quedan a nombre de quien entró, el icono lleva
  // la cuenta y tocar uno abre su conversación.
  const quienEntro = yo ? yo.claveVisible ?? yo.personaId ?? yo.nombre : null;
  useEffect(() => { if (chat && quienEntro) void renovarAvisos(chat); }, [chat, quienEntro]);
  useEffect(() => { if (quienEntro) void ponerAlDiaAvisos(canales, totalParaMi(canales)); }, [quienEntro, canales]);
  const navigate = useNavigate();
  useEffect(() => {
    const sw = globalThis.navigator?.serviceWorker;
    const alTocar = (e) => { if (e.data?.tipo === 'abrir-aviso' && String(e.data.ruta).startsWith('/equipo/chat')) navigate(e.data.ruta); };
    sw?.addEventListener?.('message', alTocar);
    return () => sw?.removeEventListener?.('message', alTocar);
  }, [navigate]);
  useEffect(() => { if (yo) cola.usar(yo.claveVisible ?? yo.personaId ?? yo.nombre); }, [cola, yo]);
  useEffect(() => {
    const alVolver = () => cola.reanudar();
    const alGuardar = (e) => cola.releer(e.key);
    window.addEventListener('online', alVolver);
    window.addEventListener('storage', alGuardar);
    const dejar = cola.alEnviarse((mensaje) => {
      for (const oyente of oyentes.current) oyente({ tipo: 'mensaje', mensaje });
      void cargarEstado();
    });
    return () => { window.removeEventListener('online', alVolver); window.removeEventListener('storage', alGuardar); dejar(); };
  }, [cola, cargarEstado]);

  // Una sola conexión en vivo; cada conversación abierta se suscribe aquí.
  useEffect(() => {
    if (!chat) return undefined;
    const cerrar = chat.vivo?.((evento) => {
      if (evento?.mensaje) { setVivo(true); cola.yaLlegaron([evento.mensaje]); }
      for (const oyente of oyentes.current) oyente(evento);
      void cargarEstado();
    });
    const reloj = setInterval(() => {
      void cargarEstado();
      for (const oyente of oyentes.current) oyente({ tipo: 'repasar' });
    }, cerrar ? CADA_MS * 6 : CADA_MS);
    return () => { clearInterval(reloj); cerrar?.(); };
  }, [chat, cargarEstado, cola]);

  const escuchar = useCallback((oyente) => {
    oyentes.current.add(oyente);
    return () => oyentes.current.delete(oyente);
  }, []);

  const valor = useMemo(() => ({
    chat, estado, vivo, cargarEstado, escuchar, cola, porEnviar,
    guardarAvatar: async (rasgos) => {
      const r = await chat.avatar(rasgos);
      if (r.ok) await cargarEstado();
      return r;
    },
    paraMi: totalParaMi(estado.canales),
  }), [chat, estado, vivo, cargarEstado, escuchar, cola, porEnviar]);

  return <ChatContexto.Provider value={valor}>{children}</ChatContexto.Provider>;
}

export const useChat = () => useContext(ChatContexto);

// Una conversación: sus mensajes, enviar, borrar y traer los anteriores.
// `visible` dice si la persona la está mirando (solo entonces se da por leída).
export function useConversacion(canal, { visible = true } = {}) {
  const ctx = useChat();
  const chat = ctx?.chat;
  const [mensajes, setMensajes] = useState({ canal: null, lista: [], hayMas: false });
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [avisoBien, setAvisoBien] = useState(false);

  const cargar = useCallback(async () => {
    if (!chat || !canal) return;
    const r = await chat.mensajes(canal);
    if (!r.ok) return;
    ctx?.cola.yaLlegaron(r.mensajes);
    setMensajes((previo) => ({
      canal,
      lista: previo.canal === canal ? mezclarMensajes(previo.lista, r.mensajes) : r.mensajes,
      hayMas: previo.canal === canal ? previo.hayMas || r.hayMas : r.hayMas,
    }));
  }, [chat, canal, ctx?.cola]);

  useEffect(() => { setAviso(null); void cargar(); }, [cargar]);

  useEffect(() => ctx?.escuchar((evento) => {
    if (evento?.tipo === 'reconectado' || evento?.tipo === 'repasar') { void cargar(); return; }
    if (evento?.mensaje?.canal !== canal) return;
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: mezclarMensajes(previo.lista, [evento.mensaje]) } : previo));
  }), [ctx?.escuchar, canal, cargar]); // eslint-disable-line react-hooks/exhaustive-deps

  const ultimoId = mensajes.canal === canal ? mensajes.lista.at(-1)?.id ?? null : null;
  useEffect(() => {
    if (!chat || !canal || !visible || mensajes.canal !== canal) return;
    void chat.leido(canal).then(() => ctx?.cargarEstado());
  }, [chat, canal, visible, ultimoId, mensajes.canal]); // eslint-disable-line react-hooks/exhaustive-deps

  // Un mensaje común aparece al instante y pasa a la cola, que lo envía; si no
  // sale, se queda en su lugar con «No enviado». Las «/tarea» y los
  // «/recordar» esperan al servidor: su tarjeta la arma él. `cita` es el
  // mensaje al que responde, para dibujar la cita mientras tanto.
  const enviar = async (texto, opciones = {}, { cita = null, alEnviar = null } = {}) => {
    if (!chat || !canal || enviando) return false;
    const pedir = esTarea(texto) && chat.tarea ? 'tarea' : esRecordar(texto) && chat.recordar ? 'recordar' : null;
    if (!pedir) {
      setAviso(null);
      ctx.cola.agregar(mensajeProvisional({
        canal, texto, yo: ctx.estado?.yo, marca: opciones.marca ?? (opciones.urgente ? 'urgente' : null),
        respondeA: cita ? { id: cita.id, texto: cita.texto, ...(cita.autorId ? { autorId: cita.autorId } : {}), ...(cita.autorNombre ? { autorNombre: cita.autorNombre } : {}) } : null,
      }));
      alEnviar?.();
      return true;
    }
    setEnviando(true);
    const r = await chat[pedir](canal, texto, { ...opciones, envio: ctx.cola.claveDeOrden(canal, texto) });
    setEnviando(false);
    if (!r.ok) {
      setAvisoBien(false);
      setAviso(r.error);
      return false;
    }
    ctx.cola.ordenHecha(canal);
    // El recordatorio quedó: a qué hora sale su correo, o a quién no le salió.
    setAviso(r.avisoCorreo ?? null);
    setAvisoBien(Boolean(r.correoEnHora));
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: mezclarMensajes(previo.lista, [r.mensaje]) } : previo));
    alEnviar?.();
    void ctx?.cargarEstado();
    return true;
  };
  const responderEstado = async (preguntaId, opcion, nota) => {
    const r = await chat.responderEstado(canal, preguntaId, opcion, nota);
    if (!r.ok) { setAvisoBien(false); setAviso(r.error); return false; }
    setAviso(null);
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: mezclarMensajes(previo.lista, [r.mensaje]) } : previo));
    void ctx?.cargarEstado();
    return true;
  };
  const confirmar = async (mensajeId) => {
    const r = await chat.confirmar(mensajeId);
    if (!r.ok) { setAvisoBien(false); setAviso(r.error); return false; }
    setAviso(null);
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: mezclarMensajes(previo.lista, [r.mensaje]) } : previo));
    return true;
  };
  const guardarObservacion = async (mensajeId) => {
    const r = await chat.observacion(canal, mensajeId);
    if (!r.ok) { setAvisoBien(false); setAviso(r.error); return false; }
    setAviso(null);
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: mezclarMensajes(previo.lista, [r.mensaje]) } : previo));
    return true;
  };
  // La reacción se ve al instante; si el servidor no la acepta, vuelve atrás.
  const reaccionar = async (mensajeId, emoji) => {
    if (!chat?.reaccionar) return false;
    const mia = ctx?.estado?.yo?.claveVisible;
    const previo = mensajes.lista.find((m) => m.id === mensajeId);
    if (previo && mia) {
      setMensajes((p) => ({ ...p, lista: mezclarMensajes(p.lista, [alternarReaccion(previo, emoji, mia)]) }));
    }
    const r = await chat.reaccionar(mensajeId, emoji);
    if (!r.ok) {
      setAviso(r.error);
      if (previo) setMensajes((p) => ({ ...p, lista: mezclarMensajes(p.lista, [previo]) }));
      return false;
    }
    setMensajes((p) => (p.canal === canal ? { ...p, lista: mezclarMensajes(p.lista, [r.mensaje]) } : p));
    return true;
  };
  const editar = async (id, texto) => {
    const r = await chat.editar(id, texto);
    if (!r.ok) { setAvisoBien(false); setAviso(r.error); return false; }
    setAviso(null);
    setMensajes((previo) => ({ ...previo, lista: mezclarMensajes(previo.lista, [r.mensaje]) }));
    void ctx?.cargarEstado();
    return true;
  };
  const borrar = async (id) => {
    const r = await chat.borrar(id);
    if (!r.ok) { setAvisoBien(false); setAviso(r.error); return; }
    setMensajes((previo) => ({ ...previo, lista: mezclarMensajes(previo.lista, [r.mensaje]) }));
  };
  // `antes` se llama justo antes de ponerlos, para guardar el lugar de lectura.
  const masAntiguos = async (antes) => {
    const primero = mensajes.lista[0];
    if (!primero) return;
    const r = await chat.mensajes(canal, { antes: primero.en });
    if (r.ok) antes?.();
    if (r.ok) setMensajes((previo) => ({ ...previo, lista: mezclarMensajes(r.mensajes, previo.lista), hayMas: r.hayMas }));
  };

  const { lista: delServidor } = mensajes;
  const porEnviar = ctx?.porEnviar;
  const lista = useMemo(
    () => (mensajes.canal === canal ? conPendientes(delServidor, porEnviar?.filter((m) => m.canal === canal)) : []),
    [mensajes.canal, canal, delServidor, porEnviar],
  );

  return {
    lista,
    cargado: mensajes.canal === canal,
    hayMas: mensajes.canal === canal && mensajes.hayMas,
    reintentar: (id) => ctx.cola.reintentar(id),
    descartar: (id) => ctx.cola.borrar(id),
    enviar, editar, borrar, masAntiguos, responderEstado, guardarObservacion, reaccionar, confirmar, enviando, aviso, avisoBien, setAviso,
  };
}
