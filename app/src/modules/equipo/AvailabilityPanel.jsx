// Disponibilidad (23 dic 2026): a la izquierda, las horas de siempre de cada
// persona, que valen todas las semanas; a la derecha, solo las semanas en que
// alguien tendrá otras. Todo se lee y se edita con su lápiz: nada cambia hasta
// «Guardar».
import { useEffect, useRef, useState } from 'react';
import { Avatar, Cifras, EmptyState, ViewRegion } from '../../components/ui.jsx';
import { IconAgregar, IconEditar, IconEquipo } from '../../lib/icons.js';
import { addDays, fmtCorto, hoyISO, lunesDe, ROL_LABEL } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import {
  HORAS_POR_DIA, HORAS_SEMANA_POR_DEFECTO, horasADias, horasHabituales, leerHoras, normalizarDisponibilidadesSemanales,
} from '../../lib/availability.js';
import './availability-panel.css';

const DIAS = HORAS_SEMANA_POR_DEFECTO / HORAS_POR_DIA;
const SEMANAS_POR_DELANTE = 26;
const formato = { format: (v) => String(Math.round(v * 100) / 100).replace('.', ',') };
const enDias = (horas) => { const dias = horasADias(horas); return `${formato.format(dias)} ${dias === 1 ? 'día' : 'días'}`; };
const textoSemana = (lunes) => `${fmtCorto(lunes)} al ${fmtCorto(addDays(lunes, 4))}`;
const RAPIDAS = [
  { horas: HORAS_SEMANA_POR_DEFECTO, label: 'Completa' },
  { horas: HORAS_SEMANA_POR_DEFECTO / 2, label: 'Media' },
  { horas: 0, label: 'Ninguna' },
];

// La semana en cinco partes: lo lleno es lo que la persona tiene.
function Medidor({ horas }) {
  return (
    <span className="disp-medidor" aria-hidden="true">
      {Array.from({ length: DIAS }, (_, i) => (
        <i key={i} style={{ '--lleno': Math.min(1, Math.max(0, horasADias(horas) - i)) }} />
      ))}
    </span>
  );
}

const Persona = ({ persona, detalle }) => (
  <span className="disp-persona">
    <Avatar resp={persona} />
    <span><strong>{persona.nombre}</strong><small className="tnum">{detalle}</small></span>
  </span>
);
const Horas = ({ horas }) => (
  <span className="disp-horas tnum"><strong>{formato.format(horas)} h</strong> <small>{enDias(horas)}</small></span>
);

// Las horas y sus atajos, con los campos propios de cada caso alrededor.
function Editor({ etiqueta, inicial, onGuardar, onCancelar, onQuitar, antes, children }) {
  const [horas, setHoras] = useState(formato.format(inicial));
  const campo = useRef(null);
  // En el teléfono no se abre el teclado solo: primero están los atajos.
  useEffect(() => { if (window.matchMedia('(pointer: fine)').matches) campo.current?.select(); }, []);
  const valor = leerHoras(horas);
  return (
    <form className="disp-editor" aria-label={etiqueta}
      onSubmit={(e) => { e.preventDefault(); if (valor !== null) onGuardar(valor); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onCancelar(); } }}>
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
        {onQuitar && <button type="button" className="btn-quiet disp-quitar" onClick={onQuitar}>Quitar</button>}
        <button type="button" className="btn-ghost" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="btn-cta" disabled={valor === null}>Guardar</button>
      </div>
    </form>
  );
}

// Una semana distinta: al crearla se elige quién y desde cuándo; después solo
// cambian las horas y su motivo.
function EditorSemana({ registro, personas, habitualDe, onGuardar, onCancelar, onQuitar }) {
  const esteLunes = lunesDe(hoyISO());
  const [personaId, setPersonaId] = useState(registro?.responsableId ?? personas[0].id);
  const [semana, setSemana] = useState(registro?.semana ?? esteLunes);
  const [cuantas, setCuantas] = useState(1);
  const [motivo, setMotivo] = useState(registro?.motivo ?? '');
  const [nota, setNota] = useState(registro?.nota ?? '');
  return (
    <Editor
      etiqueta={registro ? 'Editar excepción' : 'Agregar excepción'}
      inicial={registro?.horasDisponibles ?? 0}
      onCancelar={onCancelar} onQuitar={onQuitar}
      onGuardar={(horas) => onGuardar(Array.from({ length: cuantas }, (_, i) => ({
        ...registro, responsableId: personaId, semana: addDays(semana, i * 7), horasDisponibles: horas, motivo: motivo.trim(), nota: nota.trim(),
      })), habitualDe(personaId))}
      antes={!registro && (
        <>
          <label className="disp-campo es-ancho">Persona
            <select className="input" value={personaId} onChange={(e) => setPersonaId(e.target.value)}>
              {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
          <label className="disp-campo">Desde la semana
            <select className="input" value={semana} onChange={(e) => setSemana(e.target.value)}>
              {Array.from({ length: SEMANAS_POR_DELANTE }, (_, i) => addDays(esteLunes, i * 7)).map((l) => <option key={l} value={l}>{textoSemana(l)}</option>)}
            </select>
          </label>
          <label className="disp-campo">Duración
            <select className="input" value={cuantas} onChange={(e) => setCuantas(Number(e.target.value))}>
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'semana' : 'semanas'}</option>)}
            </select>
          </label>
        </>
      )}
    >
      <label className="disp-campo">Motivo
        <input className="input" value={motivo} placeholder="Vacaciones, permiso" onChange={(e) => setMotivo(e.target.value)} />
      </label>
      <label className="disp-campo">Nota
        <input className="input" value={nota} placeholder="Opcional" onChange={(e) => setNota(e.target.value)} />
      </label>
    </Editor>
  );
}

