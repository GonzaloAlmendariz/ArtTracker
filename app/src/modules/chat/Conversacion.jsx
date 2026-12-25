// Una conversación del chat: los mensajes como globos (los tuyos a la
// derecha, los demás a la izquierda con sus iniciales) y el cuadro para
// escribir abajo. La usan la página del chat y la pantalla
// completa del celular.
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { IconButton } from '../../components/ui.jsx';
import { IconAlerta, IconAlFinal, IconCerrar, IconCopiar, IconCalendario, IconEditar, IconEntregable, IconEliminar, IconEmoji, IconEnviar, IconHecha, IconHistorial, IconObservacion, IconReaccionar, IconResponder } from '../../lib/icons.js';
import { hoyISO } from '../../lib/domain.js';
import { agruparMensajes, claveDeMensaje, diaDeMensaje, etiquetaDeDia, horaDeMensaje, hoyDelChat, nombreDeAutor, primeroSinLeer, MAX_TEXTO_CHAT } from '../../lib/chat.js';
import { borrarPiezaEntera, consultaEnCurso, contextoDePiezas, opcionesDePieza, ponerPieza, textoConPiezas, textoLegible } from '../../lib/chat-piezas.js';
import { reconocer } from '../../lib/chat-reconocer.js';
import { guardarBorrador, leerBorrador } from '../../lib/borrador.js';
import { useStore } from '../../lib/store.jsx';
import { paraEditar, sePuedeEditar } from '../../lib/chat-editar.js';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { encoger, prepararViaje } from './viaje.js';
import { useChat, useConversacion } from './chat-contexto.jsx';
import { respuestasPorPregunta } from '../../lib/chat-estado.js';
import { useRecienAgregados } from '../../lib/use-recien-agregados.js';
import { deslizar, desplazamiento, hueco, faltaParaElFinal } from '../../lib/deslizar-mensajes.js';
import { etiquetaDeObservacion, observacionPosible } from '../../lib/chat-observacion.js';
import TextoMensaje from './TextoMensaje.jsx';
import Avatar, { AvatarCanal, Iniciales } from './Avatar.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import { claveDeAvatar } from '../../lib/avatar-pixeles.js';
import { nombresDeReaccion } from '../../lib/chat-reacciones.js';
import SelectorEmoji from './SelectorEmoji.jsx';
import Emoji from './Emoji.jsx';
import ParaTi from './ParaTi.jsx';
import SinRespuesta from './SinRespuesta.jsx';
import LineaEntrega from './LineaEntrega.jsx';
import { sinPasosReunidos } from '../../lib/chat-entregas.js';
import MenuMensaje, { usePresionLarga } from './MenuMensaje.jsx';
import MarcaMensaje, { EtiquetaMarca } from './MarcaMensaje.jsx';
import EspejoEmojis from './EspejoEmojis.jsx';
import EditorRecordatorio, { RECORDAR_VACIO } from './EditorRecordatorio.jsx';
import { COMANDO_RECORDAR, textoDelEditor } from '../../lib/chat-recordar.js';
import { feriadosSet, fmtCorto } from '../../lib/domain.js';
import RecordatorioMensaje, { EtiquetaRecordatorio } from './RecordatorioMensaje.jsx';
import MenuPiezas from './MenuPiezas.jsx';
import { marcaDeMensaje } from '../../lib/chat-marcas.js';

// Botones de la barra: el signo, su nombre corto y qué hace.
const SIGNOS = [
  ['@', 'Persona', 'Nombrar a una persona (@)'],
  ['#', 'Proyecto', 'Nombrar un proyecto o entregable (#)'],
  ['$', 'Fecha', 'Poner una fecha ($)'],
  ['/', 'Más', 'Dejar un pendiente, un recordatorio o un estado (/)'],
];

const COMANDOS = [
  { comando: 'tarea', visible: '/tarea', detalle: 'Deja un pendiente: qué hay que hacer, @ quién y $ para cuándo' },
  { comando: 'recordar', visible: '/recordar', detalle: 'Recuerda algo: @ a quién, # qué y $ para cuándo' },
  { comando: 'estado', visible: '/estado', detalle: 'Pregunta cómo va el proyecto a quien lo tiene a cargo' },
];

export { Iniciales };

const sinMovimiento = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// La clave lleva quién escribe: en un mismo navegador, otra persona que entra
// no ve ni envía lo que dejó la anterior.
export const claveBorradorChat = (canal, quien) => `arttracker:borrador-chat:${quien ?? 'yo'}:${canal}`;

