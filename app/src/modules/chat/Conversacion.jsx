// Una conversación del chat: los mensajes como globos (los tuyos a la
// derecha, los demás a la izquierda con sus iniciales) y el cuadro para
// escribir abajo. La usan la página del chat, las ventanas de abajo en la
// pantalla ancha y la pantalla completa del celular.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { IconButton } from '../../components/ui.jsx';
import { IconEnviar } from '../../lib/icons.js';
import { hoyISO } from '../../lib/domain.js';
import { agruparMensajes, diaDeMensaje, etiquetaDeDia, horaDeMensaje, iniciales, nombreDeAutor, MAX_TEXTO_CHAT } from '../../lib/chat.js';
import { consultaEnCurso, opcionesDePieza, ponerPieza, textoConPiezas } from '../../lib/chat-piezas.js';
import { useStore } from '../../lib/store.jsx';
import { useChat, useConversacion } from './chat-contexto.jsx';
import { respuestasPorPregunta } from '../../lib/chat-estado.js';
import TextoMensaje from './TextoMensaje.jsx';

const COMANDOS = [
  { comando: 'tarea', visible: '/tarea', detalle: 'Deja un pendiente: qué hay que hacer, @ quién y $ para cuándo' },
  { comando: 'estado', visible: '/estado', detalle: 'Pregunta cómo va el proyecto a quien lo tiene a cargo' },
];

export function Iniciales({ nombre, tamano = 'normal' }) {
  return <span className="chat-iniciales" data-tamano={tamano} aria-hidden="true">{iniciales(nombre)}</span>;
}

