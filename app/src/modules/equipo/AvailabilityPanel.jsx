// Horarios (23 dic 2026): una fila por persona, con sus horas de siempre y, al
// lado, semana por semana, las que son distintas (vacaciones, permisos). Tocar
// una semana la muestra; se cambia con su botón y nada se guarda hasta Guardar.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EmptyState, ViewRegion } from '../../components/ui.jsx';
import { IconAgregar, IconAnterior, IconAusencia, IconEditar, IconEquipo, IconEstudio, IconSiguiente, IconVacaciones } from '../../lib/icons.js';
import { addDays, fmtCorto, hoyISO, lunesDe } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import {
  HORAS_SEMANA_POR_DEFECTO, horasADias, horasHabituales, leerHoras, normalizarDisponibilidadesSemanales,
} from '../../lib/availability.js';
import { sinGuardar } from '../../lib/sin-guardar.js';
import { useSinGuardar } from '../../components/SinGuardar.jsx';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { QuienEs } from './piezas-equipo.jsx';
import './availability-panel.css';

const SEMANAS_POR_DELANTE = 26;
const formato = { format: (v) => String(Math.round(v * 100) / 100).replace('.', ',') };
const enDias = (horas) => { const dias = horasADias(horas); return `${formato.format(dias)} ${dias === 1 ? 'día' : 'días'}`; };
const textoSemana = (lunes) => `${fmtCorto(lunes)} al ${fmtCorto(addDays(lunes, 4))}`;
const NUEVA = 'nueva';
const SEMANA = 'semana';
const RAPIDAS = [
  { horas: HORAS_SEMANA_POR_DEFECTO, label: 'Completa' },
  { horas: HORAS_SEMANA_POR_DEFECTO / 2, label: 'Media' },
  { horas: 0, label: 'Ninguna' },
];

// Las horas y sus atajos, con los campos propios de cada caso alrededor.
// Si se deja a medias, lo escrito queda preguntando (components/SinGuardar.jsx).
// `resto`: lo que se eligió además de las horas; `alDejar`: cómo guardarlo.
function Editor({ etiqueta, clave, nombre, inicial, resto = null, restoCambio = false, onGuardar, onCancelar, onQuitar, alDejar, antes, children }) {
  const [horas, setHoras] = useState(() => sinGuardar.borradorDe(clave)?.horas ?? formato.format(inicial));
  const campo = useRef(null);
  // En el teléfono no se abre el teclado solo: primero están los atajos.
  useEffect(() => { if (window.matchMedia('(pointer: fine)').matches) campo.current?.select(); }, []);
  const valor = leerHoras(horas);
  const cambio = restoCambio || horas !== formato.format(inicial);
  const soltar = useSinGuardar(clave, cambio ? { nombre, borrador: { horas, ...resto }, falta: valor === null, guardar: () => alDejar(valor) } : null);
  const cancelar = () => { soltar(); onCancelar(); };
  return (
    <form className="disp-editor" aria-label={etiqueta}
      onSubmit={(e) => { e.preventDefault(); if (valor !== null) { soltar(); onGuardar(valor); } }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cancelar(); } }}>
      {antes}
      <label className="disp-campo">Horas por semana
        <span className="disp-horas-caja">
          <input ref={campo} className="input tnum" inputMode="decimal" autoComplete="off" value={horas}
            aria-invalid={valor === null || undefined} onChange={(e) => setHoras(e.target.value)} />
          <output className="tnum" data-mal={valor === null || undefined}>{valor === null ? `De 0 a ${HORAS_SEMANA_POR_DEFECTO}` : enDias(valor)}</output>
        </span>
      </label>
      <div className="seg-switch disp-rapidas" role="group" aria-label="Horas frecuentes">
        {RAPIDAS.map((r) => (
          <button key={r.horas} type="button" className={valor === r.horas ? 'is-active' : ''} aria-pressed={valor === r.horas}
            onClick={() => setHoras(String(r.horas))}>{r.label}</button>
        ))}
      </div>
      {children}
      <div className="disp-acciones">
        {onQuitar && <button type="button" className="btn-quiet disp-quitar" onClick={() => { soltar(); onQuitar(); }}>Quitar</button>}
        <button type="button" className="btn-ghost" onClick={cancelar}>Cancelar</button>
        <button type="submit" className="btn-cta" disabled={valor === null}>Guardar</button>
      </div>
    </form>
  );
}

