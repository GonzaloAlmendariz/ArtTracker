// El plan como va a quedar al cargar un Excel (dueño, 25 dic 2026): las mismas
// fases, macros y micros del Plan. Cada fila se corrige con su lápiz, y se
// arrastra o se elige su lugar para que sea macro o micro de otra.
import { useMemo, useState } from 'react';
import { fmtCorto, MAX_DIAS_MICRO } from '../../lib/domain.js';
import {
  agregarMacroNueva, conFechasDeMacrosOrdenadas, demasiadoLargaParaMicro, moverFila, ordenDeMacros, puedeSerMicro, quitarMacroNueva,
} from '../../lib/schedule-import.js';
import { Avatar, IconButton } from '../../components/ui.jsx';
import { IconAgregar, IconArrastrar, IconCerrar, IconEditar, IconRepetir } from '../../lib/icons.js';

const COMO_MACRO = '';

function Fechas({ fila }) {
  if (!fila?.start) return <span className="schedule-ordenar-fechas is-vacia">Toma las fechas de sus micros</span>;
  return <span className="schedule-ordenar-fechas tnum">{fila.start === fila.end ? fmtCorto(fila.start) : `${fmtCorto(fila.start)} al ${fmtCorto(fila.end)}`}</span>;
}

function Fila({ fila, fechas, persona, esMicro, destinos, padreKey, movible, bloqueada, onMover, onQuitar, arrastre, nueva, editando, onEditar, edicion }) {
  const destinosValidos = destinos.filter((g) => g.macro.key !== fila.key);
  const mueve = (movible || esMicro) && !editando;
  return <div className={`schedule-ordenar-pieza ${esMicro ? 'is-micro' : 'is-macro'} ${arrastre.key === fila.key ? 'is-arrastrando' : ''}`}>
    <div className="schedule-ordenar-fila" draggable={mueve}
      onDragStart={(event) => { event.dataTransfer.setData('text/plain', fila.key); event.dataTransfer.effectAllowed = 'move'; arrastre.empezar(fila.key); }}
      onDragEnd={arrastre.terminar}>
      <span className="schedule-ordenar-asa" aria-hidden="true">{mueve && <IconArrastrar />}</span>
      <span className="schedule-ordenar-nombre">
        <strong>{fila.name}{nueva && <span className="chip chip--info">Nueva</span>}</strong>
        {fila.serie && <small><IconRepetir aria-hidden="true" />{fila.serie.fechas.length} entregas, {fila.serie.semanal ? 'cada semana' : 'cada dos semanas'}</small>}
      </span>
      <Fechas fila={fechas} />
      <span className="schedule-ordenar-persona">{persona && <Avatar resp={persona} title={persona.nombre} />}</span>
      <IconButton label={editando ? `Cerrar la edición de "${fila.name}"` : `Editar "${fila.name}"`} Icon={editando ? IconCerrar : IconEditar} aria-expanded={editando} onClick={() => onEditar(editando ? null : fila.key)} />
    </div>
    {editando && <div className="schedule-ordenar-edicion">
      {edicion(fila)}
      <label className="excel-ubicacion"><span>Lugar en el plan</span>
        <select aria-label={`Lugar de "${fila.name}"`} value={padreKey ?? COMO_MACRO} disabled={!esMicro && !movible} onChange={(event) => onMover(fila.key, event.target.value || null)}>
          <option value={COMO_MACRO}>Macro</option>
          {destinosValidos.map((g) => <option key={g.macro.key} value={g.macro.key}>{`Micro de "${g.macro.name}"`}</option>)}
        </select>
        {!esMicro && !movible && (bloqueada || demasiadoLargaParaMicro(fila)) && <small>{bloqueada ? 'En el proyecto ya tiene micros' : `Una micro dura hasta ${MAX_DIAS_MICRO} días de trabajo`}</small>}
      </label>
      {onQuitar && <button type="button" className="btn-ghost" onClick={() => onQuitar(fila.key)}>Quitar</button>}
    </div>}
  </div>;
}

