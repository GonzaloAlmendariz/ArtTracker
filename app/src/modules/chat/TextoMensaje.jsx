// El texto de un mensaje con sus piezas: @persona, #proyecto o #entregable
// (llevan a su lugar en la app), $fecha, enlaces y tarjetas de Drive que
// dicen de qué proyecto y entregable es el archivo, si la app lo sabe.
import { useMemo, useState } from 'react';
import { useIrA } from '../../app/ir-a.jsx';
import { rutaDeNota } from '../../lib/chat-avisos.js';
import { rutaPropia } from '../../lib/enlace.js';
import { useStore } from '../../lib/store.jsx';
import { esVistaDelEquipo } from '../../lib/como-equipo.js';
import { TextoConEmojis } from './Emoji.jsx';
import { contextoDeDrive, partesDeMensaje } from '../../lib/chat-piezas.js';
import { ETIQUETA_ESTADO_TAREA, esTarea, estadoDeTarea, leerTarea } from '../../lib/chat-tareas.js';
import { alternarCompromiso } from '../../lib/bitacora-format.js';
import * as mut from '../../lib/mutators.js';
import { loEscrito } from '../../lib/chat-recordar.js';
import { rutaActividad } from '../../lib/que-te-toca.js';
import { conDiasDichos } from '../../lib/chat-dias-dichos.js';
import { cuandoCorto } from '../../lib/chat-panel.js';
import { hoyISO } from '../../lib/domain.js';
import Avatar from './Avatar.jsx';
import { aCargoDe, esEstado, etiquetaDeEstado, OPCIONES_ESTADO, preguntaEscrita, proyectoDePregunta, puedeResponder, MAX_NOTA_ESTADO } from '../../lib/chat-estado.js';
import { horaDeMensaje, nombreDeAutor } from '../../lib/chat.js';
import { useChat } from './chat-contexto.jsx';
import { IconActual, IconArchivoDrive, IconCarpetaDrive } from '../../lib/icons.js';
import { AdjuntosVersion } from '../../components/SubirArchivos.jsx';

export default function TextoMensaje({ texto, canal, mensaje, respuestas, onResponderEstado }) {
  const { data } = useStore();
  // Un recordatorio solo con personas, entregas y fecha ya lo dice todo en sus
  // filas (RecordatorioMensaje): del texto queda lo escrito a mano.
  if (mensaje?.recordatorio) { const saludo = loEscrito(texto); return saludo ? <TextoConPiezas texto={saludo} data={data} en={mensaje.en} /> : null; }
  if (esTarea(texto)) return <TarjetaTarea texto={texto} canal={canal} />;
  if (esEstado(texto)) return <TarjetaEstado texto={texto} canal={canal} mensaje={mensaje} respuestas={respuestas ?? []} onResponder={onResponderEstado} />;
  return <TextoConPiezas texto={texto} data={data} en={mensaje?.aviso ? null : mensaje?.en} />;
}