// Una semana distinta. Desde "Agregar" se elige quién y desde cuándo; desde una
// semana tocada (`fija`), solo cuánto dura; si ya existe, sus horas y motivo.
function EditorSemana({ registro, fija, personas, habitualDe, guardar, onGuardar, onCancelar, onQuitar }) {
  const esteLunes = lunesDe(hoyISO());
  const base = registro ?? fija;
  const clave = `horas:${base ? `${base.responsableId}:${base.semana}` : NUEVA}`;
  const deAntes = {
    personaId: base?.responsableId ?? personas[0].id, semana: base?.semana ?? esteLunes, cuantas: 1, motivo: registro?.motivo ?? '', nota: registro?.nota ?? '',
  };
  const [resto, setResto] = useState(() => {
    const { horas: _, ...dejado } = sinGuardar.borradorDe(clave) ?? {};
    return { ...deAntes, ...dejado };
  });
  const poner = (campo) => (valor) => setResto((r) => ({ ...r, [campo]: valor }));
  const { personaId, semana, cuantas, motivo, nota } = resto;
  const registrosCon = (horas) => [Array.from({ length: cuantas }, (_, i) => ({
    ...registro, responsableId: personaId, semana: addDays(semana, i * 7), horasDisponibles: horas, motivo: motivo.trim(), nota: nota.trim(),
  })), habitualDe(personaId)];
  const suNombre = personas.find((p) => p.id === personaId)?.nombre ?? '';
  return (
    <Editor
      etiqueta={registro ? 'Editar semana' : 'Agregar semana distinta'}
      clave={clave} nombre={`${suNombre}, ${textoSemana(semana)}`} inicial={registro?.horasDisponibles ?? 0}
      resto={resto} restoCambio={Object.keys(deAntes).some((k) => resto[k] !== deAntes[k])} alDejar={(horas) => guardar(...registrosCon(horas))}
      onCancelar={onCancelar} onQuitar={onQuitar}
      onGuardar={(horas) => onGuardar(...registrosCon(horas))}
      antes={!registro && (
        <>
          {!fija && (
            <>
              <label className="disp-campo">Persona
                <select className="input" value={personaId} onChange={(e) => poner('personaId')(e.target.value)}>
                  {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </label>
              <label className="disp-campo">Desde la semana
                <select className="input" value={semana} onChange={(e) => poner('semana')(e.target.value)}>
                  {Array.from({ length: SEMANAS_POR_DELANTE }, (_, i) => addDays(esteLunes, i * 7)).map((l) => <option key={l} value={l}>{textoSemana(l)}</option>)}
                </select>
              </label>
            </>
          )}
          <label className="disp-campo">Duración
            <select className="input" value={cuantas} onChange={(e) => poner('cuantas')(Number(e.target.value))}>
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'semana' : 'semanas'}</option>)}
            </select>
          </label>
        </>
      )}
    >
      <label className="disp-campo">Motivo
        <input className="input" value={motivo} placeholder="Vacaciones, permiso" onChange={(e) => poner('motivo')(e.target.value)} />
      </label>
      <label className="disp-campo es-nota">Nota
        <input className="input" value={nota} placeholder="Opcional" onChange={(e) => poner('nota')(e.target.value)} />
      </label>
    </Editor>
  );
}

// Se abre y se cierra con el mismo movimiento: lo de abajo se corre con él.
function Pliegue({ abierto, children }) {
  const montado = useMontadoAlSalir(abierto, 260);
  const ultimo = useRef(null);
  if (abierto) ultimo.current = children;
  if (!montado) return null;
  return <div className="disp-pliegue" data-sale={abierto ? undefined : ''} inert={!abierto}><div>{ultimo.current}</div></div>;
}

const iconoDe = (motivo) => (/vacacion/i.test(motivo) ? IconVacaciones : /estudi|examen|ex[aá]menes|clase|universidad/i.test(motivo) ? IconEstudio : IconAusencia);

// Una semana en la fila. Con su horario de siempre es una barra; si es
// distinta, un bloque con sus horas y el motivo.
function Semana({ semana, horas, registro, tramo = null, elegida, esEsta, nombre, onElegir }) {
  const Icono = registro ? iconoDe(registro.motivo) : null;
  return (
    <button type="button" className="disp-semana" aria-pressed={elegida} data-distinta={registro ? '' : undefined} data-tramo={tramo?.parte} data-esta={esEsta ? '' : undefined}
      onClick={onElegir} title={`${textoSemana(semana)}: ${formato.format(horas)} h`}
      aria-label={`${nombre}, ${textoSemana(semana)}: ${formato.format(horas)} horas${registro?.motivo ? `, ${registro.motivo}` : ''}`}>
      <small className="tnum" aria-hidden="true">{fmtCorto(semana)}</small>
      <span aria-hidden="true">
        {!registro && !elegida && <i style={{ '--jornada': horas / HORAS_SEMANA_POR_DEFECTO }} />}
        {tramo ? tramo.parte === 'inicio' && (
          <span className="disp-tramo" style={{ '--disp-tramo': tramo.cuantas }}><Icono /><span><b className="tnum">{registro.motivo || `${formato.format(horas)} h`}</b><em className="tnum">{fmtCorto(tramo.desde)} al {fmtCorto(tramo.hasta)}</em></span></span>
        ) : (
          <>
            {(registro || elegida) && <b className="tnum">{registro?.motivo && <Icono />}{formato.format(horas)} h</b>}
            {registro?.motivo && <em>{registro.motivo}</em>}
          </>
        )}
      </span>
    </button>
  );
}

