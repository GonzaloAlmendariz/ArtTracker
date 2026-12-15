// El texto de un mensaje con sus piezas: @persona, #proyecto o #entregable
// (llevan a su lugar en la app), $fecha, enlaces y tarjetas de Drive que
// dicen de qué proyecto y entregable es el archivo, si la app lo sabe.
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../lib/store.jsx';
import { contextoDeDrive, partesDeMensaje } from '../../lib/chat-piezas.js';
import { ETIQUETA_ESTADO_TAREA, esTarea, estadoDeTarea, leerTarea } from '../../lib/chat-tareas.js';
import { alternarCompromiso } from '../../lib/bitacora-format.js';
import * as mut from '../../lib/mutators.js';
import { IconArchivoDrive, IconCarpetaDrive } from '../../lib/icons.js';

export default function TextoMensaje({ texto, canal }) {
  const { data } = useStore();
  if (esTarea(texto)) return <TarjetaTarea texto={texto} canal={canal} />;
  return <TextoConPiezas texto={texto} data={data} />;
}

// Un «/tarea»: la tarjeta con el pendiente y su estado al día. Coordinación
// lo marca hecho desde aquí; lo que propuso el equipo espera en la bandeja.
function TarjetaTarea({ texto, canal }) {
  const { data, mutate, soloLectura } = useStore();
  const navigate = useNavigate();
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
  return (
    <div className="chat-tarea" data-estado={estado.estado}>
      <p className="chat-tarea-cabeza">
        <span>{enlace?.clase === 'propuesta' ? 'Pendiente propuesto' : 'Pendiente'}</span>
        <span className="chat-tarea-estado">{ETIQUETA_ESTADO_TAREA[estado.estado]}</span>
      </p>
      <strong className="chat-tarea-titulo">{tarea.titulo ?? sinEnlace.replace(/^\s*\/tarea\s*/i, '')}</strong>
      <p className="chat-tarea-datos">
        {[tarea.personaNombre, tarea.fechaEtiqueta, proyecto?.nombre].filter(Boolean).join(' · ') || 'Sin responsable ni fecha'}
      </p>
      <span className="chat-tarea-acciones">
        {puedeMarcar && (
          <button type="button" className="chat-tarea-boton" onClick={alternar}>
            {estado.estado === 'hecha' ? 'Abrir de nuevo' : 'Marcar hecho'}
          </button>
        )}
        {estado.estado === 'por_revisar' && !soloLectura && (
          <button type="button" className="chat-tarea-boton" onClick={() => navigate('/panorama/hoy')}>Ver en la bandeja de Hoy</button>
        )}
      </span>
    </div>
  );
}

function TextoConPiezas({ texto, data }) {
  const navigate = useNavigate();
  const partes = useMemo(() => partesDeMensaje(texto), [texto]);
  const drives = partes.filter((p) => p.tipo === 'drive');

  const ir = (parte) => {
    if (parte.clase === 'proyecto') navigate(`/proyectos/${encodeURIComponent(parte.valor)}/ficha`);
    if (parte.clase === 'entregable') {
      const [proyectoId, entregableId] = parte.valor.split('/');
      if (proyectoId && entregableId) navigate(`/proyectos/${encodeURIComponent(proyectoId)}/insumos-entregables?entregable=${encodeURIComponent(entregableId)}`);
    }
  };

  return (
    <>
      <p>
        {partes.map((p, i) => {
          if (p.tipo === 'texto') return <span key={i}>{p.texto}</span>;
          if (p.tipo === 'enlace') return <a key={i} href={p.url} target="_blank" rel="noreferrer noopener">{p.url}</a>;
          if (p.tipo === 'drive') return null; // va como tarjeta debajo
          if (p.clase === 'persona') return <strong key={i} className="chat-pieza" data-clase="persona">@{p.texto}</strong>;
          if (p.clase === 'fecha') return <span key={i} className="chat-pieza" data-clase="fecha">{p.texto}</span>;
          return (
            <button key={i} type="button" className="chat-pieza" data-clase={p.clase} onClick={() => ir(p)} title={p.clase === 'proyecto' ? 'Abrir el proyecto' : 'Abrir el entregable'}>
              #{p.texto}
            </button>
          );
        })}
      </p>
      {drives.map((d, i) => {
        const ctx = contextoDeDrive(d.id, data?.proyectos);
        const Icono = d.clase === 'Carpeta' ? IconCarpetaDrive : IconArchivoDrive;
        const titulo = ctx?.nombre ?? (ctx?.entregable ? `${ctx.entregable}${ctx.version ? `, versión ${ctx.version}` : ''}` : `${d.clase} de Drive`);
        const detalle = ctx ? [ctx.entregable && ctx.nombre ? `${ctx.entregable}${ctx.version ? `, versión ${ctx.version}` : ''}` : null, ctx.proyecto].filter(Boolean).join(' · ') : 'Abrir en Drive';
        return (
          <a key={`${d.id}-${i}`} className="chat-drive" href={d.url} target="_blank" rel="noreferrer noopener">
            <Icono aria-hidden="true" />
            <span>
              <strong>{titulo}</strong>
              <small>{d.clase} · {detalle}</small>
            </span>
          </a>
        );
      })}
    </>
  );
}