const NUEVA = 'nueva';

export default function AvailabilityPanel({ data, mutate, responsables = [] }) {
  const [editando, setEditando] = useState(null);
  const [verAnteriores, setVerAnteriores] = useState(false);
  const raiz = useRef(null);
  const esteLunes = lunesDe(hoyISO());
  const habitualDe = (id) => horasHabituales(data.responsables, id);
  const personaDe = new Map(responsables.map((p) => [p.id, p]));
  const registros = normalizarDisponibilidadesSemanales(data.disponibilidades).filter((r) => personaDe.has(r.responsableId));
  const anteriores = registros.filter((r) => r.semana < esteLunes);
  const semanas = verAnteriores ? registros : registros.filter((r) => r.semana >= esteLunes);
  const total = responsables.reduce((suma, p) => suma + habitualDe(p.id), 0);

  // El foco vuelve al botón que abrió el editor, que recién se dibuja al cerrar.
  const cerrar = () => {
    const clave = editando;
    setEditando(null);
    requestAnimationFrame(() => [...(raiz.current?.querySelectorAll('[data-abre]') ?? [])].find((b) => b.dataset.abre === clave)?.focus({ preventScroll: true }));
  };
  const guardarSemanas = (nuevas, habitual) => {
    mutate((d) => nuevas.reduce((previo, r) => (
      // Las mismas horas de siempre y sin nada escrito: no es una excepción.
      r.horasDisponibles === habitual && !r.motivo && !r.nota ? mut.clearDisponibilidadSemanal(r)(previo) : mut.setDisponibilidadSemanal(r)(previo)
    ), d));
    cerrar();
  };
  const lapiz = (clave, nombre) => (
    <button type="button" className="icon-btn disp-lapiz" title="Editar" aria-label={nombre} data-abre={clave} onClick={() => setEditando(clave)}>
      <IconEditar aria-hidden="true" />
    </button>
  );

  if (!responsables.length) return <EmptyState Icon={IconEquipo} title="Sin integrantes activos" />;
  return (
    <div className="disp-grid" ref={raiz}>
      <ViewRegion title="Horas habituales" className="disp-region" flush
        meta={<Cifras items={[{ valor: formato.format(horasADias(total)), etiqueta: 'días por semana' }]} />}>
        <ul className="disp-lista">
          {responsables.map((persona) => {
            const horas = habitualDe(persona.id);
            const abierta = editando === persona.id;
            return (
              <li key={persona.id} className="disp-fila" data-abierta={abierta || undefined}>
                <Persona persona={persona} detalle={persona.rolLabel ?? ROL_LABEL[persona.rol] ?? 'Cargo por confirmar'} />
                {abierta ? (
                  <Editor etiqueta={`Horas habituales de ${persona.nombre}`} inicial={horas} onCancelar={cerrar}
                    onGuardar={(valor) => { mutate(mut.setHorasHabituales(persona.id, valor)); cerrar(); }} />
                ) : <><Medidor horas={horas} /><Horas horas={horas} />{lapiz(persona.id, `Editar horas de ${persona.nombre}`)}</>}
              </li>
            );
          })}
        </ul>
      </ViewRegion>
      <ViewRegion title="Excepciones" className="disp-region" flush
        actions={editando !== NUEVA && (
          <button type="button" className="btn-ghost" data-abre={NUEVA} onClick={() => setEditando(NUEVA)}><IconAgregar aria-hidden="true" /> Agregar</button>
        )}>
        <ul className="disp-lista">
          {editando === NUEVA && (
            <li className="disp-fila" data-abierta>
              <EditorSemana personas={responsables} habitualDe={habitualDe} onGuardar={guardarSemanas} onCancelar={cerrar} />
            </li>
          )}
          {semanas.map((r) => {
            const persona = personaDe.get(r.responsableId);
            const clave = `${r.responsableId}:${r.semana}`;
            const abierta = editando === clave;
            return (
              <li key={clave} className="disp-fila" data-abierta={abierta || undefined}>
                <Persona persona={persona} detalle={r.semana === esteLunes ? `Esta semana, ${textoSemana(r.semana)}` : textoSemana(r.semana)} />
                {abierta ? (
                  <EditorSemana registro={r} personas={responsables} habitualDe={habitualDe} onGuardar={guardarSemanas} onCancelar={cerrar}
                    onQuitar={() => { mutate(mut.clearDisponibilidadSemanal(r)); cerrar(); }} />
                ) : (
                  <>
                    <Medidor horas={r.horasDisponibles} />
                    <Horas horas={r.horasDisponibles} />
                    {(r.motivo || r.nota) && <span className="disp-motivo">{r.motivo && <strong>{r.motivo}</strong>}{r.nota && <small>{r.nota}</small>}</span>}
                    {lapiz(clave, `Editar excepción de ${persona.nombre}, ${textoSemana(r.semana)}`)}
                  </>
                )}
              </li>
            );
          })}
          {semanas.length === 0 && editando !== NUEVA && <li className="disp-vacio">Ninguna semana distinta</li>}
        </ul>
        {anteriores.length > 0 && (
          <button type="button" className="btn-quiet disp-anteriores" aria-expanded={verAnteriores} onClick={() => setVerAnteriores((v) => !v)}>
            {verAnteriores ? 'Ocultar anteriores' : `Anteriores (${anteriores.length})`}
          </button>
        )}
      </ViewRegion>
    </div>
  );
}