// Semanas seguidas con el mismo motivo y las mismas horas: un solo bloque.
function tramoDe(suyas, i) {
  const r = suyas[i];
  const igual = (x) => x && r?.motivo && x.motivo === r.motivo && x.horasDisponibles === r.horasDisponibles;
  if (!r || !(igual(suyas[i - 1]) || igual(suyas[i + 1]))) return null;
  let primera = i;
  while (igual(suyas[primera - 1])) primera -= 1;
  let ultima = i;
  while (igual(suyas[ultima + 1])) ultima += 1;
  return {
    parte: i === primera ? 'inicio' : i === ultima ? 'fin' : 'medio',
    cuantas: ultima - primera + 1, desde: suyas[primera].semana, hasta: addDays(suyas[ultima].semana, 4),
  };
}

export default function AvailabilityPanel({ data, mutate, responsables = [] }) {
  const esteLunes = lunesDe(hoyISO());
  const [editando, setEditando] = useState(null);
  const [desde, setDesde] = useState(esteLunes);
  const [elegida, setElegida] = useState(null);
  const raiz = useRef(null);
  // Cuántas semanas entran sin deslizar.
  const [cuantas, setCuantas] = useState(8);
  useLayoutEffect(() => {
    if (!raiz.current) return undefined;
    const medir = () => { const ancho = raiz.current?.clientWidth ?? 0; setCuantas(ancho > 980 ? 8 : ancho > 640 ? 6 : 5); };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(raiz.current);
    return () => observador.disconnect();
  }, []);
  if (!responsables.length) return <EmptyState Icon={IconEquipo} title="Sin integrantes activos" />;

  const semanas = Array.from({ length: cuantas }, (_, i) => addDays(desde, i * 7));
  const habitualDe = (id) => horasHabituales(data.responsables, id);
  const registros = new Map(normalizarDisponibilidadesSemanales(data.disponibilidades).map((r) => [`${r.responsableId}:${r.semana}`, r]));
  const despuesDe = (id) => [...registros.values()].find((r) => r.responsableId === id && r.semana > semanas.at(-1));

  // El foco vuelve al botón que abrió el editor, que recién se dibuja al cerrar.
  const cerrar = () => {
    const clave = editando;
    setEditando(null);
    requestAnimationFrame(() => [...(raiz.current?.querySelectorAll('[data-abre]') ?? [])].find((b) => b.dataset.abre === clave)?.focus({ preventScroll: true }));
  };
  const guardar = (nuevas, habitual) => {
    mutate((d) => nuevas.reduce((previo, r) => (
      // Las mismas horas de siempre y sin nada escrito: no es una semana distinta.
      r.horasDisponibles === habitual && !r.motivo && !r.nota ? mut.clearDisponibilidadSemanal(r)(previo) : mut.setDisponibilidadSemanal(r)(previo)
    ), d));
  };
  const guardarSemanas = (...lo) => { guardar(...lo); cerrar(); };
  const elegir = (responsableId, semana) => {
    setEditando(null);
    setElegida((e) => (e?.responsableId === responsableId && e.semana === semana ? null : { responsableId, semana }));
  };
  const mover = (lunes) => { setDesde(lunes); setElegida(null); if (editando === SEMANA) setEditando(null); };

  return (
    <div ref={raiz} className="disp">
      <ViewRegion className="disp-region" flush title="Horas por semana"
        actions={(
          <>
            <span className="disp-paso">
              <button type="button" className="icon-btn" aria-label="Semanas anteriores" title="Semanas anteriores" onClick={() => mover(addDays(desde, -7 * cuantas))}><IconAnterior aria-hidden="true" /></button>
              <span className="tnum">{fmtCorto(desde)} al {fmtCorto(addDays(semanas.at(-1), 4))}</span>
              <button type="button" className="icon-btn" aria-label="Semanas siguientes" title="Semanas siguientes" onClick={() => mover(addDays(desde, 7 * cuantas))}><IconSiguiente aria-hidden="true" /></button>
            </span>
            {desde !== esteLunes && <button type="button" className="btn-quiet" onClick={() => mover(esteLunes)}>Esta semana</button>}
            <button type="button" className="btn-ghost disp-agregar" data-abre={NUEVA} disabled={editando === NUEVA} onClick={() => { setElegida(null); setEditando(NUEVA); }}>
              <IconAgregar aria-hidden="true" /> Agregar semana
            </button>
          </>
        )}>
        <Pliegue abierto={editando === NUEVA}>
          <div className="disp-abierto">
            <EditorSemana personas={responsables} habitualDe={habitualDe} guardar={guardar} onGuardar={guardarSemanas} onCancelar={cerrar} />
          </div>
        </Pliegue>
        <ul className="disp-lista" style={{ '--disp-n': cuantas }}>
          <li className="disp-fila disp-cabeza" aria-hidden="true">
            <span>De siempre</span>
            {semanas.map((s) => <span key={s} className="tnum" data-esta={s === esteLunes ? '' : undefined}>{fmtCorto(s)}</span>)}
          </li>
          {responsables.map((persona) => {
            const habitual = habitualDe(persona.id);
            const suya = elegida?.responsableId === persona.id ? elegida : null;
            const registro = suya && registros.get(`${persona.id}:${suya.semana}`);
            const despues = despuesDe(persona.id);
            const suyas = semanas.map((s) => registros.get(`${persona.id}:${s}`));
            return (
              <li key={persona.id} className="disp-persona">
                <div className="disp-fila">
                  <QuienEs persona={persona} />
                  <span className="disp-horas tnum"><strong>{formato.format(habitual)} h</strong><small>{enDias(habitual)}</small></span>
                  <button type="button" className="icon-btn disp-lapiz" title="Editar" aria-label={`Editar horas de ${persona.nombre}`} data-abre={persona.id}
                    onClick={() => { setElegida(null); setEditando(persona.id); }}>
                    <IconEditar aria-hidden="true" />
                  </button>
                  <div className="disp-semanas" role="group" aria-label={`Semanas de ${persona.nombre}`}>
                    {semanas.map((s, i) => {
                      const r = suyas[i];
                      return (
                        <Semana key={s} semana={s} horas={r?.horasDisponibles ?? habitual} registro={r} tramo={tramoDe(suyas, i)} esEsta={s === esteLunes} nombre={persona.nombre}
                          elegida={suya?.semana === s} onElegir={() => elegir(persona.id, s)} />
                      );
                    })}
                  </div>
                </div>
                {despues && (
                  <button type="button" className="btn-quiet disp-despues" onClick={() => mover(despues.semana)}>
                    Después: {textoSemana(despues.semana)}{despues.motivo && `, ${despues.motivo}`} <IconSiguiente aria-hidden="true" />
                  </button>
                )}
                <Pliegue abierto={editando === persona.id}>
                  <div className="disp-abierto">
                    <Editor etiqueta={`Horas de siempre de ${persona.nombre}`} clave={`horas:${persona.id}`} nombre={`Horas de ${persona.nombre}`} inicial={habitual} onCancelar={cerrar}
                      alDejar={(valor) => mutate(mut.setHorasHabituales(persona.id, valor))}
                      onGuardar={(valor) => { mutate(mut.setHorasHabituales(persona.id, valor)); cerrar(); }} />
                  </div>
                </Pliegue>
                <Pliegue abierto={Boolean(suya)}>{suya && (editando === SEMANA ? (
                  <div className="disp-abierto">
                    <p className="disp-cual">{textoSemana(suya.semana)}</p>
                    <EditorSemana registro={registro} fija={suya} personas={responsables} habitualDe={habitualDe} guardar={guardar} onGuardar={guardarSemanas} onCancelar={cerrar}
                      onQuitar={registro && (() => { mutate(mut.clearDisponibilidadSemanal(registro)); cerrar(); })} />
                  </div>
                ) : (
                  <div className="disp-abierto disp-lectura" key={suya.semana}>
                    <span><small>{textoSemana(suya.semana)}</small><strong className="tnum">{formato.format(registro?.horasDisponibles ?? habitual)} h</strong></span>
                    {(registro?.motivo || registro?.nota) ? <p>{registro.motivo && <strong>{registro.motivo}</strong>}{registro.nota && <small>{registro.nota}</small>}</p>
                      : <p><small>{registro ? enDias(registro.horasDisponibles) : 'Su horario de siempre'}</small></p>}
                    <button type="button" className="btn-ghost" data-abre={SEMANA} onClick={() => setEditando(SEMANA)}><IconEditar aria-hidden="true" /> Editar</button>
                  </div>
                ))}</Pliegue>
              </li>
            );
          })}
        </ul>
      </ViewRegion>
    </div>
  );
}