// Un «/tarea»: la tarjeta con el pendiente y su estado al día. Coordinación
// lo marca hecho desde aquí; lo que propuso el equipo espera en la bandeja.
function TarjetaTarea({ texto, canal }) {
  const { data, mutate, soloLectura } = useStore();
  const irA = useIrA();
  const partes = partesDeMensaje(texto);
  const enlace = partes.find((p) => p.tipo === 'pieza' && (p.clase === 'tarea' || p.clase === 'propuesta'));
  const sinEnlace = texto.replace(/\n?@\[[^\]\n]*\]\((?:tarea|propuesta):[^)\n]*\)\s*$/, '');
  const tarea = leerTarea(sinEnlace, { canal });
  const estado = enlace ? estadoDeTarea(data, enlace) : { estado: 'desconocido' };
  const proyecto = (data?.proyectos ?? []).find((p) => p.id === (tarea.proyectoId ?? estado.proyectoId));
  const puedeMarcar = !soloLectura && estado.entrada && (estado.estado === 'abierta' || estado.estado === 'hecha');
  const alternar = () => {
    const nuevo = alternarCompromiso(estado.entrada.texto, estado.indice);
    if (nuevo !== estado.entrada.texto) mutate(mut.updEntrada(estado.entrada.id, { texto: nuevo }));
  };
  const hecha = estado.estado === 'hecha';
  const titulo = tarea.titulo ?? sinEnlace.replace(/^\s*\/tarea\s*/i, '');
  // Abierto o hecho lo dice el círculo; el resto (en la bandeja, aceptado…),
  // su palabra.
  const etiqueta = ['abierta', 'hecha', 'desconocido'].includes(estado.estado) ? null : ETIQUETA_ESTADO_TAREA[estado.estado];
  // En el canal de un proyecto no se repite de qué proyecto es.
  const otroProyecto = proyecto && canal !== `p:${proyecto.id}` ? proyecto.nombre : null;
  return (
    <div className="chat-tarea chat-pendiente" data-estado={estado.estado}>
      <button type="button" className="chat-hecho" aria-pressed={hecha} aria-label={hecha ? `Abrir de nuevo: ${titulo}` : `Marcar como hecho: ${titulo}`} disabled={!puedeMarcar} onClick={alternar}>
        <IconActual size={13} aria-hidden="true" />
      </button>
      <div>
        <strong className="chat-tarea-titulo">{titulo}</strong>
        <p className="chat-tarea-datos">
          {tarea.personaNombre && <span><Avatar nombre={tarea.personaNombre} clave={tarea.personaId} tamano="mini" />{tarea.personaNombre.split(/\s+/)[0]}</span>}
          {tarea.fecha && <span className="tnum" data-atraso={!hecha && tarea.fecha < hoyISO() ? '' : undefined}>{cuandoCorto(tarea.fecha, hoyISO())}</span>}
          {otroProyecto && <span>{otroProyecto}</span>}
          {!tarea.personaNombre && !tarea.fecha && !otroProyecto && 'Sin responsable ni fecha'}
        </p>
        {etiqueta && <span className="chat-tarea-estado">{etiqueta}</span>}
        {estado.estado === 'por_revisar' && !soloLectura && (
          <button type="button" className="chat-tarea-boton" onClick={() => irA('/panorama/hoy')}>Revisar en Hoy</button>
        )}
      </div>
    </div>
  );
}