export default function VistaPreviaDelPlan({ activities, reviewed, responsables, bloqueadas, phaseOptions, onChange, nuevas = null, edicion, incluir }) {
  const [editando, setEditando] = useState(null);
  const [arrastrando, setArrastrando] = useState(null);
  const [sobre, setSobre] = useState(null);
  const [agregando, setAgregando] = useState(false);
  const [nombre, setNombre] = useState('');
  const [fase, setFase] = useState(phaseOptions[0] ?? '');

  const grupos = useMemo(() => ordenDeMacros(activities), [activities]);
  const fechas = useMemo(() => new Map(conFechasDeMacrosOrdenadas(activities).map((a) => [a.key, a])), [activities]);
  const micros = grupos.reduce((n, g) => n + g.micros.length, 0);
  const fases = [...new Set(grupos.map((g) => g.macro.phase))].sort((a, b) => phaseOptions.indexOf(a) - phaseOptions.indexOf(b));
  const excluidas = activities.filter((a) => a.include === false);
  // Lo que se dejó como está en ArtTracker se ve así también aquí.
  const queda = new Map(reviewed.map((a) => [a.key, a]));
  const personaDe = new Map(reviewed.map((a) => [a.key, responsables.find((r) => r.id === a.responsibleId)]));
  const arrastre = {
    key: arrastrando,
    // Cambiar el DOM dentro de dragstart cancela el arrastre en Chromium: después.
    empezar: (key) => { setTimeout(() => setArrastrando(key), 0); },
    terminar: () => { setArrastrando(null); setSobre(null); },
  };
  const mover = (key, padreKey) => onChange(moverFila(activities, key, padreKey, bloqueadas));
  const soltarEn = (padreKey) => (event) => {
    event.preventDefault();
    event.stopPropagation();
    const key = event.dataTransfer.getData('text/plain') || arrastrando;
    if (key) mover(key, padreKey);
    arrastre.terminar();
  };
  const puedeSoltar = (padreKey) => arrastrando && arrastrando !== padreKey
    && (padreKey === null || puedeSerMicro(activities, arrastrando, bloqueadas));
  const zona = (padreKey) => ({
    onDragOver: (event) => {
      if (!puedeSoltar(padreKey)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (sobre !== (padreKey ?? 'raiz')) setSobre(padreKey ?? 'raiz');
    },
    onDragLeave: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSobre(null); },
    onDrop: soltarEn(padreKey),
  });
  const agregar = (event) => {
    event.preventDefault();
    const siguiente = agregarMacroNueva(activities, { name: nombre, phase: fase });
    if (siguiente === activities) return;
    onChange(siguiente);
    setNombre('');
    setAgregando(false);
  };
  const arrastraMicro = arrastrando && grupos.some((g) => g.micros.some((m) => m.key === arrastrando));

  const comun = (fila) => ({
    fila, fechas: queda.get(fila.key)?.start ? queda.get(fila.key) : fechas.get(fila.key), persona: personaDe.get(fila.key), destinos: grupos, onMover: mover, arrastre, edicion, nueva: nuevas?.has(fila.key),
    editando: editando === fila.key, onEditar: setEditando,
  });

  return <section className="schedule-ordenar" aria-label="Vista previa del plan">
    <header>
      <h3>Vista previa del plan</h3>
      <span className="schedule-ordenar-cuenta tnum">{grupos.length} {grupos.length === 1 ? 'macro' : 'macros'}{micros > 0 && ` y ${micros} ${micros === 1 ? 'micro' : 'micros'}`}</span>
      {!agregando && <button type="button" className="btn-ghost" onClick={() => setAgregando(true)}><IconAgregar aria-hidden="true" />Macro</button>}
    </header>
    {agregando && <form className="schedule-ordenar-agregar" onSubmit={agregar}>
      <input aria-label="Nombre de la macro nueva" placeholder="Nombre de la macro" value={nombre} onChange={(event) => setNombre(event.target.value)} autoFocus />
      <select aria-label="Fase de la macro nueva" value={fase} onChange={(event) => setFase(event.target.value)}>
        {phaseOptions.map((phase) => <option key={phase}>{phase}</option>)}
      </select>
      <button type="submit" className="btn-cta" disabled={!nombre.trim() || !fase}>Agregar</button>
      <button type="button" className="btn-ghost" onClick={() => { setAgregando(false); setNombre(''); }}>Cancelar</button>
    </form>}
    <div className="schedule-ordenar-lista">
      {arrastraMicro && <div className={`schedule-ordenar-raiz ${sobre === 'raiz' ? 'is-sobre' : ''}`} {...zona(null)}>Suelta aquí para que sea macro</div>}
      {fases.map((nombreFase) => <div key={nombreFase} className="schedule-ordenar-fase">
        <h4>{nombreFase}</h4>
        {grupos.filter((g) => g.macro.phase === nombreFase).map(({ macro, micros: hijas }) => {
          const movible = puedeSerMicro(activities, macro.key, bloqueadas);
          return <div key={macro.key} className={`schedule-ordenar-grupo ${sobre === macro.key ? 'is-sobre' : ''}`} {...zona(macro.key)}>
            <Fila {...comun(macro)} esMicro={false} padreKey={null} movible={movible} bloqueada={bloqueadas?.has(macro.key)}
              onQuitar={macro.nueva && !hijas.length ? (key) => onChange(quitarMacroNueva(activities, key)) : null} />
            {hijas.map((micro) => <Fila key={micro.key} {...comun(micro)} esMicro padreKey={macro.key} movible />)}
            {macro.nueva && !hijas.length && <p className="schedule-ordenar-vacia">Arrastra aquí sus micros. Sin micros no se crea.</p>}
          </div>;
        })}
      </div>)}
      {excluidas.length > 0 && <div className="schedule-ordenar-fase is-fuera">
        <h4>Sin incluir</h4>
        {excluidas.map((a) => <div key={a.key} className="schedule-ordenar-fila">
          <span /><span className="schedule-ordenar-nombre"><strong>{a.name}</strong></span><Fechas fila={a} /><span />
          <button type="button" className="btn-ghost" onClick={() => incluir(a.key)}>Incluir</button>
        </div>)}
      </div>}
    </div>
  </section>;
}
