// Estado compartido del chat: la lista de canales, una sola conexión en vivo
// para toda la app y las ventanas abiertas abajo en la pantalla ancha. La
// página del chat, las ventanas y el aviso del riel leen de aquí.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import {
  abrirVentana, cerrarVentana, conciliarMensajes, mensajeProvisional, mezclarMensajes, plegarVentana, quitarMensaje, recortarVentanas, totalNoLeidos, totalUrgentes,
} from '../../lib/chat.js';
import { esTarea } from '../../lib/chat-tareas.js';
import { esRecordar } from '../../lib/chat-recordar.js';
import { alternarReaccion } from '../../lib/chat-reacciones.js';

const CADA_MS = 5000;
const ChatContexto = createContext(null);

// Cuántas ventanas caben abajo: tres en escritorio ancho, dos en una
// pantalla mediana, una en el iPad. En el celular no hay ventanas: el chat
// ocupa toda la pantalla.
export function ventanasQueCaben(ancho) {
  if (ancho < 768) return 0;
  if (ancho < 1180) return 1;
  if (ancho < 1440) return 2;
  return 3;
}

function useAncho() {
  const [ancho, setAncho] = useState(() => (typeof window === 'undefined' ? 1440 : window.innerWidth));
  useEffect(() => {
    const medir = () => setAncho(window.innerWidth);
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);
  return ancho;
}

export function ChatProvider({ children }) {
  const { chat } = useStore();
  const [estado, setEstado] = useState({ cargando: true, error: null, codigo: null, yo: null, canales: [], personas: [], avatares: {} });
  const [vivo, setVivo] = useState(false);
  const [ventanas, setVentanas] = useState([]);
  const [listaAbierta, setListaAbierta] = useState(false);
  const oyentes = useRef(new Set());
  const ancho = useAncho();
  const caben = ventanasQueCaben(ancho);

  const cargarEstado = useCallback(async () => {
    if (!chat) return;
    const r = await chat.estado();
    setEstado((previo) => (r.ok
      ? { cargando: false, error: null, codigo: null, yo: r.yo, canales: r.canales, personas: r.personas, avatares: r.avatares ?? {}, miAvatar: r.miAvatar ?? null, duenoPersonaId: r.duenoPersonaId ?? null }
      : { ...previo, cargando: false, error: r.error, codigo: r.codigo }));
  }, [chat]);

  useEffect(() => { void cargarEstado(); }, [cargarEstado]);

  // Una sola conexión en vivo; cada conversación abierta se suscribe aquí.
  useEffect(() => {
    if (!chat) return undefined;
    const cerrar = chat.vivo?.((evento) => {
      if (evento?.mensaje) setVivo(true);
      for (const oyente of oyentes.current) oyente(evento);
      void cargarEstado();
    });
    const reloj = setInterval(() => {
      void cargarEstado();
      for (const oyente of oyentes.current) oyente({ tipo: 'repasar' });
    }, cerrar ? CADA_MS * 6 : CADA_MS);
    return () => { clearInterval(reloj); cerrar?.(); };
  }, [chat, cargarEstado]);

  useEffect(() => { setVentanas((v) => recortarVentanas(v, caben)); }, [caben]);

  const escuchar = useCallback((oyente) => {
    oyentes.current.add(oyente);
    return () => oyentes.current.delete(oyente);
  }, []);

  const valor = useMemo(() => ({
    chat, estado, vivo, cargarEstado, escuchar, caben,
    ventanas, listaAbierta, setListaAbierta,
    abrir: (canal) => { setVentanas((v) => abrirVentana(v, canal, { maximo: caben })); },
    plegar: (canal, plegada) => setVentanas((v) => plegarVentana(v, canal, plegada)),
    cerrar: (canal) => setVentanas((v) => cerrarVentana(v, canal)),
    guardarAvatar: async (rasgos) => {
      const r = await chat.avatar(rasgos);
      if (r.ok) await cargarEstado();
      return r;
    },
    noLeidos: totalNoLeidos(estado.canales),
    urgentes: totalUrgentes(estado.canales),
  }), [chat, estado, vivo, cargarEstado, escuchar, caben, ventanas, listaAbierta]);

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

  const cargar = useCallback(async () => {
    if (!chat || !canal) return;
    const r = await chat.mensajes(canal);
    if (!r.ok) return;
    setMensajes((previo) => ({
      canal,
      lista: previo.canal === canal ? conciliarMensajes(previo.lista, r.mensajes) : r.mensajes,
      hayMas: previo.canal === canal ? previo.hayMas || r.hayMas : r.hayMas,
    }));
  }, [chat, canal]);

  useEffect(() => { setAviso(null); void cargar(); }, [cargar]);

  useEffect(() => ctx?.escuchar((evento) => {
    if (evento?.tipo === 'reconectado' || evento?.tipo === 'repasar') { void cargar(); return; }
    if (evento?.mensaje?.canal !== canal) return;
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: conciliarMensajes(previo.lista, [evento.mensaje]) } : previo));
  }), [ctx?.escuchar, canal, cargar]); // eslint-disable-line react-hooks/exhaustive-deps

  const ultimoId = mensajes.canal === canal ? mensajes.lista.at(-1)?.id ?? null : null;
  useEffect(() => {
    if (!chat || !canal || !visible || mensajes.canal !== canal) return;
    void chat.leido(canal).then(() => ctx?.cargarEstado());
  }, [chat, canal, visible, ultimoId, mensajes.canal]); // eslint-disable-line react-hooks/exhaustive-deps

  // Un mensaje común aparece al instante como provisional (sube desde el
  // cuadro de escribir) y el del servidor ocupa su lugar sin volver a entrar.
  // Las «/tarea» esperan al servidor: su tarjeta la arma él. `cita` es el
  // mensaje al que responde, para dibujar la cita mientras tanto.
  const enviar = async (texto, opciones = {}, { cita = null, alEnviar = null } = {}) => {
    if (!chat || !canal || enviando) return false;
    const tarea = esTarea(texto) && chat.tarea;
    const recordar = esRecordar(texto) && chat.recordar;
    const local = tarea || recordar ? null : mensajeProvisional({
      canal, texto, yo: ctx?.estado?.yo, marca: opciones.marca ?? (opciones.urgente ? 'urgente' : null),
      respondeA: cita ? { id: cita.id, texto: cita.texto, ...(cita.autorId ? { autorId: cita.autorId } : {}), ...(cita.autorNombre ? { autorNombre: cita.autorNombre } : {}) } : null,
    });
    setEnviando(true);
    if (local) {
      setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: conciliarMensajes(previo.lista, [local]) } : previo));
      alEnviar?.();
    }
    const r = tarea ? await chat.tarea(canal, texto, opciones)
      : recordar ? await chat.recordar(canal, texto, opciones)
        : await chat.enviar(canal, texto, opciones);
    setEnviando(false);
    if (!r.ok) {
      setAviso(r.error);
      if (local) setMensajes((previo) => ({ ...previo, lista: quitarMensaje(previo.lista, local.id) }));
      return false;
    }
    // El recordatorio quedó, pero algún correo no salió: se dice a quién.
    setAviso(r.avisoCorreo ?? null);
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: conciliarMensajes(previo.lista, [r.mensaje], { deId: local?.id }) } : previo));
    if (!local) alEnviar?.();
    void ctx?.cargarEstado();
    return true;
  };
  const responderEstado = async (preguntaId, opcion, nota) => {
    const r = await chat.responderEstado(canal, preguntaId, opcion, nota);
    if (!r.ok) { setAviso(r.error); return false; }
    setAviso(null);
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: mezclarMensajes(previo.lista, [r.mensaje]) } : previo));
    void ctx?.cargarEstado();
    return true;
  };
  const confirmar = async (mensajeId) => {
    const r = await chat.confirmar(mensajeId);
    if (!r.ok) { setAviso(r.error); return false; }
    setAviso(null);
    setMensajes((previo) => (previo.canal === canal ? { ...previo, lista: mezclarMensajes(previo.lista, [r.mensaje]) } : previo));
    return true;
  };
  const guardarObservacion = async (mensajeId) => {
    const r = await chat.observacion(canal, mensajeId);
    if (!r.ok) { setAviso(r.error); return false; }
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
  const borrar = async (id) => {
    const r = await chat.borrar(id);
    if (!r.ok) { setAviso(r.error); return; }
    setMensajes((previo) => ({ ...previo, lista: mezclarMensajes(previo.lista, [r.mensaje]) }));
  };
  const masAntiguos = async () => {
    const primero = mensajes.lista[0];
    if (!primero) return;
    const r = await chat.mensajes(canal, { antes: primero.en });
    if (r.ok) setMensajes((previo) => ({ ...previo, lista: mezclarMensajes(r.mensajes, previo.lista), hayMas: r.hayMas }));
  };

  return {
    lista: mensajes.canal === canal ? mensajes.lista : [],
    cargado: mensajes.canal === canal,
    hayMas: mensajes.canal === canal && mensajes.hayMas,
    enviar, borrar, masAntiguos, responderEstado, guardarObservacion, reaccionar, confirmar, enviando, aviso, setAviso,
  };
}
