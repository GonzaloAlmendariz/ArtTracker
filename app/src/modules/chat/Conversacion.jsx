// Una conversación del chat: los mensajes como globos (los tuyos a la
// derecha, los demás a la izquierda con sus iniciales) y el cuadro para
// escribir abajo. La usan la página del chat, las ventanas de abajo en la
// pantalla ancha y la pantalla completa del celular.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { IconButton } from '../../components/ui.jsx';
import { IconCerrar, IconCopiar, IconEliminar, IconEmoji, IconEnviar, IconHistorial, IconObservacion, IconReaccionar, IconResponder } from '../../lib/icons.js';
import { hoyISO } from '../../lib/domain.js';
import { agruparMensajes, claveDeMensaje, diaDeMensaje, etiquetaDeDia, horaDeMensaje, nombreDeAutor, MAX_TEXTO_CHAT } from '../../lib/chat.js';
import { borrarPiezaEntera, consultaEnCurso, contextoDePiezas, opcionesDePieza, ponerPieza, textoConPiezas, textoLegible } from '../../lib/chat-piezas.js';
import { guardarBorrador, leerBorrador } from '../../lib/borrador.js';
import { useStore } from '../../lib/store.jsx';
import { useChat, useConversacion } from './chat-contexto.jsx';
import { respuestasPorPregunta } from '../../lib/chat-estado.js';
import { useRecienAgregados } from '../../lib/use-recien-agregados.js';
import { deslizar, desplazamiento, hueco } from '../../lib/deslizar-mensajes.js';
import { etiquetaDeObservacion, observacionPosible } from '../../lib/chat-observacion.js';
import TextoMensaje from './TextoMensaje.jsx';
import Avatar, { AvatarCanal, Iniciales } from './Avatar.jsx';
import { claveDeAvatar } from '../../lib/avatar-pixeles.js';
import { nombresDeReaccion } from '../../lib/chat-reacciones.js';
import SelectorEmoji from './SelectorEmoji.jsx';
import Emoji from './Emoji.jsx';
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
  ['/', 'Pendiente', 'Dejar un pendiente, un recordatorio o un estado (/)'],
];

const COMANDOS = [
  { comando: 'tarea', visible: '/tarea', detalle: 'Deja un pendiente: qué hay que hacer, @ quién y $ para cuándo' },
  { comando: 'recordar', visible: '/recordar', detalle: 'Recuerda algo: @ a quién, # qué y $ para cuándo' },
  { comando: 'estado', visible: '/estado', detalle: 'Pregunta cómo va el proyecto a quien lo tiene a cargo' },
];

export { Iniciales };

// La clave lleva quién escribe: en un mismo navegador, otra persona que entra
// no ve ni envía lo que dejó la anterior.
export const claveBorradorChat = (canal, quien) => `arttracker:borrador-chat:${quien ?? 'yo'}:${canal}`;

