// Las piezas del reporte del día alrededor de la hoja: qué pasó y qué viene en
// cada proyecto, de cuál es lo que no lo dice, y lo ya guardado de ese día.
import { useRef, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import BitacoraFormattedContent from '../../../components/BitacoraFormattedContent.jsx';
import IconoProyecto from '../../../components/IconoProyecto.jsx';
import { GrupoDeLineas, LineaConFecha, LineaDeCambio, seDice } from '../../../components/LineasDeProyecto.jsx';
import { Avatar, IconButton } from '../../../components/ui.jsx';
import { IconActual, IconCopiar, IconEditar, IconMas, IconSecCalendario } from '../../../lib/icons.js';
import { pideAlgo } from '../../../lib/reporte-del-dia.js';
import { conColor } from '../ProyectosEnBarra.jsx';
import EquipoDelDia from './EquipoDelDia.jsx';
import { usePlegado } from './usePlegado.js';
import { ListaDeCambios, rotulosDeNota } from './rotulos.jsx';
import './dia-entero.css';

const PASO_A_LA_VISTA = 5;
const VIENE_A_LA_VISTA = 3;
// Lo que pide algo está siempre a la vista; bajo "N más" va el resto.
export const pasoALaVista = (paso) => Math.max(PASO_A_LA_VISTA, paso.filter(pideAlgo).length);
const esDe = (id) => (x) => x.quienes?.includes(id);

// `personas`: quién reportó (estadoReportesDelDia). `solo`: la persona elegida.
export function ProyectosDelDia({ titulo, esHoy, filas, personas, notas, solo, alElegirPersona, porId, alAbrir, accionDe }) {
  const raiz = useRef(null);
  usePlegado(raiz, solo);
  const conAlgo = filas.filter((f) => f.paso.some(seDice) || f.viene.length > 0);
  if (!conAlgo.length && !personas.length && !notas.length) return null;
  const vacia = solo && !conAlgo.some((f) => [...f.paso.filter(seDice), ...f.viene].some(esDe(solo))) && !notas.some((n) => n.responsableId === solo);
  return (
    <section ref={raiz} className="dia" data-solo={solo ? '' : undefined} aria-label="El día por proyecto">
      <EquipoDelDia personas={personas} solo={solo} alElegir={alElegirPersona} />
      <NotasDelEquipo notas={notas} porId={porId} />
      {vacia && <p className="dia-vacia">Nada de {porId(solo)?.nombre}</p>}
      <div className="dia-titulos" aria-hidden="true" hidden={Boolean(solo) || !conAlgo.length}><span>Proyecto</span><span>{titulo}</span><span>Lo que viene</span></div>
      {conAlgo.map((f) => (
        <article key={f.id} className="dia-proyecto" style={conColor(f.proyecto)} aria-labelledby={`dia-${f.id}`}>
          <h2 id={`dia-${f.id}`}>
            <button type="button" onClick={() => alAbrir(f.id)} title="Escribir de este proyecto">
              <IconoProyecto proyecto={f.proyecto} size="estandar" /><span>{f.proyecto.nombre}</span>
              {f.conNota ? <IconActual className="dia-listo" role="img" aria-label="Con nota" /> : <IconEditar className="dia-escribir" aria-hidden="true" />}
            </button>
          </h2>
          <GrupoDeLineas titulo={titulo} Titulo="h3" vacio="Sin cambios" aLaVista={solo ? Infinity : pasoALaVista(f.paso.filter(seDice))} items={f.paso.filter(seDice)} dibujar={(c, i) => <LineaDeCambio key={i} c={c} porId={porId} accion={accionDe(f.id, c)} />} />
          <GrupoDeLineas titulo="Lo que viene" Titulo="h3" vacio="Nada con fecha" aLaVista={solo ? Infinity : VIENE_A_LA_VISTA} items={f.viene} dibujar={(e) => <LineaConFecha key={e.id} e={e} porId={porId} conHoy={esHoy} />} />
        </article>
      ))}
    </section>
  );
}

// `conFrase`: hay más escrito y hace falta decir de qué parte se pregunta.
// Van los tres más probables y "Otro" muestra los demás. `probable`: el que se
// confirma con Tab, solo si saca clara ventaja (lib/de-que-proyecto.js).
const PROBABLES = 3;
export function DeQueProyecto({ suelto, conFrase, proyectos, probable, conTab, alElegir }) {
  const [todos, setTodos] = useState(null); // la frase de la que se pidieron todos
  const aLaVista = proyectos.length <= PROBABLES + 1 || todos === suelto.frase ? proyectos : proyectos.slice(0, PROBABLES);
  return (
    <div className="dia-de-cual" role="group" aria-label="¿De qué proyecto es?">
      <p><b>¿De qué proyecto es?</b>{conFrase && <span>"{suelto.frase}"</span>}</p>
      <div>
        {aLaVista.map((p) => (
          <button key={p.id} type="button" title={p.nombre} style={conColor(p)} onClick={() => alElegir(p)}>
            <IconoProyecto proyecto={p} size="compacto" /><span>{p.codigo || p.nombre}</span>
            {p.id === probable && conTab && <kbd>Tab</kbd>}
          </button>
        ))}
        {aLaVista.length < proyectos.length && <button type="button" onClick={() => setTodos(suelto.frase)}><IconMas aria-hidden="true" /><span>Otro</span></button>}
      </div>
    </div>
  );
}

// Lo que termina hoy y nadie contó, de una en una (lib/termina-hoy.js).
export function TerminaHoy({ x, proyecto, alTerminar, alPasar, alDejar }) {
  return (
    <div className="dia-termina" role="group" aria-label={`Termina hoy: ${x.nombre}`}>
      <p style={conColor(proyecto)}><IconoProyecto proyecto={proyecto} size="compacto" /><span><b>Termina hoy</b>{x.nombre}</span></p>
      <div>
        {x.t && <button type="button" onClick={alTerminar}><IconActual aria-hidden="true" />Terminó</button>}
        <button type="button" onClick={(e) => alPasar(e.currentTarget)}><IconSecCalendario aria-hidden="true" />Otra fecha</button>
        <button type="button" onClick={alDejar}>Dejar igual</button>
      </div>
    </div>
  );
}

// Lo que cada persona escribió en "Nota general" de su reporte.
function NotasDelEquipo({ notas, porId }) {
  if (!notas.length) return null;
  return (
    <section className="dia-equipo" data-de={notas.map((n) => n.responsableId).join(' ')} aria-label="Notas del equipo">
      <h2>Notas del equipo</h2>
      <ul>
        {notas.map((n) => (
          <li key={n.responsableId} className="dia-equipo-nota" data-de={n.responsableId}>
            <Avatar resp={porId(n.responsableId)} title={porId(n.responsableId)?.nombre} /><p>{n.texto}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Cada nota se corrige con su lápiz, en la misma vista; `texto()`: el día entero.
export function ReporteGuardado({ notas, proyectos, texto, alCorregir }) {
  const toast = useToast();
  if (!notas.length) return null;
  const de = new Map(proyectos.map((p) => [p.id, p]));
  const copiar = async () => {
    const copiado = await navigator.clipboard.writeText(texto()).then(() => true, () => false);
    toast({ body: copiado ? 'Reporte copiado' : 'No se pudo copiar', uniqueID: 'reporte-copiado' });
  };
  return (
    <section className="np-notas dia-guardado" aria-label="Reporte guardado">
      <header className="np-notas-titulo"><h2>Guardado</h2><button type="button" className="btn-ghost" onClick={copiar}><IconCopiar aria-hidden="true" />Copiar reporte</button></header>
      <ol className="np-notas-lista">
        {notas.map((n) => (
          <li key={n.id} className="np-nota" style={conColor(de.get(n.proyectoId))}>
            <h3><IconoProyecto proyecto={de.get(n.proyectoId)} size="compacto" /><span>{de.get(n.proyectoId)?.nombre}</span>
              <IconButton label={`Corregir la nota de ${de.get(n.proyectoId)?.nombre}`} tooltip="Corregir" Icon={IconEditar} onClick={() => alCorregir(n.id)} /></h3>
            <BitacoraFormattedContent texto={n.texto} />
            <ListaDeCambios rotulos={rotulosDeNota(n.plan ?? [])} />
          </li>
        ))}
      </ol>
    </section>
  );
}