// Un «/estado»: pregunta cómo va el proyecto. Quien lo tiene a cargo (o
// coordinación) responde con un botón y una nota opcional; la respuesta queda
// en la bitácora del proyecto y como mensaje en el chat.
function TarjetaEstado({ texto, canal, mensaje, respuestas, onResponder }) {
  const { data } = useStore();
  const { estado } = useChat();
  const [elegida, setElegida] = useState(null);
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const proyectoId = proyectoDePregunta(texto, { canal });
  const proyecto = (data?.proyectos ?? []).find((p) => p.id === proyectoId);
  const pregunta = preguntaEscrita(texto);
  const nombres = new Map((data?.responsables ?? []).map((r) => [r.id, r.nombre]));
  const aCargo = aCargoDe(proyecto).map((id) => nombres.get(id)).filter(Boolean);
  const yo = estado.yo;
  const puede = Boolean(proyecto) && puedeResponder(proyecto, { personaId: yo?.personaId, coordinacion: yo?.rol === 'coordinacion' });
  const yaRespondi = respuestas.some((r) => (r.mensaje.autorId ? r.mensaje.autorId === yo?.personaId : !yo?.personaId));
  const responder = async () => {
    if (!elegida || enviando || !mensaje) return;
    setEnviando(true);
    const ok = await onResponder?.(mensaje.id, elegida, nota);
    setEnviando(false);
    if (ok) { setElegida(null); setNota(''); }
  };
  return (
    <div className="chat-tarea chat-estado-pregunta">
      <p className="chat-tarea-cabeza"><span>Estado</span></p>
      <strong className="chat-tarea-titulo">{proyecto ? pregunta ?? `¿Cómo va ${proyecto.nombre}?` : 'Escribe /estado en el canal del proyecto o nómbralo con #.'}</strong>
      {proyecto && pregunta && <p className="chat-tarea-datos">{proyecto.nombre}</p>}
      {proyecto && <p className="chat-tarea-datos">{aCargo.length ? `Responde ${aCargo.join(', ')}` : 'El proyecto no tiene a nadie a cargo: responde coordinación.'}</p>}
      {respuestas.length > 0 && (
        <ul className="chat-estado-respuestas">
          {respuestas.map((r) => (
            <li key={r.mensaje.id}>
              <strong>{nombreDeAutor(r.mensaje, estado)}</strong>
              <span className="chat-estado-chip" data-opcion={r.opcion}>{etiquetaDeEstado(r.opcion)}</span>
              <time className="tnum" dateTime={r.mensaje.en}>{horaDeMensaje(r.mensaje.en)}</time>
            </li>
          ))}
        </ul>
      )}
      {puede && !yaRespondi && (
        <div className="chat-estado-responder">
          <span className="chat-tarea-acciones" role="group" aria-label="Estado">
            {OPCIONES_ESTADO.map((o) => (
              <button key={o.id} type="button" className="chat-tarea-boton" aria-pressed={elegida === o.id} onClick={() => setElegida(o.id)}>{o.etiqueta}</button>
            ))}
          </span>
          {elegida && (
            <span className="chat-estado-nota">
              <input
                type="text"
                aria-label="Nota (opcional)"
                placeholder="Nota (opcional)"
                maxLength={MAX_NOTA_ESTADO}
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void responder(); } }}
              />
              <button type="button" className="chat-tarea-boton" data-principal="" onClick={responder} disabled={enviando}>{enviando ? 'Enviando…' : 'Responder'}</button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Lo escrito a mano; leído otro día, «mañana» lleva su fecha al lado.
function Suelto({ texto, en }) {
  return conDiasDichos(texto, en, hoyISO()).map((t, i) => (t.fecha
    ? <span key={i} className="chat-dia-dicho tnum">{` ${t.fecha}`}</span>
    : <TextoConEmojis key={i} texto={t.texto} />));
}

function TextoConPiezas({ texto, data, en = null }) {
  const irA = useIrA();
  const partes = useMemo(() => partesDeMensaje(texto), [texto]);
  const drives = partes.filter((p) => p.tipo === 'drive');
  // Archivos entregados por la app que nombra el aviso: se bajan desde aquí.
  const archivos = useMemo(() => partes.filter((p) => p.tipo === 'pieza' && p.clase === 'archivo' && /^ad-[a-z0-9]{8,32}$/.test(p.valor))
    .map((p) => ({ id: p.valor, nombre: p.texto })), [partes]);
  // Con archivos, la frase termina antes de ellos (sin «:» colgando) y la
  // descripción que sigue va debajo de la lista, en su propia línea.
  const { visibles, nota } = useMemo(() => {
    if (!archivos.length) return { visibles: partes, nota: null };
    const esArchivo = (p) => p?.tipo === 'pieza' && p.clase === 'archivo';
    const ultimo = partes.reduce((n, p, i) => (esArchivo(p) ? i : n), -1);
    const cola = partes.slice(ultimo + 1);
    const notaTexto = cola.length === 1 && cola[0].tipo === 'texto' ? cola[0].texto.trim().replace(/^[«"]([\s\S]*)[»"]$/, '$1') : null;
    const base = (notaTexto ? partes.slice(0, ultimo + 1) : partes)
      .filter((p) => !(p.tipo === 'texto' && !p.texto.trim()))
      .map((p, i, todas) => (p.tipo === 'texto' && esArchivo(todas[i + 1]) ? { ...p, texto: p.texto.replace(/:\s*$/, '') } : p));
    return { visibles: base, nota: notaTexto || null };
  }, [partes, archivos.length]);

  const ir = (parte) => {
    if (parte.clase === 'nota') { const ruta = rutaDeNota(parte.valor); if (ruta) irA(ruta); return; }
    if (parte.clase === 'proyecto') irA(`/proyectos/${encodeURIComponent(parte.valor)}/ficha`);
    if (parte.clase === 'actividad') {
      const [proyectoId, microId] = parte.valor.split('/');
      if (proyectoId && microId) irA(rutaActividad(proyectoId, 'micro', microId));
    }
    if (parte.clase === 'entregable') {
      const [proyectoId, entregableId] = parte.valor.split('/');
      if (proyectoId && entregableId) irA(`/proyectos/${encodeURIComponent(proyectoId)}/insumos-entregables?entregable=${encodeURIComponent(entregableId)}`);
    }
  };

  return (
    <>
      <p>
        {visibles.map((p, i) => {
          if (p.tipo === 'texto') return <span key={i}><Suelto texto={p.texto} en={en} /></span>;
          if (p.tipo === 'enlace') {
            const ruta = rutaPropia(p.url);
            return ruta
              ? <a key={i} href={`#${ruta}`} onClick={(e) => { e.preventDefault(); irA(ruta); }}>{p.url}</a>
              : <a key={i} href={p.url} target="_blank" rel="noreferrer noopener">{p.url}</a>;
          }
          if (p.tipo === 'drive') return null; // va como tarjeta debajo
          if (p.clase === 'archivo') return null; // va en la lista de archivos debajo
          if (p.clase === 'persona') return <strong key={i} className="chat-pieza" data-clase="persona">{p.texto}</strong>;
          if (p.clase === 'fecha') return <span key={i} className="chat-pieza" data-clase="fecha">{p.texto}</span>;
          if (p.clase === 'estado') return <span key={i} className="chat-estado-chip" data-opcion={p.valor.split('/')[1]}>{p.texto}</span>;
          if (p.clase === 'tarea' || p.clase === 'propuesta') return null;
          // La vista del equipo no trae la bitácora: la nota va como texto, sin enlace.
          if (p.clase === 'nota' && esVistaDelEquipo(data)) return <span key={i} className="chat-pieza" data-clase="nota">"{p.texto}"</span>;
          return (
            // Un span y no un botón: un botón no parte su texto entre renglones
            // y una cápsula larga ocupaba todo el ancho en el teléfono (21 dic).
            <span
              key={i}
              role="button"
              tabIndex={0}
              className="chat-pieza"
              data-abre=""
              data-clase={p.clase}
              onClick={() => ir(p)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(p); } }}
              title={p.clase === 'proyecto' ? 'Abrir el proyecto' : p.clase === 'nota' ? 'Abrir la nota en la bitácora' : p.clase === 'actividad' ? 'Abrir la actividad' : 'Abrir el entregable'}
            >
              {p.clase === 'nota' ? `"${p.texto}"` : p.texto}
            </span>
          );
        })}
      </p>
      {archivos.length > 0 && <AdjuntosVersion adjuntos={archivos} zip={partes.find((p) => p.clase === 'entregable')?.texto} compacta />}
      {nota && <p className="chat-archivos-nota"><TextoConEmojis texto={nota} /></p>}
      {drives.map((d, i) => {
        const ctx = contextoDeDrive(d.id, data?.proyectos);
        const Icono = d.clase === 'Carpeta' ? IconCarpetaDrive : IconArchivoDrive;
        const titulo = ctx?.nombre ?? (ctx?.entregable ? `${ctx.entregable}${ctx.version ? `, versión ${ctx.version}` : ''}` : `${d.clase} de Drive`);
        const detalle = ctx ? [ctx.entregable && ctx.nombre ? `${ctx.entregable}${ctx.version ? `, versión ${ctx.version}` : ''}` : null, ctx.proyecto].filter(Boolean).join(', ') : 'Abrir en Drive';
        return (
          <a key={`${d.id}-${i}`} className="chat-drive" href={d.url} target="_blank" rel="noreferrer noopener">
            <Icono aria-hidden="true" />
            <span>
              <strong>{titulo}</strong>
              <small>{d.clase}, {detalle}</small>
            </span>
          </a>
        );
      })}
    </>
  );
}
