// Estado compartido del chat: la lista de canales, una sola conexión en vivo
// para toda la app. La página del chat y el aviso del riel leen de aquí.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../lib/store.jsx';
import {
  conPendientes, mensajeProvisional, mezclarMensajes,
} from '../../lib/chat.js';
import { guardadoDe, guardarVisto, juntarTraidos, ponerAlDiaGuardado } from '../../lib/chat-memoria.js';
import { crearCola } from '../../lib/chat-cola.js';
import { ponerAlDiaAvisos, renovarAvisos } from '../../lib/avisos-telefono.js';
import { totalParaMi } from '../../lib/chat-para-mi.js';
import { esTarea } from '../../lib/chat-tareas.js';
import { esRecordar } from '../../lib/chat-recordar.js';
import { useVentanaVisible } from '../../lib/use-ventana-visible.js';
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
  // Lo ya visto de cada conversación, solo en memoria: al volver se muestra
  // enseguida. Se borra si entra otra persona o se acaba la sesión.
  const [memoria] = useState(() => new Map());
  // Avisos con la app cerrada: quedan a nombre de quien entró, el icono lleva
  // la cuenta y tocar uno abre su conversación.
  const quienEntro = yo ? yo.claveVisible ?? yo.personaId ?? yo.nombre : null;
  useEffect(() => () => memoria.clear(), [chat, quienEntro, memoria]);
  useEffect(() => { if (estado.codigo && estado.codigo !== 'red') memoria.clear(); }, [estado.codigo, memoria]);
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
      ponerAlDiaGuardado(memoria, evento?.mensaje);
      for (const oyente of oyentes.current) oyente(evento);
      void cargarEstado();
    });
    const reloj = setInterval(() => {
      void cargarEstado();
      for (const oyente of oyentes.current) oyente({ tipo: 'repasar' });
    }, cerrar ? CADA_MS * 6 : CADA_MS);
    return () => { clearInterval(reloj); cerrar?.(); };
  }, [chat, cargarEstado, cola, memoria]);

  const escuchar = useCallback((oyente) => {
    oyentes.current.add(oyente);
    return () => oyentes.current.delete(oyente);
  }, []);

  const valor = useMemo(() => ({
    chat, estado, vivo, cargarEstado, escuchar, cola, porEnviar, memoria,
    guardarAvatar: async (rasgos) => {
      const r = await chat.avatar(rasgos);
      if (r.ok) await cargarEstado();
      return r;
    },
    paraMi: totalParaMi(estado.canales),
  }), [chat, estado, vivo, cargarEstado, escuchar, cola, porEnviar, memoria]);

  return <ChatContexto.Provider value={valor}>{children}</ChatContexto.Provider>;
}

export const useChat = () => useContext(ChatContexto);

