// El texto de un mensaje con sus piezas: @persona, #proyecto o #entregable
// (llevan a su lugar en la app), $fecha, enlaces y tarjetas de Drive que
// dicen de qué proyecto y entregable es el archivo, si la app lo sabe.
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../lib/store.jsx';
import { contextoDeDrive, partesDeMensaje } from '../../lib/chat-piezas.js';
import { IconArchivoDrive, IconCarpetaDrive } from '../../lib/icons.js';

export default function TextoMensaje({ texto }) {
  const { data } = useStore();
  const navigate = useNavigate();
  const partes = useMemo(() => partesDeMensaje(texto), [texto]);
  const drives = partes.filter((p) => p.tipo === 'drive');

  const ir = (parte) => {
    if (parte.clase === 'proyecto') navigate(`/proyectos/${encodeURIComponent(parte.valor)}/resumen`);
    if (parte.clase === 'entregable') {
      const [proyectoId, entregableId] = parte.valor.split('/');
      if (proyectoId && entregableId) navigate(`/proyectos/${encodeURIComponent(proyectoId)}/entregables?entregable=${encodeURIComponent(entregableId)}`);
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