export default function Conversacion({ canal, tipo, nombre, cara = null, visible = true, compacta = false, autoFoco = false }) {
  const { estado } = useChat();
  const { lista, cargado, hayMas, enviar, borrar, masAntiguos, responderEstado, guardarObservacion, reaccionar, confirmar, enviando, aviso } = useConversacion(canal, { visible });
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
  const [menuDe, setMenuDe] = useState(null);
  // «/recordar» abre su editor sobre el cuadro (null: cerrado).
  const [recordar, setRecordar] = useState(null);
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
    setMarca(null);
  }, [canal, quien]);
  useEffect(() => {
    // La primera vuelta tras cambiar de conversación (o de persona) todavía
    // trae el texto anterior: no se guarda con la clave nueva.
    if (cargando.current === `${quien}:${canal}`) { cargando.current = null; return; }
    if (canal) guardarBorrador(claveBorradorChat(canal, quien), { texto, piezas, ...(recordar ? { recordar } : {}) }, { campos: ['texto', 'recordar'] });
  }, [canal, quien, texto, piezas, recordar]);
  const listaRef = useRef(null);

  // Responder: cita el mensaje arriba del cuadro y lleva el foco a escribir.
  const responderA = (m) => {
    setRespondiendo(m);
    requestAnimationFrame(() => (campoRef.current ?? listaRef.current?.closest('.chat-conv')?.querySelector('textarea'))?.focus());
  };
  // Tocar una cita lleva al mensaje original y lo señala un momento.
  const irAMensaje = (id) => {
    const el = listaRef.current?.querySelector(`[data-mensaje-id="${CSS.escape(id)}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.setAttribute('data-senalado', '');
    setTimeout(() => el.removeAttribute('data-senalado'), 1600);
  };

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
    ? opcionesDePieza(enCurso.disparador, enCurso.consulta, { personas: estado.personas, proyectos: data?.proyectos, hoy, proyectoId, dentroDe: dentroDeActivo, contexto: contextoDePiezas(texto, piezas) })
    : []), [comando, enCurso?.disparador, enCurso?.consulta, estado.personas, data?.proyectos, hoy, proyectoId, dentroDeActivo, piezas]); // eslint-disable-line react-hooks/exhaustive-deps
  const proyectoAbierto = dentroDeActivo ? data?.proyectos?.find((p) => p.id === dentroDeActivo) ?? null : null;
  const menuAbierto = opciones.length > 0 || Boolean(proyectoAbierto);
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
    const r = ponerPieza(texto, enCurso, opcion);
    setTexto(r.texto);
    setPiezas((previas) => [...previas, r.pieza]);
    setCursor(r.cursor);
    setElegida(0);
    setDentroDe(null);
    requestAnimationFrame(() => {
      const campo = campoRef.current;
      if (campo) { campo.focus(); campo.setSelectionRange(r.cursor, r.cursor); }
    });
  };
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
  // Al abrir, salta al final. Con cada mensaje nuevo la lista queda pegada al
  // fondo y lo anterior sube con fluidez (lib/deslizar-mensajes.js), si se
  // estaba mirando el final; el globo nuevo trae su propia entrada.
  const ancla = useRef(null); // { canal, clave, hueco }
  const pegadoAbajo = useRef(true);
  useLayoutEffect(() => {
    const ol = listaRef.current;
    const fin = finRef.current;
    if (!ol || !fin) return;
    const previo = ancla.current;
    const mismoCanal = previo?.canal === canal;
    const huboNuevo = mismoCanal && previo.clave != null && previo.clave !== ultimaClave;
    const estabaAbajo = pegadoAbajo.current;
    ol.scrollTop = ol.scrollHeight;
    if (huboNuevo && estabaAbajo && visible && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      deslizar(ol, desplazamiento(previo.hueco, hueco(ol, fin, previo.clave), ol.clientHeight));
    }
    pegadoAbajo.current = true;
    ancla.current = { canal, clave: ultimaClave, hueco: hueco(ol, fin, ultimaClave) };
  }, [ultimaClave, visible, canal]);
  // Una reacción o una imagen que carga cambian el hueco sin mensaje nuevo:
  // se vuelve a medir en cada dibujo para que el próximo desplazamiento sea exacto.
  useLayoutEffect(() => {
    if (ancla.current?.clave === ultimaClave) ancla.current.hueco = hueco(listaRef.current, finRef.current, ultimaClave);
  });
  // Si se sube a leer lo anterior, el próximo mensaje no anima la lista.
  const alDesplazarLista = (e) => {
    const ol = e.currentTarget;
    pegadoAbajo.current = ol.scrollHeight - ol.scrollTop - ol.clientHeight < 48;
  };

  const grupos = useMemo(() => agruparMensajes(lista), [lista]);
  // Si el original citado se borró después, la cita lo dice aunque la respuesta se cargó antes.
  const porId = useMemo(() => new Map(lista.map((m) => [m.id, m])), [lista]);
  const citaBorrada = (cita) => Boolean(cita?.borrado || porId.get(cita?.id)?.borradoEn);
  const esPropio = (m) => Boolean(estado.yo) && (m.autorId ? m.autorId === estado.yo.personaId : !estado.yo.personaId && m.autorNombre === estado.yo.nombre);

  const conPersonas = Boolean(recordar?.filas?.length);
  const largo = recordar ? (conPersonas ? Math.max(texto.trim().length, 1) : 0) : texto.trim().length;
  const demasiadoLargo = largo > MAX_TEXTO_CHAT;
  const mandar = async () => {
    if (!largo || demasiadoLargo || enviando) return;
    if (recordar) { await mandarRecordatorio(); return; }
    const opciones = { ...(respondiendo ? { respondeA: respondiendo.id } : {}), ...(marca ? { marca, ...(marca === 'urgente' ? { urgente: true } : {}) } : {}) };
    // El cuadro se vacía en cuanto el mensaje sube a la conversación; si el
    // envío falla, lo escrito vuelve al cuadro.
    const antes = { texto, piezas, respondiendo, marca };
    const limpiar = () => { setTexto(''); setPiezas([]); setCursor(0); setRespondiendo(null); setMarca(null); };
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
    <div className="chat-conv" data-compacta={compacta ? '' : undefined}>
      <ol ref={listaRef} onScroll={alDesplazarLista} className="chat-mensajes" aria-live="polite" aria-label={`Mensajes de ${nombre}`}>
        {hayMas && <li className="chat-mas"><Button label="Ver mensajes anteriores" variant="ghost" size="sm" onClick={masAntiguos} /></li>}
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
          const marcaDia = nuevoDia && <li key={`dia-${dia}`} className="chat-dia"><span>{etiquetaDeDia(dia, hoy)}</span></li>;
          if (grupo.aviso) {
            return [
              marcaDia,
              <li key={claveDeMensaje(primero)} className="chat-aviso" data-mensaje-id={primero.id} data-clave={claveDeMensaje(primero)}>
                <IconHistorial size={14} aria-hidden="true" />
                {/* Una sola celda: el texto y, debajo, sus archivos (no columnas sueltas). */}
                <div className="chat-aviso-cuerpo"><TextoMensaje texto={primero.texto} canal={canal} mensaje={primero} /></div>
                <time className="tnum" dateTime={primero.en}>{horaDeMensaje(primero.en)}</time>
                {primero.reacciones?.length > 0 && <Reacciones reacciones={primero.reacciones} estado={estado} onAlternar={(e) => reaccionar(primero.id, e)} />}
                <SelectorEmoji etiqueta="Reaccionar" rapidas marcadas={misReacciones(primero, estado)} onElegir={(e) => reaccionar(primero.id, e)} alignment="center" className="chat-aviso-reaccionar">
                  <IconReaccionar size={13} aria-hidden="true" />
                </SelectorEmoji>
              </li>,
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
                  <Globo
                    key={claveDeMensaje(m)}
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
                    onResponder={() => responderA(m)}
                    onObservacion={observacionPosible(m, { canal }).error ? null : () => guardarObservacion(m.id)}
                    onBorrar={() => borrar(m.id)}
                  />
                ))}
              </div>
            </li>,
          ];
        })}
        <li ref={finRef} aria-hidden="true" className="chat-fin" />
      </ol>
      <div className="chat-escribir" data-marca={marca ?? undefined} data-recordando={recordar ? '' : undefined}>
        {respondiendo && (
          <div className="chat-respondiendo">
            <IconResponder size={14} aria-hidden="true" />
            <p><strong>Respondes a {nombreDeAutor(respondiendo, estado)}</strong><span>{textoLegible(respondiendo.texto)}</span></p>
            <button type="button" className="chat-accion" aria-label="No responder" onClick={() => setRespondiendo(null)}><IconCerrar size={14} aria-hidden="true" /></button>
          </div>
        )}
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
            hoy={hoy}
            feriados={feriadosSet(data)}
          />
        )}
        <EspejoEmojis texto={texto} piezas={piezas}>
        <TextArea
          label="Mensaje"
          isLabelHidden
          placeholder={recordar ? 'Agrega un saludo (opcional)' : 'Escribe un mensaje'}
          value={texto}
          rows={1}
          autoFocus={autoFoco}
          onChange={(valor) => {
            // «/recordar » escrito a mano abre el editor igual que elegirlo.
            if (!recordar && COMANDO_RECORDAR.test(valor) && /^\s*\/recordar\s/i.test(valor)) { abrirRecordar(valor.replace(COMANDO_RECORDAR, '')); return; }
            setTexto(valor); setMenuCerrado(false); setElegida(0);
          }}
          onKeyUp={seguirCursor}
          onClick={seguirCursor}
          onInput={seguirCursor}
          onFocus={(e) => { campoRef.current = e.target; }}
          status={demasiadoLargo ? { type: 'error', message: `Máximo ${MAX_TEXTO_CHAT} caracteres; tiene ${largo}.` } : aviso ? { type: 'error', message: aviso } : undefined}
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
          <MarcaMensaje marca={marca} onMarca={setMarca} />
          <span className="chat-caja-separa" aria-hidden="true" />
          {SIGNOS.map(([signo, nombre, ayuda]) => (
            <button key={signo} type="button" className="chat-signo" title={ayuda} aria-label={ayuda} onMouseDown={(e) => e.preventDefault()} onClick={() => ponerSigno(signo)}>
              <kbd aria-hidden="true">{signo}</kbd><span aria-hidden="true">{nombre}</span>
            </button>
          ))}
          <IconButton className="chat-enviar" label={enviando ? 'Enviando…' : recordar ? 'Enviar recordatorio' : 'Enviar'} Icon={IconEnviar} onClick={mandar} disabled={!largo || demasiadoLargo || enviando} />
        </div>
        </div>
      </div>
    </div>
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

// Un globo: el mensaje con su cita, reacciones y el menú de acciones («⋯» en la
// pantalla ancha; mantener presionado en el celular).
function Globo({ m, recien = false, propio, canal, estado, respuestas, citaBorrada, menuAbierto, onMenu, onIr, onResponderEstado, onReaccionar, onConfirmar, onResponder, onObservacion, onBorrar }) {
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
      aria-busy={m.provisional ? 'true' : undefined}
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
      {!m.borradoEn && m.recordatorio && <RecordatorioMensaje recordatorio={m.recordatorio} estado={estado} onConfirmar={onConfirmar} />}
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
          onCopiar={copiar}
          onBorrar={onBorrar}
        />
      )}
    </div>
  );
}