// Una conversación: sus mensajes, enviar, borrar y traer los anteriores.
// `visible` dice si la conversación está abierta. Se da por leída solo con la
// ventana a la vista (`mirando`) y después de traer lo que llegó mientras no lo estaba.
const POR_VUELTA = 200;
export function useConversacion(canal, { visible = true } = {}) {
  const ctx = useChat();
  const chat = ctx?.chat;
  const memoria = ctx?.memoria;
  // `fresco`: ya se trajo del servidor. Lo guardado se muestra mientras tanto,
  // pero no cuenta como leído.
  const [mensajes, setMensajes] = useState(() => ({ canal: null, lista: [], hayMas: false, ...guardadoDe(memoria, canal) }));
  useEffect(() => { if (mensajes.canal && mensajes.fresco) guardarVisto(memoria, mensajes); }, [memoria, mensajes]);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [avisoBien, setAvisoBien] = useState(false);

  // La primera vez trae todo lo que no se leyó, para mostrar dónde empieza.
  const sinLeer = useRef(0);
  sinLeer.current = ctx?.estado.canales.find((c) => c.id === canal)?.noLeidos ?? 0;
  const cargar = useCallback(async () => {
    if (!chat || !canal) return;
    const r = await chat.mensajes(canal, sinLeer.current > 40 ? { limite: Math.min(sinLeer.current + 10, POR_VUELTA) } : {});
    if (!r.ok) return;
    ctx?.cola.yaLlegaron(r.mensajes);
    setMensajes((previo) => ({ canal, fresco: true, ...juntarTraidos(previo.canal === canal ? previo : null, r) }));
  }, [chat, canal, ctx?.cola]);

  useEffect(() => {
    setAviso(null);
    setMensajes((previo) => (previo.canal === canal ? previo : { ...previo, ...guardadoDe(memoria, canal) }));
    void cargar();
  }, [cargar]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => ctx?.escuchar((evento) => {
    if (evento?.tipo === 'reconectado' || evento?.tipo === 'repasar') { void cargar(); return; }
    if (evento?.mensaje?.canal !== canal) return;
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: mezclarMensajes(previo.lista, [evento.mensaje]) } : previo));
  }), [ctx?.escuchar, canal, cargar]); // eslint-disable-line react-hooks/exhaustive-deps

  const ventana = useVentanaVisible();
  const [alDia, setAlDia] = useState(true);
  useEffect(() => {
    if (!ventana) { setAlDia(false); return undefined; }
    if (alDia) return undefined;
    let vigente = true;
    void cargar().finally(() => { if (vigente) setAlDia(true); });
    return () => { vigente = false; };
  }, [ventana, cargar]); // eslint-disable-line react-hooks/exhaustive-deps
  const ultimo = mensajes.canal === canal ? mensajes.lista.at(-1) ?? null : null;
  const mirando = Boolean(visible && ventana && alDia && mensajes.canal === canal && mensajes.fresco);
  // `vistos`: los mensajes para uno que estuvieron a la vista.
  const marcarLeido = async (vistos = []) => {
    if (!chat || !mirando || !ultimo) return;
    const r = await chat.leido(canal, { hasta: ultimo.en, vistos });
    if (r.ok) void ctx?.cargarEstado();
  };
  useEffect(() => { void marcarLeido(); }, [chat, canal, mirando, ultimo?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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
  // Quien mandó un recordatorio vuelve a avisar a quien no confirmó.
  const reavisar = async (mensajeId) => {
    const r = await chat.reavisar(mensajeId);
    if (!r.ok) { setAvisoBien(false); setAviso(r.error); return false; }
    setAviso(null);
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: mezclarMensajes(previo.lista, [r.original, r.mensaje]) } : previo));
    void ctx.cargarEstado();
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
      setAvisoBien(false);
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

  // Trae lo anterior hasta dar con un mensaje (el de una cita, el que es para uno
  // o el que se buscó). El tope alcanza todo lo que mira el buscador.
  const traerHasta = async (id, antes) => {
    let [primero] = mensajes.lista;
    let traidos = [];
    let { hayMas } = mensajes;
    for (let i = 0; i < 50 && hayMas && primero && !traidos.some((m) => m.id === id); i += 1) {
      const r = await chat.mensajes(canal, { antes: primero.en, limite: POR_VUELTA });
      if (!r.ok || !r.mensajes.length) break;
      traidos = [...r.mensajes, ...traidos];
      [primero] = r.mensajes;
      hayMas = r.hayMas;
    }
    if (!traidos.length) return;
    antes?.();
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: mezclarMensajes(traidos, previo.lista), hayMas } : previo));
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
    fresco: mensajes.canal === canal && Boolean(mensajes.fresco),
    hayMas: mensajes.canal === canal && mensajes.hayMas,
    reintentar: (id) => ctx.cola.reintentar(id),
    descartar: (id) => ctx.cola.borrar(id),
    mirando, marcarLeido, traerHasta,
    enviar, editar, borrar, masAntiguos, responderEstado, guardarObservacion, reaccionar, confirmar, reavisar, enviando, aviso, avisoBien, setAviso,
  };
}