// `alNombrar({ entregables, personas })` avisa lo que nombra el mensaje que se
// escribe (el panel del plan tiñe esas filas) y `ponerRef.current(opcion)` deja
// poner una pieza desde fuera, donde está el cursor.
export default function Conversacion({ canal, tipo, nombre, cara = null, visible = true, alNombrar = null, ponerRef = null, hallado = null }) {
  const { estado, chat, cargarEstado } = useChat();
  const suyo = estado.canales.find((c) => c.id === canal);
  // Hasta dónde se había leído al abrir, o al dejar de mirar la ventana: ahí va
  // «Sin leer». Se queda hasta que se escribe algo o se sale (null).
  const [corte, setCorte] = useState(undefined);
  if (corte === undefined && !estado.cargando) setCorte(suyo?.leidoHasta ?? null);
  const { lista: todos, cargado, fresco, hayMas, enviar, editar, borrar, masAntiguos, responderEstado, guardarObservacion, reaccionar, confirmar, reavisar, mirando, marcarLeido, traerHasta, reintentar, descartar, enviando, aviso, avisoBien } = useConversacion(canal, { visible: visible && !estado.cargando });
  // Los pasos de una entrega que su última línea ya reúne no van aparte.
  const lista = useMemo(() => sinPasosReunidos(todos), [todos]);
  const porIdDeTodos = useMemo(() => new Map(todos.map((m) => [m.id, m])), [todos]);
  const respuestas = useMemo(() => respuestasPorPregunta(lista), [lista]);
  // El mensaje que llega (propio o de otro) entra con un leve desplazamiento;
  // el desplazamiento de la lista ya lo maneja la conversación.
  // La clave es la del provisional cuando el mensaje se envió desde aquí: el
  // del servidor ocupa su lugar sin volver a entrar.
  const recientes = useRecienAgregados(lista.map(claveDeMensaje), { desplazar: false });
  const { data } = useStore();
  const [texto, setTexto] = useState('');
  const textoActual = useRef('');
  textoActual.current = texto;
  const [piezas, setPiezas] = useState([]);
  const [cursor, setCursor] = useState(0);
  const [elegida, setElegida] = useState(0);
  const [menuCerrado, setMenuCerrado] = useState(false);
  // Con «#»: el proyecto abierto para elegir uno de sus entregables.
  const [dentroDe, setDentroDe] = useState(null);
  const [respondiendo, setRespondiendo] = useState(null);
  const [marca, setMarca] = useState(null);
  // Un mensaje propio que se corrige: { m, antes }, con lo que había en el cuadro.
  const [editando, setEditando] = useState(null);
  const [menuDe, setMenuDe] = useState(null);
  // «/recordar» abre su editor sobre el cuadro (null: cerrado).
  const [recordar, setRecordar] = useState(null);
  // Lo que se reconoció al escribir y se dejó pasar con Esc.
  const [dejada, setDejada] = useState(null);
  const finRef = useRef(null);
  const campoRef = useRef(null);
  const hoy = hoyISO();

  // Lo escrito y no enviado queda guardado por conversación (21 dic, dueño:
  // «cuando salgo y regreso todo mi avance se va»): al volver, sigue ahí.
  const quien = estado.yo?.personaId ?? estado.yo?.nombre ?? null;
  const cargando = useRef(null);
  useEffect(() => {
    const guardado = canal ? leerBorrador(claveBorradorChat(canal, quien), { campos: ['texto', 'recordar'] }) : null;
    cargando.current = `${quien}:${canal}`;
    setTexto(guardado?.texto ?? '');
    setPiezas(Array.isArray(guardado?.piezas) ? guardado.piezas : []);
    setRecordar(guardado?.recordar && Array.isArray(guardado.recordar.filas) ? guardado.recordar : null);
    setCursor(String(guardado?.texto ?? '').length);
    setRespondiendo(null);
    setEditando(null);
    setMarca(null);
  }, [canal, quien]);
  useEffect(() => {
    // La primera vuelta tras cambiar de conversación (o de persona) todavía
    // trae el texto anterior: no se guarda con la clave nueva.
    if (cargando.current === `${quien}:${canal}`) { cargando.current = null; return; }
    // Lo que se corrige no es un borrador: el que había sigue guardado.
    if (editando) return;
    if (canal) guardarBorrador(claveBorradorChat(canal, quien), { texto, piezas, ...(recordar ? { recordar } : {}) }, { campos: ['texto', 'recordar'] });
  }, [canal, quien, texto, piezas, recordar, editando]);
  const listaRef = useRef(null);

  // Responder: cita el mensaje arriba del cuadro y lleva el foco a escribir.
  const enfocar = () => requestAnimationFrame(() => (campoRef.current ?? listaRef.current?.closest('.chat-conv')?.querySelector('textarea'))?.focus());
  const senalar = (el, ms = 1600) => {
    el.setAttribute('data-senalado', '');
    setTimeout(() => el.removeAttribute('data-senalado'), ms);
  };
  const globoDe = (id) => listaRef.current?.querySelector(`[data-mensaje-id="${CSS.escape(id)}"]`);
  const responderA = (m) => {
    dejarDeEditar();
    setRespondiendo(m);
    const el = globoDe(m.id);
    if (el) senalar(el);
    enfocar();
  };
  // Editar: el mensaje vuelve al cuadro con sus cápsulas. Lo que se estaba
  // escribiendo regresa al guardar o al dejar de editar.
  const editarMensaje = (m) => {
    const antes = editando?.antes ?? { texto, piezas, respondiendo, marca, recordar };
    const r = paraEditar(m.texto);
    setEditando({ m, antes });
    setTexto(r.texto); setPiezas(r.piezas); setCursor(r.texto.length);
    setRespondiendo(null); setMarca(null); setRecordar(null); setMenuCerrado(true);
    llevarCursor(r.texto.length);
  };
  function dejarDeEditar() {
    if (!editando) return;
    const { antes } = editando;
    setEditando(null);
    setTexto(antes.texto); setPiezas(antes.piezas); setCursor(antes.texto.length);
    setRespondiendo(antes.respondiendo); setMarca(antes.marca); setRecordar(antes.recordar);
  }
  // Tocar una cita lleva al mensaje original y lo señala un momento.
  // Si es más antiguo que lo cargado, primero se trae.
  const [irA, setIrA] = useState(null);
  const irAMensaje = async (id) => {
    if (!globoDe(id)) await traerHasta(id, guardarLugar);
    setIrA({ id });
  };
  useEffect(() => {
    const el = irA && globoDe(irA.id);
    if (!el) return;
    // De lejos se llega de una vez: pasar por cien mensajes marea y demora.
    const ol = listaRef.current;
    const lejos = ol && Math.abs(el.getBoundingClientRect().top - ol.getBoundingClientRect().top) > 3 * ol.clientHeight;
    el.scrollIntoView({ block: 'center', behavior: lejos || sinMovimiento() ? 'auto' : 'smooth' });
    senalar(el, 2800);
  }, [irA]); // eslint-disable-line react-hooks/exhaustive-deps
  // Lo que se encontró al buscar: la conversación se abre ahí.
  useEffect(() => { if (hallado && fresco) irAMensaje(hallado.id); }, [hallado, fresco]); // eslint-disable-line react-hooks/exhaustive-deps

  // Menú de «@», «#» y «$» mientras se escribe.
  // «/» al empezar el mensaje ofrece los comandos.
  const comando = !menuCerrado && /^\/[a-z]*$/i.test(texto.slice(0, cursor)) ? texto.slice(0, cursor).toLowerCase() : null;
  const enCurso = menuCerrado || comando ? null : consultaEnCurso(texto, cursor);
  const dentroDeActivo = enCurso?.disparador === '#' ? dentroDe : null;
  useEffect(() => { if (enCurso?.disparador !== '#' && dentroDe) setDentroDe(null); }, [enCurso?.disparador, dentroDe]);
  const proyectoId = canal?.startsWith('p:') ? canal.slice(2) : null;
  const opciones = useMemo(() => (comando
    ? COMANDOS.filter((c) => c.visible.startsWith(comando))
    : enCurso
    ? opcionesDePieza(enCurso.disparador, enCurso.consulta, { personas: estado.personas, proyectos: data?.proyectos, hoy, proyectoId, dentroDe: dentroDeActivo, contexto: contextoDePiezas(texto, piezas), respondeA: respondiendo?.autorId ?? null })
    : []), [comando, enCurso?.disparador, enCurso?.consulta, estado.personas, data?.proyectos, hoy, proyectoId, dentroDeActivo, piezas, respondiendo]); // eslint-disable-line react-hooks/exhaustive-deps
  const proyectoAbierto = dentroDeActivo ? data?.proyectos?.find((p) => p.id === dentroDeActivo) ?? null : null;
  const menuAbierto = opciones.length > 0 || Boolean(proyectoAbierto);
  // Escribir de corrido: «Bruno», «el viernes» o el nombre de una entrega se
  // ofrecen junto a la barra y se aceptan con Tab, sin buscar ningún signo.
  // Un número se da por completo tras un cuarto de segundo sin escribir.
  const [enPausa, setEnPausa] = useState(false);
  useEffect(() => {
    setEnPausa(false);
    const espera = /\d$/.test(texto.slice(0, cursor)) ? setTimeout(() => setEnPausa(true), 250) : null;
    return () => clearTimeout(espera);
  }, [texto, cursor]);
  const leida = useMemo(() => (menuAbierto || comando ? null : reconocer(texto, cursor, {
    enPausa,
    personas: estado.personas, proyectos: data?.proyectos, piezas, hoy, proyectoId, yo: estado.yo?.personaId,
  })), [enPausa, menuAbierto, comando, texto, cursor, estado.personas, estado.yo?.personaId, data?.proyectos, piezas, hoy, proyectoId]);
  const claveLeida = leida ? `${leida.desde}:${leida.opcion.valor}` : null;
  const ofrecida = claveLeida && claveLeida !== dejada ? leida : null;
  // Al aceptarla, la sugerencia viaja hasta la palabra que reemplaza.
  const viaje = useRef(null);
  const botonOfrecida = () => listaRef.current?.closest('.chat-conv')?.querySelector('button.chat-ofrecida');
  const aceptarLeida = () => {
    if (!ofrecida) return;
    viaje.current = { en: ofrecida.desde, llegar: prepararViaje(botonOfrecida()) };
    ponerEn(ofrecida, ofrecida.opcion);
  };
  useLayoutEffect(() => {
    const v = viaje.current;
    if (!v) return;
    viaje.current = null;
    v.llegar(listaRef.current?.closest('.chat-conv')?.querySelector(`.chat-campo-capsula[data-desde="${v.en}"]`));
  }, [piezas]);
  // Lo que nombra el mensaje, para el panel del plan.
  const nombrado = useMemo(() => {
    const c = contextoDePiezas(texto, piezas);
    const de = (clase) => (ofrecida?.opcion.clase === clase ? [ofrecida.opcion.valor] : []);
    return { entregables: [...c.entregables, ...de('entregable')], personas: [...c.personas, ...de('persona')] };
  }, [texto, piezas, ofrecida]);
  const claveNombrado = JSON.stringify(nombrado);
  useEffect(() => { alNombrar?.(nombrado); }, [claveNombrado]); // eslint-disable-line react-hooks/exhaustive-deps
  const llevarCursor = (en) => requestAnimationFrame(() => {
    const campo = campoRef.current ?? listaRef.current?.closest('.chat-conv')?.querySelector('textarea');
    if (campo) { campo.focus(); campo.setSelectionRange(en, en); }
  });
  // Abrir un proyecto de «#»: lo escrito tras el signo se borra para buscar
  // ahora entre sus entregables.
  const abrirProyecto = (id) => {
    if (!enCurso) return;
    const nuevo = `${texto.slice(0, enCurso.desde + 1)}${texto.slice(enCurso.hasta)}`;
    setTexto(nuevo);
    setCursor(enCurso.desde + 1);
    setDentroDe(id);
    setElegida(0);
    llevarCursor(enCurso.desde + 1);
  };
  const volverAProyectos = () => {
    setDentroDe(null);
    setElegida(0);
    if (enCurso) {
      const nuevo = `${texto.slice(0, enCurso.desde + 1)}${texto.slice(enCurso.hasta)}`;
      setTexto(nuevo);
      setCursor(enCurso.desde + 1);
      llevarCursor(enCurso.desde + 1);
    }
  };
  // Los botones de la barra ponen su signo donde está el cursor (con un
  // espacio antes si hace falta) y la lista se abre sola. «/» va al principio:
  // los comandos solo valen al empezar el mensaje.
  const ponerSigno = (signo) => {
    const campo = campoRef.current ?? listaRef.current?.closest('.chat-conv')?.querySelector('textarea');
    if (signo === '/') {
      const nuevo = texto.startsWith('/') ? texto : `/${texto ? ` ${texto}` : ''}`;
      setTexto(nuevo); setCursor(1); setMenuCerrado(false); setElegida(0); llevarCursor(1);
      return;
    }
    const en = campo?.selectionStart ?? cursor;
    const antes = texto.slice(0, en);
    const pegado = antes && !/[\s(]$/.test(antes) ? ' ' : '';
    const nuevo = `${antes}${pegado}${signo}${texto.slice(en)}`;
    const fin = antes.length + pegado.length + 1;
    setTexto(nuevo); setCursor(fin); setMenuCerrado(false); setElegida(0); setDentroDe(null); llevarCursor(fin);
  };
  const elegir = (opcion) => {
    if (opcion.abre && !dentroDeActivo) { abrirProyecto(opcion.valor); return; }
    if (opcion.comando === 'recordar') { abrirRecordar(texto.slice(cursor).replace(/^\S*\s?/, '')); return; }
    if (opcion.comando) {
      const resto = texto.slice(cursor).replace(/^\S*\s?/, '');
      const nuevo = `${opcion.visible} ${resto}`;
      setTexto(nuevo);
      setCursor(opcion.visible.length + 1);
      requestAnimationFrame(() => {
        const campo = campoRef.current;
        if (campo) { campo.focus(); campo.setSelectionRange(opcion.visible.length + 1, opcion.visible.length + 1); }
      });
      return;
    }
    ponerEn(enCurso, opcion);
  };
  // Pone una pieza en lugar de lo escrito entre `desde` y `hasta`.
  function ponerEn(rango, opcion) {
    const r = ponerPieza(texto, rango, opcion);
    setTexto(r.texto);
    setPiezas((previas) => [...previas, r.pieza]);
    setCursor(r.cursor);
    setElegida(0);
    setDentroDe(null);
    llevarCursor(r.cursor);
  }
  // Desde el panel del plan: la entrega entra donde está el cursor, con un
  // espacio antes si hace falta. Si ya está en el mensaje, solo vuelve el foco.
  useEffect(() => {
    if (!ponerRef) return undefined;
    ponerRef.current = (opcion) => {
      if (contextoDePiezas(texto, piezas).entregables.includes(opcion.valor)) { llevarCursor(cursor); return; }
      const antes = texto.slice(0, cursor);
      const pegado = antes && !/[\s(]$/.test(antes) ? ' ' : '';
      const r = ponerPieza(`${antes}${pegado}${texto.slice(cursor)}`, { desde: cursor + pegado.length, hasta: cursor + pegado.length }, opcion);
      setTexto(r.texto);
      setPiezas((previas) => [...previas, r.pieza]);
      setCursor(r.cursor);
      llevarCursor(r.cursor);
    };
    return () => { ponerRef.current = null; };
  });
  // El editor de «/recordar»: lo que había escrito queda como saludo.
  function abrirRecordar(resto) {
    setRecordar((previo) => previo ?? { ...RECORDAR_VACIO });
    setTexto(resto);
    setCursor(resto.length);
    setMenuCerrado(false);
    llevarCursor(resto.length);
  }
  // Un emoji del selector entra donde está el cursor.
  // Con el selector abierto se pueden poner varios seguidos: cada uno entra
  // donde quedó el anterior, sin llevar el foco al cuadro (cerraría el
  // selector en el celular al abrir el teclado).
  const cursorRef = useRef(0);
  cursorRef.current = cursor;
  const ponerEmoji = (emoji) => {
    const en = cursorRef.current;
    const fin = en + emoji.length;
    setTexto((previo) => `${previo.slice(0, en)}${emoji}${previo.slice(en)}`);
    cursorRef.current = fin;
    setCursor(fin);
    const campo = campoRef.current ?? listaRef.current?.closest('.chat-conv')?.querySelector('textarea');
    requestAnimationFrame(() => { if (campo) campo.setSelectionRange?.(fin, fin); });
  };
  const seguirCursor = (evento) => {
    campoRef.current = evento.target;
    setCursor(evento.target.selectionStart ?? String(evento.target.value).length);
  };
  // El cuadro crece con lo escrito hasta su tope (8rem en chat.css); antes se
  // quedaba en una línea y lo demás se escondía.
  useLayoutEffect(() => {
    const campo = campoRef.current ?? listaRef.current?.closest('.chat-conv')?.querySelector('textarea');
    if (!campo) return;
    campo.style.height = 'auto';
    const tope = parseFloat(getComputedStyle(campo).maxHeight) || Infinity;
    campo.style.height = `${Math.min(campo.scrollHeight, tope)}px`;
  }, [texto]);
  const ultimaClave = lista.length ? claveDeMensaje(lista.at(-1)) : null;
  const esPropio = (m) => Boolean(estado.yo) && (m.autorId ? m.autorId === estado.yo.personaId : !estado.yo.personaId && m.autorNombre === estado.yo.nombre);
  const sinLeer = useMemo(() => primeroSinLeer(lista, corte, { esPropio, hayMas }), [lista, corte, hayMas, estado.yo]); // eslint-disable-line react-hooks/exhaustive-deps
  // Al volver a la ventana, lo que llegó mientras tanto empieza bajo «Sin leer».
  const dejado = useRef(null);
  const ultimoEn = lista.findLast((m) => !m.provisional)?.en ?? null;
  const [volvio, setVolvio] = useState(0);
  useEffect(() => {
    if (!mirando) { dejado.current ??= ultimoEn; return; }
    const desde = dejado.current;
    dejado.current = null;
    if (!desde || !primeroSinLeer(lista, desde, { esPropio })) return;
    setCorte(desde);
    setVolvio((n) => n + 1);
  }, [mirando]); // eslint-disable-line react-hooks/exhaustive-deps
  // Al abrir, muestra lo que no se había leído o salta al final. Con cada
  // mensaje nuevo la lista queda pegada al fondo y lo anterior sube con fluidez
  // (lib/deslizar-mensajes.js) si se estaba mirando el final; si se estaba
  // leyendo más arriba no se mueve, y un botón dice cuántos llegaron.
  const ancla = useRef(null); // { canal, clave, hueco, fresco }
  const pegadoAbajo = useRef(true);
  const [arriba, setArriba] = useState(false);
  const [llegaron, setLlegaron] = useState(0);
  useLayoutEffect(() => {
    const ol = listaRef.current;
    const fin = finRef.current;
    if (!ol || !fin) return;
    const previo = ancla.current;
    const mismoCanal = previo?.canal === canal;
    // Lo guardado se confirmó con el servidor: si no trajo nada, nadie se mueve; si
    // trajo algo y no se subió a leer, se abre como siempre, en lo no leído.
    const confirma = mismoCanal && fresco && !previo.fresco;
    if (confirma && previo.clave === ultimaClave) { previo.fresco = true; return; }
    const estabaAbajo = pegadoAbajo.current;
    const huboNuevo = mismoCanal && previo.clave != null && previo.clave !== ultimaClave && !(confirma && estabaAbajo);
    const ultimo = lista.at(-1);
    if (huboNuevo && !estabaAbajo && ultimo && !esPropio(ultimo)) {
      const desde = lista.findIndex((m) => claveDeMensaje(m) === previo.clave);
      setLlegaron((n) => n + (desde < 0 ? 1 : lista.length - 1 - desde));
    } else {
      ol.scrollTop = ol.scrollHeight;
      pegadoAbajo.current = true;
      setArriba(false);
      setLlegaron(0);
      if (!huboNuevo) subirASinLeer(ol);
      if (huboNuevo && estabaAbajo && visible && !sinMovimiento()) {
        deslizar(ol, desplazamiento(previo.hueco, hueco(ol, fin, previo.clave), ol.clientHeight));
      }
    }
    ancla.current = { canal, clave: ultimaClave, hueco: hueco(ol, fin, ultimaClave), fresco };
  }, [ultimaClave, visible, canal, fresco]); // eslint-disable-line react-hooks/exhaustive-deps
  function subirASinLeer(ol) {
    const raya = ol.querySelector('.chat-sin-leer');
    if (!raya) return;
    const sube = ol.getBoundingClientRect().top + 24 - raya.getBoundingClientRect().top;
    if (sube > 0) { ol.scrollTop -= sube; medirLugar(ol); }
  }
  useLayoutEffect(() => {
    const ol = listaRef.current;
    if (!volvio || !ol) return;
    // La línea «Sin leer» que se agrega empuja el final: se vuelve a él primero.
    if (pegadoAbajo.current) ol.scrollTop = ol.scrollHeight;
    subirASinLeer(ol);
  }, [volvio]); // eslint-disable-line react-hooks/exhaustive-deps
  // Una reacción o una imagen que carga cambian el hueco sin mensaje nuevo:
  // se vuelve a medir en cada dibujo para que el próximo desplazamiento sea exacto.
  useLayoutEffect(() => {
    if (ancla.current?.clave === ultimaClave) ancla.current.hueco = hueco(listaRef.current, finRef.current, ultimaClave);
  });
  // «Ver mensajes anteriores»: lo que se estaba leyendo no se mueve de su
  // lugar. Safari no lo hace solo, así que se corrige aquí para todos.
  const antesDeTraer = useRef(null);
  const primeraClave = lista.length ? claveDeMensaje(lista[0]) : null;
  useLayoutEffect(() => {
    const ol = listaRef.current;
    if (ol && antesDeTraer.current != null) ol.scrollTop = ol.scrollHeight - antesDeTraer.current;
    antesDeTraer.current = null;
  }, [primeraClave]);
  const traerAnteriores = async () => {
    await masAntiguos(guardarLugar);
  };
  function guardarLugar() {
    const ol = listaRef.current;
    antesDeTraer.current = ol ? ol.scrollHeight - ol.scrollTop : null;
  }
  // Lo dirigido a quien lee cuenta como visto cuando estuvo en pantalla. Lo que
  // quedó fuera se anuncia arriba y conserva su número.
  const vistos = useRef(new Set());
  const [, setVistosN] = useState(0);
  const porVer = tipo === 'directo' || !fresco ? [] : (suyo?.porVer ?? []).filter((id) => !vistos.current.has(id));
  const revisarVistos = () => {
    const ol = listaRef.current;
    if (!ol || !mirando || !porVer.length) return;
    const caja = ol.getBoundingClientRect();
    const ahora = porVer.filter((id) => {
      const r = globoDe(id)?.getBoundingClientRect();
      const alto = r ? Math.min(r.bottom, caja.bottom) - Math.max(r.top, caja.top) : 0;
      return alto > 0 && alto >= Math.min(r.height, caja.height) * 0.6;
    });
    if (!ahora.length) return;
    ahora.forEach((id) => vistos.current.add(id));
    setVistosN((n) => n + 1);
    void marcarLeido(ahora);
  };
  useLayoutEffect(revisarVistos, [porVer.join(), ultimaClave, mirando, volvio]); // eslint-disable-line react-hooks/exhaustive-deps
  // Si ese aviso no llegó al servidor, se repite con la siguiente consulta.
  useEffect(() => {
    const sinConfirmar = (suyo?.porVer ?? []).filter((id) => vistos.current.has(id));
    if (sinConfirmar.length) void marcarLeido(sinConfirmar);
  }, [suyo, mirando]); // eslint-disable-line react-hooks/exhaustive-deps
  // Al desplazarse, solo cuenta lo que quedó a la vista al detenerse.
  const quieto = useRef(null);
  const revisar = useRef(revisarVistos);
  revisar.current = revisarVistos;
  useEffect(() => () => clearTimeout(quieto.current), []);
  function medirLugar(ol) {
    const falta = faltaParaElFinal(ol, finRef.current);
    pegadoAbajo.current = falta < 48;
    setArriba(falta > 160);
    if (falta < 48) setLlegaron(0);
  }
  const alDesplazarLista = (e) => {
    medirLugar(e.currentTarget);
    clearTimeout(quieto.current);
    quieto.current = setTimeout(() => revisar.current(), 150);
  };
  const irAlFinal = () => {
    const ol = listaRef.current;
    ol?.scrollTo({ top: ol.scrollHeight, behavior: sinMovimiento() ? 'auto' : 'smooth' });
  };

  // La pregunta que nadie contestó. Al aparecer le quita alto a la lista: si se
  // miraba el final, se sigue mirando.
  const [quitada, setQuitada] = useState(null);
  const sinRespuesta = suyo?.sinRespuesta && suyo.sinRespuesta.id !== quitada ? suyo.sinRespuesta : null;
  const quitarPregunta = async (id) => {
    setQuitada(id);
    const r = await chat.quitarPregunta(id);
    if (!r.ok) { setQuitada(null); return; }
    void cargarEstado();
  };
  useEffect(() => {
    const ol = listaRef.current;
    if (!ol || !globalThis.ResizeObserver) return undefined;
    const vigia = new ResizeObserver(() => { if (pegadoAbajo.current) ol.scrollTop = ol.scrollHeight; });
    vigia.observe(ol);
    return () => vigia.disconnect();
  }, []);

  const grupos = useMemo(() => agruparMensajes(lista, { corte: sinLeer }), [lista, sinLeer]);
  // Si el original citado se borró después, la cita lo dice aunque la respuesta se cargó antes.
  const porId = useMemo(() => new Map(lista.map((m) => [m.id, m])), [lista]);
  const citaBorrada = (cita) => Boolean(cita?.borrado || porId.get(cita?.id)?.borradoEn);

  const conPersonas = Boolean(recordar?.filas?.length);
  const largo = recordar ? (conPersonas ? Math.max(texto.trim().length, 1) : 0) : texto.trim().length;
  const demasiadoLargo = largo > MAX_TEXTO_CHAT;
  const mandar = async () => {
    if (!largo || demasiadoLargo || enviando) return;
    if (editando) {
      // Si no se pudo, lo corregido sigue en el cuadro con el motivo debajo.
      if (await editar(editando.m.id, textoConPiezas(texto, piezas))) dejarDeEditar();
      return;
    }
    if (recordar) { await mandarRecordatorio(); return; }
    const opciones = { ...(respondiendo ? { respondeA: respondiendo.id } : {}), ...(marca ? { marca, ...(marca === 'urgente' ? { urgente: true } : {}) } : {}) };
    // El cuadro se vacía en cuanto el mensaje sube a la conversación; si el
    // envío falla, lo escrito vuelve al cuadro.
    const antes = { texto, piezas, respondiendo, marca };
    const limpiar = () => { setTexto(''); setPiezas([]); setCursor(0); setRespondiendo(null); setMarca(null); setCorte(null); };
    const ok = await enviar(textoConPiezas(texto, piezas), opciones, { cita: respondiendo, alEnviar: limpiar });
    // Solo si no se empezó a escribir otro mensaje mientras tanto: lo nuevo no se pisa.
    if (!ok && !textoActual.current.trim()) { setTexto(antes.texto); setPiezas(antes.piezas); setRespondiendo(antes.respondiendo); setMarca(antes.marca); }
  };

  const mandarRecordatorio = async () => {
    const saludo = textoConPiezas(texto, piezas);
    const final = textoDelEditor({ saludo, fecha: recordar.fecha, fechaEtiqueta: recordar.fecha ? fmtCorto(recordar.fecha) : null, filas: recordar.filas });
    const opciones = { ...(respondiendo ? { respondeA: respondiendo.id } : {}), ...(marca ? { marca } : {}) };
    const ok = await enviar(final, opciones, { cita: respondiendo });
    if (ok) { setTexto(''); setPiezas([]); setCursor(0); setRespondiendo(null); setMarca(null); setRecordar(null); }
  };

  return (
    <div className="chat-conv">
      <SinRespuesta pregunta={sinRespuesta} estado={estado} onIr={irAMensaje} onQuitar={quitarPregunta} />
      <ol ref={listaRef} onScroll={alDesplazarLista} className="chat-mensajes" aria-live="polite" aria-label={`Mensajes de ${nombre}`}>
        {hayMas && <li className="chat-mas"><Button label="Ver mensajes anteriores" variant="ghost" size="sm" onClick={traerAnteriores} /></li>}
        {cargado && !lista.length && (
          <li className="chat-vacio">
            <AvatarCanal canal={{ id: canal, tipo, nombre, proyectoId }} estado={null} cara={cara} tamano="grande" />
            <strong>{nombre}</strong>
            <span>{tipo === 'directo' ? 'Escribe el primer mensaje: solo lo leen ustedes.' : 'Todavía no hay mensajes aquí.'}</span>
          </li>
        )}
        {grupos.map((grupo, i) => {
          const primero = grupo.mensajes[0];
          const propio = esPropio(primero);
          const autor = nombreDeAutor(primero, estado);
          const dia = diaDeMensaje(primero.en);
          const nuevoDia = i === 0 || diaDeMensaje(grupos[i - 1].mensajes[0].en) !== dia;
          const marcaDia = [
            nuevoDia && <li key={`dia-${dia}`} className="chat-dia"><span>{etiquetaDeDia(dia, hoyDelChat())}</span></li>,
            sinLeer && primero.id === sinLeer && <li key="sin-leer" className="chat-sin-leer"><span>Sin leer</span></li>,
          ];
          if (grupo.aviso) {
            return [
              marcaDia,
              primero.entrega ? (
              <li key={`entrega-${primero.entrega.id}-${primero.entrega.pasos[0].mensaje}`} className="chat-aviso chat-aviso--entrega" data-mensaje-id={primero.id} data-clave={claveDeMensaje(primero)}>
                <LineaEntrega
                  entrega={primero.entrega}
                  canal={canal}
                  estado={estado}
                  reaccionesDe={(id) => {
                    const m = porIdDeTodos.get(id);
                    return m?.reacciones?.length ? <Reacciones reacciones={m.reacciones} estado={estado} onAlternar={(e) => reaccionar(m.id, e)} /> : null;
                  }}
                >
                  <SelectorEmoji etiqueta="Reaccionar" rapidas marcadas={misReacciones(primero, estado)} onElegir={(e) => reaccionar(primero.id, e)} alignment="center" className="chat-aviso-reaccionar">
                    <IconReaccionar size={13} aria-hidden="true" />
                  </SelectorEmoji>
                </LineaEntrega>
                {primero.reacciones?.length > 0 && <Reacciones reacciones={primero.reacciones} estado={estado} onAlternar={(e) => reaccionar(primero.id, e)} />}
              </li>
              ) : (
              <li key={claveDeMensaje(primero)} className="chat-aviso" data-mensaje-id={primero.id} data-clave={claveDeMensaje(primero)}>
                <IconHistorial size={14} aria-hidden="true" />
                {/* Una sola celda: el texto y, debajo, sus archivos (no columnas sueltas). */}
                <div className="chat-aviso-cuerpo"><TextoMensaje texto={primero.texto} canal={canal} mensaje={primero} /></div>
                <time className="tnum" dateTime={primero.en}>{horaDeMensaje(primero.en)}</time>
                {primero.reacciones?.length > 0 && <Reacciones reacciones={primero.reacciones} estado={estado} onAlternar={(e) => reaccionar(primero.id, e)} />}
                <SelectorEmoji etiqueta="Reaccionar" rapidas marcadas={misReacciones(primero, estado)} onElegir={(e) => reaccionar(primero.id, e)} alignment="center" className="chat-aviso-reaccionar">
                  <IconReaccionar size={13} aria-hidden="true" />
                </SelectorEmoji>
              </li>
              ),
            ];
          }
          return [
            marcaDia,
            <li key={claveDeMensaje(primero)} className="chat-grupo-msj" data-propio={propio ? '' : undefined}>
              {!propio && tipo !== 'directo' && <Avatar nombre={autor} clave={claveDeAvatar({ autorId: primero.autorId })} tamano="chica" />}
              <div className="chat-globos">
                <p className="chat-globos-cabeza">
                  {!propio && tipo !== 'directo' && <strong>{autor}</strong>}
                  <time className="tnum" dateTime={primero.en}>{horaDeMensaje(primero.en)}</time>
                </p>
                {grupo.mensajes.map((m) => (
                  <Fragment key={claveDeMensaje(m)}>
                  <Globo
                    m={m}
                    recien={recientes.has(claveDeMensaje(m))}
                    propio={propio}
                    canal={canal}
                    estado={estado}
                    respuestas={respuestas.get(m.id)}
                    menuAbierto={menuDe === m.id}
                    onMenu={(abrir) => setMenuDe(abrir ? m.id : null)}
                    onIr={irAMensaje}
                    citaBorrada={citaBorrada}
                    onResponderEstado={responderEstado}
                    onReaccionar={(e) => reaccionar(m.id, e)}
                    onConfirmar={() => confirmar(m.id)}
                    onReavisar={propio ? () => reavisar(m.id) : null}
                    onResponder={() => responderA(m)}
                    onObservacion={observacionPosible(m, { canal }).error ? null : () => guardarObservacion(m.id)}
                    onEditar={propio && !sePuedeEditar(m).error ? () => editarMensaje(m) : null}
                    onBorrar={() => { if (editando?.m.id === m.id) dejarDeEditar(); void borrar(m.id); }}
                  />
                  {m.fallo && <NoEnviado fallo={m.fallo} onReintentar={() => reintentar(m.id)} onBorrar={() => descartar(m.id)} />}
                  </Fragment>
                ))}
              </div>
            </li>,
          ];
        })}
        <li ref={finRef} aria-hidden="true" className="chat-fin" />
      </ol>
      <ParaTi cuantos={mirando ? porVer.length : 0} onIr={() => irAMensaje(porVer[0])} />
      {arriba && (
        <button type="button" className="chat-al-final" data-nuevos={llegaron || undefined} onClick={irAlFinal} aria-label={llegaron ? `Ir al final, ${llegaron} sin leer` : 'Ir al final'}>
          {llegaron > 0 && <span className="tnum">{llegaron === 1 ? '1 nuevo' : `${llegaron} nuevos`}</span>}
          <IconAlFinal size={18} aria-hidden="true" />
        </button>
      )}
      <div className="chat-escribir" data-marca={marca ?? undefined} data-recordando={recordar ? '' : undefined}>
        <SobreElCuadro
          mensaje={editando?.m ?? respondiendo}
          Icono={editando ? IconEditar : IconResponder}
          titulo={editando ? 'Editar mensaje' : respondiendo ? `Respondes a ${nombreDeAutor(respondiendo, estado)}` : ''}
          cita={!editando && respondiendo ? textoLegible(respondiendo.texto) : null}
          quitar={editando ? 'Dejar de editar' : 'No responder'}
          onQuitar={editando ? dejarDeEditar : () => setRespondiendo(null)}
        />
        {menuAbierto && (
          <MenuPiezas
            disparador={comando ? '/' : enCurso.disparador}
            consulta={comando ? comando.slice(1) : enCurso.consulta}
            opciones={opciones}
            elegida={Math.min(elegida, opciones.length - 1)}
            proyectos={data?.proyectos}
            proyectoAbierto={proyectoAbierto}
            onElegir={elegir}
            onAbrir={abrirProyecto}
            onVolver={volverAProyectos}
            onSenalar={setElegida}
          />
        )}
        <div className="chat-caja">
        {recordar && (
          <EditorRecordatorio
            valor={recordar}
            onCambio={setRecordar}
            onQuitar={() => setRecordar(null)}
            personas={estado.personas ?? []}
            proyectos={data?.proyectos ?? []}
            micros={data?.micros ?? []}
            hoy={hoy}
            feriados={feriadosSet(data)}
          />
        )}
        <EspejoEmojis texto={texto} piezas={piezas} ofrecida={ofrecida}>
        <TextArea
          label="Mensaje"
          isLabelHidden
          placeholder={recordar ? 'Agrega un saludo (opcional)' : 'Escribe un mensaje'}
          value={texto}
          rows={1}
          onChange={(valor) => {
            // «/recordar » escrito a mano abre el editor igual que elegirlo.
            if (!recordar && COMANDO_RECORDAR.test(valor) && /^\s*\/recordar\s/i.test(valor)) { abrirRecordar(valor.replace(COMANDO_RECORDAR, '')); return; }
            setTexto(valor); setMenuCerrado(false); setElegida(0);
          }}
          onKeyUp={seguirCursor}
          onClick={seguirCursor}
          onInput={seguirCursor}
          onFocus={(e) => { campoRef.current = e.target; }}
          status={demasiadoLargo ? { type: 'error', message: `Máximo ${MAX_TEXTO_CHAT} caracteres. Este tiene ${largo}.` } : aviso ? { type: avisoBien ? 'success' : 'error', message: aviso } : undefined}
          onKeyDown={(evento) => {
            if (menuAbierto) {
              if ((evento.key === 'ArrowDown' || evento.key === 'ArrowUp') && opciones.length) {
                evento.preventDefault();
                setElegida((i) => (i + (evento.key === 'ArrowDown' ? 1 : -1) + opciones.length) % opciones.length);
                return;
              }
              const actual = opciones[Math.min(elegida, opciones.length - 1)];
              if ((evento.key === 'Enter' || evento.key === 'Tab') && !evento.nativeEvent?.isComposing && actual) {
                evento.preventDefault();
                elegir(actual);
                return;
              }
              // → abre el proyecto señalado; ← (o borrar sin nada escrito) vuelve a la lista de proyectos.
              if (evento.key === 'ArrowRight' && actual?.abre && !dentroDeActivo) { evento.preventDefault(); abrirProyecto(actual.valor); return; }
              if (dentroDeActivo && (evento.key === 'ArrowLeft' || (evento.key === 'Backspace' && !enCurso?.consulta))) { evento.preventDefault(); volverAProyectos(); return; }
              if (evento.key === 'Escape') { evento.preventDefault(); setMenuCerrado(true); return; }
            }
            if (ofrecida && evento.key === 'Tab' && !evento.shiftKey) { evento.preventDefault(); aceptarLeida(); return; }
            if (ofrecida && evento.key === 'Escape') { evento.preventDefault(); encoger(botonOfrecida()); setDejada(claveLeida); return; }
            if (evento.key === 'Escape' && editando) { evento.preventDefault(); dejarDeEditar(); return; }
            if (evento.key === 'Escape' && respondiendo) { evento.preventDefault(); setRespondiendo(null); return; }
            // Una cápsula se borra entera, como en el editor de notas.
            if ((evento.key === 'Backspace' || evento.key === 'Delete') && !evento.altKey && !evento.metaKey && !evento.ctrlKey) {
              const campo = evento.target;
              if (campo.selectionStart === campo.selectionEnd) {
                const r = borrarPiezaEntera(texto, piezas, campo.selectionStart, evento.key);
                if (r) {
                  evento.preventDefault();
                  setTexto(r.texto);
                  setCursor(r.cursor);
                  requestAnimationFrame(() => campo.setSelectionRange(r.cursor, r.cursor));
                  return;
                }
              }
            }
            if (evento.key === 'Enter' && !evento.shiftKey && !evento.nativeEvent?.isComposing) { evento.preventDefault(); void mandar(); }
          }}
        />
        </EspejoEmojis>
        {/* La barra vive dentro de la caja, como en el editor de notas: cada
            signo es también un botón que abre su lista. */}
        <div className="chat-caja-barra">
          <SelectorEmoji etiqueta="Poner un emoji" onElegir={ponerEmoji} quedaAbierto className="chat-accion chat-poner-emoji" alignment="start">
            <IconEmoji size={16} aria-hidden="true" />
          </SelectorEmoji>
          {!editando && <MarcaMensaje marca={marca} onMarca={setMarca} />}
          <span className="chat-caja-separa" aria-hidden="true" />
          {ofrecida && <Ofrecida opcion={ofrecida.opcion} key={claveLeida} estado={estado} proyectos={data?.proyectos} onPoner={aceptarLeida} />}
          {!ofrecida && SIGNOS.filter(([signo]) => !editando || signo !== '/').map(([signo, nombre, ayuda]) => (
            <button key={signo} type="button" className="chat-signo" title={ayuda} aria-label={ayuda} onMouseDown={(e) => e.preventDefault()} onClick={() => ponerSigno(signo)}>
              <kbd aria-hidden="true">{signo}</kbd><span aria-hidden="true">{nombre}</span>
            </button>
          ))}
          <IconButton className="chat-enviar" label={enviando ? 'Enviando…' : editando ? 'Guardar cambios' : recordar ? 'Enviar recordatorio' : 'Enviar'} Icon={editando ? IconHecha : IconEnviar} onClick={mandar} disabled={!largo || demasiadoLargo || enviando} />
        </div>
        </div>
      </div>
    </div>
  );
}

// Sobre el cuadro: el mensaje que se responde o se edita. Sube desde el cuadro y,
// al quitarlo, baja por donde entró.
function SobreElCuadro({ mensaje, Icono, titulo, cita = null, quitar, onQuitar }) {
  const montado = useMontadoAlSalir(Boolean(mensaje), 200);
  const ultimo = useRef(null);
  if (mensaje) ultimo.current = { mensaje, Icono, titulo, cita };
  if (!montado || !ultimo.current) return null;
  const u = ultimo.current;
  return (
    <div className="chat-respondiendo" key={u.mensaje.id} data-sale={mensaje ? undefined : ''} inert={mensaje ? undefined : true}>
      <u.Icono size={14} aria-hidden="true" />
      <p><strong>{u.titulo}</strong>{u.cita && <span>{u.cita}</span>}</p>
      <button type="button" className="chat-accion" aria-label={quitar} onClick={onQuitar}><IconCerrar size={14} aria-hidden="true" /></button>
    </div>
  );
}

// Lo que se reconoció al escribir: con Tab (o tocándolo) queda como pieza.
function Ofrecida({ opcion, estado, proyectos, onPoner }) {
  const proyecto = opcion.proyectoId ? proyectos?.find((p) => p.id === opcion.proyectoId) : null;
  const Icono = opcion.clase === 'fecha' ? IconCalendario : IconEntregable;
  return (
    <button
      type="button"
      className="chat-ofrecida"
      data-clase={opcion.clase}
      style={proyecto?.color ? { '--p-color': colorPintado(proyecto.color) } : undefined}
      aria-label={`Nombrar ${opcion.completa}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPoner}
    >
      {opcion.clase === 'persona'
        ? <Avatar nombre={opcion.completa} clave={opcion.valor} tamano="mini" />
        : <Icono size={14} aria-hidden="true" />}
      <span>{opcion.completa}</span>
      <kbd aria-hidden="true">Tab</kbd>
    </button>
  );
}

const misReacciones = (m, estado) => {
  const mia = estado?.yo?.claveVisible;
  return mia ? (m.reacciones ?? []).filter((r) => r.quienes.includes(mia)).map((r) => r.emoji) : [];
};

// Las reacciones bajo un mensaje: el emoji y cuántos; la tuya resaltada.
// Tocar una pone o quita la tuya; al pasar encima dice quiénes.
function Reacciones({ reacciones, estado, onAlternar }) {
  const mia = estado?.yo?.claveVisible;
  return (
    <span className="chat-reacciones" role="group" aria-label="Reacciones">
      {reacciones.map((r) => {
        const quienes = nombresDeReaccion(r, estado);
        const propia = Boolean(mia) && r.quienes.includes(mia);
        return (
          <button
            key={r.emoji}
            type="button"
            className="chat-reaccion"
            aria-pressed={propia}
            title={quienes}
            aria-label={`${r.emoji} ${r.quienes.length}: ${quienes}. ${propia ? 'Quitar la tuya' : 'Sumar la tuya'}`}
            onClick={() => onAlternar(r.emoji)}
          >
            <span className="chat-reaccion-emoji" aria-hidden="true"><Emoji e={r.emoji} /></span>
            {r.quienes.length > 1 && <span className="tnum chat-reaccion-cifra" aria-hidden="true">{r.quienes.length}</span>}
          </button>
        );
      })}
    </span>
  );
}

// El mensaje que no salió, debajo de su globo. El motivo se dice cuando el
// servidor lo rechazó; sin conexión, basta con «No enviado».
function NoEnviado({ fallo, onReintentar, onBorrar }) {
  return (
    <div className="chat-no-enviado">
      <div>
        <span className="chat-no-enviado-estado" role="status"><IconAlerta size={13} aria-hidden="true" />No enviado</span>
        <button type="button" onClick={onReintentar}>Reintentar</button>
        <button type="button" onClick={onBorrar}>Borrar</button>
      </div>
      {fallo.rechazo && fallo.error && <p>{fallo.error}</p>}
    </div>
  );
}

// Un globo: el mensaje con su cita, reacciones y el menú de acciones («⋯» en la
// pantalla ancha; mantener presionado en el celular).
function Globo({ m, recien = false, propio, canal, estado, respuestas, citaBorrada, menuAbierto, onMenu, onIr, onResponderEstado, onReaccionar, onConfirmar, onReavisar, onResponder, onObservacion, onEditar, onBorrar }) {
  const { presionando, manejadores } = usePresionLarga(() => onMenu(true), !m.borradoEn && !m.provisional);
  const copiar = m.texto && globalThis.navigator?.clipboard
    ? () => { void globalThis.navigator.clipboard.writeText(textoLegible(m.texto)).catch(() => {}); }
    : null;
  return (
    <div
      className="chat-globo"
      tabIndex={-1}
      data-mensaje-id={m.id}
      data-clave={claveDeMensaje(m)}
      data-borrado={m.borradoEn ? '' : undefined}
      data-marca={marcaDeMensaje(m) ?? undefined}
      data-recordatorio={m.recordatorio && !m.borradoEn ? '' : undefined}
      data-presionando={presionando || menuAbierto ? '' : undefined}
      data-recien-agregado={recien ? '' : undefined}
      data-provisional={m.provisional ? '' : undefined}
      aria-busy={m.provisional && !m.fallo ? 'true' : undefined}
      {...manejadores}
    >
      {!m.borradoEn && <EtiquetaMarca marca={marcaDeMensaje(m)} />}
      {!m.borradoEn && m.recordatorio && <EtiquetaRecordatorio />}
      {m.respondeA && (
        <button type="button" className="chat-cita" onClick={() => onIr(m.respondeA.id)} aria-label={`Responde a ${nombreDeAutor(m.respondeA, estado)}`}>
          <strong>{nombreDeAutor(m.respondeA, estado)}</strong>
          <span>{citaBorrada(m.respondeA) ? 'Mensaje borrado' : textoLegible(m.respondeA.texto)}</span>
        </button>
      )}
      {m.borradoEn ? <p>Mensaje borrado</p> : <TextoMensaje texto={m.texto} canal={canal} mensaje={m} respuestas={respuestas} onResponderEstado={onResponderEstado} />}
      {m.editadoEn && <span className="chat-editado">Editado</span>}
      {!m.borradoEn && m.recordatorio && <RecordatorioMensaje mensaje={m} estado={estado} onConfirmar={onConfirmar} onReavisar={onReavisar} />}
      {m.observacion && <span className="chat-observacion-marca"><IconObservacion size={12} aria-hidden="true" />{etiquetaDeObservacion(m.observacion)}</span>}
      {!m.borradoEn && m.reacciones?.length > 0 && (
        <Reacciones reacciones={m.reacciones} estado={estado} onAlternar={onReaccionar} />
      )}
      {!m.borradoEn && !m.provisional && (
        // Pantalla ancha: al pasar el puntero, los botones aparecen al lado del
        // globo y se quedan un momento al salir, para alcanzarlos sin apuro.
        <span className="chat-globo-acciones" role="toolbar" aria-label="Acciones del mensaje">
          <SelectorEmoji etiqueta="Reaccionar" rapidas marcadas={misReacciones(m, estado)} onElegir={onReaccionar} alignment={propio ? 'end' : 'start'}>
            <IconReaccionar size={15} aria-hidden="true" />
          </SelectorEmoji>
          <button type="button" onClick={onResponder} aria-label="Responder" title="Responder"><IconResponder size={15} aria-hidden="true" /></button>
          {onObservacion && <button type="button" onClick={onObservacion} aria-label="Guardar como observación del proyecto" title="Guardar como observación"><IconObservacion size={15} aria-hidden="true" /></button>}
          {onEditar && <button type="button" onClick={onEditar} aria-label="Editar" title="Editar"><IconEditar size={15} aria-hidden="true" /></button>}
          {copiar && <button type="button" onClick={copiar} aria-label="Copiar texto" title="Copiar texto"><IconCopiar size={15} aria-hidden="true" /></button>}
          {propio && <button type="button" data-peligro="" onClick={onBorrar} aria-label="Borrar" title="Borrar"><IconEliminar size={15} aria-hidden="true" /></button>}
        </span>
      )}
      {!m.borradoEn && !m.provisional && (
        <MenuMensaje
          abierto={menuAbierto}
          onAbierto={onMenu}
          propio={propio}
          marcadas={misReacciones(m, estado)}
          onReaccionar={onReaccionar}
          onResponder={onResponder}
          onObservacion={onObservacion}
          onEditar={onEditar}
          onCopiar={copiar}
          onBorrar={onBorrar}
        />
      )}
    </div>
  );
}