export default function Conversacion({ canal, tipo, nombre, visible = true, compacta = false, autoFoco = false }) {
  const { estado } = useChat();
  const { lista, cargado, hayMas, enviar, borrar, masAntiguos, responderEstado, enviando, aviso } = useConversacion(canal, { visible });
  const respuestas = useMemo(() => respuestasPorPregunta(lista), [lista]);
  const { data } = useStore();
  const [texto, setTexto] = useState('');
  const [piezas, setPiezas] = useState([]);
  const [cursor, setCursor] = useState(0);
  const [elegida, setElegida] = useState(0);
  const [menuCerrado, setMenuCerrado] = useState(false);
  const finRef = useRef(null);
  const campoRef = useRef(null);
  const hoy = hoyISO();

  useEffect(() => { setTexto(''); setPiezas([]); }, [canal]);

  // Menú de «@», «#» y «$» mientras se escribe.
  // «/» al empezar el mensaje ofrece los comandos.
  const comando = !menuCerrado && /^\/[a-z]*$/i.test(texto.slice(0, cursor)) ? texto.slice(0, cursor).toLowerCase() : null;
  const enCurso = menuCerrado || comando ? null : consultaEnCurso(texto, cursor);
  const proyectoId = canal?.startsWith('p:') ? canal.slice(2) : null;
  const opciones = useMemo(() => (comando
    ? COMANDOS.filter((c) => c.visible.startsWith(comando))
    : enCurso
    ? opcionesDePieza(enCurso.disparador, enCurso.consulta, { personas: estado.personas, proyectos: data?.proyectos, hoy, proyectoId })
    : []), [comando, enCurso?.disparador, enCurso?.consulta, estado.personas, data?.proyectos, hoy, proyectoId]); // eslint-disable-line react-hooks/exhaustive-deps
  const menuAbierto = opciones.length > 0;
  const elegir = (opcion) => {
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
    requestAnimationFrame(() => {
      const campo = campoRef.current;
      if (campo) { campo.focus(); campo.setSelectionRange(r.cursor, r.cursor); }
    });
  };
  const seguirCursor = (evento) => {
    campoRef.current = evento.target;
    setCursor(evento.target.selectionStart ?? String(evento.target.value).length);
  };
  const ultimoId = lista.at(-1)?.id ?? null;
  useEffect(() => { finRef.current?.scrollIntoView?.({ block: 'end' }); }, [ultimoId, visible]);

  const grupos = useMemo(() => agruparMensajes(lista), [lista]);
  const esPropio = (m) => Boolean(estado.yo) && (m.autorId ? m.autorId === estado.yo.personaId : !estado.yo.personaId && m.autorNombre === estado.yo.nombre);

  const largo = texto.trim().length;
  const demasiadoLargo = largo > MAX_TEXTO_CHAT;
  const mandar = async () => {
    if (!largo || demasiadoLargo || enviando) return;
    if (await enviar(textoConPiezas(texto, piezas))) { setTexto(''); setPiezas([]); setCursor(0); }
  };

  return (
    <div className="chat-conv" data-compacta={compacta ? '' : undefined}>
      <ol className="chat-mensajes" aria-live="polite" aria-label={`Mensajes de ${nombre}`}>
        {hayMas && <li className="chat-mas"><Button label="Ver mensajes anteriores" variant="ghost" size="sm" onClick={masAntiguos} /></li>}
        {cargado && !lista.length && (
          <li className="chat-vacio">
            <Iniciales nombre={nombre} tamano="grande" />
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
          return [
            nuevoDia && <li key={`dia-${dia}`} className="chat-dia"><span>{etiquetaDeDia(dia, hoy)}</span></li>,
            <li key={primero.id} className="chat-grupo-msj" data-propio={propio ? '' : undefined}>
              {!propio && tipo !== 'directo' && <Iniciales nombre={autor} tamano="chica" />}
              <div className="chat-globos">
                <p className="chat-globos-cabeza">
                  {!propio && tipo !== 'directo' && <strong>{autor}</strong>}
                  <time className="tnum" dateTime={primero.en}>{horaDeMensaje(primero.en)}</time>
                </p>
                {grupo.mensajes.map((m) => (
                  <div key={m.id} className="chat-globo" data-borrado={m.borradoEn ? '' : undefined}>
                    {m.borradoEn ? <p>Mensaje borrado</p> : <TextoMensaje texto={m.texto} canal={canal} mensaje={m} respuestas={respuestas.get(m.id)} onResponderEstado={responderEstado} />}
                    {propio && !m.borradoEn && (
                      <button type="button" className="chat-globo-borrar" onClick={() => borrar(m.id)}>Borrar</button>
                    )}
                  </div>
                ))}
              </div>
            </li>,
          ];
        })}
        <li ref={finRef} aria-hidden="true" className="chat-fin" />
      </ol>
      <div className="chat-escribir">
        {menuAbierto && (
          <ul className="chat-menu-piezas" role="listbox" aria-label={comando ? 'Comandos' : enCurso.disparador === '@' ? 'Personas' : enCurso.disparador === '#' ? 'Proyectos y entregables' : 'Fechas'}>
            {opciones.map((o, i) => (
              <li key={o.comando ?? `${o.clase}:${o.valor}`} role="option" aria-selected={i === elegida}>
                <button type="button" onMouseDown={(e) => { e.preventDefault(); elegir(o); }}>
                  <span>{o.visible}</span>
                  {o.detalle && <small>{o.detalle}</small>}
                </button>
              </li>
            ))}
          </ul>
        )}
        <TextArea
          label="Mensaje"
          isLabelHidden
          placeholder="Escribe un mensaje"
          value={texto}
          rows={1}
          autoFocus={autoFoco}
          onChange={(valor) => { setTexto(valor); setMenuCerrado(false); setElegida(0); }}
          onKeyUp={seguirCursor}
          onClick={seguirCursor}
          onInput={seguirCursor}
          onFocus={(e) => { campoRef.current = e.target; }}
          status={demasiadoLargo ? { type: 'error', message: `Máximo ${MAX_TEXTO_CHAT} caracteres; tiene ${largo}.` } : aviso ? { type: 'error', message: aviso } : undefined}
          onKeyDown={(evento) => {
            if (menuAbierto) {
              if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
                evento.preventDefault();
                setElegida((i) => (i + (evento.key === 'ArrowDown' ? 1 : -1) + opciones.length) % opciones.length);
                return;
              }
              if ((evento.key === 'Enter' || evento.key === 'Tab') && !evento.nativeEvent?.isComposing) {
                evento.preventDefault();
                elegir(opciones[Math.min(elegida, opciones.length - 1)]);
                return;
              }
              if (evento.key === 'Escape') { evento.preventDefault(); setMenuCerrado(true); return; }
            }
            if (evento.key === 'Enter' && !evento.shiftKey && !evento.nativeEvent?.isComposing) { evento.preventDefault(); void mandar(); }
          }}
        />
        <IconButton className="chat-enviar" label={enviando ? 'Enviando…' : 'Enviar'} Icon={IconEnviar} onClick={mandar} disabled={!largo || demasiadoLargo || enviando} />
      </div>
    </div>
  );
}
