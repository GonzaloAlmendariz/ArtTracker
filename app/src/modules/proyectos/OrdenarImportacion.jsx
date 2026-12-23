// Paso «Ordenar» del importador (L5, dueño 15 dic 2026): elegir qué es macro
// y qué es micro, agregar una macro si hace falta y arrastrar micros dentro de
// macros antes de ajustar fechas. Cada fila también se mueve con su selector,
// sin arrastrar (teclado y lectores de pantalla).
import { useMemo, useState } from 'react';
import { fmtCorto, MAX_DIAS_MICRO } from '../../lib/domain.js';
import {
  agregarMacroNueva, conFechasDeMacrosOrdenadas, demasiadoLargaParaMicro, moverFila, ordenDeMacros, puedeSerMicro, quitarMacroNueva,
} from '../../lib/schedule-import.js';
import { IconAgregar, IconArrastrar, IconCronograma } from '../../lib/icons.js';

const COMO_MACRO = '';

function Fechas({ fila }) {
  if (!fila?.start) return <span className="schedule-ordenar-fechas is-vacia">Toma las fechas de sus micros</span>;
  return <span className="schedule-ordenar-fechas tnum">{fila.start === fila.end ? fmtCorto(fila.start) : `${fmtCorto(fila.start)} al ${fmtCorto(fila.end)}`}</span>;
}

function Fila({ fila, fechas, esMicro, destinos, padreKey, movible, bloqueada, onMover, onQuitar, arrastre }) {
  const destinosValidos = destinos.filter((g) => g.macro.key !== fila.key);
  return <div
    className={`schedule-ordenar-fila ${esMicro ? 'is-micro' : 'is-macro'} ${arrastre.key === fila.key ? 'is-arrastrando' : ''}`}
    draggable={movible || esMicro}
    onDragStart={(event) => { event.dataTransfer.setData('text/plain', fila.key); event.dataTransfer.effectAllowed = 'move'; arrastre.empezar(fila.key); }}
    onDragEnd={arrastre.terminar}>
    <span className="schedule-ordenar-asa" aria-hidden="true">{(movible || esMicro) && <IconArrastrar />}</span>
    <span className="schedule-ordenar-nombre">
      <strong>{fila.name}</strong>
      <small>{esMicro ? 'Micro' : 'Macro'}{fila.nueva ? ', agregada aquí' : ''}, {fila.phase}</small>
    </span>
    <Fechas fila={fechas} />
    <select aria-label={`Ubicación de "${fila.name}"`} value={padreKey ?? COMO_MACRO}
      disabled={!esMicro && !movible}
      title={esMicro || movible ? undefined : bloqueada ? 'En el proyecto ya tiene micros o tareas que se repiten: queda como macro'
        : demasiadoLargaParaMicro(fila) ? `Dura más de ${MAX_DIAS_MICRO} días hábiles: queda como macro` : undefined}
      onChange={(event) => onMover(fila.key, event.target.value || null)}>
      <option value={COMO_MACRO}>Macro</option>
      {destinosValidos.map((g) => <option key={g.macro.key} value={g.macro.key}>{`Micro de "${g.macro.name}"`}</option>)}
    </select>
    {onQuitar ? <button type="button" className="btn-ghost schedule-ordenar-quitar" onClick={() => onQuitar(fila.key)}>Quitar</button> : <span />}
  </div>;
}

export default function OrdenarImportacion({ activities, bloqueadas, phaseOptions, onChange }) {
  const [arrastrando, setArrastrando] = useState(null);
  const [sobre, setSobre] = useState(null);
  const [agregando, setAgregando] = useState(false);
  const [nombre, setNombre] = useState('');
  const [fase, setFase] = useState(phaseOptions[0] ?? '');

  const grupos = useMemo(() => ordenDeMacros(activities), [activities]);
  const fechas = useMemo(() => new Map(conFechasDeMacrosOrdenadas(activities).map((a) => [a.key, a])), [activities]);
  const micros = grupos.reduce((n, g) => n + g.micros.length, 0);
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

  return <section className="schedule-ordenar" aria-label="Ordenar macros y micros">
    <header>
      <div><IconCronograma aria-hidden="true" /><span><strong>Macros y micros</strong><small>Arrastra una fila dentro de una macro para que sea su micro, o sácala para que vuelva a ser macro.</small></span></div>
      <span className="schedule-ordenar-cuenta">{grupos.length} {grupos.length === 1 ? 'macro' : 'macros'} y {micros} {micros === 1 ? 'micro' : 'micros'}</span>
      {!agregando && <button type="button" className="btn-ghost" onClick={() => setAgregando(true)}><IconAgregar aria-hidden="true" />Agregar macro</button>}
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
      {grupos.map(({ macro, micros: hijas }) => {
        const movible = puedeSerMicro(activities, macro.key, bloqueadas);
        return <div key={macro.key} className={`schedule-ordenar-grupo ${sobre === macro.key ? 'is-sobre' : ''}`} {...zona(macro.key)}>
          <Fila fila={macro} fechas={fechas.get(macro.key)} esMicro={false} destinos={grupos} padreKey={null} movible={movible} bloqueada={bloqueadas?.has(macro.key)}
            onMover={mover} onQuitar={macro.nueva && !hijas.length ? (key) => onChange(quitarMacroNueva(activities, key)) : null} arrastre={arrastre} />
          {hijas.map((micro) => <Fila key={micro.key} fila={micro} fechas={fechas.get(micro.key)} esMicro destinos={grupos} padreKey={macro.key}
            movible onMover={mover} onQuitar={null} arrastre={arrastre} />)}
          {macro.nueva && !hijas.length && <p className="schedule-ordenar-vacia">Arrastra aquí sus micros. Sin micros no se crea.</p>}
        </div>;
      })}
    </div>
  </section>;
}
