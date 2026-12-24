// Las piezas del reporte del día alrededor de la hoja: qué pasó y qué viene en
// cada proyecto, de cuál es lo que no lo dice, y lo ya guardado de ese día.
import BitacoraFormattedContent from '../../../components/BitacoraFormattedContent.jsx';
import IconoProyecto from '../../../components/IconoProyecto.jsx';
import { GrupoDeLineas, LineaConFecha, LineaDeCambio, seDice } from '../../../components/LineasDeProyecto.jsx';
import { Avatar } from '../../../components/ui.jsx';
import { IconActual, IconEditar } from '../../../lib/icons.js';
import { conColor } from '../ProyectosEnBarra.jsx';
import { ListaDeCambios, rotulosDeNota } from './rotulos.jsx';
import './dia-entero.css';

export const PASO_A_LA_VISTA = 5;
const VIENE_A_LA_VISTA = 3;

export function ProyectosDelDia({ titulo, esHoy, filas, porId, alAbrir, accionDe }) {
  const conAlgo = filas.filter((f) => f.paso.some(seDice) || f.viene.length > 0);
  if (!conAlgo.length) return null;
  return (
    <section className="dia" aria-label="Proyectos">
      <div className="dia-titulos" aria-hidden="true"><span>Proyecto</span><span>{titulo}</span><span>Lo que viene</span></div>
      {conAlgo.map((f) => (
        <article key={f.id} className="dia-proyecto" style={conColor(f.proyecto)} aria-labelledby={`dia-${f.id}`}>
          <h2 id={`dia-${f.id}`}>
            <button type="button" onClick={() => alAbrir(f.id)} title="Escribir de este proyecto">
              <IconoProyecto proyecto={f.proyecto} size="estandar" /><span>{f.proyecto.nombre}</span>
              {f.conNota ? <IconActual className="dia-listo" role="img" aria-label="Con nota" /> : <IconEditar className="dia-escribir" aria-hidden="true" />}
            </button>
          </h2>
          <GrupoDeLineas titulo={titulo} Titulo="h3" vacio="Sin cambios" aLaVista={PASO_A_LA_VISTA} items={f.paso.filter(seDice)} dibujar={(c, i) => <LineaDeCambio key={i} c={c} porId={porId} accion={accionDe(f.id, c)} />} />
          <GrupoDeLineas titulo="Lo que viene" Titulo="h3" vacio="Nada con fecha" aLaVista={VIENE_A_LA_VISTA} items={f.viene} dibujar={(e) => <LineaConFecha key={e.id} e={e} porId={porId} conHoy={esHoy} />} />
        </article>
      ))}
    </section>
  );
}

// `conFrase`: hay más escrito y hace falta decir de qué parte se pregunta.
export function DeQueProyecto({ suelto, conFrase, proyectos, alElegir }) {
  return (
    <div className="dia-de-cual" role="group" aria-label="¿De qué proyecto es?">
      <p><b>¿De qué proyecto es?</b>{conFrase && <span>"{suelto.frase}"</span>}</p>
      <div>
        {proyectos.map((p) => (
          <button key={p.id} type="button" title={p.nombre} style={conColor(p)} onClick={() => alElegir(p)}>
            <IconoProyecto proyecto={p} size="compacto" /><span>{p.codigo || p.nombre}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Lo que cada persona escribió en "Nota general" de su reporte.
export function NotasDelEquipo({ notas, porId }) {
  if (!notas.length) return null;
  return (
    <section className="np-notas dia-equipo" aria-label="Notas del equipo">
      <header className="np-notas-titulo"><h2>Notas del equipo</h2></header>
      <ul className="np-notas-lista">
        {notas.map((n) => (
          <li key={n.responsableId} className="dia-equipo-nota">
            <Avatar resp={porId(n.responsableId)} title={porId(n.responsableId)?.nombre} /><p>{n.texto}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ReporteGuardado({ notas, proyectos }) {
  if (!notas.length) return null;
  const de = new Map(proyectos.map((p) => [p.id, p]));
  return (
    <section className="np-notas dia-guardado" aria-label="Reporte guardado">
      <header className="np-notas-titulo"><h2>Guardado</h2></header>
      <ol className="np-notas-lista">
        {notas.map((n) => (
          <li key={n.id} className="np-nota" style={conColor(de.get(n.proyectoId))}>
            <h3><IconoProyecto proyecto={de.get(n.proyectoId)} size="compacto" /><span>{de.get(n.proyectoId)?.nombre}</span></h3>
            <BitacoraFormattedContent texto={n.texto} />
            <ListaDeCambios rotulos={rotulosDeNota(n.plan ?? [])} />
          </li>
        ))}
      </ol>
    </section>
  );
}
